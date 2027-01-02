import { apiService } from "./api";
import type { CourseEvaluation } from "./evaluationService";

export interface Video {
  _id: string;
  title: string;
  description: string;
  url: string;
  duration: number;
  thumbnail?: string;
  order: number;
  progress?: number;
  isCompleted?: boolean;
  isLocked?: boolean;
  // Videos en Bunny Stream: mientras se procesan no traen URL
  streamStatus?: "uploading" | "processing" | "ready" | "failed";
  // Es el video de la vista previa gratis (quien no compra solo ve ese tramo)
  isPreview?: boolean;
}

export interface CoursePreview {
  videoId: string;
  videoTitle?: string;
  startSeconds: number;
  endSeconds: number;
  // Solo viene para quien aún no compra el curso
  url?: string;
}

export type CourseResourceType =
  | "powerpoint"
  | "docx"
  | "pdf"
  | "image"
  | "audio";

export interface CourseResource {
  _id: string;
  title: string;
  description?: string;
  url: string;
  type: CourseResourceType;
  fileName?: string;
  mimeType?: string;
  size?: number;
  order: number;
  isLocked?: boolean;
}

export interface Section {
  _id: string;
  title: string;
  description?: string;
  order: number;
  videos: Video[];
  resources: CourseResource[];
}

export interface Course {
  _id: string;
  title: string;
  description: string;
  instructorId?: string;
  instructor?: {
    _id: string;
    name: string;
    title: string;
  };
  thumbnail?: string;
  rating: number;
  totalStudents: number;
  totalDuration: number;
  sections: Section[];
  sectionsCount?: number;
  videosCount?: number;
  evaluations?: CourseEvaluation[];
  price: number;
  isVisible: boolean;
  status?: "draft" | "published";
  isPurchased?: boolean;
  activePromotion?: CourseActivePromotion;
  preview?: CoursePreview;
}

export interface CourseActivePromotion {
  _id: string;
  discountPercentage: number;
  startsAt?: string;
  endsAt?: string;
  startDate?: string;
  endDate?: string;
  discountedPrice?: number;
}

export interface CourseFilters {
  title?: string;
  instructor?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
  [key: string]: unknown;
}

export interface CourseSectionInput {
  title: string;
  description?: string;
  order: number;
  videos: Omit<Video, "_id">[];
  resources?: Omit<CourseResource, "_id">[];
}

export interface CreateCourseRequest {
  title: string;
  description: string;
  thumbnail?: string;
  price: number;
  sections: CourseSectionInput[];
}

export interface CreateDraftRequest {
  title: string;
  description: string;
  price: number;
}

export interface CompleteCourseRequest {
  thumbnail?: string;
  sections?: CourseSectionInput[];
}

export interface UploadCourseVideoRequest {
  courseId: string;
  sectionId: string;
  file: File;
  title: string;
  description: string;
  duration: number;
  order?: number;
  thumbnail?: File | string;
}

export interface ReplaceCourseVideoRequest {
  courseId: string;
  sectionId: string;
  videoId: string;
  file: File;
}

export interface UpdateVideoThumbnailRequest {
  courseId: string;
  sectionId: string;
  videoId: string;
  thumbnail: File;
}

export interface UpdateCourseThumbnailRequest {
  courseId: string;
  thumbnail: File;
}

export interface UploadCourseResourceRequest {
  courseId: string;
  sectionId: string;
  file: File;
  title: string;
  description?: string;
  type: CourseResourceType;
  order?: number;
}

export interface CreateCourseSectionRequest {
  courseId: string;
  title: string;
  description?: string;
  order?: number;
}

// Permiso para subir el archivo directo a Bunny Stream desde el navegador (TUS)
export interface StreamTusUpload {
  endpoint: string;
  libraryId: string;
  videoId: string;
  expire: number;
  signature: string;
}

export type PrepareVideoUploadResult =
  | { mode: "legacy" }
  | { mode: "direct"; video: Video; upload: StreamTusUpload };

export interface PrepareVideoUploadRequest {
  courseId: string;
  sectionId: string;
  title?: string;
  description?: string;
  duration?: number;
  order?: number;
  // Con videoId se prepara el reemplazo del archivo de ese video
  videoId?: string;
}

interface VideoUploadResponse {
  video: Video;
  storagePath?: string;
  url?: string;
}

interface ResourceUploadResponse {
  resource: CourseResource;
  storagePath?: string;
  url?: string;
}

interface SectionResponse {
  section?: Section;
  course?: Course;
}

interface CourseResponse {
  course?: Course;
}

export interface DraftCourse {
  id: string;
  title: string;
  description: string;
  price: number;
  status: "draft";
  createdAt: string;
  updatedAt: string;
}

export interface TeacherCourse {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  price: number;
  isVisible: boolean;
  moderationStatus?: "approved" | "rejected";
  moderationReason?: string | null;
  createdAt: string;
  stats: {
    totalStudents: number;
    avgProgress: number;
    completedStudents: number;
    sectionsCount: number;
    videosCount: number;
    totalDuration: number;
  };
}

export type TeacherCoursesSummary = Record<string, unknown>;

class CourseService {
  private mapResourceType(resource: Record<string, unknown>): CourseResourceType {
    const rawType = String(
      resource.type || resource.fileType || resource.resourceType || "",
    ).toLowerCase();
    const mimeType = String(resource.mimeType || resource.mimetype || "").toLowerCase();
    const fileName = String(resource.fileName || resource.name || "").toLowerCase();

    if (
      rawType === "audio" ||
      mimeType.startsWith("audio/") ||
      /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/.test(fileName)
    ) {
      return "audio";
    }

    if (
      rawType.includes("powerpoint") ||
      rawType.includes("ppt") ||
      mimeType.includes("presentation") ||
      fileName.endsWith(".ppt") ||
      fileName.endsWith(".pptx")
    ) {
      return "powerpoint";
    }

    if (
      rawType.includes("doc") ||
      mimeType.includes("wordprocessing") ||
      fileName.endsWith(".doc") ||
      fileName.endsWith(".docx")
    ) {
      return "docx";
    }

    if (
      rawType.includes("pdf") ||
      mimeType.includes("pdf") ||
      fileName.endsWith(".pdf")
    ) {
      return "pdf";
    }

    return "image";
  }

  private mapResource(resource: Record<string, unknown>): CourseResource {
    return {
      _id: (resource.id || resource._id) as string,
      title:
        (resource.title as string) ||
        (resource.fileName as string) ||
        (resource.name as string) ||
        "Recurso",
      description: resource.description as string,
      url: (resource.url || resource.fileUrl || resource.downloadUrl) as string,
      type: this.mapResourceType(resource),
      fileName: (resource.fileName || resource.name) as string,
      mimeType: (resource.mimeType || resource.mimetype) as string,
      size: resource.size as number,
      order: (resource.order as number) || 0,
      isLocked: (resource.isLocked as boolean) || false,
    };
  }

  private mapVideo(video: Record<string, unknown>): Video {
    return {
      _id: (video.id || video._id) as string,
      title: video.title as string,
      description: (video.description as string) || "",
      url: (video.url as string) || "",
      duration: (video.duration as number) || 0,
      thumbnail: video.thumbnail as string,
      order: (video.order as number) || 0,
      progress: (video.progress as number) || 0,
      isCompleted: (video.isCompleted as boolean) || false,
      isLocked: (video.isLocked as boolean) || false,
      streamStatus: video.streamStatus as Video["streamStatus"],
    };
  }

  private mapSection(section: Record<string, unknown>): Section {
    return {
      _id: (section.id || section._id) as string,
      title: section.title as string,
      description: section.description as string,
      order: (section.order as number) || 0,
      videos: ((section.videos as Record<string, unknown>[]) || []).map(
        (video) => this.mapVideo(video),
      ),
      resources: (
        (section.resources as Record<string, unknown>[]) ||
        (section.files as Record<string, unknown>[]) ||
        []
      ).map((resource) => this.mapResource(resource)),
    };
  }

  private ensureArray<T>(data: unknown): T[] {
    if (Array.isArray(data)) {
      return data;
    }
    if (
      data &&
      typeof data === "object" &&
      "data" in data &&
      Array.isArray((data as Record<string, unknown>).data)
    ) {
      return (data as Record<string, unknown>).data as T[];
    }
    if (
      data &&
      typeof data === "object" &&
      "courses" in data &&
      Array.isArray((data as Record<string, unknown>).courses)
    ) {
      return (data as Record<string, unknown>).courses as T[];
    }
    return [];
  }

  private normalizePurchasedCourse(item: unknown): Course | null {
    if (!item || typeof item !== "object") {
      return null;
    }

    const record = item as Record<string, unknown>;
    const nestedCourse =
      typeof record.courseId === "object" && record.courseId
        ? (record.courseId as Record<string, unknown>)
        : typeof record.course === "object" && record.course
          ? (record.course as Record<string, unknown>)
          : record;
    const id =
      (nestedCourse._id as string) ||
      (nestedCourse.id as string) ||
      (typeof record.courseId === "string" ? record.courseId : "") ||
      (record.course_id as string);

    if (!id) {
      return null;
    }

    return {
      ...(nestedCourse as Partial<Course>),
      _id: id,
      title: (nestedCourse.title as string) || "Curso sin título",
      description: (nestedCourse.description as string) || "",
      thumbnail: nestedCourse.thumbnail as string,
      rating: (nestedCourse.rating as number) || 0,
      totalStudents: (nestedCourse.totalStudents as number) || 0,
      totalDuration: (nestedCourse.totalDuration as number) || 0,
      sectionsCount:
        (nestedCourse.sectionsCount as number) ||
        (nestedCourse.sectionCount as number) ||
        (nestedCourse.totalSections as number),
      videosCount:
        (nestedCourse.videosCount as number) ||
        (nestedCourse.videoCount as number) ||
        (nestedCourse.totalVideos as number),
      sections: Array.isArray(nestedCourse.sections)
        ? (nestedCourse.sections as Section[])
        : [],
      price:
        (nestedCourse.price as number) ||
        (record.price as number) ||
        (record.totalAmount as number) ||
        0,
      isVisible: (nestedCourse.isVisible as boolean) ?? true,
      isPurchased: true,
    };
  }

  // Obtener lista de cursos (público) - GET /api/courses
  async getCourses(filters?: CourseFilters): Promise<Course[]> {
    try {
      const response = await apiService.get<Course[]>("/courses", filters);
      const courses = this.ensureArray<Course>(response.data || response);
      return courses;
    } catch {
      return [];
    }
  }

  // Obtener detalles de un curso - GET /api/courses/{id}
  async getCourse(id: string): Promise<Course | null> {
    try {
      const response = await apiService.get<unknown>(`/courses/${id}`);

      const responseData = response.data as {
        course: Record<string, unknown>;
        canViewVideos: boolean;
      };
      if (responseData?.course) {
        const courseData = responseData.course;
        const preview = courseData.preview as CoursePreview | undefined;
        // Quien no compra puede abrir el video de la vista previa (solo el tramo)
        const previewVideoId =
          !responseData.canViewVideos && preview?.url ? preview.videoId : null;

        const mappedCourse: Course = {
          _id: courseData._id as string,
          title: courseData.title as string,
          description: courseData.description as string,
          instructorId:
            typeof courseData.instructorId === "object"
              ? ((courseData.instructorId as Record<string, unknown>)
                  ._id as string)
              : (courseData.instructorId as string),
          instructor:
            typeof courseData.instructorId === "object"
              ? {
                  _id: (courseData.instructorId as Record<string, unknown>)
                    ._id as string,
                  name: (courseData.instructorId as Record<string, unknown>)
                    .name as string,
                  title: (courseData.instructorId as Record<string, unknown>)
                    .title as string,
                }
              : undefined,
          thumbnail: courseData.thumbnail as string,
          rating: (courseData.rating as number) || 0,
          totalStudents: (courseData.totalStudents as number) || 0,
          totalDuration: (courseData.totalDuration as number) || 0,
          sections: (
            (courseData.sections as Record<string, unknown>[]) || []
          ).map((section) => {
            const mappedSection = this.mapSection(section);
            return {
              ...mappedSection,
              videos: mappedSection.videos.map((video) =>
                video._id === previewVideoId
                  ? { ...video, isLocked: false, isPreview: true }
                  : {
                      ...video,
                      isLocked: video.isLocked || !responseData.canViewVideos,
                    },
              ),
              resources: mappedSection.resources.map((resource) => ({
                ...resource,
                isLocked: resource.isLocked || !responseData.canViewVideos,
              })),
            };
          }),
          evaluations: (courseData.evaluations as CourseEvaluation[]) || [],
          price: courseData.price as number,
          isVisible: courseData.isVisible as boolean,
          status: courseData.status as Course["status"],
          isPurchased: responseData.canViewVideos || false,
          activePromotion: courseData.activePromotion as
            | CourseActivePromotion
            | undefined,
          preview,
        };

        return mappedCourse;
      }

      return null;
    } catch {
      return null;
    }
  }

  // Crear un curso (solo maestros) - POST /api/courses
  async createCourse(courseData: CreateCourseRequest): Promise<Course | null> {
    try {
      const response = await apiService.post<Course>("/courses", courseData);
      return response.data || null;
    } catch {
      return null;
    }
  }

  // Actualizar un curso - PUT /api/courses/{id}
  async updateCourse(
    id: string,
    courseData: Partial<CreateCourseRequest>,
  ): Promise<Course | null> {
    try {
      const response = await apiService.put<Course>(
        `/courses/${id}`,
        courseData,
      );
      return response.data || null;
    } catch {
      return null;
    }
  }

  // Actualizar miniatura del curso - PATCH /api/courses/:courseId/thumbnail
  async updateCourseThumbnail({
    courseId,
    thumbnail,
  }: UpdateCourseThumbnailRequest): Promise<Course | null> {
    try {
      const formData = new FormData();
      formData.append("thumbnail", thumbnail);

      const response = await apiService.patch<Course | CourseResponse>(
        `/courses/${courseId}/thumbnail`,
        formData,
      );
      const responseData = response.data;

      if (responseData && "course" in responseData) {
        return responseData.course || null;
      }

      return (responseData as Course) || null;
    } catch {
      return null;
    }
  }

  // Crear sección dentro de un curso - POST /api/courses/:courseId/sections
  async createCourseSection({
    courseId,
    title,
    description = "",
    order,
  }: CreateCourseSectionRequest): Promise<Section | null> {
    const response = await apiService.post<SectionResponse>(
      `/courses/${courseId}/sections`,
      {
        title,
        description,
        ...(order !== undefined && { order }),
      },
    );

    if (response.data?.section) {
      return this.mapSection(
        response.data.section as unknown as Record<string, unknown>,
      );
    }

    return null;
  }

  // Eliminar sección de un curso - DELETE /api/courses/:courseId/sections/:sectionId
  async deleteCourseSection(
    courseId: string,
    sectionId: string,
  ): Promise<boolean> {
    await apiService.delete(`/courses/${courseId}/sections/${sectionId}`);
    return true;
  }

  // Eliminar video de una sección - DELETE /api/courses/:courseId/sections/:sectionId/videos/:videoId
  async deleteCourseVideo(
    courseId: string,
    sectionId: string,
    videoId: string,
  ): Promise<boolean> {
    await apiService.delete(
      `/courses/${courseId}/sections/${sectionId}/videos/${videoId}`,
    );
    return true;
  }

  // Eliminar recurso de una sección - DELETE /api/courses/:courseId/sections/:sectionId/resources/:resourceId
  async deleteCourseResource(
    courseId: string,
    sectionId: string,
    resourceId: string,
  ): Promise<boolean> {
    await apiService.delete(
      `/courses/${courseId}/sections/${sectionId}/resources/${resourceId}`,
    );
    return true;
  }

  // Cambiar visibilidad de un curso - PATCH /api/courses/{id}/visibility
  async toggleCourseVisibility(id: string): Promise<Course | null> {
    try {
      const response = await apiService.patch<Course>(
        `/courses/${id}/visibility`,
      );
      return response.data || null;
    } catch {
      return null;
    }
  }

  // Obtener cursos comprados por el usuario autenticado
  async getPurchasedCourses(): Promise<Course[]> {
    try {
      const response = await apiService.get<Course[]>("/courses/purchased");
      const items = this.ensureArray<Record<string, unknown>>(
        response.data || response,
      );
      const courseItems = items.flatMap((item) =>
        Array.isArray(item.courses) ? item.courses : [item],
      );

      return courseItems
        .map((item) => this.normalizePurchasedCourse(item))
        .filter((course): course is Course => Boolean(course));
    } catch {
      return [];
    }
  }

  // Obtener cursos del maestro autenticado
  async getTeacherCourses(): Promise<Course[]> {
    try {
      const response = await apiService.get<Course[]>("/courses/teacher");
      const courses = this.ensureArray<Course>(response.data || response);
      return courses;
    } catch {
      return [];
    }
  }

  // Comprar un curso
  async purchaseCourse(courseId: string): Promise<boolean> {
    try {
      await apiService.post(`/purchases/${courseId}`);
      return true;
    } catch {
      return false;
    }
  }

  // Crear un curso borrador - POST /api/courses/draft
  async createDraftCourse(
    draftData: CreateDraftRequest,
  ): Promise<DraftCourse | null> {
    try {
      const response = await apiService.post<{ course: DraftCourse }>(
        "/courses/draft",
        draftData,
      );
      return response.data?.course || null;
    } catch {
      return null;
    }
  }

  // Obtener cursos borrador del maestro - GET /api/courses/drafts
  async getDraftCourses(): Promise<DraftCourse[]> {
    const response = await apiService.get<{ drafts: DraftCourse[] }>(
      "/courses/drafts",
    );
    return response.data?.drafts || [];
  }

  // Completar un curso borrador - PUT /api/courses/:id/complete
  async completeCourse(
    id: string,
    completeData: CompleteCourseRequest,
  ): Promise<Course | null> {
    try {
      const response = await apiService.put<{ course: Course }>(
        `/courses/${id}/complete`,
        completeData,
      );
      return response.data?.course || null;
    } catch {
      return null;
    }
  }

  // Publicar un borrador con las secciones ya guardadas. Lanza el error del servidor.
  async publishCourseDraft(id: string): Promise<void> {
    await apiService.put<{ course: Course }>(`/courses/${id}/complete`, {});
  }

  // Subir video a una sección - POST /api/courses/:courseId/sections/:sectionId/videos/upload
  async uploadCourseVideo({
    courseId,
    sectionId,
    file,
    title,
    description,
    duration,
    order,
    thumbnail,
  }: UploadCourseVideoRequest): Promise<Video> {
    const formData = new FormData();
    formData.append("video", file);
    formData.append("title", title);
    formData.append("description", description);
    formData.append("duration", String(duration));

    if (order !== undefined) {
      formData.append("order", String(order));
    }

    if (thumbnail) {
      formData.append("thumbnail", thumbnail);
    }

    const response = await apiService.post<VideoUploadResponse>(
      `/courses/${courseId}/sections/${sectionId}/videos/upload`,
      formData,
    );

    if (!response.data?.video) {
      throw new Error(response.message || "Error al subir video");
    }

    return response.data.video;
  }

  // Preparar subida directa a Bunny - POST /api/courses/:courseId/sections/:sectionId/videos/direct-upload
  async prepareVideoUpload({
    courseId,
    sectionId,
    ...body
  }: PrepareVideoUploadRequest): Promise<PrepareVideoUploadResult> {
    const response = await apiService.post<
      { mode: "legacy" } | { mode: "direct"; video: Record<string, unknown>; upload: StreamTusUpload }
    >(`/courses/${courseId}/sections/${sectionId}/videos/direct-upload`, body);
    const data = response.data;
    if (!data) throw new Error(response.message || "No se pudo preparar la subida");
    if (data.mode === "legacy") return data;
    return { mode: "direct", video: this.mapVideo(data.video), upload: data.upload };
  }

  // Avisar que el navegador terminó de subir el archivo a Bunny
  async completeVideoUpload(
    courseId: string,
    sectionId: string,
    videoId: string,
    guid: string,
  ): Promise<void> {
    await apiService.post(
      `/courses/${courseId}/sections/${sectionId}/videos/${videoId}/direct-upload/complete`,
      { guid },
    );
  }

  // Subida a través del servidor con porcentaje (cuando Bunny Stream no está configurado)
  async uploadVideoThroughServer(
    {
      courseId,
      sectionId,
      videoId,
      file,
      title,
      description,
      duration,
      order,
      thumbnail,
    }: {
      courseId: string;
      sectionId: string;
      videoId?: string;
      file: File;
      title?: string;
      description?: string;
      duration?: number;
      order?: number;
      thumbnail?: File;
    },
    onProgress: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const formData = new FormData();
    formData.append("video", file);
    if (!videoId) {
      formData.append("title", title || file.name);
      formData.append("description", description || "");
      formData.append("duration", String(Math.max(0, Math.round(duration || 0))));
      if (order !== undefined) formData.append("order", String(order));
      if (thumbnail) formData.append("thumbnail", thumbnail);
    }
    const base = `/courses/${courseId}/sections/${sectionId}/videos`;
    await apiService.uploadWithProgress(
      videoId ? "PATCH" : "POST",
      videoId ? `${base}/${videoId}/upload` : `${base}/upload`,
      formData,
      onProgress,
      signal,
    );
  }

  // Editar título y descripción - PATCH /api/courses/:courseId/sections/:sectionId/videos/:videoId
  async updateVideoInfo(
    courseId: string,
    sectionId: string,
    videoId: string,
    info: { title: string; description: string },
  ): Promise<void> {
    await apiService.patch(
      `/courses/${courseId}/sections/${sectionId}/videos/${videoId}`,
      info,
    );
  }

  // Vista previa gratis del curso - PUT /api/courses/:courseId/preview (null la quita)
  async updateCoursePreview(
    courseId: string,
    preview: { videoId: string; startSeconds: number; endSeconds: number } | null,
  ): Promise<CoursePreview | null> {
    const response = await apiService.put<{ preview: CoursePreview | null }>(
      `/courses/${courseId}/preview`,
      { preview },
    );
    return response.data?.preview ?? null;
  }

  // Reemplazar archivo de video - PATCH /api/courses/:courseId/sections/:sectionId/videos/:videoId/upload
  async replaceCourseVideo({
    courseId,
    sectionId,
    videoId,
    file,
  }: ReplaceCourseVideoRequest): Promise<Video> {
    const formData = new FormData();
    formData.append("video", file);

    const response = await apiService.patch<VideoUploadResponse>(
      `/courses/${courseId}/sections/${sectionId}/videos/${videoId}/upload`,
      formData,
    );

    if (!response.data?.video) {
      throw new Error(response.message || "Error al reemplazar video");
    }

    return response.data.video;
  }

  // Actualizar miniatura de video - PATCH /api/courses/:courseId/sections/:sectionId/videos/:videoId/thumbnail
  async updateVideoThumbnail({
    courseId,
    sectionId,
    videoId,
    thumbnail,
  }: UpdateVideoThumbnailRequest): Promise<Video> {
    const formData = new FormData();
    formData.append("thumbnail", thumbnail);

    const response = await apiService.patch<VideoUploadResponse>(
      `/courses/${courseId}/sections/${sectionId}/videos/${videoId}/thumbnail`,
      formData,
    );

    if (!response.data?.video) {
      throw new Error(response.message || "Error al actualizar miniatura");
    }

    return response.data.video;
  }

  // Subir recurso a una sección - POST /api/courses/:courseId/sections/:sectionId/resources/upload
  async uploadCourseResource({
    courseId,
    sectionId,
    file,
    title,
    description,
    type,
    order,
  }: UploadCourseResourceRequest): Promise<CourseResource> {
    const formData = new FormData();
    formData.append("resource", file);
    formData.append("title", title);
    formData.append("type", type);

    if (description) {
      formData.append("description", description);
    }

    if (order !== undefined) {
      formData.append("order", String(order));
    }

    const response = await apiService.post<ResourceUploadResponse>(
      `/courses/${courseId}/sections/${sectionId}/resources/upload`,
      formData,
    );

    if (!response.data?.resource) {
      throw new Error(response.message || "Error al subir recurso");
    }

    return this.mapResource(
      response.data.resource as unknown as Record<string, unknown>,
    );
  }

  // Obtener cursos del maestro con estadísticas - GET /api/courses/teacher
  async getTeacherCoursesWithStats(): Promise<{
    courses: TeacherCourse[];
    summary: TeacherCoursesSummary;
  }> {
    const response = await apiService.get<{
      courses: TeacherCourse[];
      summary: TeacherCoursesSummary;
    }>("/courses/teacher");
    return {
      courses: response.data?.courses || [],
      summary: response.data?.summary || {},
    };
  }
}

export const courseService = new CourseService();

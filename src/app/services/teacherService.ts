import { apiService } from "./api";

export interface Teacher {
  _id: string;
  userId: string;
  name: string;
  title: string;
  bio: string;
  expertise: string[];
  experience: string;
  education: string[];
  photo?: string;
  contact: {
    whatsapp: string;
    email: string;
    instagram: string;
    facebook: string;
  };
  achievements: string[];
}

export interface TeacherStats {
  totalStudents: number;
  totalCourses: number;
  averageRating: number;
  totalRevenue: number;
  completedCourses: number;
}

export interface UpdateTeacherRequest {
  name?: string;
  title?: string;
  bio?: string;
  expertise?: string[];
  experience?: string;
  education?: string[];
  photo?: string;
  contact?: {
    whatsapp?: string;
    email?: string;
    instagram?: string;
    facebook?: string;
  };
  achievements?: string[];
}

class TeacherService {
  // Obtener información del maestro (público) - GET /api/teachers
  async getTeacher(): Promise<Teacher> {
    const response = await apiService.get<{ teacher: Teacher }>("/teachers");
    if (!response.data?.teacher) {
      throw new Error("No se pudo obtener la información del maestro");
    }
    return response.data.teacher;
  }

  // Obtener perfil del maestro (solo maestros) - GET /api/teachers/me
  async getTeacherProfile(): Promise<Teacher> {
    const response = await apiService.get<{ teacher: Teacher }>("/teachers/me");
    if (!response.data) {
      throw new Error("No se pudo obtener el perfil del maestro");
    }
    return response.data.teacher;
  }

  // Actualizar perfil del maestro (solo maestros) - PUT /api/teachers/me
  async updateTeacher(data: UpdateTeacherRequest): Promise<Teacher> {
    const response = await apiService.put<{ teacher: Teacher }>(
      "/teachers/me",
      data,
    );
    if (!response.data?.teacher) {
      throw new Error("No se pudo actualizar el perfil del maestro");
    }
    return response.data.teacher;
  }

  // Subir la foto de perfil del maestro - POST /api/teachers/me/photo
  async uploadPhoto(photo: File): Promise<Teacher> {
    const formData = new FormData();
    formData.append("photo", photo);
    const response = await apiService.post<{ teacher: Teacher }>(
      "/teachers/me/photo",
      formData,
    );
    if (!response.data?.teacher) {
      throw new Error(response.message || "No se pudo subir la foto");
    }
    return response.data.teacher;
  }

  // Obtener estadísticas del maestro autenticado - GET /api/teachers/stats
  async getTeacherStats(): Promise<TeacherStats> {
    const response = await apiService.get<TeacherStats>("/teachers/stats");
    if (!response.data) {
      throw new Error("No se pudieron obtener las estadísticas del maestro");
    }
    return response.data;
  }
}

export const teacherService = new TeacherService();

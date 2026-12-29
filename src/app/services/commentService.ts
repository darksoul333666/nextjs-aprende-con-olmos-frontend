import { apiService } from "./api";

export type CommentAuthorRole = "estudiante" | "maestro" | "admin";

export interface LessonComment {
  _id: string;
  parentId: string | null;
  body: string;
  isDeleted: boolean;
  authorRole: CommentAuthorRole;
  author: { name: string; role: CommentAuthorRole } | null;
  isMine: boolean;
  canDelete: boolean;
  createdAt: string;
}

export interface LessonCommentThread extends LessonComment {
  teacherReplied: boolean;
  replies: LessonComment[];
}

export interface TeacherInboxComment extends LessonComment {
  courseId: string;
  videoId: string;
  courseTitle: string;
  lessonTitle: string;
  replyCount: number;
  teacherReplied: boolean;
}

export interface TeacherInbox {
  comments: TeacherInboxComment[];
  unansweredTotal: number;
  courses: Array<{ _id: string; title: string }>;
  pagination: { page: number; limit: number; total: number; pages: number };
}

const requireData = <T>(response: { data?: T; message?: string }): T => {
  if (response.data === undefined) {
    throw new Error(response.message || "Respuesta inválida del servidor");
  }
  return response.data;
};

export const commentService = {
  async getLessonComments(
    courseId: string,
    videoId: string,
  ): Promise<LessonCommentThread[]> {
    const response = await apiService.get<LessonCommentThread[]>(
      `/comments/course/${courseId}/video/${videoId}`,
    );
    return requireData(response);
  },

  async createComment(
    courseId: string,
    videoId: string,
    body: string,
    parentId?: string,
  ): Promise<LessonComment> {
    const response = await apiService.post<LessonComment>(
      `/comments/course/${courseId}/video/${videoId}`,
      { body, ...(parentId ? { parentId } : {}) },
    );
    return requireData(response);
  },

  async deleteComment(commentId: string): Promise<void> {
    await apiService.delete(`/comments/${commentId}`);
  },

  async getTeacherInbox(params: {
    status?: "unanswered" | "all";
    courseId?: string;
    page?: number;
  }): Promise<TeacherInbox> {
    const response = await apiService.get<TeacherInbox>("/comments/teacher", {
      status: params.status,
      courseId: params.courseId || undefined,
      page: params.page,
    });
    return requireData(response);
  },
};

import { apiService } from "./api";

export interface CourseDeletionCheck {
  canDelete: boolean;
  reason: string | null;
  enrolledStudents: number;
  pendingCheckouts: number;
  willDelete: {
    sections: number;
    videos: number;
    resources: number;
    evaluations: number;
    promotions: number;
    giftCards: number;
    comments: number;
    studentProgress: number;
  };
}

export type CourseDeletionScope = "teacher" | "admin";

const basePath = (scope: CourseDeletionScope, courseId: string) =>
  scope === "admin" ? `/admin/courses/${courseId}` : `/courses/${courseId}`;

export const courseDeletionService = {
  async check(scope: CourseDeletionScope, courseId: string): Promise<CourseDeletionCheck> {
    const response = await apiService.get<CourseDeletionCheck>(
      `${basePath(scope, courseId)}/deletion-check`,
    );
    if (!response.data) {
      throw new Error(response.message || "No se pudo revisar el curso");
    }
    return response.data;
  },

  /** Devuelve si también se borraron los archivos (videos y recursos). */
  async remove(scope: CourseDeletionScope, courseId: string): Promise<{ filesDeleted: boolean }> {
    const response = await apiService.delete<{ filesDeleted: boolean }>(
      basePath(scope, courseId),
    );
    return response.data || { filesDeleted: true };
  },
};

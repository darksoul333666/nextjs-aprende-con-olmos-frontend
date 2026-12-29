import { apiService } from "./api";

export type UserRole = "estudiante" | "maestro" | "admin";

export interface AdminUser {
  _id: string;
  name: string | null;
  email: string;
  role: UserRole;
  isActive: boolean;
  authProvider: "credentials" | "google";
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUserList {
  users: AdminUser[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface AdminUserFilters {
  search?: string;
  role?: UserRole;
  status?: "active" | "inactive";
  page?: number;
  limit?: number;
}

export interface AdminCreateUserInput {
  email: string;
  name: string;
  password: string;
  role: UserRole;
}

export interface AdminUpdateUserInput {
  name?: string;
  role?: UserRole;
  isActive?: boolean;
  password?: string;
}

export interface AdminCourse {
  _id: string;
  title: string;
  instructorName: string;
  price: number;
  status: "draft" | "published";
  isVisible: boolean;
  moderationStatus: "approved" | "rejected";
  moderationReason: string | null;
  moderatedAt: string | null;
  createdAt: string;
  students: number;
  revenue: number;
}

export interface AdminReport {
  range: { from: string; to: string; granularity: "day" | "month" };
  sales: {
    purchases: number;
    paidPurchases: number;
    freePurchases: number;
    revenue: number;
    series: Array<{ period: string; purchases: number; revenue: number }>;
    allTime: { purchases: number; revenue: number };
  };
  users: {
    total: number;
    inactive: number;
    byRole: Record<UserRole, number>;
    newInRange: number;
    activeLast30Days: number;
    studentsWithCourseActivity: number;
  };
  topCourses: Array<{
    courseId: string;
    title: string;
    instructorName: string | null;
    purchases: number;
    revenue: number;
  }>;
}

const requireData = <T>(response: { data?: T; message?: string }): T => {
  if (response.data === undefined) {
    throw new Error(response.message || "Respuesta inválida del servidor");
  }
  return response.data;
};

export const adminService = {
  async getReports(from?: string, to?: string): Promise<AdminReport> {
    const response = await apiService.get<AdminReport>("/admin/reports", {
      from,
      to,
    });
    return requireData(response);
  },

  async listUsers(filters: AdminUserFilters = {}): Promise<AdminUserList> {
    const response = await apiService.get<AdminUserList>(
      "/admin/users",
      filters as Record<string, unknown>,
    );
    return requireData(response);
  },

  async createUser(input: AdminCreateUserInput): Promise<AdminUser> {
    const response = await apiService.post<AdminUser>("/admin/users", input);
    return requireData(response);
  },

  async updateUser(
    userId: string,
    input: AdminUpdateUserInput,
  ): Promise<AdminUser> {
    const response = await apiService.put<AdminUser>(
      `/admin/users/${userId}`,
      input,
    );
    return requireData(response);
  },

  async deleteUser(userId: string): Promise<void> {
    await apiService.delete(`/admin/users/${userId}`);
  },

  async listCourses(search?: string): Promise<AdminCourse[]> {
    const response = await apiService.get<AdminCourse[]>("/admin/courses", {
      search: search || undefined,
    });
    return requireData(response);
  },

  async rejectCourse(courseId: string, reason: string): Promise<void> {
    await apiService.patch(`/admin/courses/${courseId}/moderation`, {
      action: "reject",
      reason,
    });
  },

  async restoreCourse(courseId: string): Promise<void> {
    await apiService.patch(`/admin/courses/${courseId}/moderation`, {
      action: "approve",
    });
  },

  async updateCoursePrice(courseId: string, price: number): Promise<void> {
    await apiService.patch(`/admin/courses/${courseId}/price`, { price });
  },
};

export const formatMoney = (amount: number) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: process.env.NEXT_PUBLIC_CURRENCY?.toUpperCase() || "USD",
  }).format(amount || 0);

export const roleLabels: Record<UserRole, string> = {
  estudiante: "Estudiante",
  maestro: "Maestro",
  admin: "Administrador",
};

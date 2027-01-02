import { apiService } from "./api";

export type NotificationType =
  | "purchase_completed"
  | "new_student"
  | "comment_new"
  | "comment_reply"
  | "ticket_new"
  | "ticket_message"
  | "ticket_status"
  | "course_moderation"
  | "course_deleted"
  | "certificate_issued"
  | "live_session_scheduled"
  | "live_session_updated"
  | "live_session_cancelled"
  | "live_session_reminder"
  | "chat_message";

export interface AppNotification {
  _id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationList {
  notifications: AppNotification[];
  unreadCount: number;
  pagination: { page: number; limit: number; total: number; pages: number };
}

// Avisa a la campana y a la página de notificaciones cuando cambia el conteo
export const NOTIFICATIONS_CHANGED_EVENT = "notifications:changed";

const emitChanged = (unreadCount: number) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(NOTIFICATIONS_CHANGED_EVENT, { detail: { unreadCount } }),
    );
  }
};

const requireData = <T>(response: { data?: T; message?: string }): T => {
  if (response.data === undefined) {
    throw new Error(response.message || "Respuesta inválida del servidor");
  }
  return response.data;
};

export const notificationService = {
  async list(params: {
    page?: number;
    limit?: number;
    unread?: boolean;
  } = {}): Promise<NotificationList> {
    const response = await apiService.get<NotificationList>("/notifications", {
      page: params.page,
      limit: params.limit,
      unread: params.unread ? "true" : undefined,
    });
    return requireData(response);
  },

  async getUnreadCount(): Promise<number> {
    const response = await apiService.get<{ unreadCount: number }>(
      "/notifications/unread-count",
    );
    return requireData(response).unreadCount;
  },

  async markRead(notificationId: string): Promise<number> {
    const response = await apiService.patch<{ unreadCount: number }>(
      `/notifications/${notificationId}/read`,
    );
    const { unreadCount } = requireData(response);
    emitChanged(unreadCount);
    return unreadCount;
  },

  async markAllRead(): Promise<void> {
    await apiService.patch("/notifications/read-all");
    emitChanged(0);
  },
};

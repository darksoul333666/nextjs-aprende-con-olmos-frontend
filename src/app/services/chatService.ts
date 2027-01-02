import { apiService } from "./api";

export interface ChatContact {
  userId: string;
  name: string;
  avatar?: string | null;
  role: "maestro" | "estudiante";
  courses: string[];
}

export interface ChatLastMessage {
  text: string;
  senderId: string;
  createdAt: number;
}

export interface ChatConversation {
  id: string;
  studentId: string;
  teacherId: string;
  studentName: string;
  teacherName: string;
  studentAvatar?: string | null;
  teacherAvatar?: string | null;
  createdAt: number;
  updatedAt: number;
  lastMessage?: ChatLastMessage;
  readAt?: Record<string, number>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: number;
}

export const isConversationUnread = (conversation: ChatConversation, uid: string) =>
  !!conversation.lastMessage &&
  conversation.lastMessage.senderId !== uid &&
  conversation.lastMessage.createdAt > (conversation.readAt?.[uid] || 0);

class ChatService {
  async getToken(): Promise<string> {
    const response = await apiService.post<{ token: string }>("/chat/token");
    if (!response.data?.token) throw new Error("No se pudo conectar la mensajería");
    return response.data.token;
  }

  async getContacts(): Promise<ChatContact[]> {
    const response = await apiService.get<{ contacts: ChatContact[] }>("/chat/contacts");
    return response.data?.contacts || [];
  }

  // Con userId (desde la lista de contactos) o courseId (el alumno le escribe al maestro del curso)
  async startConversation(target: { userId?: string; courseId?: string }): Promise<string> {
    const response = await apiService.post<{ conversationId: string }>("/chat/conversations", target);
    if (!response.data?.conversationId) throw new Error("No se pudo iniciar la conversación");
    return response.data.conversationId;
  }

  // Marca como leídos los avisos de la campana de esta conversación
  async markNotificationsRead(conversationId: string): Promise<void> {
    await apiService.post(`/chat/conversations/${conversationId}/read`);
  }

  // Avisa en la campana al otro (el servidor evita repetir avisos)
  async notify(conversationId: string): Promise<void> {
    await apiService.post(`/chat/conversations/${conversationId}/notify`);
  }
}

export const chatService = new ChatService();

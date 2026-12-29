import { apiService } from "./api";

export type LiveSessionPlatform = "zoom" | "meet" | "teams" | "other";
export type LiveSessionState = "upcoming" | "live" | "ended" | "cancelled";

export interface LiveSession {
  _id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  description: string;
  meetingUrl: string | null;
  platform: LiveSessionPlatform;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: "scheduled" | "cancelled";
  state: LiveSessionState;
  canJoin: boolean;
}

export interface TeacherLiveCourse {
  _id: string;
  title: string;
  status: string;
  students: number;
}

export interface LiveSessionInput {
  title: string;
  description: string;
  meetingUrl: string;
  startsAt: string;
  durationMinutes: number;
}

export const platformLabels: Record<LiveSessionPlatform, string> = {
  zoom: "Zoom",
  meet: "Google Meet",
  teams: "Microsoft Teams",
  other: "Videollamada",
};

export const formatSessionDate = (value: string) =>
  new Date(value).toLocaleString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

const requireData = <T>(response: { data?: T; message?: string }): T => {
  if (!response.data) {
    throw new Error(response.message || "Respuesta inválida del servidor");
  }
  return response.data;
};

export const liveSessionService = {
  async getMine(): Promise<{ sessions: LiveSession[]; courses?: TeacherLiveCourse[] }> {
    return requireData(
      await apiService.get<{ sessions: LiveSession[]; courses?: TeacherLiveCourse[] }>(
        "/live-sessions/mine",
      ),
    );
  },

  async create(courseId: string, input: LiveSessionInput): Promise<string> {
    const response = await apiService.post("/live-sessions", { courseId, ...input });
    return response.message || "Clase programada";
  },

  async update(sessionId: string, input: LiveSessionInput): Promise<string> {
    const response = await apiService.patch(`/live-sessions/${sessionId}`, input);
    return response.message || "Clase actualizada";
  },

  async cancel(sessionId: string): Promise<string> {
    const response = await apiService.post(`/live-sessions/${sessionId}/cancel`);
    return response.message || "Clase cancelada";
  },
};

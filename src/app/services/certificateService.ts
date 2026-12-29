import { apiService } from "./api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3200/api";

export interface Certificate {
  _id: string;
  courseId: string;
  code: string;
  studentName: string | null;
  courseTitle: string;
  instructorName?: string;
  completedAt: string;
  verifyUrl: string;
  needsName: boolean;
}

export interface CertificateVerification {
  code: string;
  studentName: string;
  courseTitle: string;
  instructorName?: string;
  completedAt: string;
}

/** Se lanza cuando el alumno debe indicar su nombre antes de descargar. */
export class CertificateNameRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CertificateNameRequiredError";
  }
}

export const certificateService = {
  async getMyCertificates(): Promise<Certificate[]> {
    const response = await apiService.get<Certificate[]>("/certificates");
    return response.data ?? [];
  },

  async setName(courseId: string, name: string): Promise<Certificate> {
    const response = await apiService.put<Certificate>(
      `/certificates/${courseId}/name`,
      { name },
    );
    if (!response.data) {
      throw new Error(response.message || "No se pudo registrar el nombre");
    }
    return response.data;
  },

  async download(courseId: string): Promise<void> {
    const response = await fetch(
      `${API_BASE_URL}/certificates/${courseId}/download`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      },
    );

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      if (response.status === 409 && body.code === "NAME_REQUIRED") {
        throw new CertificateNameRequiredError(body.message);
      }
      throw new Error(body.message || "No se pudo descargar el certificado");
    }

    const contentDisposition = response.headers.get("Content-Disposition");
    const filename =
      contentDisposition?.match(/filename="(.+)"/)?.[1] ?? "certificado.pdf";

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },

  async verify(code: string): Promise<CertificateVerification> {
    const response = await apiService.get<CertificateVerification>(
      `/certificates/verify/${encodeURIComponent(code)}`,
    );
    if (!response.data) {
      throw new Error(response.message || "Certificado no encontrado");
    }
    return response.data;
  },
};

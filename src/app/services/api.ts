const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3200/api";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

class ApiService {
  private getAuthHeaders(includeContentType = true): HeadersInit {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return {
      ...(includeContentType && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  }

  // Si el backend ya no reconoce la sesión guardada (cuenta borrada o desactivada,
  // token vencido), se cierra y se manda al login en vez de dejar la app a medias.
  private handleExpiredSession(response: Response) {
    if (response.status !== 401 || typeof window === "undefined") return;
    if (!localStorage.getItem("token")) return;
    // Los 401 de /auth (contraseña incorrecta, etc.) no son una sesión vencida
    if (new URL(response.url).pathname.includes("/auth/")) return;

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    if (window.location.pathname !== "/login") {
      const back = window.location.pathname + window.location.search;
      window.location.href = `/login?redirect=${encodeURIComponent(back)}`;
    }
  }

  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    this.handleExpiredSession(response);
    const text = await response.text();
    const data = text
      ? (JSON.parse(text) as ApiResponse<T>)
      : ({ success: response.ok } as ApiResponse<T>);

    if (!response.ok) {
      const error = new Error(
        data.message || data.error || "Error en la petición",
      ) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }

    return data;
  }

  private isFormData(data: unknown): data is FormData {
    return typeof FormData !== "undefined" && data instanceof FormData;
  }

  private getBody(data?: unknown): BodyInit | undefined {
    if (!data) {
      return undefined;
    }

    if (this.isFormData(data)) {
      return data;
    }

    return JSON.stringify(data);
  }

  async get<T>(
    endpoint: string,
    params?: Record<string, unknown>,
  ): Promise<ApiResponse<T>> {
    const url = new URL(`${API_BASE_URL}${endpoint}`);

    if (params) {
      Object.keys(params).forEach((key) => {
        if (params[key] !== undefined && params[key] !== null) {
          url.searchParams.append(key, params[key].toString());
        }
      });
    }

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: this.getAuthHeaders(),
      });

      return this.handleResponse<T>(response);
    } catch (error) {
      throw error;
    }
  }

  async post<T>(endpoint: string, data?: unknown): Promise<ApiResponse<T>> {
    const isFormData = this.isFormData(data);
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: this.getAuthHeaders(!isFormData),
      body: this.getBody(data),
    });

    return this.handleResponse<T>(response);
  }

  async put<T>(endpoint: string, data?: unknown): Promise<ApiResponse<T>> {
    const isFormData = this.isFormData(data);
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "PUT",
      headers: this.getAuthHeaders(!isFormData),
      body: this.getBody(data),
    });

    return this.handleResponse<T>(response);
  }

  async patch<T>(endpoint: string, data?: unknown): Promise<ApiResponse<T>> {
    const isFormData = this.isFormData(data);
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "PATCH",
      headers: this.getAuthHeaders(!isFormData),
      body: this.getBody(data),
    });

    return this.handleResponse<T>(response);
  }

  // Subida con porcentaje de avance (fetch no reporta el progreso del envío)
  uploadWithProgress<T>(
    method: "POST" | "PATCH",
    endpoint: string,
    data: FormData,
    onProgress: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<ApiResponse<T>> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, `${API_BASE_URL}${endpoint}`);
      const token = localStorage.getItem("token");
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        const response = new Response(xhr.responseText || null, {
          status: xhr.status,
        });
        Object.defineProperty(response, "url", {
          value: `${API_BASE_URL}${endpoint}`,
        });
        this.handleResponse<T>(response).then(resolve, reject);
      };
      xhr.onerror = () => reject(new Error("Se perdió la conexión al subir el archivo"));
      xhr.onabort = () => reject(new DOMException("Subida cancelada", "AbortError"));
      signal?.addEventListener("abort", () => xhr.abort());
      xhr.send(data);
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "DELETE",
      headers: this.getAuthHeaders(),
    });

    return this.handleResponse<T>(response);
  }
}

export const apiService = new ApiService();

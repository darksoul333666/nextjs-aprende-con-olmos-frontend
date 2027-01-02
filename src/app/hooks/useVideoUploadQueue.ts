"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Upload } from "tus-js-client";
import { courseService, StreamTusUpload } from "../services/courseService";

// Cuántos videos se suben al mismo tiempo; el resto espera su turno
const MAX_PARALLEL_UPLOADS = 2;
// Trozos de 50 MB: si se cae el internet, se reanuda desde el último trozo
const TUS_CHUNK_SIZE = 50 * 1024 * 1024;

export type VideoUploadStatus =
  | "waiting"
  | "uploading"
  | "finishing"
  | "done"
  | "error"
  | "canceled";

export interface VideoUploadJob {
  id: string;
  fileName: string;
  title: string;
  sectionId: string;
  // Video del curso al que pertenece (se conoce en cuanto se crea el registro)
  videoId?: string;
  isReplacement: boolean;
  progress: number;
  status: VideoUploadStatus;
  error?: string;
}

export interface VideoUploadRequest {
  file: File;
  sectionId: string;
  title: string;
  description?: string;
  duration?: number;
  order?: number;
  thumbnail?: File;
  // Reemplazar el archivo de un video que ya existe
  videoId?: string;
}

interface JobRuntime {
  request: VideoUploadRequest;
  upload?: StreamTusUpload;
  tus?: Upload;
  abort?: AbortController;
  // tus.abort() no termina la promesa de la subida; esto la termina al cancelar
  rejectUpload?: (error: Error) => void;
  // El registro del video ya existe en el curso (subida nueva)
  createdVideoId?: string;
}

interface Options {
  courseId: string;
  // Se creó un video nuevo o terminó una subida: hay que refrescar la lista
  onCourseChanged: () => void;
}

const isActive = (status: VideoUploadStatus) =>
  status === "waiting" || status === "uploading" || status === "finishing";

const errorMessage = (error: unknown) =>
  error instanceof Error && error.message ? error.message : "Error al subir el video";

export function useVideoUploadQueue({ courseId, onCourseChanged }: Options) {
  const [jobs, setJobs] = useState<VideoUploadJob[]>([]);
  const runtimes = useRef(new Map<string, JobRuntime>());
  const running = useRef(new Set<string>());
  const onChangedRef = useRef(onCourseChanged);
  onChangedRef.current = onCourseChanged;

  const patchJob = useCallback((id: string, patch: Partial<VideoUploadJob>) => {
    setJobs((current) =>
      current.map((job) => (job.id === id ? { ...job, ...patch } : job)),
    );
  }, []);

  const uploadToBunny = useCallback(
    (id: string, runtime: JobRuntime, upload: StreamTusUpload) =>
      new Promise<void>((resolve, reject) => {
        const { file, title } = runtime.request;
        const tus = new Upload(file, {
          endpoint: upload.endpoint,
          chunkSize: TUS_CHUNK_SIZE,
          retryDelays: [0, 3000, 10000, 30000, 60000],
          headers: {
            AuthorizationSignature: upload.signature,
            AuthorizationExpire: String(upload.expire),
            VideoId: upload.videoId,
            LibraryId: upload.libraryId,
          },
          metadata: { filetype: file.type, title },
          // Cada video de Bunny tiene su propia subida; no mezclar con otras del mismo archivo
          fingerprint: async () => `bunny-${upload.videoId}-${file.name}-${file.size}`,
          removeFingerprintOnSuccess: true,
          onProgress: (sent, total) => {
            patchJob(id, { progress: total ? Math.floor((sent / total) * 100) : 0 });
          },
          onSuccess: () => resolve(),
          onError: (error) => reject(error),
        });
        runtime.tus = tus;
        runtime.rejectUpload = reject;
        tus
          .findPreviousUploads()
          .then((previous) => {
            if (previous.length) tus.resumeFromPreviousUpload(previous[0]);
            tus.start();
          })
          .catch(reject);
      }),
    [patchJob],
  );

  const runJob = useCallback(
    async (id: string) => {
      const runtime = runtimes.current.get(id);
      if (!runtime) return;
      const { request } = runtime;
      const isCanceled = () => !runtimes.current.has(id);
      running.current.add(id);
      patchJob(id, { status: "uploading", error: undefined });

      try {
        let upload = runtime.upload;
        // La firma dura 24 h; si ya venció, se pide otra
        const expired = upload && upload.expire * 1000 < Date.now() + 60_000;
        if (!upload || expired) {
          const prepared = await courseService.prepareVideoUpload({
            courseId,
            sectionId: request.sectionId,
            title: request.title,
            description: request.description,
            duration: request.duration,
            order: request.order,
            videoId: request.videoId || runtime.createdVideoId,
          });

          if (prepared.mode === "legacy") {
            runtime.abort = new AbortController();
            await courseService.uploadVideoThroughServer(
              { courseId, ...request },
              (progress) => patchJob(id, { progress }),
              runtime.abort.signal,
            );
            patchJob(id, { status: "done", progress: 100 });
            onChangedRef.current();
            return;
          }

          upload = prepared.upload;
          runtime.upload = upload;
          if (!request.videoId && !runtime.createdVideoId) {
            runtime.createdVideoId = prepared.video._id;
            // Se canceló mientras se preparaba: no dejar el video a medias en el curso
            if (isCanceled()) {
              await courseService
                .deleteCourseVideo(courseId, request.sectionId, prepared.video._id)
                .catch(() => undefined);
              onChangedRef.current();
              return;
            }
            patchJob(id, { videoId: prepared.video._id });
            // La miniatura se puede subir mientras el video sigue subiendo
            if (request.thumbnail && prepared.video._id) {
              courseService
                .updateVideoThumbnail({
                  courseId,
                  sectionId: request.sectionId,
                  videoId: prepared.video._id,
                  thumbnail: request.thumbnail,
                })
                .catch(() => undefined)
                .finally(() => onChangedRef.current());
            }
            onChangedRef.current();
          }
        }

        if (isCanceled()) return;
        await uploadToBunny(id, runtime, upload);
        patchJob(id, { status: "finishing", progress: 100 });
        const videoId = request.videoId || runtime.createdVideoId;
        if (videoId) {
          await courseService.completeVideoUpload(
            courseId,
            request.sectionId,
            videoId,
            upload.videoId,
          );
        }
        patchJob(id, { status: "done" });
        onChangedRef.current();
      } catch (error) {
        const canceled =
          runtimes.current.get(id) === undefined ||
          (error instanceof DOMException && error.name === "AbortError");
        if (!canceled) patchJob(id, { status: "error", error: errorMessage(error) });
      } finally {
        running.current.delete(id);
      }
    },
    [courseId, patchJob, uploadToBunny],
  );

  // Arranca los que esperan mientras haya lugar
  useEffect(() => {
    const free = MAX_PARALLEL_UPLOADS - running.current.size;
    if (free <= 0) return;
    jobs
      .filter((job) => job.status === "waiting" && !running.current.has(job.id))
      .slice(0, free)
      .forEach((job) => {
        void runJob(job.id);
      });
  }, [jobs, runJob]);

  // Avisar antes de cerrar o recargar la pestaña con subidas en curso
  const hasActiveUploads = jobs.some((job) => isActive(job.status));
  useEffect(() => {
    if (!hasActiveUploads) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasActiveUploads]);

  const enqueue = useCallback((requests: VideoUploadRequest[]) => {
    const created = requests.map((request) => {
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      runtimes.current.set(id, { request });
      return {
        id,
        fileName: request.file.name,
        title: request.title,
        sectionId: request.sectionId,
        videoId: request.videoId,
        isReplacement: !!request.videoId,
        progress: 0,
        status: "waiting" as const,
      };
    });
    setJobs((current) => [...current, ...created]);
  }, []);

  const cancel = useCallback(
    async (id: string) => {
      const runtime = runtimes.current.get(id);
      runtimes.current.delete(id);
      patchJob(id, { status: "canceled" });
      if (!runtime) return;
      runtime.abort?.abort();
      await runtime.tus?.abort().catch(() => undefined);
      runtime.rejectUpload?.(new DOMException("Subida cancelada", "AbortError"));
      // Un video nuevo que no se terminó de subir se quita del curso
      if (runtime.createdVideoId) {
        await courseService
          .deleteCourseVideo(courseId, runtime.request.sectionId, runtime.createdVideoId)
          .catch(() => undefined);
        onChangedRef.current();
      }
    },
    [courseId, patchJob],
  );

  const retry = useCallback(
    (id: string) => {
      if (runtimes.current.has(id)) patchJob(id, { status: "waiting", error: undefined });
    },
    [patchJob],
  );

  const clearFinished = useCallback(() => {
    setJobs((current) => {
      const kept = current.filter((job) => isActive(job.status) || job.status === "error");
      current
        .filter((job) => !kept.includes(job))
        .forEach((job) => runtimes.current.delete(job.id));
      return kept;
    });
  }, []);

  return { jobs, enqueue, cancel, retry, clearFinished, hasActiveUploads };
}

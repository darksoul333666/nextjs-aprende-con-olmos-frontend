"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Container,
  CircularProgress,
  Paper,
  Typography,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { Edit, ShoppingCart, Payment, Lock, Replay, School, ChatBubbleOutline } from "@mui/icons-material";
import { useChat } from "../../contexts/ChatContext";
import { chatService } from "../../services/chatService";
import { CoursePlayer } from "../../components/CoursePlayer/CoursePlayer";
import { courseService, Course } from "../../services/courseService";
import { CourseProgress, progressService } from "../../services/progressService";
import { useAuth } from "../../contexts/AuthContext";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "../../components/Navigation/Navbar";
import { StripePayment } from "../../components/StripePayment/StripePayment";
import { useCart } from "../../contexts/CartContext";
import { getCoursePriceDisplay } from "../../utils/pricing";
import { CURRENCY_CODE } from "../../utils/currency";

export default function CoursePage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseId = params.id as string;
  const { isAuthenticated, user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [initialVideoId, setInitialVideoId] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const [previewEnded, setPreviewEnded] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const { addToCart, isInCart } = useCart();
  const chat = useChat();
  const [startingChat, setStartingChat] = useState(false);

  const handleMessageTeacher = async () => {
    setStartingChat(true);
    try {
      const conversationId = await chatService.startConversation({ courseId });
      router.push(`/mensajes?c=${conversationId}`);
    } catch {
      setStartingChat(false);
    }
  };

  // Detectar si está en modo preview
  const isPreviewMode = searchParams.get("preview") === "true";
  // Enlace directo a una lección (p. ej. desde el correo de aviso de un comentario)
  const requestedVideoId = searchParams.get("video") || undefined;

  const getEntityId = useCallback((value: unknown) => {
    if (!value) {
      return "";
    }

    if (typeof value === "string") {
      return value;
    }

    if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      return String(record._id || record.id || "");
    }

    return String(value);
  }, []);

  const applyProgressToCourse = useCallback(
    (courseData: Course, progress: CourseProgress): Course => {
      const completedVideoIds = new Set(
        (progress.completedVideos || []).map((videoId) => getEntityId(videoId)),
      );
      const videoProgressById = new Map(
        (progress.videoProgress || []).map((item) => [
          getEntityId(item.videoId),
          item,
        ]),
      );
      const completedEvaluationIds = new Set(
        (progress.completedEvaluations || []).map((evaluationId) =>
          getEntityId(evaluationId),
        ),
      );
      const passedEvaluationIds = new Set(
        (progress.evaluationAttempts || [])
          .filter((attempt) => attempt.passed)
          .map((attempt) => getEntityId(attempt.evaluationId)),
      );

      return {
        ...courseData,
        sections: courseData.sections.map((section) => ({
          ...section,
          videos: section.videos.map((video) => {
            const persistedProgress = videoProgressById.get(video._id);
            const isCompleted =
              video.isCompleted ||
              completedVideoIds.has(video._id) ||
              persistedProgress?.completed ||
              persistedProgress?.progress === 1;

            return {
              ...video,
              isCompleted,
              progress: persistedProgress?.progress ?? video.progress ?? 0,
            };
          }),
        })),
        evaluations: courseData.evaluations?.map((evaluation) => ({
          ...evaluation,
          isCompleted:
            evaluation.isCompleted ||
            completedEvaluationIds.has(evaluation._id) ||
            passedEvaluationIds.has(evaluation._id),
        })),
      };
    },
    [getEntityId],
  );

  const getResumeVideoId = useCallback(
    (courseData: Course, progress?: CourseProgress): string | undefined => {
      const videos = courseData.sections.flatMap(
        (section) => section.videos || [],
      );
      if (!videos.length) {
        return undefined;
      }

      const existingVideoIds = new Set(videos.map((video) => video._id));
      const backendVideoId =
        getEntityId(progress?.currentVideoId) ||
        getEntityId(progress?.lastVideoId);

      if (backendVideoId && existingVideoIds.has(backendVideoId)) {
        return backendVideoId;
      }

      const latestProgressVideo = [...(progress?.videoProgress || [])]
        .filter((item) => existingVideoIds.has(getEntityId(item.videoId)))
        .sort((a, b) => {
          const aDate = a.lastWatchedAt
            ? new Date(a.lastWatchedAt).getTime()
            : 0;
          const bDate = b.lastWatchedAt
            ? new Date(b.lastWatchedAt).getTime()
            : 0;
          return bDate - aDate;
        })[0];

      if (latestProgressVideo) {
        return getEntityId(latestProgressVideo.videoId);
      }

      return videos.find((video) => !video.isCompleted)?._id || videos[0]._id;
    },
    [getEntityId],
  );

  // Handle SSR - only render after mount
  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const fetchCourse = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const courseData = await courseService.getCourse(courseId);
        if (!courseData) {
          setCourse(null);
          setInitialVideoId(undefined);
          return;
        }

        if (isAuthenticated && !isPreviewMode) {
          try {
            const progress = await progressService.getCourseProgress(courseId);
            const courseWithProgress = applyProgressToCourse(courseData, progress);
            setInitialVideoId(
              requestedVideoId || getResumeVideoId(courseWithProgress, progress),
            );
            setCourse(courseWithProgress);
            return;
          } catch {}
        }

        setInitialVideoId(requestedVideoId || getResumeVideoId(courseData));
        setCourse(courseData);
      } catch {
        setError("No se pudo cargar el curso");
      } finally {
        setIsLoading(false);
      }
    };

    if (courseId) {
      fetchCourse();
    }
  }, [
    applyProgressToCourse,
    courseId,
    getResumeVideoId,
    isAuthenticated,
    isPreviewMode,
    requestedVideoId,
  ]);

  // Visitantes y alumnos que aún no compran ven la barra de compra
  const canBuy =
    !!course &&
    !course.isPurchased &&
    !isPreviewMode &&
    (!user || user.role === "estudiante");
  const priceDisplay = course ? getCoursePriceDisplay(course, user) : null;

  const handleBuyNow = () => {
    setPreviewEnded(false);
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(`/course/${courseId}`)}`);
      return;
    }
    setPaymentOpen(true);
  };

  const handleAddToCart = async () => {
    try {
      await addToCart(courseId);
      setCartMessage("Curso agregado al carrito.");
    } catch {
      setCartMessage("No se pudo agregar al carrito. Intenta de nuevo.");
    }
  };

  const handleVideoComplete = async (videoId: string) => {
    // No guardar progreso en modo preview
    if (isPreviewMode || !isAuthenticated || !course) return;

    try {
      await progressService.markVideoCompleted(course._id, videoId);
      setCourse((prev) =>
        prev
          ? {
              ...prev,
              sections: prev.sections.map((section) => ({
                ...section,
                videos: section.videos.map((video) =>
                  video._id === videoId
                    ? { ...video, isCompleted: true, progress: 1 }
                    : video,
                ),
              })),
            }
          : prev,
      );
    } catch {}
  };

  const handleVideoProgress = async (videoId: string, progress: number) => {
    // No guardar progreso en modo preview
    if (isPreviewMode || !isAuthenticated || !course) return;

    try {
      await progressService.updateVideoProgress(course._id, videoId, progress);
    } catch {}
  };

  if (!isMounted || isLoading) {
    return (
      <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
        <Navbar />
        <Box
          sx={{
            minHeight: "calc(100vh - 64px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CircularProgress size={60} />
        </Box>
      </Box>
    );
  }

  if (error || !course) {
    return (
      <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
        <Navbar />
        <Container
          maxWidth={false}
          disableGutters
          sx={{
            height: "calc(100vh - 64px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Paper sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="h5" color="text.secondary" gutterBottom>
              {error || "Curso no encontrado"}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              El curso que buscas no existe o no tienes permisos para acceder a
              él.
            </Typography>
            {user?.role === "maestro" && (
              <Button
                variant="contained"
                startIcon={<Edit />}
                onClick={() => router.push(`/courses/edit/${courseId}`)}
                sx={{ mt: 2 }}
              >
                Editar Curso
              </Button>
            )}
          </Paper>
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar />
      <Container
        maxWidth={false}
        disableGutters
        sx={{
          minHeight: { xs: "auto", md: "calc(100vh - 64px)" },
          height: { md: "calc(100vh - 64px)" },
          position: "relative",
        }}
      >
        {user?.role === "maestro" && !isPreviewMode && (
          <Box
            sx={{
              position: { xs: "static", md: "absolute" },
              top: { md: 16 },
              right: { md: 16 },
              zIndex: 1000,
              p: { xs: 1, md: 0 },
              display: "flex",
              justifyContent: { xs: "flex-end", md: "flex-start" },
            }}
          >
            <Button
              variant="contained"
              size="small"
              startIcon={<Edit />}
              onClick={() => router.push(`/courses/edit/${courseId}`)}
              sx={{
                bgcolor: "secondary.main",
                "&:hover": { bgcolor: "secondary.dark" },
              }}
            >
              Editar Curso
            </Button>
          </Box>
        )}

        {chat.enabled && user?.role === "estudiante" && course.isPurchased && !isPreviewMode && (
          <Box
            sx={{
              position: { xs: "static", md: "absolute" },
              top: { md: 16 },
              right: { md: 16 },
              zIndex: 1000,
              p: { xs: 1, md: 0 },
              display: "flex",
              justifyContent: { xs: "flex-end", md: "flex-start" },
            }}
          >
            <Button
              variant="outlined"
              size="small"
              startIcon={<ChatBubbleOutline />}
              onClick={handleMessageTeacher}
              disabled={startingChat}
              sx={{ bgcolor: "background.paper" }}
            >
              Mensaje al maestro
            </Button>
          </Box>
        )}

        {canBuy && (
          <Paper
            square
            elevation={0}
            sx={{
              px: { xs: 2, md: 3 },
              py: 1.5,
              display: "flex",
              alignItems: "center",
              gap: 2,
              flexWrap: "wrap",
              borderBottom: 1,
              borderColor: "divider",
              bgcolor: "action.hover",
            }}
          >
            <Lock color="action" fontSize="small" />
            <Typography variant="body2" sx={{ flex: 1, minWidth: 200 }}>
              {cartMessage ||
                (course.preview?.url
                  ? "Estás viendo una vista previa gratis. Compra el curso para ver todos los videos, descargar los materiales y obtener tu certificado."
                  : "Compra el curso para ver los videos, descargar los materiales y obtener tu certificado.")}
            </Typography>
            <Typography variant="h6" color="primary" fontWeight="bold">
              {priceDisplay && priceDisplay.discountPercentage > 0 && (
                <Typography
                  component="span"
                  variant="body2"
                  color="text.secondary"
                  sx={{ textDecoration: "line-through", mr: 1 }}
                >
                  ${priceDisplay.originalPrice.toFixed(2)}
                </Typography>
              )}
              ${(priceDisplay?.finalPrice ?? course.price ?? 0).toFixed(2)}{" "}
              {CURRENCY_CODE}
            </Typography>
            {isAuthenticated && (
              <Button
                variant="outlined"
                startIcon={<ShoppingCart />}
                onClick={handleAddToCart}
                disabled={isInCart(course._id)}
              >
                {isInCart(course._id) ? "En el carrito" : "Agregar al carrito"}
              </Button>
            )}
            <Button
              variant="contained"
              startIcon={<Payment />}
              onClick={handleBuyNow}
            >
              Comprar
            </Button>
          </Paper>
        )}

        <CoursePlayer
          key={previewKey}
          course={course}
          onPreviewEnd={canBuy ? () => setPreviewEnded(true) : undefined}
          isPreviewMode={isPreviewMode}
          initialVideoId={initialVideoId}
          onVideoComplete={handleVideoComplete}
          onVideoProgress={handleVideoProgress}
        />
      </Container>

      {/* Invitación a comprar al terminar la vista previa */}
      <Dialog
        open={canBuy && previewEnded}
        onClose={() => setPreviewEnded(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent sx={{ textAlign: "center", pt: 4 }}>
          <School color="primary" sx={{ fontSize: 56, mb: 1 }} />
          <Typography variant="h5" fontWeight="bold" gutterBottom>
            ¿Te gustó la vista previa?
          </Typography>
          <Typography variant="body1" color="text.secondary" paragraph>
            Compra &quot;{course.title}&quot; y sigue aprendiendo con todas las
            lecciones, los materiales y tu certificado al terminar.
          </Typography>
          <Typography variant="h4" color="primary" fontWeight="bold">
            {priceDisplay && priceDisplay.discountPercentage > 0 && (
              <Typography
                component="span"
                variant="h6"
                color="text.secondary"
                sx={{ textDecoration: "line-through", mr: 1 }}
              >
                ${priceDisplay.originalPrice.toFixed(2)}
              </Typography>
            )}
            ${(priceDisplay?.finalPrice ?? course.price ?? 0).toFixed(2)}{" "}
            <Typography component="span" variant="body1" color="text.secondary">
              {CURRENCY_CODE}
            </Typography>
          </Typography>
        </DialogContent>
        <DialogActions
          sx={{ flexDirection: "column", gap: 1, px: 3, pb: 3, "& > :not(style) ~ :not(style)": { ml: 0 } }}
        >
          <Button
            fullWidth
            size="large"
            variant="contained"
            startIcon={<Payment />}
            onClick={handleBuyNow}
          >
            Comprar curso
          </Button>
          {isAuthenticated && !isInCart(course._id) && (
            <Button
              fullWidth
              variant="outlined"
              startIcon={<ShoppingCart />}
              onClick={async () => {
                await handleAddToCart();
                setPreviewEnded(false);
              }}
            >
              Agregar al carrito
            </Button>
          )}
          <Button
            fullWidth
            color="inherit"
            startIcon={<Replay />}
            onClick={() => {
              setPreviewEnded(false);
              setPreviewKey((value) => value + 1);
            }}
          >
            Ver de nuevo la vista previa
          </Button>
        </DialogActions>
      </Dialog>

      {canBuy && priceDisplay && (
        <StripePayment
          open={paymentOpen}
          onClose={() => setPaymentOpen(false)}
          courseId={course._id}
          courseTitle={course.title}
          courseDescription={course.description}
          courseThumbnail={course.thumbnail || "/placeholder-course.jpg"}
          coursePrice={priceDisplay.finalPrice}
          originalPrice={priceDisplay.originalPrice}
          discountLabel={priceDisplay.discountLabel}
          discountPercentage={priceDisplay.discountPercentage}
          discountType={priceDisplay.discountType}
          onSuccess={() => setPaymentOpen(false)}
        />
      )}
    </Box>
  );
}

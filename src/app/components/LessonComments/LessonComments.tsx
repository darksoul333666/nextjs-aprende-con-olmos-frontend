"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DeleteOutline, Forum, Reply } from "@mui/icons-material";
import { useAuth } from "../../contexts/AuthContext";
import {
  commentService,
  LessonComment,
  LessonCommentThread,
} from "../../services/commentService";

const MAX_LENGTH = 2000;

interface LessonCommentsProps {
  courseId: string;
  videoId: string;
  lessonTitle?: string;
}

const formatDate = (value: string) => {
  const date = new Date(value);
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return "ahora";
  if (diffMinutes < 60) return `hace ${diffMinutes} min`;
  if (diffMinutes < 24 * 60) return `hace ${Math.round(diffMinutes / 60)} h`;
  return date.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
};

const roleChip = (role: LessonComment["authorRole"]) => {
  if (role === "maestro") {
    return <Chip label="Maestro" size="small" color="primary" sx={{ height: 20 }} />;
  }
  if (role === "admin") {
    return <Chip label="Admin" size="small" color="secondary" sx={{ height: 20 }} />;
  }
  return null;
};

const CommentItem: React.FC<{
  comment: LessonComment;
  onDelete: (comment: LessonComment) => void;
  isReply?: boolean;
}> = ({ comment, onDelete, isReply = false }) => {
  if (comment.isDeleted) {
    return (
      <Typography variant="body2" color="text.secondary" fontStyle="italic" sx={{ py: 1 }}>
        Comentario eliminado
      </Typography>
    );
  }

  const name = comment.author?.name || "Usuario";
  return (
    <Box display="flex" gap={1.5} sx={{ py: 1 }}>
      <Avatar
        sx={{
          width: isReply ? 28 : 36,
          height: isReply ? 28 : 36,
          fontSize: isReply ? 13 : 15,
          bgcolor: comment.authorRole === "maestro" ? "primary.main" : "grey.500",
        }}
      >
        {name.charAt(0).toUpperCase()}
      </Avatar>
      <Box flex={1} minWidth={0}>
        <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
          <Typography variant="subtitle2">
            {name}
            {comment.isMine ? " (tú)" : ""}
          </Typography>
          {roleChip(comment.authorRole)}
          <Typography variant="caption" color="text.secondary">
            {formatDate(comment.createdAt)}
          </Typography>
          {comment.canDelete && (
            <Tooltip title="Eliminar">
              <IconButton
                size="small"
                aria-label="Eliminar comentario"
                onClick={() => onDelete(comment)}
                sx={{ ml: "auto" }}
              >
                <DeleteOutline fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        <Typography
          variant="body2"
          sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", mt: 0.5 }}
        >
          {comment.body}
        </Typography>
      </Box>
    </Box>
  );
};

const CommentForm: React.FC<{
  placeholder: string;
  submitLabel: string;
  autoFocus?: boolean;
  onSubmit: (body: string) => Promise<void>;
  onCancel?: () => void;
}> = ({ placeholder, submitLabel, autoFocus, onSubmit, onCancel }) => {
  const [value, setValue] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = value.trim();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      setValue("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit}>
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={8}
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => setValue(event.target.value.slice(0, MAX_LENGTH))}
        helperText={
          value.length > MAX_LENGTH * 0.8 ? `${value.length}/${MAX_LENGTH}` : " "
        }
        size="small"
      />
      {error && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {error}
        </Alert>
      )}
      <Box display="flex" justifyContent="flex-end" gap={1}>
        {onCancel && (
          <Button size="small" onClick={onCancel} disabled={isSending}>
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          size="small"
          variant="contained"
          disabled={!trimmed || isSending}
        >
          {isSending ? "Publicando..." : submitLabel}
        </Button>
      </Box>
    </Box>
  );
};

export const LessonComments: React.FC<LessonCommentsProps> = ({
  courseId,
  videoId,
  lessonTitle,
}) => {
  const { isAuthenticated } = useAuth();
  const [threads, setThreads] = useState<LessonCommentThread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await commentService.getLessonComments(courseId, videoId);
      setThreads(data);
      setHidden(false);
    } catch (err) {
      const status = (err as { status?: number }).status;
      // Sin inscripción (403) o sin sesión (401): la sección no se muestra
      if (status === 401 || status === 403) {
        setHidden(true);
      } else {
        setError(err instanceof Error ? err.message : "No se pudieron cargar los comentarios");
      }
    } finally {
      setIsLoading(false);
    }
  }, [courseId, videoId]);

  useEffect(() => {
    if (!isAuthenticated) return;
    setReplyingTo(null);
    void load();
  }, [isAuthenticated, load]);

  // Llegada desde un correo de aviso (…#comentarios): llevar al usuario a la sección
  useEffect(() => {
    if (!isLoading && !hidden && window.location.hash === "#comentarios") {
      document.getElementById("comentarios")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isLoading, hidden]);

  if (!isAuthenticated || hidden) return null;

  const handleCreate = async (body: string) => {
    const created = await commentService.createComment(courseId, videoId, body);
    setThreads((prev) => [
      { ...created, teacherReplied: false, replies: [] },
      ...prev,
    ]);
  };

  const handleReply = async (threadId: string, body: string) => {
    const created = await commentService.createComment(courseId, videoId, body, threadId);
    setThreads((prev) =>
      prev.map((thread) =>
        thread._id === threadId
          ? { ...thread, replies: [...thread.replies, created] }
          : thread,
      ),
    );
    setReplyingTo(null);
  };

  const handleDelete = async (comment: LessonComment) => {
    if (!window.confirm("¿Eliminar este comentario?")) return;
    try {
      await commentService.deleteComment(comment._id);
      setThreads((prev) =>
        prev
          .map((thread) => {
            if (thread._id === comment._id) {
              return { ...thread, isDeleted: true, body: "", author: null, canDelete: false };
            }
            return {
              ...thread,
              replies: thread.replies.filter((reply) => reply._id !== comment._id),
            };
          })
          // Un hilo borrado sin respuestas desaparece, igual que en el servidor
          .filter((thread) => !thread.isDeleted || thread.replies.length > 0),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el comentario");
    }
  };

  const totalComments = threads.reduce(
    (sum, thread) => sum + (thread.isDeleted ? 0 : 1) + thread.replies.length,
    0,
  );

  return (
    <Paper id="comentarios" sx={{ m: { xs: 1, md: 2 }, mt: 0, p: { xs: 1.5, md: 2 } }}>
      <Box display="flex" alignItems="center" gap={1} mb={1.5}>
        <Forum color="primary" fontSize="small" />
        <Typography variant="h6">
          Preguntas y comentarios
          {totalComments > 0 ? ` (${totalComments})` : ""}
        </Typography>
      </Box>

      <CommentForm
        placeholder={
          lessonTitle
            ? `Pregunta o comenta sobre "${lessonTitle}"`
            : "Escribe una pregunta o comentario sobre esta lección"
        }
        submitLabel="Publicar"
        onSubmit={handleCreate}
      />

      {error && (
        <Alert severity="error" sx={{ mt: 1 }} action={<Button size="small" onClick={load}>Reintentar</Button>}>
          {error}
        </Alert>
      )}

      {isLoading ? (
        <Box display="flex" justifyContent="center" py={3}>
          <CircularProgress size={24} />
        </Box>
      ) : threads.length === 0 ? (
        !error && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            Todavía no hay comentarios en esta lección. ¡Sé el primero en preguntar!
          </Typography>
        )
      ) : (
        <Box mt={1}>
          {threads.map((thread) => (
            <Box
              key={thread._id}
              sx={{ borderTop: 1, borderColor: "divider", py: 1 }}
            >
              <CommentItem comment={thread} onDelete={handleDelete} />
              {thread.replies.length > 0 && (
                <Box sx={{ ml: { xs: 3, sm: 6 }, borderLeft: 2, borderColor: "divider", pl: 1.5 }}>
                  {thread.replies.map((reply) => (
                    <CommentItem key={reply._id} comment={reply} onDelete={handleDelete} isReply />
                  ))}
                </Box>
              )}
              {!thread.isDeleted && (
                <Box sx={{ ml: { xs: 3, sm: 6 } }}>
                  {replyingTo === thread._id ? (
                    <Box mt={1}>
                      <CommentForm
                        placeholder="Escribe tu respuesta"
                        submitLabel="Responder"
                        autoFocus
                        onSubmit={(body) => handleReply(thread._id, body)}
                        onCancel={() => setReplyingTo(null)}
                      />
                    </Box>
                  ) : (
                    <Button
                      size="small"
                      startIcon={<Reply fontSize="small" />}
                      onClick={() => setReplyingTo(thread._id)}
                    >
                      Responder
                    </Button>
                  )}
                </Box>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
};

export default LessonComments;

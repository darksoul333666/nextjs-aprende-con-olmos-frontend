"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  MenuItem,
  Pagination,
  Paper,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { Forum, OpenInNew, Reply } from "@mui/icons-material";
import Link from "next/link";
import { Navbar } from "../../components/Navigation/Navbar";
import { useAuth } from "../../contexts/AuthContext";
import {
  commentService,
  TeacherInbox,
  TeacherInboxComment,
} from "../../services/commentService";

type InboxStatus = "unanswered" | "all";

const formatDate = (value: string) =>
  new Date(value).toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const InboxItem: React.FC<{
  comment: TeacherInboxComment;
  onReplied: (comment: TeacherInboxComment) => void;
}> = ({ comment, onReplied }) => {
  const [isReplying, setIsReplying] = useState(false);
  const [reply, setReply] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lessonHref = `/course/${comment.courseId}?video=${comment.videoId}#comentarios`;

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = reply.trim();
    if (!body) return;
    setIsSending(true);
    setError(null);
    try {
      await commentService.createComment(comment.courseId, comment.videoId, body, comment._id);
      setReply("");
      setIsReplying(false);
      onReplied(comment);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar la respuesta");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Paper sx={{ p: { xs: 1.5, md: 2 } }}>
      <Box display="flex" justifyContent="space-between" gap={1} flexWrap="wrap" mb={1}>
        <Typography variant="caption" color="text.secondary">
          {comment.courseTitle} › {comment.lessonTitle}
        </Typography>
        <Box display="flex" gap={1} alignItems="center">
          {comment.teacherReplied ? (
            <Chip label="Respondido" size="small" color="success" variant="outlined" />
          ) : (
            <Chip label="Sin responder" size="small" color="warning" />
          )}
          {comment.replyCount > 0 && (
            <Chip
              label={`${comment.replyCount} ${comment.replyCount === 1 ? "respuesta" : "respuestas"}`}
              size="small"
              variant="outlined"
            />
          )}
        </Box>
      </Box>
      <Typography variant="subtitle2">
        {comment.author?.name || "Alumno"}{" "}
        <Typography component="span" variant="caption" color="text.secondary">
          · {formatDate(comment.createdAt)}
        </Typography>
      </Typography>
      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", mt: 0.5 }}>
        {comment.body}
      </Typography>

      {isReplying ? (
        <Box component="form" onSubmit={sendReply} mt={1.5}>
          <TextField
            fullWidth
            multiline
            minRows={2}
            maxRows={8}
            size="small"
            autoFocus
            placeholder="Escribe tu respuesta"
            value={reply}
            onChange={(event) => setReply(event.target.value.slice(0, 2000))}
          />
          {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
          <Box display="flex" justifyContent="flex-end" gap={1} mt={1}>
            <Button size="small" onClick={() => setIsReplying(false)} disabled={isSending}>
              Cancelar
            </Button>
            <Button size="small" type="submit" variant="contained" disabled={!reply.trim() || isSending}>
              {isSending ? "Enviando..." : "Responder"}
            </Button>
          </Box>
        </Box>
      ) : (
        <Box display="flex" gap={1} mt={1}>
          <Button size="small" startIcon={<Reply fontSize="small" />} onClick={() => setIsReplying(true)}>
            Responder
          </Button>
          <Button
            size="small"
            component={Link}
            href={lessonHref}
            startIcon={<OpenInNew fontSize="small" />}
          >
            Ver en la lección
          </Button>
        </Box>
      )}
    </Paper>
  );
};

export default function TeacherCommentsPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [status, setStatus] = useState<InboxStatus>("unanswered");
  const [courseId, setCourseId] = useState("");
  const [page, setPage] = useState(1);
  const [inbox, setInbox] = useState<TeacherInbox | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setInbox(await commentService.getTeacherInbox({ status, courseId, page }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los comentarios");
    } finally {
      setIsLoading(false);
    }
  }, [status, courseId, page]);

  useEffect(() => {
    if (user?.role === "maestro") void load();
  }, [user?.role, load]);

  const handleReplied = (comment: TeacherInboxComment) => {
    setSuccess("Respuesta publicada. El alumno recibirá un aviso por correo.");
    setInbox((prev) => {
      if (!prev) return prev;
      const comments =
        status === "unanswered"
          ? prev.comments.filter((item) => item._id !== comment._id)
          : prev.comments.map((item) =>
              item._id === comment._id
                ? { ...item, teacherReplied: true, replyCount: item.replyCount + 1 }
                : item,
            );
      return {
        ...prev,
        comments,
        unansweredTotal: comment.teacherReplied ? prev.unansweredTotal : Math.max(0, prev.unansweredTotal - 1),
      };
    });
  };

  if (isAuthLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (user?.role !== "maestro") {
    return (
      <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
        <Navbar currentPage="teacher-comments" />
        <Container maxWidth="lg" sx={{ py: 4 }}>
          <Alert severity="error">Solo los maestros pueden ver esta bandeja.</Alert>
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar currentPage="teacher-comments" />
      <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Box display="flex" alignItems="center" gap={1.5} mb={1}>
          <Forum color="primary" sx={{ fontSize: { xs: 28, md: 36 } }} />
          <Typography variant="h4" component="h1" fontWeight={700}>
            Comentarios de alumnos
          </Typography>
        </Box>
        <Typography variant="body1" color="text.secondary" mb={3}>
          Preguntas y comentarios que tus alumnos dejan en las lecciones de tus cursos.
        </Typography>

        <Box
          display="flex"
          flexDirection={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          gap={2}
          mb={2}
        >
          <Tabs
            value={status}
            onChange={(_, value: InboxStatus) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <Tab
              value="unanswered"
              label={`Sin responder${inbox ? ` (${inbox.unansweredTotal})` : ""}`}
            />
            <Tab value="all" label="Todos" />
          </Tabs>
          <TextField
            select
            size="small"
            label="Curso"
            value={courseId}
            onChange={(event) => {
              setCourseId(event.target.value);
              setPage(1);
            }}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Todos los cursos</MenuItem>
            {(inbox?.courses || []).map((course) => (
              <MenuItem key={course._id} value={course._id}>
                {course.title}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        {success && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} action={<Button size="small" onClick={load}>Reintentar</Button>}>
            {error}
          </Alert>
        )}

        {isLoading && !inbox ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        ) : inbox && inbox.comments.length === 0 ? (
          <Paper sx={{ p: 4, textAlign: "center" }}>
            <Typography color="text.secondary">
              {status === "unanswered"
                ? "No tienes comentarios pendientes de responder."
                : "Todavía no hay comentarios en tus cursos."}
            </Typography>
          </Paper>
        ) : (
          <Box display="flex" flexDirection="column" gap={2} sx={{ opacity: isLoading ? 0.6 : 1 }}>
            {inbox?.comments.map((comment) => (
              <InboxItem key={comment._id} comment={comment} onReplied={handleReplied} />
            ))}
          </Box>
        )}

        {inbox && inbox.pagination.pages > 1 && (
          <Box display="flex" justifyContent="center" mt={3}>
            <Pagination
              count={inbox.pagination.pages}
              page={page}
              onChange={(_, value) => setPage(value)}
              color="primary"
            />
          </Box>
        )}
      </Container>
    </Box>
  );
}

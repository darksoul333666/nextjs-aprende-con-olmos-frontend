"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { Add, Edit, EventBusy, Videocam } from "@mui/icons-material";
import { Navbar } from "../../components/Navigation/Navbar";
import { LiveSessionCard } from "../../components/LiveSessionCard/LiveSessionCard";
import { useAuth } from "../../contexts/AuthContext";
import {
  formatSessionDate,
  LiveSession,
  liveSessionService,
  TeacherLiveCourse,
} from "../../services/liveSessionService";

const DURATIONS = [30, 45, 60, 90, 120, 180];

// Valor para <input type="datetime-local"> en la hora local del maestro
const toLocalInput = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const tomorrowAt = (hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, 0, 0, 0);
  return date;
};

type FormState = {
  sessionId: string | null;
  courseId: string;
  title: string;
  description: string;
  meetingUrl: string;
  startsAt: string;
  durationMinutes: number;
};

const emptyForm = (courseId = ""): FormState => ({
  sessionId: null,
  courseId,
  title: "",
  description: "",
  meetingUrl: "",
  startsAt: toLocalInput(tomorrowAt(18)),
  durationMinutes: 60,
});

export default function TeacherLivePage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [courses, setCourses] = useState<TeacherLiveCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [form, setForm] = useState<FormState | null>(null);
  const [toCancel, setToCancel] = useState<LiveSession | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await liveSessionService.getMine();
      setSessions(data.sessions);
      setCourses(data.courses ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las clases en vivo");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "maestro") void load();
  }, [user?.role, load]);

  const openCreate = () => {
    setDialogError("");
    setForm(emptyForm(courses.length === 1 ? courses[0]._id : ""));
  };

  const openEdit = (session: LiveSession) => {
    setDialogError("");
    setForm({
      sessionId: session._id,
      courseId: session.courseId,
      title: session.title,
      description: session.description,
      meetingUrl: session.meetingUrl ?? "",
      startsAt: toLocalInput(new Date(session.startsAt)),
      durationMinutes: session.durationMinutes,
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (!form.courseId) {
      setDialogError("Selecciona un curso");
      return;
    }
    const startsAt = new Date(form.startsAt);
    if (Number.isNaN(startsAt.getTime())) {
      setDialogError("Elige la fecha y hora de la clase");
      return;
    }

    setIsSaving(true);
    setDialogError("");
    const input = {
      title: form.title.trim(),
      description: form.description.trim(),
      meetingUrl: form.meetingUrl.trim(),
      startsAt: startsAt.toISOString(),
      durationMinutes: form.durationMinutes,
    };
    try {
      const message = form.sessionId
        ? await liveSessionService.update(form.sessionId, input)
        : await liveSessionService.create(form.courseId, input);
      setForm(null);
      setNotice(message);
      await load();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "No se pudo guardar la clase");
    } finally {
      setIsSaving(false);
    }
  };

  const confirmCancel = async () => {
    if (!toCancel) return;
    setIsSaving(true);
    setDialogError("");
    try {
      setNotice(await liveSessionService.cancel(toCancel._id));
      setToCancel(null);
      await load();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "No se pudo cancelar la clase");
    } finally {
      setIsSaving(false);
    }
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
        <Navbar currentPage="teacher-live" />
        <Container maxWidth="lg" sx={{ py: 4 }}>
          <Alert severity="error">Solo los maestros pueden programar clases en vivo.</Alert>
        </Container>
      </Box>
    );
  }

  const upcoming = sessions.filter((session) => session.state !== "ended");
  const past = sessions.filter((session) => session.state === "ended").reverse();
  const selectedCourse = courses.find((course) => course._id === form?.courseId);

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar currentPage="teacher-live" />
      <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          flexDirection={{ xs: "column", sm: "row" }}
          gap={2}
          mb={3}
        >
          <Box>
            <Box display="flex" alignItems="center" gap={1.5} mb={1}>
              <Videocam color="primary" sx={{ fontSize: { xs: 28, md: 36 } }} />
              <Typography variant="h4" component="h1" fontWeight={700}>
                Clases en vivo
              </Typography>
            </Box>
            <Typography variant="body1" color="text.secondary">
              Crea la reunión en Zoom o Google Meet, pega aquí el enlace y avisamos a los alumnos
              del curso por correo y en la plataforma. Una hora antes les mandamos un recordatorio.
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={openCreate}
            disabled={isLoading || courses.length === 0}
            sx={{ flexShrink: 0 }}
          >
            Programar clase
          </Button>
        </Box>

        {notice && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {isLoading ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        ) : courses.length === 0 ? (
          <Alert severity="info">Primero crea un curso para poder programar clases en vivo.</Alert>
        ) : (
          <>
            {upcoming.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="h6" gutterBottom>
                  No tienes clases programadas
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Programa una sesión para resolver dudas o dar una clase en vivo a tus alumnos.
                </Typography>
              </Paper>
            ) : (
              <Box display="flex" flexDirection="column" gap={2}>
                {upcoming.map((session) => (
                  <LiveSessionCard
                    key={session._id}
                    session={session}
                    actions={
                      session.state !== "cancelled" && (
                        <>
                          <Button size="small" startIcon={<Edit />} onClick={() => openEdit(session)}>
                            Editar
                          </Button>
                          <Button
                            size="small"
                            color="warning"
                            startIcon={<EventBusy />}
                            onClick={() => {
                              setDialogError("");
                              setToCancel(session);
                            }}
                          >
                            Cancelar clase
                          </Button>
                        </>
                      )
                    }
                  />
                ))}
              </Box>
            )}

            {past.length > 0 && (
              <>
                <Typography variant="h6" fontWeight={600} mt={5} mb={2}>
                  Clases anteriores
                </Typography>
                <Box display="flex" flexDirection="column" gap={2}>
                  {past.map((session) => (
                    <LiveSessionCard key={session._id} session={session} />
                  ))}
                </Box>
              </>
            )}
          </>
        )}
      </Container>

      <Dialog open={!!form} onClose={() => !isSaving && setForm(null)} fullWidth maxWidth="sm">
        <form onSubmit={save}>
          <DialogTitle>{form?.sessionId ? "Editar clase en vivo" : "Programar clase en vivo"}</DialogTitle>
          <DialogContent>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {dialogError}
              </Alert>
            )}
            {form && (
              <Box display="flex" flexDirection="column" gap={2} pt={1}>
                <TextField
                  select
                  label="Curso"
                  value={form.courseId}
                  onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                  disabled={!!form.sessionId}
                  helperText={
                    selectedCourse
                      ? `${selectedCourse.students} ${selectedCourse.students === 1 ? "alumno recibirá" : "alumnos recibirán"} el aviso`
                      : " "
                  }
                  required
                >
                  {courses.map((course) => (
                    <MenuItem key={course._id} value={course._id}>
                      {course.title}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Título"
                  placeholder="Ej. Sesión de dudas del módulo 2"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  inputProps={{ maxLength: 150 }}
                  required
                />
                <TextField
                  label="Enlace de la reunión"
                  placeholder="https://zoom.us/j/... o https://meet.google.com/..."
                  value={form.meetingUrl}
                  onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
                  helperText="Crea la reunión en Zoom o Google Meet y pega aquí el enlace para entrar"
                  inputProps={{ maxLength: 500 }}
                  required
                />
                <Box display="flex" gap={2} flexDirection={{ xs: "column", sm: "row" }}>
                  <TextField
                    label="Fecha y hora"
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                    required
                  />
                  <TextField
                    select
                    label="Duración"
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                    sx={{ minWidth: 160 }}
                  >
                    {(DURATIONS.includes(form.durationMinutes)
                      ? DURATIONS
                      : [...DURATIONS, form.durationMinutes].sort((a, b) => a - b)
                    ).map((minutes) => (
                      <MenuItem key={minutes} value={minutes}>
                        {minutes < 60
                          ? `${minutes} min`
                          : `${minutes / 60} ${minutes === 60 ? "hora" : "horas"}`}
                      </MenuItem>
                    ))}
                  </TextField>
                </Box>
                <TextField
                  label="Descripción (opcional)"
                  placeholder="Qué temas verán y qué deben preparar"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  inputProps={{ maxLength: 1000 }}
                  multiline
                  minRows={2}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setForm(null)} disabled={isSaving}>
              Cerrar
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? "Guardando..." : form?.sessionId ? "Guardar cambios" : "Programar y avisar"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={!!toCancel} onClose={() => !isSaving && setToCancel(null)} maxWidth="xs" fullWidth>
        <DialogTitle>¿Cancelar la clase?</DialogTitle>
        <DialogContent>
          {dialogError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {dialogError}
            </Alert>
          )}
          <DialogContentText>
            Se cancelará <strong>{toCancel?.title}</strong> del{" "}
            {toCancel ? formatSessionDate(toCancel.startsAt) : ""} y avisaremos a los alumnos. No
            se puede deshacer; si quieres moverla de fecha, mejor edítala.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToCancel(null)} disabled={isSaving}>
            Volver
          </Button>
          <Button color="warning" variant="contained" onClick={confirmCancel} disabled={isSaving}>
            {isSaving ? "Cancelando..." : "Cancelar clase"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

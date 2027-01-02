"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControl,
  InputLabel,
  ListSubheader,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
  CircularProgress,
} from "@mui/material";
import { Visibility, Save, DeleteOutline } from "@mui/icons-material";
import {
  courseService,
  CoursePreview,
  Section,
} from "../../services/courseService";
import {
  CoursePreviewPlayer,
  formatClock,
} from "../CoursePreviewPlayer/CoursePreviewPlayer";

interface CoursePreviewEditorProps {
  courseId: string;
  sections: Section[];
  preview?: CoursePreview;
  onSaved?: (preview: CoursePreview | null) => void;
}

/** Acepta "90", "1:30" o "1:02:30" y devuelve segundos (null si no es válido). */
export const parseClock = (value: string): number | null => {
  const text = value.trim();
  if (!text) return null;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(text)) return null;
  const parts = text.split(":").map(Number);
  if (parts.slice(1).some((part) => part > 59)) return null;
  return parts.reduce((total, part) => total * 60 + part, 0);
};

const DEFAULT_LENGTH = 120;

export const CoursePreviewEditor: React.FC<CoursePreviewEditorProps> = ({
  courseId,
  sections,
  preview,
  onSaved,
}) => {
  const [videoId, setVideoId] = useState(preview?.videoId || "");
  const [startText, setStartText] = useState(formatClock(preview?.startSeconds ?? 0));
  const [endText, setEndText] = useState(
    preview ? formatClock(preview.endSeconds) : "",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [testKey, setTestKey] = useState(0);
  const [showTest, setShowTest] = useState(false);

  // Si cambia la vista previa guardada (p. ej. al recargar el curso), mostrarla
  const savedVideoId = preview?.videoId;
  const savedStart = preview?.startSeconds;
  const savedEnd = preview?.endSeconds;
  useEffect(() => {
    setVideoId(savedVideoId || "");
    setStartText(formatClock(savedStart ?? 0));
    setEndText(savedEnd !== undefined ? formatClock(savedEnd) : "");
  }, [savedVideoId, savedStart, savedEnd]);

  const videos = useMemo(
    () =>
      sections.flatMap((section) =>
        (section.videos || []).map((video) => ({ ...video, sectionTitle: section.title })),
      ),
    [sections],
  );
  const selectedVideo = videos.find((video) => video._id === videoId);
  const startSeconds = parseClock(startText);
  const endSeconds = parseClock(endText);
  const duration = selectedVideo?.duration || 0;

  const validationError = (() => {
    if (!selectedVideo) return "";
    if (startSeconds === null) return "Escribe el inicio como minutos:segundos, por ejemplo 0:30.";
    if (endSeconds === null) return "Escribe el final como minutos:segundos, por ejemplo 2:30.";
    if (endSeconds <= startSeconds) return "El final debe ser después del inicio.";
    if (endSeconds - startSeconds < 5) return "La vista previa debe durar al menos 5 segundos.";
    if (duration > 0 && startSeconds >= duration)
      return `El video dura ${formatClock(duration)}: el inicio debe ser antes.`;
    return "";
  })();
  const clippedEnd =
    endSeconds !== null && duration > 0 ? Math.min(endSeconds, duration) : endSeconds;

  const handleSelectVideo = (id: string) => {
    setVideoId(id);
    setShowTest(false);
    setSuccess("");
    const video = videos.find((item) => item._id === id);
    if (!endText && video) {
      setStartText("0:00");
      setEndText(formatClock(Math.min(video.duration || DEFAULT_LENGTH, DEFAULT_LENGTH)));
    }
  };

  const handleSave = async () => {
    if (!selectedVideo || validationError || startSeconds === null || endSeconds === null) return;
    setIsSaving(true);
    setError("");
    setSuccess("");
    try {
      const saved = await courseService.updateCoursePreview(courseId, {
        videoId: selectedVideo._id,
        startSeconds,
        endSeconds,
      });
      setSuccess("Vista previa guardada. Los alumnos que aún no compran la verán al entrar al curso.");
      if (saved) {
        setStartText(formatClock(saved.startSeconds));
        setEndText(formatClock(saved.endSeconds));
      }
      onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la vista previa");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async () => {
    setIsSaving(true);
    setError("");
    setSuccess("");
    try {
      await courseService.updateCoursePreview(courseId, null);
      setVideoId("");
      setStartText("0:00");
      setEndText("");
      setShowTest(false);
      setSuccess("Vista previa quitada.");
      onSaved?.(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar la vista previa");
    } finally {
      setIsSaving(false);
    }
  };

  // Opciones del selector agrupadas por sección
  const options: React.ReactNode[] = [];
  sections.forEach((section) => {
    if (!section.videos?.length) return;
    options.push(<ListSubheader key={`s-${section._id}`}>{section.title}</ListSubheader>);
    section.videos.forEach((video) => {
      options.push(
        <MenuItem key={video._id} value={video._id}>
          {video.title}
          {video.duration > 0 ? ` (${formatClock(video.duration)})` : ""}
        </MenuItem>,
      );
    });
  });

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, mt: 4 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <Visibility color="primary" />
        <Typography variant="h6" component="h3" fontWeight={600}>
          Vista previa gratis
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Elige un video y el tramo que podrán ver gratis quienes todavía no compran
        el curso. Se reproduce solo al entrar al curso y, al terminar, se les
        invita a comprarlo.
      </Typography>

      {videos.length === 0 ? (
        <Alert severity="info">Sube al menos un video para configurar la vista previa.</Alert>
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr" },
              gap: 2,
            }}
          >
            <FormControl fullWidth>
              <InputLabel id="preview-video-label">Video</InputLabel>
              <Select
                labelId="preview-video-label"
                label="Video"
                value={selectedVideo ? videoId : ""}
                onChange={(event) => handleSelectVideo(String(event.target.value))}
              >
                {options}
              </Select>
            </FormControl>
            <TextField
              label="Desde (min:seg)"
              value={startText}
              onChange={(event) => setStartText(event.target.value)}
              placeholder="0:00"
              disabled={!selectedVideo}
            />
            <TextField
              label="Hasta (min:seg)"
              value={endText}
              onChange={(event) => setEndText(event.target.value)}
              placeholder="2:00"
              disabled={!selectedVideo}
              helperText={duration > 0 ? `El video dura ${formatClock(duration)}` : " "}
            />
          </Box>

          {selectedVideo && validationError && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              {validationError}
            </Alert>
          )}
          {selectedVideo && !validationError && startSeconds !== null && clippedEnd !== null && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              Se verán {formatClock(clippedEnd - startSeconds)} de &quot;{selectedVideo.title}&quot;
              {" "}(de {formatClock(startSeconds)} a {formatClock(clippedEnd)}).
            </Typography>
          )}
          {selectedVideo && !selectedVideo.url && (
            <Alert severity="info" sx={{ mt: 2 }}>
              Este video aún se está procesando. Puedes guardar la vista previa; se
              mostrará cuando el video esté listo.
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {success}
            </Alert>
          )}

          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>
            <Button
              variant="contained"
              startIcon={isSaving ? <CircularProgress size={18} color="inherit" /> : <Save />}
              onClick={handleSave}
              disabled={!selectedVideo || !!validationError || isSaving}
            >
              Guardar vista previa
            </Button>
            <Button
              variant="outlined"
              startIcon={<Visibility />}
              onClick={() => {
                setShowTest(true);
                setTestKey((value) => value + 1);
              }}
              disabled={!selectedVideo?.url || !!validationError}
            >
              Probar tramo
            </Button>
            {preview && (
              <Button
                color="error"
                startIcon={<DeleteOutline />}
                onClick={handleRemove}
                disabled={isSaving}
              >
                Quitar vista previa
              </Button>
            )}
          </Box>

          {showTest &&
            selectedVideo?.url &&
            !validationError &&
            startSeconds !== null &&
            clippedEnd !== null && (
              <Box sx={{ mt: 2, maxWidth: 640 }}>
                <CoursePreviewPlayer
                  key={testKey}
                  url={selectedVideo.url}
                  startSeconds={startSeconds}
                  endSeconds={clippedEnd}
                  label="Así lo verán los alumnos"
                  onEnded={() => setSuccess("Fin del tramo: aquí el alumno verá la invitación a comprar.")}
                />
              </Box>
            )}
        </>
      )}
    </Paper>
  );
};

export default CoursePreviewEditor;

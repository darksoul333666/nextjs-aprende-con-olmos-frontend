"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import {
  CourseDeletionCheck,
  CourseDeletionScope,
  courseDeletionService,
} from "../../services/courseDeletionService";

interface DeleteCourseDialogProps {
  course: { id: string; title: string } | null;
  scope: CourseDeletionScope;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

const describe = (check: CourseDeletionCheck): string[] => {
  const w = check.willDelete;
  return [
    w.sections && plural(w.sections, "sección", "secciones"),
    w.videos && plural(w.videos, "video", "videos"),
    w.resources && plural(w.resources, "recurso descargable", "recursos descargables"),
    w.evaluations && plural(w.evaluations, "evaluación", "evaluaciones"),
    w.promotions && plural(w.promotions, "promoción", "promociones"),
    w.giftCards && plural(w.giftCards, "tarjeta de regalo (sus códigos dejarán de funcionar)", "tarjetas de regalo (sus códigos dejarán de funcionar)"),
    w.comments && plural(w.comments, "comentario", "comentarios"),
  ].filter(Boolean) as string[];
};

export const DeleteCourseDialog: React.FC<DeleteCourseDialogProps> = ({
  course,
  scope,
  onClose,
  onDeleted,
}) => {
  const [check, setCheck] = useState<CourseDeletionCheck | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!course) return;
    setCheck(null);
    setConfirmation("");
    setError(null);
    setIsChecking(true);
    courseDeletionService
      .check(scope, course.id)
      .then(setCheck)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "No se pudo revisar el curso"),
      )
      .finally(() => setIsChecking(false));
  }, [course, scope]);

  // Sin distinguir mayúsculas ni la forma en que el teclado codifica los acentos
  const normalize = (value: string) => value.normalize("NFC").trim().toLowerCase();
  const titleMatches = !!course && normalize(confirmation) === normalize(course.title);

  const handleDelete = async () => {
    if (!course || !titleMatches) return;
    setIsDeleting(true);
    setError(null);
    try {
      const { filesDeleted } = await courseDeletionService.remove(scope, course.id);
      onDeleted(
        filesDeleted
          ? `Curso "${course.title}" eliminado`
          : `Curso "${course.title}" eliminado. Algunos archivos no se pudieron borrar del almacenamiento; avisa a soporte.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el curso");
    } finally {
      setIsDeleting(false);
    }
  };

  const items = check ? describe(check) : [];

  return (
    <Dialog open={!!course} onClose={isDeleting ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Eliminar &quot;{course?.title}&quot;</DialogTitle>
      <DialogContent>
        {isChecking ? (
          <Box display="flex" justifyContent="center" py={3}>
            <CircularProgress size={28} />
          </Box>
        ) : check && !check.canDelete ? (
          <Alert severity="warning">{check.reason}</Alert>
        ) : check ? (
          <>
            <Alert severity="error" sx={{ mb: 2 }}>
              Esto borra el curso para siempre y no se puede deshacer.
            </Alert>
            {items.length > 0 && (
              <>
                <Typography variant="body2" gutterBottom>
                  También se borrará:
                </Typography>
                <Box component="ul" sx={{ mt: 0, pl: 3 }}>
                  {items.map((item) => (
                    <Typography component="li" variant="body2" key={item}>
                      {item}
                    </Typography>
                  ))}
                </Box>
              </>
            )}
            <Typography variant="body2" sx={{ mt: 2, mb: 1 }}>
              Para confirmar, escribe el nombre del curso:{" "}
              <strong>{course?.title}</strong>
            </Typography>
            <TextField
              fullWidth
              size="small"
              autoFocus
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void handleDelete();
              }}
              placeholder={course?.title}
              inputProps={{ "aria-label": "Nombre del curso para confirmar" }}
            />
          </>
        ) : null}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isDeleting}>
          {check && !check.canDelete ? "Entendido" : "Cancelar"}
        </Button>
        {check?.canDelete && (
          <Button
            color="error"
            variant="contained"
            onClick={handleDelete}
            disabled={!titleMatches || isDeleting}
          >
            {isDeleting ? "Eliminando..." : "Eliminar curso"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default DeleteCourseDialog;

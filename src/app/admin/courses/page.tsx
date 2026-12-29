"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DeleteOutline, Edit, OpenInNew } from "@mui/icons-material";
import { DeleteCourseDialog } from "../../components/DeleteCourseDialog/DeleteCourseDialog";
import { AdminLayout } from "../../components/AdminLayout/AdminLayout";
import {
  AdminCourse,
  adminService,
  formatMoney,
} from "../../services/adminService";

const getStatus = (course: AdminCourse) => {
  if (course.moderationStatus === "rejected") {
    return { label: "Despublicado por admin", color: "error" as const };
  }
  if (course.status === "draft") {
    return { label: "Borrador", color: "default" as const };
  }
  return course.isVisible
    ? { label: "Publicado", color: "success" as const }
    : { label: "Oculto por el maestro", color: "warning" as const };
};

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [courseToReject, setCourseToReject] = useState<AdminCourse | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [coursePriceEdit, setCoursePriceEdit] = useState<AdminCourse | null>(null);
  const [priceValue, setPriceValue] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [courseToDelete, setCourseToDelete] = useState<{ id: string; title: string } | null>(null);

  const loadCourses = useCallback(async (searchTerm?: string) => {
    setIsLoading(true);
    setError("");
    try {
      setCourses(await adminService.listCourses(searchTerm));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los cursos");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const runAction = async (action: () => Promise<void>, successMessage: string) => {
    setIsSaving(true);
    setDialogError("");
    try {
      await action();
      setNotice(successMessage);
      setCourseToReject(null);
      setCoursePriceEdit(null);
      await loadCourses(search.trim() || undefined);
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo completar la acción";
      if (courseToReject || coursePriceEdit) setDialogError(message);
      else setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseToReject) return;
    if (rejectReason.trim().length < 5) {
      setDialogError("Explica brevemente el motivo (mínimo 5 caracteres)");
      return;
    }
    void runAction(
      () => adminService.rejectCourse(courseToReject._id, rejectReason.trim()),
      `"${courseToReject.title}" fue despublicado y se avisó al maestro`,
    );
  };

  const handlePrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coursePriceEdit) return;
    const price = Number(priceValue);
    if (!Number.isFinite(price) || price < 0) {
      setDialogError("Escribe un precio válido");
      return;
    }
    void runAction(
      () => adminService.updateCoursePrice(coursePriceEdit._id, price),
      `Precio de "${coursePriceEdit.title}" actualizado`,
    );
  };

  return (
    <AdminLayout
      pageKey="admin-courses"
      title="Cursos"
      subtitle="Todos los cursos de la plataforma: moderación, precios y ventas"
    >
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void loadCourses(search.trim() || undefined);
          }}
          sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}
        >
          <TextField
            size="small"
            label="Buscar por título"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 260, flex: 1 }}
          />
          <Button type="submit" variant="outlined">
            Buscar
          </Button>
        </Box>
      </Paper>

      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Paper>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Curso</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell align="right">Precio</TableCell>
                <TableCell align="right">Alumnos</TableCell>
                <TableCell align="right">Ingresos</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} />
                  </TableCell>
                </TableRow>
              ) : courses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <Typography color="text.secondary">No hay cursos.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                courses.map((course) => {
                  const status = getStatus(course);
                  const isRejected = course.moderationStatus === "rejected";
                  return (
                    <TableRow key={course._id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {course.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {course.instructorName}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={status.label} color={status.color} />
                        {isRejected && course.moderationReason && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: "block", mt: 0.5, maxWidth: 260 }}
                          >
                            Motivo: {course.moderationReason}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {formatMoney(course.price)}
                        <Tooltip title="Cambiar precio">
                          <IconButton
                            size="small"
                            aria-label={`Cambiar precio de ${course.title}`}
                            onClick={() => {
                              setCoursePriceEdit(course);
                              setPriceValue(String(course.price));
                              setDialogError("");
                            }}
                          >
                            <Edit fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                      <TableCell align="right">{course.students}</TableCell>
                      <TableCell align="right">{formatMoney(course.revenue)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Tooltip title="Ver curso">
                          <IconButton
                            size="small"
                            href={`/course/${course._id}`}
                            target="_blank"
                            aria-label={`Ver ${course.title}`}
                          >
                            <OpenInNew fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {isRejected ? (
                          <Button
                            size="small"
                            disabled={isSaving}
                            onClick={() =>
                              void runAction(
                                () => adminService.restoreCourse(course._id),
                                course.status === "published"
                                  ? `"${course.title}" está publicado de nuevo`
                                  : `"${course.title}" ya no está bloqueado; sigue como borrador`,
                              )
                            }
                          >
                            Restaurar
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            color="error"
                            onClick={() => {
                              setCourseToReject(course);
                              setRejectReason("");
                              setDialogError("");
                            }}
                          >
                            Despublicar
                          </Button>
                        )}
                        <Tooltip
                          title={
                            course.students > 0
                              ? "No se puede eliminar: tiene alumnos inscritos"
                              : "Eliminar curso"
                          }
                        >
                          <span>
                            <IconButton
                              size="small"
                              color="error"
                              disabled={course.students > 0}
                              aria-label={`Eliminar ${course.title}`}
                              onClick={() => setCourseToDelete({ id: course._id, title: course.title })}
                            >
                              <DeleteOutline fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog
        open={!!courseToReject}
        onClose={() => !isSaving && setCourseToReject(null)}
        fullWidth
        maxWidth="sm"
      >
        <form onSubmit={handleReject}>
          <DialogTitle>Despublicar &quot;{courseToReject?.title}&quot;</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              El curso desaparece del catálogo y ya no se puede comprar. Quienes ya lo
              compraron conservan su acceso. El maestro recibe un correo con el motivo y no
              puede volver a publicarlo hasta que lo restaures.
            </DialogContentText>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {dialogError}
              </Alert>
            )}
            <TextField
              fullWidth
              multiline
              minRows={3}
              label="Motivo"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              inputProps={{ maxLength: 500 }}
              autoFocus
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCourseToReject(null)} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" color="error" variant="contained" disabled={isSaving}>
              {isSaving ? <CircularProgress size={20} color="inherit" /> : "Despublicar"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={!!coursePriceEdit}
        onClose={() => !isSaving && setCoursePriceEdit(null)}
        fullWidth
        maxWidth="xs"
      >
        <form onSubmit={handlePrice}>
          <DialogTitle>Precio de &quot;{coursePriceEdit?.title}&quot;</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              Las promociones y becas activas se siguen aplicando sobre el nuevo precio.
              Usa 0 para que el curso sea gratuito.
            </DialogContentText>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {dialogError}
              </Alert>
            )}
            <TextField
              fullWidth
              type="number"
              label="Precio"
              value={priceValue}
              onChange={(e) => setPriceValue(e.target.value)}
              inputProps={{ min: 0, step: "0.01" }}
              InputProps={{
                startAdornment: <InputAdornment position="start">$</InputAdornment>,
              }}
              autoFocus
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCoursePriceEdit(null)} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? <CircularProgress size={20} color="inherit" /> : "Guardar"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      <DeleteCourseDialog
        course={courseToDelete}
        scope="admin"
        onClose={() => setCourseToDelete(null)}
        onDeleted={(message) => {
          setCourseToDelete(null);
          setNotice(message);
          void loadCourses(search);
        }}
      />
    </AdminLayout>
  );
}

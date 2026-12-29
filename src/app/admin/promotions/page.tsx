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
  MenuItem,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Add, Autorenew } from "@mui/icons-material";
import { AdminLayout } from "../../components/AdminLayout/AdminLayout";
import {
  AdminPromotionsData,
  AdminPromotionStatus,
  adminService,
  formatMoney,
} from "../../services/adminService";

type TabKey = "promotions" | "giftCards" | "scholarships";

const promotionStatus: Record<
  AdminPromotionStatus,
  { label: string; color: "success" | "info" | "default" | "warning" }
> = {
  active: { label: "Vigente", color: "success" },
  scheduled: { label: "Programada", color: "info" },
  ended: { label: "Terminada", color: "default" },
  disabled: { label: "Desactivada", color: "warning" },
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const generateGiftCode = () => {
  const letters = Array.from(
    { length: 8 },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
  ).join("");
  return `${letters.slice(0, 4)}-${letters.slice(4)}`;
};

// Fecha de hoy y de dentro de N días en formato YYYY-MM-DD para los inputs de fecha
const dateInput = (daysFromToday: number) => {
  const date = new Date(Date.now() + daysFromToday * 24 * 60 * 60 * 1000);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
};

const emptyPromotion = () => ({
  courseId: "",
  discountPercentage: "20",
  startsAt: dateInput(0),
  endsAt: dateInput(7),
});

const emptyGiftCard = () => ({
  courseId: "",
  name: "",
  code: generateGiftCode(),
  maxRedemptions: "1",
});

export default function AdminPromotionsPage() {
  const [tab, setTab] = useState<TabKey>("promotions");
  const [data, setData] = useState<AdminPromotionsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [promotionForm, setPromotionForm] = useState<ReturnType<typeof emptyPromotion> | null>(null);
  const [giftCardForm, setGiftCardForm] = useState<ReturnType<typeof emptyGiftCard> | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setData(await adminService.getPromotions());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las promociones");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (id: string, action: () => Promise<void>, message: string) => {
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar");
    } finally {
      setBusyId(null);
    }
  };

  const savePromotion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!promotionForm) return;
    if (!promotionForm.courseId) {
      setDialogError("Selecciona un curso");
      return;
    }
    setIsSaving(true);
    setDialogError("");
    try {
      // Del inicio del primer día al final del último, en la hora local del admin
      await adminService.createPromotion({
        courseId: promotionForm.courseId,
        discountPercentage: Number(promotionForm.discountPercentage),
        startsAt: new Date(`${promotionForm.startsAt}T00:00:00`).toISOString(),
        endsAt: new Date(`${promotionForm.endsAt}T23:59:59`).toISOString(),
      });
      setPromotionForm(null);
      setNotice("Promoción creada");
      setTab("promotions");
      await load();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "No se pudo crear la promoción");
    } finally {
      setIsSaving(false);
    }
  };

  const saveGiftCard = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!giftCardForm) return;
    if (!giftCardForm.courseId) {
      setDialogError("Selecciona un curso");
      return;
    }
    setIsSaving(true);
    setDialogError("");
    try {
      await adminService.createGiftCard({
        courseId: giftCardForm.courseId,
        name: giftCardForm.name.trim(),
        code: giftCardForm.code.trim().toUpperCase(),
        maxRedemptions: Number(giftCardForm.maxRedemptions),
      });
      setGiftCardForm(null);
      setNotice(`Tarjeta ${giftCardForm.code.toUpperCase()} creada`);
      setTab("giftCards");
      await load();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "No se pudo crear la tarjeta");
    } finally {
      setIsSaving(false);
    }
  };

  const courseOptions = (data?.courses || []).map((course) => (
    <MenuItem key={course._id} value={course._id}>
      {course.title}
      {course.status === "draft" ? " (borrador)" : ""}
    </MenuItem>
  ));

  const counts = {
    promotions: data?.promotions.filter((item) => item.status === "active").length ?? 0,
    giftCards: data?.giftCards.filter((item) => item.isActive && !item.isExhausted).length ?? 0,
    scholarships: data?.scholarships.filter((item) => item.isActive).length ?? 0,
  };

  return (
    <AdminLayout
      pageKey="admin-promotions"
      title="Promociones"
      subtitle="Descuentos, tarjetas de regalo y becas de todos los maestros"
      actions={
        <Box display="flex" gap={1} flexWrap="wrap">
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => {
              setDialogError("");
              setPromotionForm(emptyPromotion());
            }}
          >
            Nueva promoción
          </Button>
          <Button
            variant="outlined"
            startIcon={<Add />}
            onClick={() => {
              setDialogError("");
              setGiftCardForm(emptyGiftCard());
            }}
          >
            Nueva tarjeta
          </Button>
        </Box>
      }
    >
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
        <Tabs
          value={tab}
          onChange={(_, value: TabKey) => setTab(value)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ borderBottom: 1, borderColor: "divider" }}
        >
          <Tab value="promotions" label={`Promociones (${counts.promotions} vigentes)`} />
          <Tab value="giftCards" label={`Tarjetas de regalo (${counts.giftCards} activas)`} />
          <Tab value="scholarships" label={`Becas (${counts.scholarships} activas)`} />
        </Tabs>

        {isLoading && !data ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        ) : !data ? null : tab === "promotions" ? (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ minWidth: 180 }}>Curso</TableCell>
                  <TableCell align="right">Descuento</TableCell>
                  <TableCell>Vigencia</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Ventas</TableCell>
                  <TableCell align="right">Ingresos</TableCell>
                  <TableCell align="right">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.promotions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      Todavía no hay promociones.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.promotions.map((promotion) => {
                    const status = promotionStatus[promotion.status];
                    return (
                      <TableRow key={promotion._id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={500}>
                            {promotion.courseTitle}
                          </Typography>
                          {promotion.teacherName && (
                            <Typography variant="caption" color="text.secondary">
                              {promotion.teacherName}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">{promotion.discountPercentage}%</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          {formatDate(promotion.startsAt)} – {formatDate(promotion.endsAt)}
                        </TableCell>
                        <TableCell>
                          <Chip size="small" label={status.label} color={status.color} />
                        </TableCell>
                        <TableCell align="right">{promotion.purchases}</TableCell>
                        <TableCell align="right">{formatMoney(promotion.revenue)}</TableCell>
                        <TableCell align="right">
                          {promotion.isActive ? (
                            promotion.status !== "ended" && (
                              <Button
                                size="small"
                                color="warning"
                                disabled={busyId === promotion._id}
                                onClick={() =>
                                  toggle(
                                    promotion._id,
                                    () => adminService.setPromotionActive(promotion._id, false),
                                    `Promoción de "${promotion.courseTitle}" desactivada`,
                                  )
                                }
                              >
                                Desactivar
                              </Button>
                            )
                          ) : (
                            promotion.status === "disabled" &&
                            new Date(promotion.endsAt) > new Date() && (
                              <Button
                                size="small"
                                disabled={busyId === promotion._id}
                                onClick={() =>
                                  toggle(
                                    promotion._id,
                                    () => adminService.setPromotionActive(promotion._id, true),
                                    `Promoción de "${promotion.courseTitle}" activada`,
                                  )
                                }
                              >
                                Activar
                              </Button>
                            )
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        ) : tab === "giftCards" ? (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Tarjeta</TableCell>
                  <TableCell>Código</TableCell>
                  <TableCell sx={{ minWidth: 180 }}>Curso</TableCell>
                  <TableCell align="right">Usos</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.giftCards.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      Todavía no hay tarjetas de regalo.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.giftCards.map((giftCard) => (
                    <TableRow key={giftCard._id} hover>
                      <TableCell>{giftCard.name}</TableCell>
                      <TableCell sx={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {giftCard.code}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{giftCard.courseTitle}</Typography>
                        {giftCard.teacherName && (
                          <Typography variant="caption" color="text.secondary">
                            {giftCard.teacherName}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {giftCard.redeemedCount} / {giftCard.maxRedemptions}
                      </TableCell>
                      <TableCell>
                        {!giftCard.isActive ? (
                          <Chip size="small" label="Desactivada" color="warning" />
                        ) : giftCard.isExhausted ? (
                          <Chip size="small" label="Agotada" />
                        ) : (
                          <Chip size="small" label="Activa" color="success" />
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          color={giftCard.isActive ? "warning" : "primary"}
                          disabled={busyId === giftCard._id}
                          onClick={() =>
                            toggle(
                              giftCard._id,
                              () => adminService.setGiftCardActive(giftCard._id, !giftCard.isActive),
                              giftCard.isActive
                                ? `Tarjeta ${giftCard.code} desactivada; su código ya no se puede canjear`
                                : `Tarjeta ${giftCard.code} activada`,
                            )
                          }
                        >
                          {giftCard.isActive ? "Desactivar" : "Activar"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, pt: 2 }}>
              Las becas las asigna el maestro a cada alumno desde su sección de Promociones. Aquí
              puedes revisarlas y desactivarlas.
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ minWidth: 180 }}>Alumno</TableCell>
                    <TableCell align="right">Descuento</TableCell>
                    <TableCell>Asignada por</TableCell>
                    <TableCell align="right">Compras con beca</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.scholarships.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 4, color: "text.secondary" }}>
                        Todavía no hay becas.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.scholarships.map((scholarship) => (
                      <TableRow key={scholarship._id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={500}>
                            {scholarship.studentName || "Sin nombre"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {scholarship.studentEmail}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">{scholarship.discountPercentage}%</TableCell>
                        <TableCell>{scholarship.teacherName || "—"}</TableCell>
                        <TableCell align="right">{scholarship.purchases}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={scholarship.isActive ? "Activa" : "Desactivada"}
                            color={scholarship.isActive ? "success" : "warning"}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            color={scholarship.isActive ? "warning" : "primary"}
                            disabled={busyId === scholarship._id}
                            onClick={() =>
                              toggle(
                                scholarship._id,
                                () =>
                                  adminService.setScholarshipActive(
                                    scholarship._id,
                                    !scholarship.isActive,
                                  ),
                                scholarship.isActive ? "Beca desactivada" : "Beca activada",
                              )
                            }
                          >
                            {scholarship.isActive ? "Desactivar" : "Activar"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </Paper>

      <Dialog
        open={!!promotionForm}
        onClose={() => !isSaving && setPromotionForm(null)}
        fullWidth
        maxWidth="xs"
      >
        <form onSubmit={savePromotion}>
          <DialogTitle>Nueva promoción</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              El descuento se aplica automáticamente al precio del curso durante las fechas
              indicadas. Si el alumno tiene beca, se usa el descuento mayor.
            </DialogContentText>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {dialogError}
              </Alert>
            )}
            {promotionForm && (
              <Box display="flex" flexDirection="column" gap={2}>
                <TextField
                  select
                  label="Curso"
                  value={promotionForm.courseId}
                  onChange={(e) => setPromotionForm({ ...promotionForm, courseId: e.target.value })}
                  required
                >
                  {courseOptions}
                </TextField>
                <TextField
                  label="Descuento"
                  type="number"
                  value={promotionForm.discountPercentage}
                  onChange={(e) =>
                    setPromotionForm({ ...promotionForm, discountPercentage: e.target.value })
                  }
                  inputProps={{ min: 1, max: 99 }}
                  InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                  required
                />
                <Box display="flex" gap={2}>
                  <TextField
                    label="Desde"
                    type="date"
                    value={promotionForm.startsAt}
                    onChange={(e) => setPromotionForm({ ...promotionForm, startsAt: e.target.value })}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                    required
                  />
                  <TextField
                    label="Hasta"
                    type="date"
                    value={promotionForm.endsAt}
                    onChange={(e) => setPromotionForm({ ...promotionForm, endsAt: e.target.value })}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                    required
                  />
                </Box>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPromotionForm(null)} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? "Creando..." : "Crear promoción"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={!!giftCardForm}
        onClose={() => !isSaving && setGiftCardForm(null)}
        fullWidth
        maxWidth="xs"
      >
        <form onSubmit={saveGiftCard}>
          <DialogTitle>Nueva tarjeta de regalo</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              Quien canjee el código obtiene el curso gratis, hasta agotar los usos.
            </DialogContentText>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {dialogError}
              </Alert>
            )}
            {giftCardForm && (
              <Box display="flex" flexDirection="column" gap={2}>
                <TextField
                  select
                  label="Curso"
                  value={giftCardForm.courseId}
                  onChange={(e) => setGiftCardForm({ ...giftCardForm, courseId: e.target.value })}
                  required
                >
                  {courseOptions}
                </TextField>
                <TextField
                  label="Nombre interno"
                  placeholder="Ej. Sorteo de diciembre"
                  value={giftCardForm.name}
                  onChange={(e) => setGiftCardForm({ ...giftCardForm, name: e.target.value })}
                  inputProps={{ maxLength: 120 }}
                  required
                />
                <TextField
                  label="Código"
                  value={giftCardForm.code}
                  onChange={(e) =>
                    setGiftCardForm({ ...giftCardForm, code: e.target.value.toUpperCase() })
                  }
                  helperText="Formato ABCD-EFGH"
                  inputProps={{ maxLength: 9, style: { fontFamily: "monospace" } }}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title="Generar otro código">
                          <IconButton
                            size="small"
                            aria-label="Generar otro código"
                            onClick={() =>
                              setGiftCardForm({ ...giftCardForm, code: generateGiftCode() })
                            }
                          >
                            <Autorenew fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  }}
                  required
                />
                <TextField
                  label="Número de usos"
                  type="number"
                  value={giftCardForm.maxRedemptions}
                  onChange={(e) =>
                    setGiftCardForm({ ...giftCardForm, maxRedemptions: e.target.value })
                  }
                  inputProps={{ min: 1, step: 1 }}
                  required
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setGiftCardForm(null)} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? "Creando..." : "Crear tarjeta"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </AdminLayout>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  CircularProgress,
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
import { AdminLayout } from "../components/AdminLayout/AdminLayout";
import {
  AdminReport,
  adminService,
  formatMoney,
  roleLabels,
  UserRole,
} from "../services/adminService";

const rolePluralLabels: Record<UserRole, string> = {
  estudiante: "Estudiantes",
  maestro: "Maestros",
  admin: "Administradores",
};

const toInputDate = (date: Date) => date.toISOString().slice(0, 10);
const daysAgo = (days: number) => toInputDate(new Date(Date.now() - days * 86400000));

const presets = [
  { label: "7 días", days: 7 },
  { label: "30 días", days: 30 },
  { label: "90 días", days: 90 },
  { label: "12 meses", days: 365 },
];

const formatPeriod = (period: string, granularity: "day" | "month") => {
  const date = new Date(
    granularity === "month" ? `${period}-01T00:00:00Z` : `${period}T00:00:00Z`,
  );
  return new Intl.DateTimeFormat(
    "es-MX",
    granularity === "month"
      ? { month: "short", year: "numeric", timeZone: "UTC" }
      : { day: "numeric", month: "short", timeZone: "UTC" },
  ).format(date);
};

function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <Paper sx={{ p: 2.5, height: "100%" }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5 }}>
        {value}
      </Typography>
      {detail && (
        <Typography variant="caption" color="text.secondary">
          {detail}
        </Typography>
      )}
    </Paper>
  );
}

function RevenueChart({ report }: { report: AdminReport }) {
  const { series } = report.sales;
  const { granularity } = report.range;
  const [showTable, setShowTable] = useState(false);
  const maxRevenue = Math.max(...series.map((item) => item.revenue), 0);
  const labelIndexes = new Set([0, Math.floor((series.length - 1) / 2), series.length - 1]);

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
          gap: 1,
        }}
      >
        <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
          Ingresos por {granularity === "month" ? "mes" : "día"}
        </Typography>
        <Button size="small" onClick={() => setShowTable((prev) => !prev)}>
          {showTable ? "Ver gráfica" : "Ver tabla"}
        </Button>
      </Box>

      {showTable ? (
        <TableContainer sx={{ maxHeight: 320 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Periodo</TableCell>
                <TableCell align="right">Compras</TableCell>
                <TableCell align="right">Ingresos</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {series.map((item) => (
                <TableRow key={item.period}>
                  <TableCell>{formatPeriod(item.period, granularity)}</TableCell>
                  <TableCell align="right">{item.purchases}</TableCell>
                  <TableCell align="right">{formatMoney(item.revenue)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : maxRevenue === 0 ? (
        <Box sx={{ py: 6, textAlign: "center" }}>
          <Typography color="text.secondary">
            No hubo ventas pagadas en este periodo.
          </Typography>
        </Box>
      ) : (
        <Box
          role="img"
          aria-label={`Gráfica de ingresos. Máximo ${formatMoney(maxRevenue)} en un ${granularity === "month" ? "mes" : "día"}.`}
        >
          <Box sx={{ display: "flex", gap: 1 }}>
            {/* Eje Y: solo máximo y cero, en tinta de texto secundaria */}
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: 200,
                textAlign: "right",
                minWidth: 56,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {formatMoney(maxRevenue)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatMoney(0)}
              </Typography>
            </Box>
            <Box
              sx={{
                flex: 1,
                height: 200,
                display: "flex",
                alignItems: "flex-end",
                gap: "2px",
                borderBottom: 1,
                borderTop: 1,
                borderColor: "divider",
                borderTopStyle: "dashed",
              }}
            >
              {series.map((item) => (
                <Tooltip
                  key={item.period}
                  arrow
                  title={
                    <Box>
                      <strong>{formatPeriod(item.period, granularity)}</strong>
                      <br />
                      {formatMoney(item.revenue)} · {item.purchases}{" "}
                      {item.purchases === 1 ? "compra" : "compras"}
                    </Box>
                  }
                >
                  {/* El área de hover ocupa toda la columna, no solo la barra */}
                  <Box
                    sx={{
                      flex: 1,
                      height: "100%",
                      display: "flex",
                      alignItems: "flex-end",
                      cursor: "default",
                      "&:hover > div": { bgcolor: "primary.dark" },
                    }}
                  >
                    <Box
                      sx={{
                        width: "100%",
                        maxWidth: 28,
                        mx: "auto",
                        height:
                          item.revenue > 0
                            ? `${Math.max(2, (item.revenue / maxRevenue) * 100)}%`
                            : 0,
                        bgcolor: "primary.main",
                        borderRadius: "4px 4px 0 0",
                        transition: "background-color 0.15s",
                      }}
                    />
                  </Box>
                </Tooltip>
              ))}
            </Box>
          </Box>
          <Box sx={{ display: "flex", ml: "64px", mt: 0.5 }}>
            {series.map((item, index) => (
              <Box key={item.period} sx={{ flex: 1, minWidth: 0, textAlign: "center" }}>
                {labelIndexes.has(index) && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    noWrap
                    sx={{ display: "block", overflow: "visible" }}
                  >
                    {formatPeriod(item.period, granularity)}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Paper>
  );
}

export default function AdminReportsPage() {
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(toInputDate(new Date()));
  const [report, setReport] = useState<AdminReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async (rangeFrom: string, rangeTo: string) => {
    setIsLoading(true);
    setError("");
    try {
      setReport(await adminService.getReports(rangeFrom, rangeTo));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los reportes");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport(daysAgo(29), toInputDate(new Date()));
  }, [loadReport]);

  const applyPreset = (days: number) => {
    const newFrom = daysAgo(days - 1);
    const newTo = toInputDate(new Date());
    setFrom(newFrom);
    setTo(newTo);
    void loadReport(newFrom, newTo);
  };

  const roleRows = useMemo(
    () =>
      report
        ? (Object.keys(roleLabels) as UserRole[]).map((role) => ({
            role,
            total: report.users.byRole[role] ?? 0,
          }))
        : [],
    [report],
  );

  return (
    <AdminLayout
      pageKey="admin"
      title="Reportes"
      subtitle="Ventas, usuarios y cursos más vendidos"
    >
      {/* Filtros en una sola fila arriba de los datos */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void loadReport(from, to);
          }}
          sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}
        >
          <ButtonGroup size="small" variant="outlined">
            {presets.map((preset) => (
              <Button key={preset.days} onClick={() => applyPreset(preset.days)}>
                {preset.label}
              </Button>
            ))}
          </ButtonGroup>
          <TextField
            label="Desde"
            type="date"
            size="small"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="Hasta"
            type="date"
            size="small"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <Button type="submit" variant="contained" disabled={isLoading}>
            Aplicar
          </Button>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {isLoading && !report ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        report && (
          <Box sx={{ opacity: isLoading ? 0.5 : 1, transition: "opacity 0.2s" }}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, 1fr)",
                  md: "repeat(4, 1fr)",
                },
                gap: 2,
                mb: 3,
              }}
            >
              <StatTile
                label="Ingresos del periodo"
                value={formatMoney(report.sales.revenue)}
                detail={`Histórico: ${formatMoney(report.sales.allTime.revenue)}`}
              />
              <StatTile
                label="Inscripciones del periodo"
                value={String(report.sales.purchases)}
                detail={`${report.sales.paidPurchases} pagadas · ${report.sales.freePurchases} gratis o con regalo`}
              />
              <StatTile
                label="Usuarios activos"
                value={String(report.users.activeLast30Days)}
                detail="Iniciaron sesión en los últimos 30 días"
              />
              <StatTile
                label="Usuarios nuevos"
                value={String(report.users.newInRange)}
                detail={`${report.users.studentsWithCourseActivity} alumnos avanzaron en un curso`}
              />
            </Box>

            <Box sx={{ mb: 3 }}>
              <RevenueChart report={report} />
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" },
                gap: 3,
              }}
            >
              <Paper sx={{ p: { xs: 2, sm: 3 } }}>
                <Typography variant="h6" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
                  Cursos más vendidos
                </Typography>
                {report.topCourses.length === 0 ? (
                  <Typography color="text.secondary">
                    Sin ventas en este periodo.
                  </Typography>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>#</TableCell>
                          <TableCell>Curso</TableCell>
                          <TableCell align="right">Inscripciones</TableCell>
                          <TableCell align="right">Ingresos</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {report.topCourses.map((course, index) => (
                          <TableRow key={course.courseId}>
                            <TableCell>{index + 1}</TableCell>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                {course.title}
                              </Typography>
                              {course.instructorName && (
                                <Typography variant="caption" color="text.secondary">
                                  {course.instructorName}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell align="right">{course.purchases}</TableCell>
                            <TableCell align="right">{formatMoney(course.revenue)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Paper>

              <Paper sx={{ p: { xs: 2, sm: 3 } }}>
                <Typography variant="h6" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
                  Usuarios
                </Typography>
                <Table size="small">
                  <TableBody>
                    {roleRows.map((row) => (
                      <TableRow key={row.role}>
                        <TableCell>{rolePluralLabels[row.role]}</TableCell>
                        <TableCell align="right">{row.total}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell>Cuentas desactivadas</TableCell>
                      <TableCell align="right">{report.users.inactive}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Total</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {report.users.total}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </Paper>
            </Box>
          </Box>
        )
      )}
    </AdminLayout>
  );
}

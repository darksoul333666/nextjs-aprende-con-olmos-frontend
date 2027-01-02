"use client";

import React, { useState } from "react";
import {
  Box,
  Button,
  IconButton,
  LinearProgress,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CheckCircle,
  Close,
  ErrorOutline,
  ExpandLess,
  ExpandMore,
  Refresh,
} from "@mui/icons-material";
import type { VideoUploadJob } from "../../hooks/useVideoUploadQueue";

interface VideoUploadPanelProps {
  jobs: VideoUploadJob[];
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onClearFinished: () => void;
}

const statusText = (job: VideoUploadJob) => {
  switch (job.status) {
    case "waiting":
      return "En espera";
    case "uploading":
      return `Subiendo ${job.progress}%`;
    case "finishing":
      return "Terminando...";
    case "done":
      return "Subido. Bunny lo está procesando";
    case "canceled":
      return "Cancelado";
    default:
      return job.error || "Error al subir";
  }
};

// Panel flotante con el avance de cada video; el maestro puede seguir editando el curso
export function VideoUploadPanel({
  jobs,
  onCancel,
  onRetry,
  onClearFinished,
}: VideoUploadPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  if (!jobs.length) return null;

  const active = jobs.filter((job) =>
    ["waiting", "uploading", "finishing"].includes(job.status),
  );
  const done = jobs.filter((job) => job.status === "done").length;
  const failed = jobs.filter((job) => job.status === "error").length;
  const overall = Math.round(
    jobs
      .filter((job) => job.status !== "canceled")
      .reduce((sum, job) => sum + (job.status === "done" ? 100 : job.progress), 0) /
      Math.max(1, jobs.filter((job) => job.status !== "canceled").length),
  );

  const title = active.length
    ? `Subiendo videos: ${done} de ${jobs.filter((job) => job.status !== "canceled").length} listos`
    : failed
      ? `${failed} ${failed === 1 ? "video no se pudo subir" : "videos no se pudieron subir"}`
      : "Videos subidos";

  return (
    <Paper
      elevation={8}
      sx={{
        position: "fixed",
        right: { xs: 8, sm: 24 },
        bottom: { xs: 8, sm: 24 },
        width: { xs: "calc(100% - 16px)", sm: 380 },
        // Debajo de los modales, para no tapar sus botones
        zIndex: (theme) => theme.zIndex.modal - 1,
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1.25,
          display: "flex",
          alignItems: "center",
          gap: 1,
          bgcolor: "primary.main",
          color: "primary.contrastText",
        }}
      >
        <Typography variant="subtitle2" sx={{ flex: 1, fontWeight: 600 }}>
          {title}
          {active.length > 0 && ` · ${overall}%`}
        </Typography>
        <IconButton
          size="small"
          color="inherit"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Mostrar subidas" : "Ocultar subidas"}
        >
          {collapsed ? <ExpandLess /> : <ExpandMore />}
        </IconButton>
        {!active.length && (
          <IconButton
            size="small"
            color="inherit"
            onClick={onClearFinished}
            aria-label="Cerrar panel de subidas"
          >
            <Close />
          </IconButton>
        )}
      </Box>
      {active.length > 0 && (
        <LinearProgress variant="determinate" value={overall} />
      )}

      {!collapsed && (
        <Box sx={{ maxHeight: 320, overflowY: "auto" }}>
          {jobs.map((job) => (
            <Box
              key={job.id}
              sx={{
                px: 2,
                py: 1.25,
                borderBottom: 1,
                borderColor: "divider",
                opacity: job.status === "canceled" ? 0.6 : 1,
              }}
            >
              <Box display="flex" alignItems="center" gap={1}>
                {job.status === "done" && (
                  <CheckCircle color="success" fontSize="small" />
                )}
                {job.status === "error" && (
                  <ErrorOutline color="error" fontSize="small" />
                )}
                <Typography variant="body2" noWrap sx={{ flex: 1 }} title={job.fileName}>
                  {job.isReplacement ? `Reemplazo: ${job.title}` : job.title}
                </Typography>
                {job.status === "error" && (
                  <Tooltip title="Reintentar">
                    <IconButton size="small" onClick={() => onRetry(job.id)}>
                      <Refresh fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
                {["waiting", "uploading", "finishing", "error"].includes(job.status) && (
                  <Tooltip title="Cancelar">
                    <IconButton size="small" onClick={() => onCancel(job.id)}>
                      <Close fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
              {(job.status === "uploading" || job.status === "finishing") && (
                <LinearProgress
                  variant={job.status === "finishing" ? "indeterminate" : "determinate"}
                  value={job.progress}
                  sx={{ my: 0.75, borderRadius: 1 }}
                />
              )}
              <Typography
                variant="caption"
                color={job.status === "error" ? "error" : "text.secondary"}
              >
                {statusText(job)}
              </Typography>
            </Box>
          ))}
          {!active.length && (
            <Box sx={{ p: 1, textAlign: "right" }}>
              <Button size="small" onClick={onClearFinished}>
                Limpiar lista
              </Button>
            </Box>
          )}
        </Box>
      )}
    </Paper>
  );
}

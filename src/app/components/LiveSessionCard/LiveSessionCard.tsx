"use client";

import React from "react";
import { alpha, Box, Button, Chip, Paper, Typography, useTheme } from "@mui/material";
import { EventAvailable, Videocam } from "@mui/icons-material";
import {
  formatSessionDate,
  LiveSession,
  platformLabels,
} from "../../services/liveSessionService";

const stateChips: Record<
  LiveSession["state"],
  { label: string; color: "error" | "primary" | "default" | "warning" }
> = {
  live: { label: "En vivo ahora", color: "error" },
  upcoming: { label: "Próxima", color: "primary" },
  ended: { label: "Terminó", color: "default" },
  cancelled: { label: "Cancelada", color: "warning" },
};

// Fecha en formato de Google Calendar: 20270105T180000Z
const toCalendarDate = (value: string) =>
  new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const getCalendarUrl = (session: LiveSession) => {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${session.title} · ${session.courseTitle}`,
    dates: `${toCalendarDate(session.startsAt)}/${toCalendarDate(session.endsAt)}`,
    details: [session.description, session.meetingUrl ? `Enlace: ${session.meetingUrl}` : ""]
      .filter(Boolean)
      .join("\n\n"),
    location: session.meetingUrl ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

interface LiveSessionCardProps {
  session: LiveSession;
  // Botones extra (editar, cancelar) para el maestro
  actions?: React.ReactNode;
}

/** Tarjeta de una clase en vivo: fecha, curso, plataforma y botón para entrar. */
export const LiveSessionCard: React.FC<LiveSessionCardProps> = ({ session, actions }) => {
  const theme = useTheme();
  const start = new Date(session.startsAt);
  const chip = stateChips[session.state];
  const isOver = session.state === "ended" || session.state === "cancelled";

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 2.5 },
        display: "flex",
        gap: 2,
        alignItems: "flex-start",
        opacity: isOver ? 0.75 : 1,
        borderColor: session.state === "live" ? "error.main" : undefined,
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          width: 64,
          textAlign: "center",
          borderRadius: 2,
          py: 1,
          backgroundColor: alpha(theme.palette.primary.main, 0.1),
          color: "primary.main",
        }}
      >
        <Typography variant="caption" sx={{ textTransform: "uppercase", fontWeight: 600 }}>
          {start.toLocaleDateString("es-MX", { month: "short" }).replace(".", "")}
        </Typography>
        <Typography variant="h5" fontWeight={700} lineHeight={1.1}>
          {start.getDate()}
        </Typography>
        <Typography variant="caption">
          {start.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
        </Typography>
      </Box>

      <Box flex={1} minWidth={0}>
        <Box display="flex" gap={1} flexWrap="wrap" alignItems="center" mb={0.5}>
          <Chip size="small" label={chip.label} color={chip.color} />
          <Chip size="small" variant="outlined" label={platformLabels[session.platform]} />
        </Box>
        <Typography
          variant="subtitle1"
          fontWeight={600}
          sx={{ textDecoration: session.state === "cancelled" ? "line-through" : "none" }}
        >
          {session.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {session.courseTitle} · {formatSessionDate(session.startsAt)} · {session.durationMinutes} min
        </Typography>
        {session.description && (
          <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-wrap" }}>
            {session.description}
          </Typography>
        )}

        <Box display="flex" gap={1} flexWrap="wrap" mt={1.5}>
          {!isOver && session.meetingUrl && (
            <>
              <Button
                variant={session.canJoin ? "contained" : "outlined"}
                color={session.state === "live" ? "error" : "primary"}
                size="small"
                startIcon={<Videocam />}
                href={session.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Entrar a la clase
              </Button>
              {session.state === "upcoming" && (
                <Button
                  size="small"
                  startIcon={<EventAvailable />}
                  href={getCalendarUrl(session)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Agregar a mi calendario
                </Button>
              )}
            </>
          )}
          {actions}
        </Box>
      </Box>
    </Paper>
  );
};

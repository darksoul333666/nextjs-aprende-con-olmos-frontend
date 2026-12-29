"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Typography,
} from "@mui/material";
import { Videocam } from "@mui/icons-material";
import Link from "next/link";
import { Navbar } from "../components/Navigation/Navbar";
import { LiveSessionCard } from "../components/LiveSessionCard/LiveSessionCard";
import { useAuth } from "../contexts/AuthContext";
import { LiveSession, liveSessionService } from "../services/liveSessionService";

export default function LiveClassesPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;
    liveSessionService
      .getMine()
      .then((data) => setSessions(data.sessions))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "No se pudieron cargar tus clases en vivo"),
      )
      .finally(() => setIsLoading(false));
  }, [isAuthenticated]);

  if (isAuthLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  const upcoming = sessions.filter((session) => session.state !== "ended");
  const past = sessions.filter((session) => session.state === "ended").reverse();

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar currentPage="live-classes" />
      <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Box display="flex" alignItems="center" gap={1.5} mb={1}>
          <Videocam color="primary" sx={{ fontSize: { xs: 28, md: 36 } }} />
          <Typography variant="h4" component="h1" fontWeight={700}>
            Clases en vivo
          </Typography>
        </Box>
        <Typography variant="body1" color="text.secondary" mb={3}>
          Las sesiones en vivo de tus cursos. Te avisamos por correo cuando se programa una y una
          hora antes de que empiece.
        </Typography>

        {!isAuthenticated || user?.role !== "estudiante" ? (
          <Alert severity="info">Inicia sesión con tu cuenta de alumno para ver tus clases en vivo.</Alert>
        ) : isLoading ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        ) : error ? (
          <Alert severity="error">{error}</Alert>
        ) : (
          <>
            {upcoming.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="h6" gutterBottom>
                  No tienes clases en vivo programadas
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={2}>
                  Cuando el maestro de alguno de tus cursos programe una, aparecerá aquí.
                </Typography>
                <Button component={Link} href="/my-courses" variant="outlined">
                  Ir a mis cursos
                </Button>
              </Paper>
            ) : (
              <Box display="flex" flexDirection="column" gap={2}>
                {upcoming.map((session) => (
                  <LiveSessionCard key={session._id} session={session} />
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
    </Box>
  );
}

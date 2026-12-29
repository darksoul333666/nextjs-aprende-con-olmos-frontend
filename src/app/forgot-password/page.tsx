"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Link,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { LockReset } from "@mui/icons-material";
import { authService } from "../services/authService";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const message = await authService.forgotPassword(email.trim());
      setSuccessMessage(message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar el enlace. Inténtalo de nuevo",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#f8f9fa",
        display: "flex",
        alignItems: "center",
        py: 4,
      }}
    >
      <Container maxWidth="sm" sx={{ px: { xs: 2, sm: 3 } }}>
        <Paper sx={{ p: { xs: 3, sm: 4 }, textAlign: "center" }}>
          <LockReset sx={{ fontSize: 60, color: "primary.main", mb: 2 }} />
          <Typography
            variant="h4"
            component="h1"
            gutterBottom
            sx={{ fontWeight: 700, fontSize: { xs: "1.5rem", sm: "2.125rem" } }}
          >
            ¿Olvidaste tu contraseña?
          </Typography>

          {successMessage ? (
            <>
              <Alert severity="success" sx={{ mt: 3, textAlign: "left" }}>
                {successMessage}. Revisa tu bandeja de entrada y la carpeta de
                spam. El enlace vence en 60 minutos.
              </Alert>
              <Button href="/login" variant="contained" fullWidth sx={{ mt: 3 }}>
                Volver a iniciar sesión
              </Button>
            </>
          ) : (
            <>
              <Typography variant="body1" color="text.secondary">
                Escribe el correo de tu cuenta y te enviaremos un enlace para
                crear una nueva contraseña.
              </Typography>

              <Box component="form" onSubmit={handleSubmit} sx={{ mt: 3 }}>
                {error && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                  </Alert>
                )}

                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  sx={{ mb: 2 }}
                />

                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  size="large"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <CircularProgress size={24} color="inherit" />
                  ) : (
                    "Enviar enlace"
                  )}
                </Button>
              </Box>

              <Box sx={{ mt: 3 }}>
                <Link href="/login" variant="body2">
                  Volver a iniciar sesión
                </Link>
              </Box>
            </>
          )}
        </Paper>
      </Container>
    </Box>
  );
}

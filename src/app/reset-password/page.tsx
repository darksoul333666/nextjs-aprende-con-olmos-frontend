"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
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
import { LockReset, Visibility, VisibilityOff } from "@mui/icons-material";
import { authService } from "../services/authService";

const MIN_PASSWORD_LENGTH = 6;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const isTokenFormatValid = /^[a-f0-9]{64}$/.test(token);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(
        `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setIsSubmitting(true);
    try {
      const message = await authService.resetPassword(token, password);
      setSuccessMessage(message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo restablecer la contraseña",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isTokenFormatValid) {
    return (
      <>
        <Alert severity="error" sx={{ mt: 3, textAlign: "left" }}>
          El enlace de recuperación no es válido. Revisa que lo hayas copiado
          completo o solicita uno nuevo.
        </Alert>
        <Button
          href="/forgot-password"
          variant="contained"
          fullWidth
          sx={{ mt: 3 }}
        >
          Solicitar un nuevo enlace
        </Button>
      </>
    );
  }

  if (successMessage) {
    return (
      <>
        <Alert severity="success" sx={{ mt: 3, textAlign: "left" }}>
          {successMessage}
        </Alert>
        <Button href="/login" variant="contained" fullWidth sx={{ mt: 3 }}>
          Iniciar sesión
        </Button>
      </>
    );
  }

  const visibilityToggle = (
    <Button
      onClick={() => setShowPassword((prev) => !prev)}
      sx={{ minWidth: "auto", p: 1 }}
      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
    >
      {showPassword ? <VisibilityOff /> : <Visibility />}
    </Button>
  );

  return (
    <>
      <Typography variant="body1" color="text.secondary">
        Escribe tu nueva contraseña.
      </Typography>

      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 3 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2, textAlign: "left" }}>
            {error}
            {error.includes("venció") && (
              <>
                {" "}
                <Link href="/forgot-password">Solicitar un nuevo enlace</Link>
              </>
            )}
          </Alert>
        )}

        <TextField
          fullWidth
          label="Nueva contraseña"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoFocus
          helperText={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
          sx={{ mb: 2 }}
          InputProps={{ endAdornment: visibilityToggle }}
        />

        <TextField
          fullWidth
          label="Confirmar contraseña"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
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
            "Guardar contraseña"
          )}
        </Button>
      </Box>
    </>
  );
}

export default function ResetPasswordPage() {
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
            Restablecer contraseña
          </Typography>

          <Suspense fallback={<CircularProgress sx={{ mt: 3 }} />}>
            <ResetPasswordForm />
          </Suspense>
        </Paper>
      </Container>
    </Box>
  );
}

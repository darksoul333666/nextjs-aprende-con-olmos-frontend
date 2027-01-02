"use client";

import React, { Suspense, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { CardGiftcard, Login, PlayArrow } from "@mui/icons-material";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "../components/Navigation/Navbar";
import { useAuth } from "../contexts/AuthContext";
import { giftCardService } from "../services/giftCardService";

// Página a la que lleva el enlace que el maestro comparte (p. ej. por WhatsApp):
// /canjear?codigo=ABCD-EFGH. Si el alumno no ha entrado, inicia sesión o se registra y regresa aquí.
function RedeemContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [code, setCode] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [error, setError] = useState("");
  const [redeemed, setRedeemed] = useState<{ courseId: string; courseTitle?: string } | null>(null);

  useEffect(() => {
    const fromLink = searchParams.get("codigo") || searchParams.get("code");
    if (fromLink) setCode(fromLink.trim().toUpperCase());
  }, [searchParams]);

  const returnPath = `/canjear${code ? `?codigo=${encodeURIComponent(code)}` : ""}`;
  const isStudent = user?.role === "estudiante";

  const handleRedeem = async () => {
    if (!code.trim()) return;
    try {
      setIsRedeeming(true);
      setError("");
      setRedeemed(await giftCardService.redeemGiftCard(code));
    } catch (redeemError) {
      setError(
        redeemError instanceof Error && redeemError.message
          ? redeemError.message
          : "No se pudo canjear el código",
      );
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, md: 8 } }}>
      <Paper sx={{ p: { xs: 3, md: 4 }, textAlign: "center" }}>
        <CardGiftcard color="primary" sx={{ fontSize: 56, mb: 1 }} />
        <Typography variant="h4" component="h1" fontWeight="bold" gutterBottom>
          Canjear código
        </Typography>

        {redeemed ? (
          <>
            <Alert severity="success" sx={{ my: 3, textAlign: "left" }}>
              ¡Listo! Ya tienes acceso
              {redeemed.courseTitle ? ` a "${redeemed.courseTitle}"` : " al curso"}.
            </Alert>
            <Button
              variant="contained"
              size="large"
              startIcon={<PlayArrow />}
              onClick={() => router.push(`/course/${redeemed.courseId}`)}
            >
              Ir al curso
            </Button>
          </>
        ) : (
          <>
            <Typography color="text.secondary" sx={{ mb: 3 }}>
              Escribe el código que te compartieron para obtener el curso gratis.
            </Typography>
            <TextField
              fullWidth
              label="Código"
              placeholder="ABCD-EFGH"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              onKeyDown={(event) => {
                if (event.key === "Enter" && isStudent) handleRedeem();
              }}
              slotProps={{
                htmlInput: {
                  style: { textAlign: "center", letterSpacing: 3, fontFamily: "monospace", fontSize: 22 },
                  autoCapitalize: "characters",
                },
              }}
              sx={{ mb: 2 }}
            />
            {error && (
              <Alert severity="error" sx={{ mb: 2, textAlign: "left" }}>
                {error}
              </Alert>
            )}

            {isLoading ? (
              <CircularProgress />
            ) : !isAuthenticated ? (
              <>
                <Alert severity="info" sx={{ mb: 2, textAlign: "left" }}>
                  Inicia sesión o crea tu cuenta para canjear el código. Después
                  regresarás aquí con el código ya escrito.
                </Alert>
                <Button
                  variant="contained"
                  size="large"
                  fullWidth
                  startIcon={<Login />}
                  onClick={() =>
                    router.push(`/login?redirect=${encodeURIComponent(returnPath)}`)
                  }
                >
                  Entrar o registrarme
                </Button>
              </>
            ) : !isStudent ? (
              <Alert severity="warning" sx={{ textAlign: "left" }}>
                Los códigos los canjean los alumnos. Entra con una cuenta de alumno
                para usarlo.
              </Alert>
            ) : (
              <Button
                variant="contained"
                size="large"
                fullWidth
                onClick={handleRedeem}
                disabled={isRedeeming || !code.trim()}
                startIcon={
                  isRedeeming ? <CircularProgress size={20} color="inherit" /> : <CardGiftcard />
                }
              >
                Canjear
              </Button>
            )}
          </>
        )}
      </Paper>
    </Container>
  );
}

export default function RedeemPage() {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f8f9fa" }}>
      <Navbar currentPage="redeem" />
      <Suspense fallback={null}>
        <RedeemContent />
      </Suspense>
    </Box>
  );
}

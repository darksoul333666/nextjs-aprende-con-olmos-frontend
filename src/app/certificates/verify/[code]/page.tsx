"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Alert,
  Box,
  CircularProgress,
  Container,
  Divider,
  Paper,
  Typography,
} from "@mui/material";
import { Verified, WorkspacePremium } from "@mui/icons-material";
import {
  CertificateVerification,
  certificateService,
} from "../../../services/certificateService";

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("es-MX", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(value));

export default function VerifyCertificatePage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [certificate, setCertificate] =
    useState<CertificateVerification | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    certificateService
      .verify(code)
      .then((data) => !cancelled && setCertificate(data))
      .catch(
        (err) =>
          !cancelled &&
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo verificar el certificado",
          ),
      )
      .finally(() => !cancelled && setIsLoading(false));

    return () => {
      cancelled = true;
    };
  }, [code]);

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
          <WorkspacePremium sx={{ fontSize: 60, color: "primary.main", mb: 1 }} />
          <Typography
            variant="h5"
            component="h1"
            gutterBottom
            sx={{ fontWeight: 700 }}
          >
            Verificación de certificado
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Folio {code}
          </Typography>

          {isLoading && <CircularProgress sx={{ mt: 4 }} />}

          {!isLoading && error && (
            <Alert severity="error" sx={{ mt: 3, textAlign: "left" }}>
              {error}. Revisa que el folio esté escrito igual que en el
              certificado.
            </Alert>
          )}

          {!isLoading && certificate && (
            <>
              <Alert
                icon={<Verified />}
                severity="success"
                sx={{ mt: 3, textAlign: "left" }}
              >
                Este certificado es auténtico y fue emitido por Aprendiendo con
                Olmos.
              </Alert>
              <Box sx={{ mt: 3, textAlign: "left" }}>
                <Typography variant="caption" color="text.secondary">
                  Alumno
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  {certificate.studentName}
                </Typography>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary">
                  Curso
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {certificate.courseTitle}
                </Typography>
                {certificate.instructorName && (
                  <Typography variant="body2" color="text.secondary">
                    Instructor: {certificate.instructorName}
                  </Typography>
                )}
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary">
                  Fecha de finalización
                </Typography>
                <Typography variant="body1">
                  {formatDate(certificate.completedAt)}
                </Typography>
              </Box>
            </>
          )}
        </Paper>
      </Container>
    </Box>
  );
}

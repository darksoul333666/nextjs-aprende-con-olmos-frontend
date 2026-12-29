"use client";

import React, { useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from "@mui/material";
import { WorkspacePremium } from "@mui/icons-material";
import {
  CertificateNameRequiredError,
  certificateService,
} from "../../services/certificateService";

interface CertificateButtonProps {
  courseId: string;
  defaultName?: string;
  fullWidth?: boolean;
}

export function CertificateButton({
  courseId,
  defaultName = "",
  fullWidth,
}: CertificateButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");
  const [isNameDialogOpen, setIsNameDialogOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [nameError, setNameError] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);

  const download = async () => {
    setError("");
    setIsDownloading(true);
    try {
      await certificateService.download(courseId);
    } catch (err) {
      if (err instanceof CertificateNameRequiredError) {
        setIsNameDialogOpen(true);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo descargar el certificado",
        );
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError("");

    const cleanName = name.trim().replace(/\s+/g, " ");
    if (cleanName.length < 3) {
      setNameError("Escribe tu nombre completo");
      return;
    }

    setIsSavingName(true);
    try {
      await certificateService.setName(courseId, cleanName);
      setIsNameDialogOpen(false);
      await download();
    } catch (err) {
      setNameError(
        err instanceof Error ? err.message : "No se pudo guardar el nombre",
      );
    } finally {
      setIsSavingName(false);
    }
  };

  return (
    <>
      <Button
        variant="outlined"
        color="success"
        startIcon={
          isDownloading ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            <WorkspacePremium />
          )
        }
        onClick={download}
        disabled={isDownloading}
        fullWidth={fullWidth}
      >
        Descargar certificado
      </Button>

      {error && (
        <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Dialog
        open={isNameDialogOpen}
        onClose={() => !isSavingName && setIsNameDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <form onSubmit={handleSaveName}>
          <DialogTitle>¿Qué nombre aparecerá en tu certificado?</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              Escribe tu nombre completo tal como quieres que aparezca. Revisa
              bien la ortografía: después no se podrá cambiar.
            </DialogContentText>
            {nameError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {nameError}
              </Alert>
            )}
            <TextField
              autoFocus
              fullWidth
              label="Nombre completo"
              value={name}
              onChange={(e) => setName(e.target.value)}
              inputProps={{ maxLength: 80 }}
              autoComplete="name"
            />
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setIsNameDialogOpen(false)}
              disabled={isSavingName}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={isSavingName}>
              {isSavingName ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                "Guardar y descargar"
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}

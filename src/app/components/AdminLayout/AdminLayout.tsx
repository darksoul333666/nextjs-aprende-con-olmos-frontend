"use client";

import React from "react";
import { Alert, Box, CircularProgress, Container, Typography } from "@mui/material";
import { Navbar } from "../Navigation/Navbar";
import { useAuth } from "../../contexts/AuthContext";

interface AdminLayoutProps {
  pageKey: "admin" | "admin-users" | "admin-courses" | "admin-promotions";
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** Marco común de las páginas del panel: barra, título y bloqueo para quien no es admin. */
export function AdminLayout({
  pageKey,
  title,
  subtitle,
  actions,
  children,
}: AdminLayoutProps) {
  const { user, isLoading } = useAuth();

  let content: React.ReactNode;
  if (isLoading) {
    content = (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  } else if (user?.role !== "admin") {
    content = (
      <Alert severity="error">
        Esta sección es solo para administradores.
      </Alert>
    );
  } else {
    content = (
      <>
        <Box
          sx={{
            mb: 3,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "flex-start", sm: "center" },
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Box>
            <Typography
              variant="h4"
              component="h1"
              sx={{ fontWeight: 700, fontSize: { xs: "1.6rem", sm: "2rem" } }}
            >
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="body1" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          {actions}
        </Box>
        {children}
      </>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar currentPage={pageKey} />
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 }, px: { xs: 2, md: 3 } }}>
        {content}
      </Container>
    </Box>
  );
}

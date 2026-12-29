"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  List,
  Pagination,
  Paper,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { NotificationsNone } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { Navbar } from "../components/Navigation/Navbar";
import { NotificationItem } from "../components/Notifications/NotificationItem";
import { useAuth } from "../contexts/AuthContext";
import {
  AppNotification,
  NotificationList,
  notificationService,
} from "../services/notificationService";

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NotificationList | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setData(
        await notificationService.list({
          page,
          limit: PAGE_SIZE,
          unread: filter === "unread",
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las notificaciones");
    } finally {
      setIsLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/login");
      return;
    }
    if (isAuthenticated) void load();
  }, [isAuthLoading, isAuthenticated, load, router]);

  const handleClick = async (notification: AppNotification) => {
    if (!notification.isRead) {
      setData((prev) =>
        prev && {
          ...prev,
          unreadCount: Math.max(0, prev.unreadCount - 1),
          notifications: prev.notifications.map((item) =>
            item._id === notification._id ? { ...item, isRead: true } : item,
          ),
        },
      );
      try {
        await notificationService.markRead(notification._id);
      } catch {
        // Si falla, la notificación sigue como no leída la próxima vez
      }
    }
    if (notification.link) router.push(notification.link);
  };

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllRead();
      if (filter === "unread") {
        setPage(1);
        void load();
      } else {
        setData((prev) =>
          prev && {
            ...prev,
            unreadCount: 0,
            notifications: prev.notifications.map((item) => ({ ...item, isRead: true })),
          },
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron marcar las notificaciones");
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar currentPage="notifications" />
      <Container maxWidth="sm" sx={{ py: { xs: 2, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Typography variant="h4" component="h1" fontWeight={700} mb={2}>
          Notificaciones
        </Typography>

        <Box display="flex" justifyContent="space-between" alignItems="center" gap={1} mb={2} flexWrap="wrap">
          <Tabs
            value={filter}
            onChange={(_, value: "all" | "unread") => {
              setFilter(value);
              setPage(1);
            }}
          >
            <Tab value="all" label="Todas" />
            <Tab
              value="unread"
              label={`Sin leer${data && data.unreadCount > 0 ? ` (${data.unreadCount})` : ""}`}
            />
          </Tabs>
          {data && data.unreadCount > 0 && (
            <Button size="small" onClick={handleMarkAll}>
              Marcar todas como leídas
            </Button>
          )}
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} action={<Button size="small" onClick={load}>Reintentar</Button>}>
            {error}
          </Alert>
        )}

        <Paper>
          {isLoading && !data ? (
            <Box display="flex" justifyContent="center" py={6}>
              <CircularProgress />
            </Box>
          ) : !data || data.notifications.length === 0 ? (
            <Box sx={{ p: 5, textAlign: "center" }}>
              <NotificationsNone sx={{ fontSize: 48, color: "text.disabled" }} />
              <Typography color="text.secondary">
                {filter === "unread"
                  ? "No tienes notificaciones sin leer."
                  : "No tienes notificaciones todavía."}
              </Typography>
            </Box>
          ) : (
            <List disablePadding sx={{ opacity: isLoading ? 0.6 : 1 }}>
              {data.notifications.map((notification, index) => (
                <React.Fragment key={notification._id}>
                  {index > 0 && <Divider component="li" />}
                  <NotificationItem notification={notification} onClick={handleClick} />
                </React.Fragment>
              ))}
            </List>
          )}
        </Paper>

        {data && data.pagination.pages > 1 && (
          <Box display="flex" justifyContent="center" mt={3}>
            <Pagination
              count={data.pagination.pages}
              page={page}
              onChange={(_, value) => setPage(value)}
              color="primary"
            />
          </Box>
        )}

        <Typography variant="caption" color="text.secondary" display="block" textAlign="center" mt={2}>
          Las notificaciones se borran automáticamente después de 6 meses.
        </Typography>
      </Container>
    </Box>
  );
}

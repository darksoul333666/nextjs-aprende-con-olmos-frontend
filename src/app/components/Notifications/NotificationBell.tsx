"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  List,
  Popover,
  Tooltip,
  Typography,
} from "@mui/material";
import { Notifications, NotificationsNone } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import {
  AppNotification,
  notificationService,
  NOTIFICATIONS_CHANGED_EVENT,
} from "../../services/notificationService";
import { NotificationItem } from "./NotificationItem";

const POLL_INTERVAL_MS = 60_000;
const PREVIEW_SIZE = 8;

export const NotificationBell: React.FC = () => {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCount = useCallback(async () => {
    try {
      setUnreadCount(await notificationService.getUnreadCount());
    } catch {
      // Sin conexión o sesión vencida: se reintenta en el siguiente ciclo
    }
  }, []);

  // Conteo al cargar, cada minuto mientras la pestaña está visible y al volver a ella
  useEffect(() => {
    void refreshCount();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshCount();
    }, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshCount();
    };
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadCount: number }>).detail;
      if (typeof detail?.unreadCount === "number") setUnreadCount(detail.unreadCount);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
    };
  }, [refreshCount]);

  const handleOpen = async (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
    setIsLoading(true);
    setError(null);
    try {
      const data = await notificationService.list({ limit: PREVIEW_SIZE });
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las notificaciones");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => setAnchorEl(null);

  const handleItemClick = (notification: AppNotification) => {
    if (!notification.isRead) {
      setItems((prev) =>
        prev.map((item) =>
          item._id === notification._id ? { ...item, isRead: true } : item,
        ),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      void notificationService.markRead(notification._id).catch(() => undefined);
    }
    handleClose();
    if (notification.link) router.push(notification.link);
  };

  const handleMarkAll = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllRead();
    } catch {
      void refreshCount();
    }
  };

  const label =
    unreadCount > 0
      ? `Notificaciones: ${unreadCount} sin leer`
      : "Notificaciones";

  return (
    <>
      <Tooltip title="Notificaciones">
        <IconButton
          onClick={handleOpen}
          aria-label={label}
          sx={{ mr: 1 }}
          color={anchorEl ? "primary" : "default"}
        >
          <Badge badgeContent={unreadCount} color="error" max={99}>
            {unreadCount > 0 ? <Notifications /> : <NotificationsNone />}
          </Badge>
        </IconButton>
      </Tooltip>
      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: { sx: { width: { xs: "calc(100vw - 16px)", sm: 380 }, maxWidth: 380, mt: 1 } },
        }}
      >
        <Box
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 2, py: 1.25 }}
        >
          <Typography variant="subtitle1" fontWeight={600}>
            Notificaciones
          </Typography>
          {unreadCount > 0 && (
            <Button size="small" onClick={handleMarkAll}>
              Marcar todas como leídas
            </Button>
          )}
        </Box>
        <Divider />
        {isLoading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress size={24} />
          </Box>
        ) : error ? (
          <Typography variant="body2" color="error" sx={{ p: 2 }}>
            {error}
          </Typography>
        ) : items.length === 0 ? (
          <Box sx={{ p: 4, textAlign: "center" }}>
            <NotificationsNone sx={{ fontSize: 40, color: "text.disabled" }} />
            <Typography variant="body2" color="text.secondary">
              No tienes notificaciones todavía.
            </Typography>
          </Box>
        ) : (
          <List disablePadding sx={{ maxHeight: 420, overflowY: "auto" }}>
            {items.map((notification) => (
              <NotificationItem
                key={notification._id}
                notification={notification}
                onClick={handleItemClick}
                dense
              />
            ))}
          </List>
        )}
        <Divider />
        <Box sx={{ p: 1, textAlign: "center" }}>
          <Button
            size="small"
            fullWidth
            onClick={() => {
              handleClose();
              router.push("/notifications");
            }}
          >
            Ver todas
          </Button>
        </Box>
      </Popover>
    </>
  );
};

export default NotificationBell;

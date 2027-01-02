"use client";

import React from "react";
import { alpha, Box, ListItemButton, Typography } from "@mui/material";
import {
  ChatBubbleOutline,
  ConfirmationNumber,
  Forum,
  Gavel,
  PersonAdd,
  School,
  ShoppingBag,
  Videocam,
  VideocamOff,
  WorkspacePremium,
} from "@mui/icons-material";
import {
  AppNotification,
  NotificationType,
} from "../../services/notificationService";

const typeIcons: Record<NotificationType, React.ReactElement> = {
  purchase_completed: <ShoppingBag fontSize="small" />,
  new_student: <PersonAdd fontSize="small" />,
  comment_new: <Forum fontSize="small" />,
  comment_reply: <Forum fontSize="small" />,
  ticket_new: <ConfirmationNumber fontSize="small" />,
  ticket_message: <ConfirmationNumber fontSize="small" />,
  ticket_status: <ConfirmationNumber fontSize="small" />,
  course_moderation: <Gavel fontSize="small" />,
  course_deleted: <Gavel fontSize="small" />,
  certificate_issued: <WorkspacePremium fontSize="small" />,
  live_session_scheduled: <Videocam fontSize="small" />,
  live_session_updated: <Videocam fontSize="small" />,
  live_session_cancelled: <VideocamOff fontSize="small" />,
  live_session_reminder: <Videocam fontSize="small" />,
  chat_message: <ChatBubbleOutline fontSize="small" />,
};

export const formatNotificationDate = (value: string) => {
  const date = new Date(value);
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 24 * 60) return `hace ${Math.round(minutes / 60)} h`;
  if (minutes < 7 * 24 * 60) return `hace ${Math.round(minutes / (24 * 60))} d`;
  return date.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
};

export const NotificationItem: React.FC<{
  notification: AppNotification;
  onClick: (notification: AppNotification) => void;
  dense?: boolean;
}> = ({ notification, onClick, dense = false }) => (
  <ListItemButton
    onClick={() => onClick(notification)}
    sx={{
      alignItems: "flex-start",
      gap: 1.5,
      py: dense ? 1.25 : 1.75,
      bgcolor: notification.isRead ? "transparent" : "action.hover",
    }}
  >
    <Box
      sx={{
        mt: 0.25,
        width: 32,
        height: 32,
        flexShrink: 0,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: (theme) =>
          notification.isRead
            ? theme.palette.grey[100]
            : alpha(theme.palette.primary.main, 0.12),
        color: notification.isRead ? "text.secondary" : "primary.main",
      }}
      aria-hidden
    >
      {typeIcons[notification.type] || <School fontSize="small" />}
    </Box>
    <Box flex={1} minWidth={0}>
      <Typography
        variant="body2"
        fontWeight={notification.isRead ? 400 : 600}
        sx={{ wordBreak: "break-word" }}
      >
        {notification.title}
      </Typography>
      {notification.body && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            display: "-webkit-box",
            WebkitLineClamp: dense ? 2 : 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            wordBreak: "break-word",
          }}
        >
          {notification.body}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary">
        {formatNotificationDate(notification.createdAt)}
      </Typography>
    </Box>
    {!notification.isRead && (
      <Box
        sx={{
          mt: 1,
          width: 8,
          height: 8,
          borderRadius: "50%",
          bgcolor: "primary.main",
          flexShrink: 0,
        }}
        aria-label="No leída"
      />
    )}
  </ListItemButton>
);

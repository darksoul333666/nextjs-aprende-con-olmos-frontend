"use client";

import React from "react";
import { Badge, IconButton, Tooltip } from "@mui/material";
import { ChatBubbleOutline } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { useChat } from "../../contexts/ChatContext";

/** Acceso a Mensajes con el número de conversaciones sin leer. */
export const ChatNavButton: React.FC = () => {
  const router = useRouter();
  const { enabled, unreadCount } = useChat();
  if (!enabled) return null;
  return (
    <Tooltip title="Mensajes">
      <IconButton
        color="inherit"
        onClick={() => router.push("/mensajes")}
        aria-label={unreadCount ? `Mensajes, ${unreadCount} sin leer` : "Mensajes"}
      >
        <Badge badgeContent={unreadCount} color="error" max={99}>
          <ChatBubbleOutline />
        </Badge>
      </IconButton>
    </Tooltip>
  );
};

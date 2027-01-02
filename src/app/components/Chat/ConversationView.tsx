"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  CircularProgress,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import { ArrowBack, Send } from "@mui/icons-material";
import {
  child,
  Database,
  limitToLast,
  orderByChild,
  push,
  query,
  ref,
  serverTimestamp,
  set,
  update,
} from "firebase/database";
import { useDatabaseListData } from "reactfire";
import {
  chatService,
  ChatConversation,
  ChatMessage,
} from "../../services/chatService";

const MAX_MESSAGE_LENGTH = 2000;
const PAGE_SIZE = 200;

export const getOtherParticipant = (conversation: ChatConversation, uid: string) =>
  conversation.studentId === uid
    ? { name: conversation.teacherName, avatar: conversation.teacherAvatar, label: "Maestro" }
    : { name: conversation.studentName, avatar: conversation.studentAvatar, label: "Alumno" };

const formatTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

const formatDay = (timestamp: number) => {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
};

interface ConversationViewProps {
  db: Database;
  uid: string;
  conversation: ChatConversation;
  onBack?: () => void;
}

export const ConversationView: React.FC<ConversationViewProps> = ({
  db,
  uid,
  conversation,
  onBack,
}) => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const other = getOtherParticipant(conversation, uid);

  const messagesQuery = useMemo(
    () =>
      query(
        ref(db, `messages/${conversation.id}`),
        orderByChild("createdAt"),
        limitToLast(PAGE_SIZE),
      ),
    [db, conversation.id],
  );
  const { status, data } = useDatabaseListData<ChatMessage>(messagesQuery, {
    idField: "id",
  });
  const messages = useMemo(() => data || [], [data]);

  // Bajar al último mensaje
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, conversation.id]);

  // Marcar como leída mientras está abierta y visible
  const lastMessage = conversation.lastMessage;
  const myReadAt = conversation.readAt?.[uid] || 0;
  useEffect(() => {
    const markRead = () => {
      if (
        document.visibilityState === "visible" &&
        lastMessage &&
        lastMessage.senderId !== uid &&
        lastMessage.createdAt > myReadAt
      ) {
        set(ref(db, `conversations/${conversation.id}/readAt/${uid}`), serverTimestamp()).catch(
          () => undefined,
        );
        chatService.markNotificationsRead(conversation.id).catch(() => undefined);
      }
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [db, uid, conversation.id, lastMessage, myReadAt]);

  const handleSend = async () => {
    const clean = text.trim();
    if (!clean || sending) return;
    if (clean.length > MAX_MESSAGE_LENGTH) {
      setError(`El mensaje puede tener hasta ${MAX_MESSAGE_LENGTH} caracteres.`);
      return;
    }
    setSending(true);
    setError("");
    try {
      const messageId = push(child(ref(db), `messages/${conversation.id}`)).key;
      // Mensaje, vista previa y orden de la conversación en una sola escritura
      await update(ref(db), {
        [`messages/${conversation.id}/${messageId}`]: {
          senderId: uid,
          text: clean,
          createdAt: serverTimestamp(),
        },
        [`conversations/${conversation.id}/lastMessage`]: {
          senderId: uid,
          text: clean.slice(0, 200),
          createdAt: serverTimestamp(),
        },
        [`conversations/${conversation.id}/updatedAt`]: serverTimestamp(),
      });
      setText("");
      chatService.notify(conversation.id).catch(() => undefined);
    } catch {
      setError("No se pudo enviar el mensaje. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 2,
          py: 1.5,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        {onBack && (
          <IconButton onClick={onBack} aria-label="Volver a los mensajes" edge="start">
            <ArrowBack />
          </IconButton>
        )}
        <Avatar src={other.avatar || undefined} sx={{ bgcolor: "primary.main" }}>
          {other.name.charAt(0).toUpperCase()}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={600} noWrap>
            {other.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {other.label}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", px: { xs: 1.5, md: 3 }, py: 2, bgcolor: "grey.50" }}>
        {status === "loading" && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        )}
        {status === "error" && (
          <Alert severity="error">No se pudieron cargar los mensajes.</Alert>
        )}
        {status === "success" && messages.length === 0 && (
          <Typography color="text.secondary" textAlign="center" sx={{ py: 6 }}>
            Aún no hay mensajes. Escribe el primero.
          </Typography>
        )}
        {messages.map((message, index) => {
          const mine = message.senderId === uid;
          const previous = messages[index - 1];
          const showDay =
            !previous ||
            new Date(previous.createdAt).toDateString() !==
              new Date(message.createdAt).toDateString();
          return (
            <React.Fragment key={message.id}>
              {showDay && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", textAlign: "center", my: 1.5 }}
                >
                  {formatDay(message.createdAt)}
                </Typography>
              )}
              <Box sx={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start", mb: 1 }}>
                <Box
                  sx={{
                    maxWidth: { xs: "85%", md: "70%" },
                    px: 1.5,
                    py: 1,
                    borderRadius: 2,
                    borderBottomRightRadius: mine ? 4 : 16,
                    borderBottomLeftRadius: mine ? 16 : 4,
                    bgcolor: mine ? "primary.main" : "background.paper",
                    color: mine ? "primary.contrastText" : "text.primary",
                    boxShadow: mine ? 0 : 1,
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                  >
                    {message.text}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ display: "block", textAlign: "right", opacity: 0.75, mt: 0.25 }}
                  >
                    {formatTime(message.createdAt)}
                  </Typography>
                </Box>
              </Box>
            </React.Fragment>
          );
        })}
        <div ref={bottomRef} />
      </Box>

      <Box sx={{ borderTop: 1, borderColor: "divider", p: 1.5, bgcolor: "background.paper" }}>
        {error && (
          <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError("")}>
            {error}
          </Alert>
        )}
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
          <TextField
            fullWidth
            multiline
            maxRows={5}
            size="small"
            placeholder="Escribe un mensaje…"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              // Enter envía; Shift + Enter hace salto de línea
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                handleSend();
              }
            }}
            slotProps={{ htmlInput: { maxLength: MAX_MESSAGE_LENGTH, "aria-label": "Mensaje" } }}
          />
          <IconButton
            color="primary"
            onClick={handleSend}
            disabled={!text.trim() || sending}
            aria-label="Enviar mensaje"
          >
            {sending ? <CircularProgress size={22} /> : <Send />}
          </IconButton>
        </Box>
      </Box>
    </Box>
  );
};

export default ConversationView;

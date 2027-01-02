"use client";

import React, { Suspense, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Close, Chat as ChatIcon, Edit } from "@mui/icons-material";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "../components/Navigation/Navbar";
import { useAuth } from "../contexts/AuthContext";
import { useChat } from "../contexts/ChatContext";
import {
  ConversationView,
  getOtherParticipant,
} from "../components/Chat/ConversationView";
import {
  chatService,
  ChatContact,
  isConversationUnread,
} from "../services/chatService";

const formatListDate = (timestamp?: number) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
};

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const { user, isAuthenticated, isLoading } = useAuth();
  const chat = useChat();
  const selectedId = searchParams.get("c");

  const [contactsOpen, setContactsOpen] = useState(false);
  const [contacts, setContacts] = useState<ChatContact[] | null>(null);
  const [contactsError, setContactsError] = useState("");
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent("/mensajes")}`);
    }
  }, [isLoading, isAuthenticated, router]);

  const selectConversation = (id: string | null) => {
    router.replace(id ? `/mensajes?c=${id}` : "/mensajes");
  };

  const openContacts = async () => {
    setContactsOpen(true);
    setContactsError("");
    try {
      setContacts(await chatService.getContacts());
    } catch {
      setContactsError("No se pudieron cargar tus contactos.");
    }
  };

  const handleStart = async (contact: ChatContact) => {
    setStarting(contact.userId);
    setContactsError("");
    try {
      const conversationId = await chatService.startConversation({ userId: contact.userId });
      setContactsOpen(false);
      selectConversation(conversationId);
    } catch (error) {
      setContactsError(error instanceof Error ? error.message : "No se pudo iniciar la conversación.");
    } finally {
      setStarting(null);
    }
  };

  const selected = chat.conversations.find((c) => c.id === selectedId) || null;
  const isTeacher = user?.role === "maestro";
  const showList = !isMobile || !selectedId;
  const showConversation = !isMobile || !!selectedId;

  let body: React.ReactNode;
  if (isLoading || !isAuthenticated) {
    body = (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  } else if (user?.role !== "estudiante" && user?.role !== "maestro") {
    body = <Alert severity="info">La mensajería es para alumnos y maestros.</Alert>;
  } else if (!chat.enabled) {
    body = <Alert severity="warning">La mensajería no está disponible por ahora.</Alert>;
  } else if (chat.error) {
    body = <Alert severity="error">{chat.error}</Alert>;
  } else if (!chat.ready || !chat.conversationsLoaded) {
    body = (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  } else {
    body = (
      <Paper
        sx={{
          display: "flex",
          height: { xs: "calc(100vh - 140px)", md: "calc(100vh - 170px)" },
          minHeight: 420,
          overflow: "hidden",
        }}
      >
        {showList && (
          <Box
            sx={{
              width: { xs: "100%", md: 340 },
              flexShrink: 0,
              borderRight: { md: 1 },
              borderColor: { md: "divider" },
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                px: 2,
                py: 1.5,
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              <Typography variant="h6" fontWeight={600}>
                Mensajes
              </Typography>
              <Button size="small" variant="contained" startIcon={<Edit />} onClick={openContacts}>
                Nuevo
              </Button>
            </Box>
            <List sx={{ flex: 1, overflowY: "auto", py: 0 }}>
              {chat.conversations.length === 0 && (
                <Box sx={{ textAlign: "center", px: 3, py: 6 }}>
                  <ChatIcon sx={{ fontSize: 48, color: "text.disabled", mb: 1 }} />
                  <Typography color="text.secondary" gutterBottom>
                    Aún no tienes conversaciones.
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {isTeacher
                      ? "Escríbele a cualquiera de tus alumnos con el botón Nuevo."
                      : "Escríbele al maestro de tus cursos con el botón Nuevo."}
                  </Typography>
                </Box>
              )}
              {chat.conversations.map((conversation) => {
                const other = getOtherParticipant(conversation, chat.uid!);
                const unread = isConversationUnread(conversation, chat.uid!);
                const last = conversation.lastMessage;
                return (
                  <ListItemButton
                    key={conversation.id}
                    selected={conversation.id === selectedId}
                    onClick={() => selectConversation(conversation.id)}
                    sx={{ borderBottom: 1, borderColor: "divider", py: 1.25 }}
                  >
                    <ListItemAvatar>
                      <Badge color="primary" variant="dot" invisible={!unread} overlap="circular">
                        <Avatar src={other.avatar || undefined} sx={{ bgcolor: "primary.main" }}>
                          {other.name.charAt(0).toUpperCase()}
                        </Avatar>
                      </Badge>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                          <Typography variant="body2" fontWeight={unread ? 700 : 500} noWrap>
                            {other.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                            {formatListDate(last?.createdAt || conversation.updatedAt)}
                          </Typography>
                        </Box>
                      }
                      secondary={
                        <Typography
                          variant="body2"
                          color={unread ? "text.primary" : "text.secondary"}
                          fontWeight={unread ? 600 : 400}
                          noWrap
                          component="span"
                          sx={{ display: "block" }}
                        >
                          {last
                            ? `${last.senderId === chat.uid ? "Tú: " : ""}${last.text}`
                            : "Sin mensajes todavía"}
                        </Typography>
                      }
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </Box>
        )}

        {showConversation && (
          <Box sx={{ flex: 1, minWidth: 0, minHeight: 0 }}>
            {selected && chat.db && chat.uid ? (
              <ConversationView
                key={selected.id}
                db={chat.db}
                uid={chat.uid}
                conversation={selected}
                onBack={isMobile ? () => selectConversation(null) : undefined}
              />
            ) : selectedId ? (
              <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
                <CircularProgress />
              </Box>
            ) : (
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  height: "100%",
                  color: "text.secondary",
                  px: 3,
                  textAlign: "center",
                }}
              >
                <ChatIcon sx={{ fontSize: 64, color: "text.disabled", mb: 1 }} />
                <Typography>Elige una conversación o empieza una nueva.</Typography>
              </Box>
            )}
          </Box>
        )}
      </Paper>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f8f9fa" }}>
      <Navbar currentPage="messages" />
      <Container maxWidth="lg" sx={{ py: { xs: 1.5, md: 3 }, px: { xs: 1, md: 3 } }}>
        {body}
      </Container>

      <Dialog open={contactsOpen} onClose={() => setContactsOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {isTeacher ? "Escribirle a un alumno" : "Escribirle a un maestro"}
          <IconButton onClick={() => setContactsOpen(false)} aria-label="Cerrar">
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          {contactsError && (
            <Alert severity="error" sx={{ m: 2 }}>
              {contactsError}
            </Alert>
          )}
          {contacts === null && !contactsError && (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress size={28} />
            </Box>
          )}
          {contacts?.length === 0 && (
            <Typography color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
              {isTeacher
                ? "Todavía no tienes alumnos inscritos."
                : "Cuando compres un curso podrás escribirle a su maestro."}
            </Typography>
          )}
          <List sx={{ py: 0 }}>
            {contacts?.map((contact) => (
              <ListItemButton
                key={contact.userId}
                onClick={() => handleStart(contact)}
                disabled={!!starting}
                sx={{ borderBottom: 1, borderColor: "divider" }}
              >
                <ListItemAvatar>
                  <Avatar src={contact.avatar || undefined} sx={{ bgcolor: "primary.main" }}>
                    {contact.name.charAt(0).toUpperCase()}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={contact.name}
                  secondary={contact.courses.join(", ")}
                  secondaryTypographyProps={{ noWrap: true }}
                />
                {starting === contact.userId && <CircularProgress size={20} />}
              </ListItemButton>
            ))}
          </List>
        </DialogContent>
      </Dialog>
    </Box>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}

"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getApps, initializeApp } from "firebase/app";
import {
  Auth,
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  signInWithCustomToken,
  signOut,
} from "firebase/auth";
import {
  connectDatabaseEmulator,
  Database,
  equalTo,
  getDatabase,
  orderByChild,
  query,
  ref,
} from "firebase/database";
import { useDatabaseListData } from "reactfire";
import { useAuth } from "./AuthContext";
import {
  firebaseConfig,
  isChatConfigured,
  useFirebaseEmulator,
} from "../lib/firebaseConfig";
import {
  chatService,
  ChatConversation,
  isConversationUnread,
} from "../services/chatService";

interface ChatContextValue {
  // Hay configuración de Firebase y el usuario es alumno o maestro
  enabled: boolean;
  // Ya entró a Firebase como este usuario: se pueden leer y escribir mensajes
  ready: boolean;
  uid: string | null;
  db: Database | null;
  conversations: ChatConversation[];
  conversationsLoaded: boolean;
  unreadCount: number;
  error: string;
}

const ChatContext = createContext<ChatContextValue>({
  enabled: false,
  ready: false,
  uid: null,
  db: null,
  conversations: [],
  conversationsLoaded: false,
  unreadCount: 0,
  error: "",
});

export const useChat = () => useContext(ChatContext);

let emulatorsConnected = false;

const initFirebase = (): { auth: Auth; db: Database } => {
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getDatabase(app);
  if (useFirebaseEmulator && !emulatorsConnected) {
    emulatorsConnected = true;
    try {
      if (!auth.emulatorConfig) {
        connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      }
      connectDatabaseEmulator(db, "127.0.0.1", 9000);
    } catch {
      // Con recarga en caliente las instancias ya estaban conectadas
    }
  }
  return { auth, db };
};

/** Escucha en tiempo real las conversaciones del usuario. */
const ConversationsListener: React.FC<{
  db: Database;
  uid: string;
  role: "estudiante" | "maestro";
  onChange: (conversations: ChatConversation[] | null) => void;
}> = ({ db, uid, role, onChange }) => {
  const conversationsQuery = useMemo(
    () =>
      query(
        ref(db, "conversations"),
        orderByChild(role === "maestro" ? "teacherId" : "studentId"),
        equalTo(uid),
      ),
    [db, uid, role],
  );
  const { status, data } = useDatabaseListData<ChatConversation>(
    conversationsQuery,
    { idField: "id" },
  );

  useEffect(() => {
    if (status === "success") onChange(data || []);
  }, [status, data, onChange]);

  return null;
};

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, isAuthenticated } = useAuth();
  const [auth, setAuth] = useState<Auth | null>(null);
  const [db, setDb] = useState<Database | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [conversations, setConversations] = useState<ChatConversation[] | null>(null);
  const [error, setError] = useState("");

  const chatUserId =
    isAuthenticated && user && (user.role === "estudiante" || user.role === "maestro")
      ? user._id
      : null;
  const enabled = isChatConfigured && !!chatUserId;

  // Firebase solo se inicia en el navegador
  useEffect(() => {
    if (!isChatConfigured) return;
    const { auth: firebaseAuth, db: database } = initFirebase();
    setAuth(firebaseAuth);
    setDb(database);
    return onAuthStateChanged(firebaseAuth, (firebaseUser) => {
      setFirebaseUid(firebaseUser?.uid ?? null);
      setAuthChecked(true);
    });
  }, []);

  // Entrar a Firebase como el usuario de la app (o salir al cerrar sesión)
  useEffect(() => {
    if (!auth || !authChecked) return;
    if (!chatUserId) {
      if (auth.currentUser) signOut(auth).catch(() => undefined);
      setConversations(null);
      return;
    }
    if (firebaseUid === chatUserId) return;

    let cancelled = false;
    setConversations(null);
    (async () => {
      try {
        const token = await chatService.getToken();
        if (!cancelled) await signInWithCustomToken(auth, token);
        if (!cancelled) setError("");
      } catch {
        if (!cancelled) setError("No se pudo conectar la mensajería");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [auth, authChecked, chatUserId, firebaseUid]);

  const ready = enabled && !!db && firebaseUid === chatUserId;

  const sortedConversations = useMemo(
    () =>
      [...(conversations || [])].sort(
        (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
      ),
    [conversations],
  );
  const unreadCount = useMemo(
    () =>
      chatUserId
        ? sortedConversations.filter((c) => isConversationUnread(c, chatUserId)).length
        : 0,
    [sortedConversations, chatUserId],
  );

  const value: ChatContextValue = {
    enabled,
    ready,
    uid: ready ? chatUserId : null,
    db,
    conversations: ready ? sortedConversations : [],
    conversationsLoaded: ready && conversations !== null,
    unreadCount: ready ? unreadCount : 0,
    error,
  };

  return (
    <ChatContext.Provider value={value}>
      {ready && db && chatUserId && (
        <ConversationsListener
          key={chatUserId}
          db={db}
          uid={chatUserId}
          role={user!.role as "estudiante" | "maestro"}
          onChange={setConversations}
        />
      )}
      {children}
    </ChatContext.Provider>
  );
};

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "plan-tools-chats-v1";
const MAX_STORED_MSG = 200;

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptySession() {
  return {
    id: uid(),
    title: "新对话",
    updatedAt: Date.now(),
    messages: [],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const s = createEmptySession();
      return { sessions: [s], activeId: s.id };
    }
    const p = JSON.parse(raw);
    if (!p.sessions?.length || !p.activeId) {
      const s = createEmptySession();
      return { sessions: [s], activeId: s.id };
    }
    return { sessions: p.sessions, activeId: p.activeId };
  } catch {
    const s = createEmptySession();
    return { sessions: [s], activeId: s.id };
  }
}

function save(data) {
  try {
    const trimmed = {
      ...data,
      sessions: data.sessions.map((s) => ({
        ...s,
        messages: s.messages.slice(-MAX_STORED_MSG),
      })),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* ignore quota */
  }
}

/** @param {{ role: string; content: string }[]} messages */
export function messagesForApi(messages) {
  const list = messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: String(m.content ?? "") }));
  return list.slice(-24);
}

export function useChatSessions() {
  const [data, setData] = useState(load);

  useEffect(() => {
    const t = setTimeout(() => save(data), 250);
    return () => clearTimeout(t);
  }, [data]);

  const activeSession =
    data.sessions.find((s) => s.id === data.activeId) ?? data.sessions[0];

  const setActiveId = useCallback((id) => {
    setData((d) => ({ ...d, activeId: id }));
  }, []);

  const addSession = useCallback(() => {
    const s = createEmptySession();
    setData((d) => ({
      sessions: [s, ...d.sessions],
      activeId: s.id,
    }));
  }, []);

  const removeSession = useCallback((id) => {
    setData((d) => {
      const next = d.sessions.filter((s) => s.id !== id);
      if (!next.length) {
        const s = createEmptySession();
        return { sessions: [s], activeId: s.id };
      }
      let activeId = d.activeId;
      if (activeId === id) activeId = next[0].id;
      return { sessions: next, activeId };
    });
  }, []);

  const patchSession = useCallback((id, fn) => {
    setData((d) => ({
      ...d,
      sessions: d.sessions.map((s) =>
        s.id === id ? fn({ ...s, updatedAt: Date.now() }) : s
      ),
    }));
  }, []);

  return {
    sessions: data.sessions,
    activeId: data.activeId,
    activeSession,
    setActiveId,
    addSession,
    removeSession,
    patchSession,
  };
}

import { useCallback, useState } from "react";
import { postPlanStream } from "../api/plan.js";
import { messagesForApi, useChatSessions } from "./useChatSessions.js";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function MessageBubble({ msg }) {
  if (msg.role === "user") {
    return (
      <div className="msg-row user">
        <div className="bubble user">{msg.content}</div>
      </div>
    );
  }

  return (
    <div className="msg-row assistant">
      <div className="bubble assistant">
        {msg.err ? (
          <p className="err">{msg.err}</p>
        ) : (
          <div className="reply-text">{msg.content}</div>
        )}
      </div>
    </div>
  );
}

function App() {
  const {
    sessions,
    activeId,
    activeSession,
    setActiveId,
    addSession,
    removeSession,
    patchSession,
  } = useChatSessions();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const sid = activeSession.id;
    const prior = messagesForApi(activeSession.messages);
    const userMsg = { id: uid(), role: "user", content: text };
    const asstId = uid();

    const nextTitle =
      activeSession.messages.length === 0
        ? text.length > 28
          ? `${text.slice(0, 28)}…`
          : text
        : activeSession.title;

    patchSession(sid, (s) => ({
      ...s,
      title: nextTitle,
      messages: [
        ...s.messages,
        userMsg,
        { id: asstId, role: "assistant", content: "" },
      ],
    }));
    setInput("");
    setLoading(true);

    try {
      const final = await postPlanStream(
        { input: text, messages: prior },
        (acc) => {
          patchSession(sid, (s) => ({
            ...s,
            messages: s.messages.map((m) =>
              m.id === asstId ? { ...m, content: acc } : m
            ),
          }));
        }
      );
      patchSession(sid, (s) => ({
        ...s,
        messages: s.messages.map((m) =>
          m.id === asstId ? { ...m, content: final } : m
        ),
      }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      patchSession(sid, (s) => ({
        ...s,
        messages: s.messages.map((m) =>
          m.id === asstId ? { ...m, content: "", err: msg } : m
        ),
      }));
    } finally {
      setLoading(false);
    }
  }, [input, loading, activeSession, patchSession]);

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-head">
          <h1>Agent</h1>
          <button type="button" onClick={addSession}>
            新对话
          </button>
        </div>
        <div className="session-list">
          {sessions.map((s) => (
            <div key={s.id} className="session-row">
              <button
                type="button"
                className={`session-item${s.id === activeId ? " active" : ""}`}
                onClick={() => setActiveId(s.id)}
              >
                <span className="title">{s.title}</span>
              </button>
              <button
                type="button"
                className="session-del"
                title="删除"
                aria-label="删除会话"
                onClick={() => removeSession(s.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </aside>

      <main className="chat-main">
        <div className="messages">
          {activeSession.messages.length === 0 ? (
            <div className="empty-hint">
              需要天气等数据时会自动调用工具；回复为自然语言，不是步骤计划。
            </div>
          ) : (
            activeSession.messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))
          )}
        </div>

        <div className="composer-wrap">
          <div className="composer-inner">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="输入自然语言任务…（Enter 发送，Shift+Enter 换行）"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              onClick={submit}
            >
              {loading ? "生成中…" : "发送"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;

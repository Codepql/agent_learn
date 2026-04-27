import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { postPlanStream } from "../api/plan.js";
import { ChatScrollArea } from "../components/ChatScrollArea.jsx";
import { messagesForApi, useChatSessions } from "../hooks/useChatSessions.js";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function MessageBubble({ msg }) {
  if (msg.role === "user") {
    return (
      <div className="msg-row user">
        <div className="bubble user">
          {msg.attachmentNames?.length ? (
            <div className="attach-tags">
              {msg.attachmentNames.map((n) => (
                <span key={n} className="attach-tag">
                  {n}
                </span>
              ))}
            </div>
          ) : null}
          {msg.content ? (
            <div className="reply-text">{msg.content}</div>
          ) : null}
        </div>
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
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const messagesRef = useRef(null);
  const stickBottomRef = useRef(true);

  const scrollMessagesToEnd = useCallback((behavior) => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: behavior ?? "auto" });
  }, []);

  const onMessagesScroll = useCallback((e) => {
    const el = e.currentTarget;
    const slack = 80;
    stickBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < slack;
  }, []);

  useEffect(() => {
    stickBottomRef.current = true;
  }, [activeId]);

  useLayoutEffect(() => {
    if (!stickBottomRef.current) return;
    scrollMessagesToEnd("auto");
  }, [activeSession.messages, activeId, scrollMessagesToEnd]);

  const submit = useCallback(async () => {
    const text = input.trim();
    const pending = files;
    if ((!text && pending.length === 0) || loading) return;

    stickBottomRef.current = true;
    requestAnimationFrame(() => scrollMessagesToEnd("auto"));

    const sid = activeSession.id;
    const prior = messagesForApi(activeSession.messages);
    const names = pending.map((f) => f.name);
    const userMsg = {
      id: uid(),
      role: "user",
      content: text,
      attachmentNames: names.length ? names : undefined,
    };
    const asstId = uid();

    const titleSeed = text || names[0] || "附件";
    const nextTitle =
      activeSession.messages.length === 0
        ? titleSeed.length > 28
          ? `${titleSeed.slice(0, 28)}…`
          : titleSeed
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
    setFiles([]);
    setLoading(true);

    try {
      const body =
        pending.length > 0
          ? (() => {
              const fd = new FormData();
              fd.append("input", text);
              fd.append("messages", JSON.stringify(prior));
              for (const f of pending) fd.append("files", f);
              return fd;
            })()
          : { input: text, messages: prior };

      const { reply: final, docAppendix } = await postPlanStream(
        body,
        (acc) => {
          patchSession(sid, (s) => ({
            ...s,
            messages: s.messages.map((m) =>
              m.id === asstId ? { ...m, content: acc } : m
            ),
          }));
          if (stickBottomRef.current) {
            requestAnimationFrame(() => scrollMessagesToEnd("auto"));
          }
        }
      );

      const userDisplay = [text, docAppendix && `--- 文档摘录 ---\n${docAppendix}`]
        .filter(Boolean)
        .join("\n\n")
        .trim();

      patchSession(sid, (s) => ({
        ...s,
        messages: s.messages.map((m) => {
          if (m.id === userMsg.id) {
            return {
              ...m,
              content:
                userDisplay ||
                (names.length ? "（已上传附件，见上方标签）" : ""),
            };
          }
          if (m.id === asstId) return { ...m, content: final };
          return m;
        }),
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
  }, [
    input,
    files,
    loading,
    activeSession,
    patchSession,
    scrollMessagesToEnd,
  ]);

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
        <ChatScrollArea
          scrollRef={messagesRef}
          stickBottomRef={stickBottomRef}
          onScroll={onMessagesScroll}
          revision={`${activeId}-${activeSession.messages.length}`}
          scrollToEnd={scrollMessagesToEnd}
        >
          {activeSession.messages.length === 0 ? (
            <div className="empty-hint">
              需要天气等数据时会自动调用工具；回复为自然语言，不是步骤计划。
            </div>
          ) : (
            activeSession.messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))
          )}
        </ChatScrollArea>

        <div className="composer-wrap">
          <div className="composer-inner">
            {files.length > 0 ? (
              <div className="file-chips">
                {files.map((f) => (
                  <span key={`${f.name}-${f.size}`} className="file-chip">
                    {f.name}
                    <button
                      type="button"
                      className="file-chip-x"
                      aria-label="移除"
                      onClick={() =>
                        setFiles((prev) => prev.filter((x) => x !== f))
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="输入自然语言任务…（Enter 发送，Shift+Enter 换行）"
              disabled={loading}
            />
            <div className="composer-actions">
              <label className="btn-upload">
                附件
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/gif,image/webp,.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  disabled={loading}
                  onChange={(e) => {
                    const picked = [...(e.target.files || [])];
                    e.target.value = "";
                    setFiles((prev) => [...prev, ...picked].slice(0, 8));
                  }}
                />
              </label>
              <button
                type="submit"
                disabled={
                  loading || (!input.trim() && files.length === 0)
                }
                onClick={submit}
              >
                {loading ? "生成中…" : "发送"}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;

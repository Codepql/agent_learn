import { useEffect, useRef, useState } from "react";

/**
 * 可滚动消息区 + 底部哨兵 + 未贴底时显示的「回到底部」按钮
 */
export function ChatScrollArea({
  scrollRef,
  stickBottomRef,
  onScroll,
  revision,
  scrollToEnd,
  children,
}) {
  const sentinelRef = useRef(null);
  const [atBottom, setAtBottom] = useState(true);

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel) return;
    const io = new IntersectionObserver(
      ([e]) => setAtBottom(Boolean(e?.isIntersecting)),
      { root, rootMargin: "0px 0px 96px 0px", threshold: 0 }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [scrollRef, revision]);

  return (
    <div className="messages-outer">
      <div className="messages" ref={scrollRef} onScroll={onScroll}>
        {children}
        <div className="scroll-sentinel" ref={sentinelRef} aria-hidden />
      </div>
      {!atBottom ? (
        <button
          type="button"
          className="scroll-to-bottom-fab"
          aria-label="回到底部"
          onClick={() => {
            stickBottomRef.current = true;
            scrollToEnd("smooth");
          }}
        >
          ↓ 到底部
        </button>
      ) : null}
    </div>
  );
}

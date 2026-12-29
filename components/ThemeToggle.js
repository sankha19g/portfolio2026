"use client";

import { useRef, useCallback } from "react";

const LONG_PRESS_MS = 600;

export default function ThemeToggle({ theme, onToggle, onLongPress }) {
  const timerRef = useRef(null);
  const longPressedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handlePressStart = useCallback(() => {
    longPressedRef.current = false;
    clearTimer();
    if (!onLongPress) return;
    timerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      onLongPress();
    }, LONG_PRESS_MS);
  }, [clearTimer, onLongPress]);

  const handlePressEnd = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const handleClick = useCallback(
    (e) => {
      if (longPressedRef.current) {
        e.preventDefault();
        longPressedRef.current = false;
        return;
      }
      onToggle();
    },
    [onToggle]
  );

  return (
    <button
      id="themeToggle"
      onClick={handleClick}
      onMouseDown={handlePressStart}
      onMouseUp={handlePressEnd}
      onMouseLeave={handlePressEnd}
      onTouchStart={handlePressStart}
      onTouchEnd={handlePressEnd}
      onTouchCancel={handlePressEnd}
      onContextMenu={(e) => {
        if (onLongPress) e.preventDefault();
      }}
      aria-label={theme === "dark" ? "Turn on light mode" : "Turn on dark mode"}
      title={theme === "dark" ? "Turn on light mode" : "Turn on dark mode"}
      className="text-xl cursor-pointer bg-transparent border-none transition-transform active:scale-90 flex items-center justify-center p-1.5 select-none"
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}

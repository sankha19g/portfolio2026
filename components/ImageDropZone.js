"use client";

import { useState, useRef, useCallback } from "react";

export default function ImageDropZone({ onFiles, label }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [pasteHint, setPasteHint] = useState("");
  const inputRef = useRef(null);

  const showHint = useCallback((msg) => {
    setPasteHint(msg);
    setTimeout(() => setPasteHint(""), 2500);
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length) onFiles(files);
    },
    [onFiles]
  );

  const handleChange = useCallback(
    (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length) onFiles(files);
      e.target.value = "";
    },
    [onFiles]
  );

  const handlePasteEvent = useCallback(
    (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const files = items
        .filter((item) => item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (files.length) {
        e.preventDefault();
        onFiles(files);
        showHint(`Pasted ${files.length} image${files.length > 1 ? "s" : ""}!`);
      }
    },
    [onFiles, showHint]
  );

  const handlePasteClick = useCallback(
    async (e) => {
      e.stopPropagation();
      if (!navigator.clipboard?.read) {
        showHint("Click the box and press Ctrl+V to paste.");
        return;
      }
      try {
        const items = await navigator.clipboard.read();
        const files = [];
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (imgType) {
            const blob = await item.getType(imgType);
            const ext = imgType.split("/")[1]?.split("+")[0] || "png";
            files.push(
              new File([blob], `pasted-${Date.now()}.${ext}`, { type: imgType })
            );
          }
        }
        if (files.length) {
          onFiles(files);
          showHint(`Pasted ${files.length} image${files.length > 1 ? "s" : ""}!`);
        } else {
          showHint("No image found in clipboard.");
        }
      } catch {
        showHint("Click the box and press Ctrl+V to paste.");
      }
    },
    [onFiles, showHint]
  );

  return (
    <div
      tabIndex={0}
      onDragEnter={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      onPaste={handlePasteEvent}
      className={`rounded-xl border-2 border-dashed flex flex-col items-center justify-center py-6 gap-3 transition-all cursor-pointer outline-none focus:border-[#7b3ff2] ${
        isDragOver ? "drop-zone-active" : ""
      }`}
      style={{ borderColor: isDragOver ? "#7b3ff2" : "var(--border-color)" }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleChange}
      />
      {/* Cloud icon */}
      <svg
        width={40}
        height={40}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="opacity-40"
      >
        <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
        <polyline points="16 16 12 12 8 16" />
        <line x1="12" y1="12" x2="12" y2="21" />
      </svg>
      <p className="text-xs opacity-60 text-center leading-relaxed">
        Drop {label} images here, paste (Ctrl+V),
        <br />or
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
          className="px-4 py-1.5 rounded-lg text-xs font-semibold border transition-opacity hover:opacity-70 cursor-pointer"
          style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
        >
          Browse
        </button>
        <button
          type="button"
          onClick={handlePasteClick}
          className="px-4 py-1.5 rounded-lg text-xs font-semibold border transition-opacity hover:opacity-70 cursor-pointer"
          style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
        >
          Paste
        </button>
      </div>
      {pasteHint && (
        <p className="text-xs opacity-75 text-center">{pasteHint}</p>
      )}
    </div>
  );
}

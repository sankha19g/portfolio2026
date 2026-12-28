"use client";

import { useEffect, useState, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";

const slideVariants = {
  enter: (direction) => ({
    x: direction >= 0 ? "100%" : "-100%",
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction) => ({
    x: direction >= 0 ? "-100%" : "100%",
    opacity: 0,
  }),
};

export default function FullscreenViewer({ images, index, onIndexChange, onClose }) {
  const [direction, setDirection] = useState(1);

  const goToImage = useCallback(
    (newIndex) => {
      if (newIndex === index || newIndex < 0 || newIndex >= images.length) return;
      setDirection(newIndex > index ? 1 : -1);
      onIndexChange(newIndex);
    },
    [index, images.length, onIndexChange]
  );

  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") goToImage(index - 1);
      if (e.key === "ArrowRight") goToImage(index + 1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [index, goToImage, onClose]);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden"
      style={{ background: "rgba(0,0,0,0.95)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Close */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-white text-4xl bg-transparent border-none cursor-pointer transition-transform hover:rotate-90 z-10"
        aria-label="Close full screen"
      >
        &times;
      </button>

      {/* Prev */}
      <button
        onClick={() => goToImage(index - 1)}
        disabled={index <= 0}
        className="absolute left-4 top-1/2 -translate-y-1/2 text-white text-4xl bg-transparent border-none cursor-pointer disabled:opacity-30 z-10 transition-opacity"
        aria-label="Previous image"
      >
        &#10094;
      </button>

      {/* Image */}
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={`${index}-${images[index]}`}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          <img
            src={images[index]}
            alt="Project screenshot full screen"
            className="max-w-[90vw] max-h-[85vh] object-contain rounded-lg shadow-2xl pointer-events-auto"
            draggable={false}
          />
        </motion.div>
      </AnimatePresence>

      {/* Next */}
      <button
        onClick={() => goToImage(index + 1)}
        disabled={index >= images.length - 1}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-white text-4xl bg-transparent border-none cursor-pointer disabled:opacity-30 z-10 transition-opacity"
        aria-label="Next image"
      >
        &#10095;
      </button>

      {/* Thumbnails */}
      <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2 px-4 overflow-x-auto z-10">
        {images.map((src, i) => (
          <img
            key={i}
            src={src}
            alt={`Thumbnail ${i + 1}`}
            onClick={() => goToImage(i)}
            className="cursor-pointer rounded flex-none transition-all"
            style={{
              width: 64,
              height: 48,
              objectFit: "cover",
              opacity: i === index ? 1 : 0.45,
              outline: i === index ? "2px solid white" : "none",
              outlineOffset: 2,
            }}
          />
        ))}
      </div>
    </div>
  );
}

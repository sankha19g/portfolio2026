"use client";

import { useRef, useState, useCallback } from "react";
import { persistProjects } from "@/lib/projectsApi";
import { motion } from "motion/react";

const LONG_PRESS_MS = 550;

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.25, 0.1, 0.25, 1],
    },
  },
};

export default function ProjectGrid({
  projects,
  indices,
  allProjects,
  loading,
  error,
  isSortMode,
  isDeleteMode,
  viewMode = "grid",
  adminAuthenticated = false,
  onProjectClick,
  onProjectContextMenu,
  onProjectsReorder,
  isSquareGrid,
}) {
  const [dragIndex, setDragIndex] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const gridRef = useRef(null);
  const longPressTimer = useRef(null);
  const longPressTriggered = useRef(false);
  const touchStartPos = useRef({ x: 0, y: 0 });

  const getRealIndex = (displayIdx) => (indices ? indices[displayIdx] : displayIdx);

  const clearLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const startLongPress = useCallback(
    (e, project, realIndex) => {
      if (!adminAuthenticated || !onProjectContextMenu || isSortMode) return;
      longPressTriggered.current = false;
      clearLongPress();
      const point = e.touches?.[0] || e;
      const clientX = point.clientX;
      const clientY = point.clientY;
      touchStartPos.current = { x: clientX, y: clientY };

      longPressTimer.current = setTimeout(() => {
        longPressTriggered.current = true;
        onProjectContextMenu({ x: clientX, y: clientY, project, index: realIndex });
      }, LONG_PRESS_MS);
    },
    [adminAuthenticated, onProjectContextMenu, isSortMode, clearLongPress]
  );

  const handleTouchMove = useCallback(
    (e) => {
      const point = e.touches?.[0];
      if (!point) return;
      const dx = Math.abs(point.clientX - touchStartPos.current.x);
      const dy = Math.abs(point.clientY - touchStartPos.current.y);
      if (dx > 10 || dy > 10) clearLongPress();
    },
    [clearLongPress]
  );

  const handleCardClick = useCallback(
    (project, realIndex) => {
      if (longPressTriggered.current) {
        longPressTriggered.current = false;
        return;
      }
      onProjectClick(project, realIndex);
    },
    [onProjectClick]
  );

  const handleContextMenu = useCallback(
    (e, project, realIndex) => {
      if (!adminAuthenticated || !onProjectContextMenu || isSortMode) return;
      e.preventDefault();
      clearLongPress();
      onProjectContextMenu({ x: e.clientX, y: e.clientY, project, index: realIndex });
    },
    [adminAuthenticated, onProjectContextMenu, isSortMode, clearLongPress]
  );

  const handleDragStart = useCallback(
    (e, realIndex) => {
      if (!isSortMode) return;
      clearLongPress();
      setDragIndex(realIndex);
      e.dataTransfer.effectAllowed = "move";
    },
    [isSortMode, clearLongPress]
  );

  const handleDragOver = useCallback(
    (e, realIndex) => {
      if (!isSortMode) return;
      e.preventDefault();
      setDropTarget(realIndex);
    },
    [isSortMode]
  );

  const handleDrop = useCallback(
    async (e, dropRealIndex) => {
      if (!isSortMode || dragIndex === null) return;
      e.preventDefault();
      if (dropRealIndex === dragIndex) {
        setDragIndex(null);
        setDropTarget(null);
        return;
      }
      const sourceList = allProjects || projects;
      const updated = [...sourceList];
      const [moved] = updated.splice(dragIndex, 1);
      updated.splice(dropRealIndex, 0, moved);
      onProjectsReorder(updated);
      setDragIndex(null);
      setDropTarget(null);
      try {
        await persistProjects(updated);
      } catch (err) {
        console.error("Failed to persist order:", err);
      }
    },
    [isSortMode, dragIndex, allProjects, projects, onProjectsReorder]
  );

  if (loading) {
    const skeletons = Array.from({ length: 6 });
    if (viewMode === "list") {
      return (
        <div className="animate-pulse flex flex-col gap-3 px-4 max-w-4xl mx-auto">
          {skeletons.map((_, i) => (
            <div
              key={i}
              className="flex gap-4 p-3 rounded-xl border"
              style={{ borderColor: "var(--border-color)" }}
            >
              <div
                className="w-28 sm:w-40 rounded-lg shrink-0"
                style={{ aspectRatio: "16/10", background: "var(--bg-secondary)" }}
              />
              <div className="flex-1 flex flex-col justify-center gap-2.5">
                <div className="h-4 w-1/2 rounded" style={{ background: "var(--bg-secondary)" }} />
                <div className="h-3 w-3/4 rounded" style={{ background: "var(--bg-secondary)" }} />
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="animate-pulse grid grid-cols-2 gap-3.5 px-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-6 sm:px-5 max-w-[1200px] mx-auto">
        {skeletons.map((_, i) => (
          <div
            key={i}
            className="overflow-hidden flex flex-col rounded-xl w-full sm:w-[300px] sm:max-w-full sm:shrink-0"
            style={{ border: "1px solid var(--border-color)" }}
          >
            <div
              style={{
                aspectRatio: isSquareGrid ? "1/1" : "16/9",
                background: "var(--bg-secondary)",
                width: "100%",
              }}
            />
            <div style={{ padding: "12px", display: "flex", justifyContent: "center" }}>
              <div
                style={{
                  height: "14px",
                  width: "60%",
                  background: "var(--bg-secondary)",
                  borderRadius: "4px",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto px-5">
        <p className="text-center py-12 text-sm text-red-500">⚠️ {error}</p>
      </div>
    );
  }

  if (!projects.length) {
    return (
      <div className="max-w-6xl mx-auto px-5">
        <p className="text-center py-12 text-sm opacity-60">No projects here yet.</p>
      </div>
    );
  }

  // LIST VIEW
  if (viewMode === "list") {
    return (
      <motion.div
        ref={gridRef}
        className={`flex flex-col gap-3 px-4 max-w-4xl mx-auto pb-8 ${
          isSortMode ? "grid-sorting" : ""
        }`}
        variants={containerVariants}
        initial="hidden"
        animate="show"
        key="list-view"
      >
        {projects.map((project, displayIdx) => {
          const realIndex = getRealIndex(displayIdx);
          const thumb =
            project.pcImages?.length
              ? project.pcImages[0]
              : project.images?.length
                ? project.images[0]
                : null;
          const isArchived = Boolean(project.archived);
          const isDragging = dragIndex === realIndex;
          const isDropTarget = dropTarget === realIndex && dragIndex !== realIndex;

          return (
            <motion.div
              variants={cardVariants}
              key={project._id || realIndex}
              data-index={realIndex}
              draggable={isSortMode}
              onDragStart={(e) => handleDragStart(e, realIndex)}
              onDragOver={(e) => handleDragOver(e, realIndex)}
              onDragLeave={() => setDropTarget(null)}
              onDrop={(e) => handleDrop(e, realIndex)}
              onDragEnd={() => { setDragIndex(null); setDropTarget(null); }}
              onMouseDown={(e) => startLongPress(e, project, realIndex)}
              onMouseUp={clearLongPress}
              onMouseLeave={clearLongPress}
              onTouchStart={(e) => startLongPress(e, project, realIndex)}
              onTouchMove={handleTouchMove}
              onTouchEnd={clearLongPress}
              onTouchCancel={clearLongPress}
              onContextMenu={(e) => handleContextMenu(e, project, realIndex)}
              onClick={() => handleCardClick(project, realIndex)}
              whileHover={!isSortMode ? { x: 4 } : {}}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className={`project-card relative flex items-center gap-4 p-3 rounded-xl border cursor-pointer transition-shadow hover:shadow-md select-none ${
                isSortMode ? "cursor-grab active:cursor-grabbing" : ""
              } ${isDeleteMode ? "ring-1 ring-red-400/60 hover:ring-2 hover:ring-red-500" : ""} ${
                isDragging ? "dragging opacity-50" : ""
              } ${isDropTarget ? "drop-target" : ""}`}
              style={{
                background: "var(--card-bg)",
                borderColor: "var(--border-color)",
              }}
            >
              {isDeleteMode && (
                <div
                  className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md"
                  style={{ background: "#e74c3c" }}
                  aria-hidden="true"
                >
                  &times;
                </div>
              )}

              {/* Left image */}
              <div
                className="w-28 sm:w-44 shrink-0 rounded-lg overflow-hidden"
                style={{ aspectRatio: "16/10", background: "rgba(0,0,0,0.04)" }}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={project.title || "Project image"}
                    loading="lazy"
                    className="w-full h-full object-cover"
                    draggable={false}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center border border-dashed border-gray-400 text-gray-500 text-xs">
                    No image
                  </div>
                )}
              </div>

              {/* Right: Title + Tech Stack */}
              <div className="flex-1 min-w-0 pr-6">
                <h3
                  className="font-semibold text-sm sm:text-base flex items-center gap-1.5 truncate"
                  style={{ color: "var(--text)" }}
                >
                  {isArchived && <span aria-label="Archived">🔒</span>}
                  <span className="truncate">{project.title || "Untitled Project"}</span>
                </h3>
                {project.tech?.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {project.tech.map((t, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium border"
                        style={{
                          background: "var(--bg-secondary)",
                          borderColor: "var(--border-color)",
                          color: "var(--text)",
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs opacity-45 mt-1.5">No tech stack listed</p>
                )}
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    );
  }

  // GRID VIEW
  return (
    <motion.div
      ref={gridRef}
      className={`grid grid-cols-2 gap-3.5 px-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-6 sm:px-5 max-w-[1200px] mx-auto pb-8 ${
        isSortMode ? "grid-sorting" : ""
      }`}
      variants={containerVariants}
      initial="hidden"
      animate="show"
      key="grid-view"
    >
      {projects.map((project, displayIdx) => {
        const realIndex = getRealIndex(displayIdx);
        const thumb =
          project.pcImages?.length
            ? project.pcImages[0]
            : project.images?.length
              ? project.images[0]
              : null;

        const isArchived = Boolean(project.archived);
        const isDragging = dragIndex === realIndex;
        const isDropTarget = dropTarget === realIndex && dragIndex !== realIndex;

        return (
          <motion.div
            variants={cardVariants}
            key={project._id || realIndex}
            data-index={realIndex}
            draggable={isSortMode}
            onDragStart={(e) => handleDragStart(e, realIndex)}
            onDragOver={(e) => handleDragOver(e, realIndex)}
            onDragLeave={() => setDropTarget(null)}
            onDrop={(e) => handleDrop(e, realIndex)}
            onDragEnd={() => { setDragIndex(null); setDropTarget(null); }}
            onMouseDown={(e) => startLongPress(e, project, realIndex)}
            onMouseUp={clearLongPress}
            onMouseLeave={clearLongPress}
            onTouchStart={(e) => startLongPress(e, project, realIndex)}
            onTouchMove={handleTouchMove}
            onTouchEnd={clearLongPress}
            onTouchCancel={clearLongPress}
            onContextMenu={(e) => handleContextMenu(e, project, realIndex)}
            onClick={() => handleCardClick(project, realIndex)}
            whileHover={!isSortMode ? { y: -6, scale: 1.02, boxShadow: "0 14px 36px rgba(0,0,0,0.14)" } : {}}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className={`project-card relative cursor-pointer overflow-hidden flex flex-col rounded-xl w-full sm:w-[300px] sm:max-w-full sm:shrink-0 select-none ${
              isSortMode ? "cursor-grab active:cursor-grabbing" : ""
            } ${isDeleteMode ? "ring-1 ring-red-400/60 hover:ring-2 hover:ring-red-500" : ""} ${
              isDragging ? "dragging opacity-50" : ""
            } ${isDropTarget ? "drop-target" : ""}`}
          >
            {isDeleteMode && (
              <div
                className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-md"
                style={{ background: "#e74c3c" }}
                aria-hidden="true"
              >
                &times;
              </div>
            )}
            <div>
              {/* Image */}
              <div
                className="w-full overflow-hidden relative transition-all duration-300"
                style={{ aspectRatio: isSquareGrid ? "1/1" : "16/9", background: "rgba(0,0,0,0.03)" }}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={project.title || "Project image"}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500"
                    style={{ transformOrigin: "center center" }}
                    draggable={false}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center border border-dashed border-gray-400 text-gray-500 text-sm">
                    No image
                  </div>
                )}
              </div>
              {/* Title */}
              <p
                className="text-center mt-2 mb-1 font-semibold text-xs sm:text-sm px-2 cursor-pointer flex items-center justify-center gap-1"
                style={{ color: "var(--text)" }}
              >
                {isArchived && <span aria-label="Archived">🔒</span>}
                <span className="truncate">{project.title || "Untitled Project"}</span>
              </p>
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

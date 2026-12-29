"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";
import { compressImage, uploadToCloudinary } from "@/lib/projectsApi";
import ImageDropZone from "./ImageDropZone";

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

export default function ProjectModal({
  project,
  index,
  currentImages,
  currentIndex,
  activeFilter,
  adminAuthenticated,
  onClose,
  onFilterChange,
  onImageIndexChange,
  onFullscreen,
  onEdit,
  onLinkClick,
  onProjectSave,
}) {
  const touchStartX = useRef(0);
  const [direction, setDirection] = useState(1);

  // Admin inline popups state
  const [techPopupOpen, setTechPopupOpen] = useState(false);
  const [techDraft, setTechDraft] = useState([]);
  const [newTechInput, setNewTechInput] = useState("");
  const [savingInline, setSavingInline] = useState(false);

  const [addImagesOpen, setAddImagesOpen] = useState(false);
  const [addImagesTarget, setAddImagesTarget] = useState("pc"); // "pc" | "mobile"
  const [newImageLinks, setNewImageLinks] = useState("");
  const [stagedUploads, setStagedUploads] = useState([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [addImagesStatus, setAddImagesStatus] = useState("");

  const [managePhotosOpen, setManagePhotosOpen] = useState(false);
  const [manageTab, setManageTab] = useState("pc"); // "pc" | "mobile"
  const [managePc, setManagePc] = useState([]);
  const [manageMobile, setManageMobile] = useState([]);
  const [dragPhotoIdx, setDragPhotoIdx] = useState(null);

  // Close on Escape (innermost popup first)
  useEffect(() => {
    const handler = (e) => {
      if (e.key !== "Escape") return;
      if (addImagesOpen) {
        setAddImagesOpen(false);
      } else if (managePhotosOpen) {
        setManagePhotosOpen(false);
      } else if (techPopupOpen) {
        setTechPopupOpen(false);
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, addImagesOpen, managePhotosOpen, techPopupOpen]);

  const goToImage = (newIndex) => {
    if (newIndex === currentIndex || newIndex < 0 || newIndex >= currentImages.length) return;
    setDirection(newIndex > currentIndex ? 1 : -1);
    onImageIndexChange(newIndex);
  };
  const goPrev = () => goToImage(currentIndex - 1);
  const goNext = () => goToImage(currentIndex + 1);

  const handleTabSwitch = (tab) => {
    if (tab === activeFilter) return;
    setDirection(tab === "mobile" ? 1 : -1);
    onFilterChange(tab);
  };

  // --- Tech Stack popup handlers ---
  const openTechPopup = () => {
    setTechDraft([...(project.tech || [])]);
    setNewTechInput("");
    setTechPopupOpen(true);
  };

  const addTechTag = () => {
    const raw = newTechInput.trim();
    if (!raw) return;
    const parts = raw.split(",").map((t) => t.trim()).filter(Boolean);
    setTechDraft((prev) => {
      const next = [...prev];
      for (const p of parts) {
        if (!next.includes(p)) next.push(p);
      }
      return next;
    });
    setNewTechInput("");
  };

  const removeTechTag = (idx) => {
    setTechDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveTechDraft = async () => {
    if (!onProjectSave) return;
    setSavingInline(true);
    try {
      const updatedProject = {
        ...project,
        tech: techDraft,
      };
      await onProjectSave(index, updatedProject);
      setTechPopupOpen(false);
    } finally {
      setSavingInline(false);
    }
  };

  // --- Add Images popup handlers (NO old images shown) ---
  const openAddImagesPopup = (targetTab) => {
    setAddImagesTarget(targetTab || activeFilter || "pc");
    setNewImageLinks("");
    setStagedUploads([]);
    setAddImagesStatus("");
    setAddImagesOpen(true);
  };

  const handleNewImageFiles = useCallback(async (files) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!imageFiles.length) return;
    setUploadingImage(true);
    setAddImagesStatus(`Uploading ${imageFiles.length} image${imageFiles.length > 1 ? "s" : ""}...`);
    try {
      for (const file of imageFiles) {
        const dataUrl = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result);
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
        const compressed = await compressImage(dataUrl);
        const url = await uploadToCloudinary(compressed);
        setStagedUploads((prev) => [...prev, url]);
      }
      setAddImagesStatus("Uploaded! Click Add Images to save.");
    } catch (err) {
      setAddImagesStatus(err.message || "Cloud upload failed.");
    } finally {
      setUploadingImage(false);
    }
  }, []);

  const handleSaveNewImages = async () => {
    const pastedUrls = newImageLinks
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean);
    const toAdd = [...stagedUploads, ...pastedUrls];
    if (!toAdd.length) {
      setAddImagesStatus("Add at least one image or URL first.");
      return;
    }

    const field = addImagesTarget === "mobile" ? "mobileImages" : "pcImages";
    const existingPc = project.pcImages?.length ? project.pcImages : project.images || [];
    const existingMobile = project.mobileImages || [];

    const updatedPc = field === "pcImages" ? [...existingPc, ...toAdd] : existingPc;
    const updatedMobile = field === "mobileImages" ? [...existingMobile, ...toAdd] : existingMobile;

    // Keep Manage Photos popup lists in sync if open
    if (managePhotosOpen) {
      setManagePc(updatedPc);
      setManageMobile(updatedMobile);
    }

    if (!onProjectSave) return;
    setSavingInline(true);
    try {
      const updatedProject = {
        ...project,
        pcImages: updatedPc,
        mobileImages: updatedMobile,
      };
      await onProjectSave(index, updatedProject, addImagesTarget);
      setAddImagesOpen(false);
      setNewImageLinks("");
      setStagedUploads([]);
      setAddImagesStatus("");
    } finally {
      setSavingInline(false);
    }
  };

  // --- Manage Photos popup handlers ---
  const openManagePhotos = () => {
    const existingPc = project.pcImages?.length ? project.pcImages : project.images || [];
    const existingMobile = project.mobileImages || [];
    setManagePc([...existingPc]);
    setManageMobile([...existingMobile]);
    setManageTab(activeFilter === "mobile" ? "mobile" : "pc");
    setManagePhotosOpen(true);
  };

  const manageList = manageTab === "mobile" ? manageMobile : managePc;
  const setManageList = (next) => {
    if (manageTab === "mobile") setManageMobile(next);
    else setManagePc(next);
  };

  const handleManageDrop = (dropIdx) => {
    if (dragPhotoIdx === null || dragPhotoIdx === dropIdx) {
      setDragPhotoIdx(null);
      return;
    }
    const next = [...manageList];
    const [moved] = next.splice(dragPhotoIdx, 1);
    next.splice(dropIdx, 0, moved);
    setManageList(next);
    setDragPhotoIdx(null);
  };

  const handleManageDelete = (delIdx) => {
    setManageList(manageList.filter((_, i) => i !== delIdx));
  };

  const handleSaveManagedPhotos = async () => {
    if (!onProjectSave) return;
    setSavingInline(true);
    try {
      const updatedProject = {
        ...project,
        pcImages: managePc,
        mobileImages: manageMobile,
      };
      await onProjectSave(index, updatedProject, activeFilter);
      setManagePhotosOpen(false);
    } finally {
      setSavingInline(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 flex items-center justify-center z-105 px-4 py-6"
      style={{ background: "rgba(0,0,0,0.8)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="relative w-full max-w-5xl rounded-xl overflow-hidden flex flex-col"
        style={{
          background: "var(--card-bg)",
          color: "var(--text)",
          maxHeight: "90vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header (keeps close button cleanly separated from scrollbar) */}
        <div className="flex items-start justify-between gap-4 px-5 md:px-8 pt-5 pb-3 shrink-0">
          <h2 className="text-xl md:text-2xl font-bold leading-snug">{project.title || "Untitled Project"}</h2>
          <button
            onClick={onClose}
            className="shrink-0 w-9 h-9 -mt-1 -mr-1 flex items-center justify-center rounded-full text-3xl cursor-pointer bg-transparent border-none leading-none transition-transform hover:rotate-90"
            style={{ color: "var(--text)" }}
            aria-label="Close project details"
          >
            &times;
          </button>
        </div>

        {/* Content (single scroll container on desktop to avoid double scrollbars) */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden px-5 md:px-8 pb-5 md:pb-6 pt-1 flex flex-col">
          {/* Body */}
          <div className="flex flex-col md:flex-row gap-5 md:flex-1 md:min-h-0">
            {/* LEFT: Slider */}
            <div className="w-full md:w-[45%] md:flex-none" style={{ minWidth: 0 }}>
              {/* Filter buttons (animated segmented tabs) */}
              <div className="flex justify-center mb-4">
                <div
                  className="inline-flex p-1 rounded-full border relative"
                  style={{
                    background: "var(--bg-secondary)",
                    borderColor: "var(--border-color)",
                  }}
                >
                  {["pc", "mobile"].map((f) => {
                    const isActive = activeFilter === f;
                    return (
                      <button
                        key={f}
                        onClick={() => handleTabSwitch(f)}
                        className="relative px-5 py-1.5 rounded-full text-sm font-medium cursor-pointer transition-colors duration-200 border-none bg-transparent"
                        style={{
                          color: isActive ? "var(--btn-text)" : "var(--text)",
                        }}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="projectMediaTabIndicator"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full"
                            style={{ background: "var(--primary-color)" }}
                          />
                        )}
                        <span className="relative z-10">{f === "pc" ? "PC" : "Mobile"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slider */}
              <div
                className="group relative flex items-center justify-center my-4 overflow-hidden rounded-lg"
                style={{ height: 340 }}
                onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                  const endX = e.changedTouches[0].clientX;
                  if (touchStartX.current - endX > 50) goNext();
                  if (endX - touchStartX.current > 50) goPrev();
                }}
              >
                <button
                  onClick={goPrev}
                  disabled={currentIndex <= 0}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full flex items-center justify-center text-2xl transition-all duration-200 md:opacity-0 md:group-hover:opacity-100 disabled:opacity-0! disabled:pointer-events-none cursor-pointer"
                  style={{
                    background: "rgba(0,0,0,0.58)",
                    backdropFilter: "blur(6px)",
                    WebkitBackdropFilter: "blur(6px)",
                    border: "1px solid rgba(255,255,255,0.22)",
                    color: "#ffffff",
                  }}
                  aria-label="Previous image"
                >
                  &#10094;
                </button>

                <AnimatePresence initial={false} custom={direction}>
                  {currentImages.length > 0 ? (
                    <motion.div
                      key={`${activeFilter}-${currentIndex}-${currentImages[currentIndex]}`}
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                      className="absolute inset-0 flex items-center justify-center px-1"
                    >
                      <img
                        src={currentImages[currentIndex]}
                        alt="Project screenshot"
                        onClick={onFullscreen}
                        className="max-w-full max-h-full object-contain rounded cursor-zoom-in"
                        draggable={false}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`empty-${activeFilter}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-sm opacity-50"
                    >
                      No images
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  onClick={goNext}
                  disabled={currentIndex >= currentImages.length - 1}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full flex items-center justify-center text-2xl transition-all duration-200 md:opacity-0 md:group-hover:opacity-100 disabled:opacity-0! disabled:pointer-events-none cursor-pointer"
                  style={{
                    background: "rgba(0,0,0,0.58)",
                    backdropFilter: "blur(6px)",
                    WebkitBackdropFilter: "blur(6px)",
                    border: "1px solid rgba(255,255,255,0.22)",
                    color: "#ffffff",
                  }}
                  aria-label="Next image"
                >
                  &#10095;
                </button>
              </div>

              {/* Thumbnails + Admin quick-add */}
              <div className="flex items-center gap-2 mt-3 p-1 overflow-x-auto pb-1">
                {currentImages.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`Thumbnail ${i + 1}`}
                    onClick={() => goToImage(i)}
                    className="cursor-pointer rounded flex-none transition-all"
                    style={{
                      width: 60,
                      height: 45,
                      objectFit: "cover",
                      opacity: i === currentIndex ? 1 : 0.5,
                      outline: i === currentIndex ? "2px solid var(--primary-color)" : "none",
                      outlineOffset: 2,
                    }}
                  />
                ))}
                {adminAuthenticated && (
                  <button
                    type="button"
                    onClick={() => openAddImagesPopup(activeFilter)}
                    title="Add Images"
                    aria-label="Add Images"
                    className="flex-none rounded border-2 border-dashed flex items-center justify-center text-lg font-bold transition-all hover:opacity-80 cursor-pointer"
                    style={{
                      width: 60,
                      height: 45,
                      borderColor: "var(--border-color)",
                      color: "var(--text)",
                      background: "var(--bg-secondary)",
                    }}
                  >
                    +
                  </button>
                )}
              </div>

              {/* Admin Manage Photos button */}
              {adminAuthenticated && (
                <div className="mt-2 flex justify-start">
                  <button
                    type="button"
                    onClick={openManagePhotos}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all hover:opacity-80 cursor-pointer"
                    style={{
                      borderColor: "var(--border-color)",
                      background: "var(--bg-secondary)",
                      color: "var(--text)",
                    }}
                  >
                    Manage Photos
                  </button>
                </div>
              )}
            </div>

            {/* RIGHT: Description */}
            <div
              className="flex-1 md:min-h-0 md:overflow-y-auto pl-0 md:pl-5 pr-0 md:pr-3 pt-5 md:pt-0 border-t md:border-t-0 border-l-0 md:border-l"
              style={{
                borderColor: "var(--border-color)",
              }}
            >
              {/* Tech breakdown */}
              <div className="mb-5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="font-semibold">Tech Stack</div>
                  {adminAuthenticated && (
                    <button
                      type="button"
                      onClick={openTechPopup}
                      title="Edit Tech Stack"
                      aria-label="Add or remove tech tags"
                      className="w-6 h-6 rounded-full border flex items-center justify-center text-sm font-bold leading-none transition-all hover:opacity-80 cursor-pointer"
                      style={{
                        borderColor: "var(--border-color)",
                        background: "var(--bg-secondary)",
                        color: "var(--text)",
                      }}
                    >
                      +
                    </button>
                  )}
                </div>
                {project.tech?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {project.tech.map((t, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold border transition-all cursor-pointer hover:px-[20px]"
                        style={{
                          background: "var(--bg-secondary)",
                          borderColor: "var(--border-color)",
                          color: "var(--text-color)",
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm opacity-60">Tech not specified</div>
                )}
              </div>

              {/* Description */}
              <div
                className="scroll-desc text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: project.description || "No description yet." }}
              />
            </div>
          </div>
        </div>

        {/* Buttons (Fixed Footer) */}
        <div
          className="flex gap-3 px-5 md:px-8 py-4 border-t shrink-0 w-full z-10"
          style={{
            backgroundColor: "var(--card-bg)",
            borderColor: "var(--border-color)",
          }}
        >
          {adminAuthenticated && (
            <button
              onClick={onEdit}
              className="px-4 py-2.5 rounded-lg font-semibold text-sm border transition-all hover:opacity-80 cursor-pointer"
              style={{ borderColor: "var(--primary-color)", color: "var(--primary-color)" }}
            >
              Edit
            </button>
          )}
          <a
            href={project.live || "#"}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!onLinkClick(project.live, "Live website")) e.preventDefault();
            }}
            className="flex-1 text-center py-2.5 rounded-lg font-semibold text-sm transition-all hover:opacity-80 flex items-center justify-center"
            style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
          >
            Visit Website
          </a>
          <a
            href={project.github || "#"}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!onLinkClick(project.github, "GitHub")) e.preventDefault();
            }}
            className="flex-1 text-center py-2.5 border rounded-lg font-semibold text-sm transition-all hover:opacity-80 flex items-center justify-center gap-2"
            style={{ borderColor: "var(--primary-color)", color: "var(--primary-color)" }}
          >
            <img
              src="/images/logo/github.svg"
              alt=""
              width={18}
              height={18}
              style={{ filter: "var(--icon-filter, none)" }}
            />
            <span>Visit GitHub</span>
          </a>
        </div>
      </motion.div>

      {/* TECH STACK POPUP */}
      <AnimatePresence>
        {techPopupOpen && (
          <motion.div
            key="tech-popup-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget && !savingInline) setTechPopupOpen(false);
            }}
          >
            <motion.div
              key="tech-popup-card"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="w-full max-w-sm rounded-2xl p-5 shadow-2xl border"
              style={{
                background: "var(--card-bg)",
                color: "var(--text)",
                borderColor: "var(--border-color)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-base">Manage Tech Stack</h3>
                <button
                  type="button"
                  onClick={() => setTechPopupOpen(false)}
                  className="text-xl leading-none opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="Close tech popup"
                >
                  &times;
                </button>
              </div>

              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newTechInput}
                  onChange={(e) => setNewTechInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTechTag();
                    }
                  }}
                  placeholder="Add tag (e.g. Next.js)"
                  className="flex-1 px-3 py-2 rounded-lg border text-sm outline-none"
                  style={{
                    background: "var(--bg)",
                    borderColor: "var(--border-color)",
                    color: "var(--text)",
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={addTechTag}
                  className="px-3.5 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-80"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2 min-h-[40px] max-h-48 overflow-y-auto mb-5">
                {techDraft.length ? (
                  techDraft.map((tag, i) => (
                    <span
                      key={`${tag}-${i}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border"
                      style={{
                        background: "var(--bg-secondary)",
                        borderColor: "var(--border-color)",
                        color: "var(--text)",
                      }}
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTechTag(i)}
                        className="opacity-60 hover:opacity-100 cursor-pointer leading-none text-sm"
                        aria-label={`Remove ${tag}`}
                      >
                        &times;
                      </button>
                    </span>
                  ))
                ) : (
                  <p className="text-xs opacity-50">No tags yet. Add one above.</p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTechPopupOpen(false)}
                  disabled={savingInline}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-75 disabled:opacity-40"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveTechDraft}
                  disabled={savingInline}
                  className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-40"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  {savingInline ? "Saving..." : "Save"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MANAGE PHOTOS POPUP */}
      <AnimatePresence>
        {managePhotosOpen && (
          <motion.div
            key="manage-photos-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget && !savingInline) setManagePhotosOpen(false);
            }}
          >
            <motion.div
              key="manage-photos-card"
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ type: "spring", stiffness: 340, damping: 28 }}
              className="w-full max-w-2xl rounded-2xl shadow-2xl border flex flex-col overflow-hidden"
              style={{
                maxHeight: "85vh",
                background: "var(--card-bg)",
                color: "var(--text)",
                borderColor: "var(--border-color)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="flex items-center justify-between px-6 py-4 border-b shrink-0"
                style={{ borderColor: "var(--border-color)" }}
              >
                <h3 className="font-bold text-lg">Manage Photos</h3>
                <button
                  type="button"
                  onClick={() => setManagePhotosOpen(false)}
                  className="text-2xl leading-none opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="Close manage photos"
                >
                  &times;
                </button>
              </div>

              <div className="px-6 pt-4 pb-2 flex items-center justify-between gap-3 flex-wrap shrink-0">
                {/* Animated PC / Mobile tabs */}
                <div
                  className="inline-flex p-1 rounded-full border relative"
                  style={{
                    background: "var(--bg-secondary)",
                    borderColor: "var(--border-color)",
                  }}
                >
                  {["pc", "mobile"].map((tab) => {
                    const isActive = manageTab === tab;
                    const count = tab === "mobile" ? manageMobile.length : managePc.length;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setManageTab(tab)}
                        className="relative px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors border-none bg-transparent"
                        style={{ color: isActive ? "var(--btn-text)" : "var(--text)" }}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="managePhotosTabIndicator"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full"
                            style={{ background: "var(--primary-color)" }}
                          />
                        )}
                        <span className="relative z-10">
                          {tab === "pc" ? "PC" : "Phone"} ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => openAddImagesPopup(manageTab)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  + Add Images
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-4">
                <p className="text-xs opacity-60 mb-3">
                  Drag photos to reorder, or click &times; to remove.
                </p>
                {manageList.length ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {manageList.map((url, i) => (
                      <div
                        key={`${url}-${i}`}
                        draggable
                        onDragStart={() => setDragPhotoIdx(i)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleManageDrop(i)}
                        onDragEnd={() => setDragPhotoIdx(null)}
                        className="relative rounded-xl overflow-hidden border cursor-grab active:cursor-grabbing transition-opacity"
                        style={{
                          aspectRatio: manageTab === "mobile" ? "9/14" : "16/10",
                          borderColor: "var(--border-color)",
                          opacity: dragPhotoIdx === i ? 0.45 : 1,
                        }}
                      >
                        <img
                          src={url}
                          alt={`Photo ${i + 1}`}
                          className="w-full h-full object-cover"
                          draggable={false}
                        />
                        <span className="absolute top-1.5 left-1.5 bg-black/65 text-white text-[10px] font-semibold rounded px-1.5 py-0.5">
                          {i + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleManageDelete(i)}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 hover:bg-red-600 text-white text-sm flex items-center justify-center leading-none cursor-pointer transition-colors"
                          title="Delete photo"
                          aria-label={`Delete photo ${i + 1}`}
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 text-sm opacity-50">
                    No {manageTab === "pc" ? "PC" : "Phone"} photos yet.
                  </div>
                )}
              </div>

              <div
                className="flex justify-end gap-2 px-6 py-4 border-t shrink-0"
                style={{ borderColor: "var(--border-color)" }}
              >
                <button
                  type="button"
                  onClick={() => setManagePhotosOpen(false)}
                  disabled={savingInline}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer hover:opacity-75 disabled:opacity-40"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveManagedPhotos}
                  disabled={savingInline}
                  className="px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-85 disabled:opacity-40"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  {savingInline ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CLEAN ADD IMAGES POPUP (does NOT show old images) */}
      <AnimatePresence>
        {addImagesOpen && (
          <motion.div
            key="add-images-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget && !savingInline && !uploadingImage) setAddImagesOpen(false);
            }}
          >
            <motion.div
              key="add-images-card"
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="w-full max-w-md rounded-2xl p-5 shadow-2xl border flex flex-col gap-4"
              style={{
                background: "var(--card-bg)",
                color: "var(--text)",
                borderColor: "var(--border-color)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base">
                  Add {addImagesTarget === "mobile" ? "Phone" : "PC"} Images
                </h3>
                <button
                  type="button"
                  onClick={() => setAddImagesOpen(false)}
                  disabled={savingInline || uploadingImage}
                  className="text-xl leading-none opacity-70 hover:opacity-100 cursor-pointer disabled:opacity-40"
                  aria-label="Close add images popup"
                >
                  &times;
                </button>
              </div>

              <ImageDropZone
                onFiles={handleNewImageFiles}
                label={addImagesTarget === "mobile" ? "Phone" : "PC"}
              />

              {stagedUploads.length > 0 && (
                <div className="text-xs font-medium opacity-80">
                  {stagedUploads.length} newly uploaded image{stagedUploads.length > 1 ? "s" : ""} ready to add.
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold opacity-75">Image Links (one per line)</span>
                <textarea
                  rows={3}
                  value={newImageLinks}
                  onChange={(e) => setNewImageLinks(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border text-sm outline-none resize-y"
                  style={{
                    background: "var(--bg)",
                    borderColor: "var(--border-color)",
                    color: "var(--text)",
                  }}
                />
              </label>

              {addImagesStatus && (
                <p className="text-xs opacity-80">{addImagesStatus}</p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddImagesOpen(false)}
                  disabled={savingInline || uploadingImage}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-75 disabled:opacity-40"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveNewImages}
                  disabled={savingInline || uploadingImage}
                  className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-40"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  {savingInline ? "Saving..." : uploadingImage ? "Uploading..." : "Add Images"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

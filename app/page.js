"use client";

import { useEffect, useCallback, useState } from "react";
import { loadProjects, loadProjectDetails, loadResumeLink, loadGridLayout, saveGridLayout, persistProjects } from "@/lib/projectsApi";
import Header from "@/components/Header";
import ThemeToggle from "@/components/ThemeToggle";
import ProjectGrid from "@/components/ProjectGrid";
import ProjectModal from "@/components/ProjectModal";
import FullscreenViewer from "@/components/FullscreenViewer";
import AdminPanel from "@/components/AdminPanel";
import AdminAuthModal from "@/components/AdminAuthModal";
import ResumeUploadModal from "@/components/ResumeUploadModal";
import LinkErrorModal from "@/components/LinkErrorModal";
import { AnimatePresence, motion } from "motion/react";

const ADMIN_AUTH_KEY = "portfolioAdminAuth";

export default function Home() {
  const [theme, setTheme] = useState("light");
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Modal state
  const [modalProject, setModalProject] = useState(null);
  const [modalIndex, setModalIndex] = useState(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [linkError, setLinkError] = useState({ open: false, message: "" });

  // Admin state
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [toast, setToast] = useState(null); // { message, type: "success" | "info" | "error" }
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminAuthOpen, setAdminAuthOpen] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { project, index }
  const [deletingProject, setDeletingProject] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [resumeUploadOpen, setResumeUploadOpen] = useState(false);
  const [resumeLink, setResumeLink] = useState("https://flowcv.com/resume/254chbkj0ep4");
  const [isSortMode, setIsSortMode] = useState(false);
  const [adminEditIndex, setAdminEditIndex] = useState(null);
  const [adminMode, setAdminMode] = useState("add"); // 'add' | 'edit'

  // Image slider state (managed globally so modal + fullscreen share it)
  const [currentImages, setCurrentImages] = useState([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState("pc");
  const [isScrolled, setIsScrolled] = useState(false);

  const [isSquareGrid, setIsSquareGrid] = useState(false);

  // Restore theme & grid preference on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") setTheme("dark");

    const savedGrid = localStorage.getItem("isSquareGrid") === "true";
    setIsSquareGrid(savedGrid);

    // Fetch global grid preference from Firestore to sync layout for all visitors
    loadGridLayout().then((layout) => {
      if (typeof layout === "boolean") {
        setIsSquareGrid(layout);
        localStorage.setItem("isSquareGrid", String(layout));
      }
    });
  }, []);

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.body.style.background = theme === "dark" ? "#0f0f0f" : "#ffffff";
    document.body.style.color = theme === "dark" ? "#f1f1f1" : "#111";
  }, [theme]);

  // Restore admin auth on mount
  useEffect(() => {
    const authed = sessionStorage.getItem(ADMIN_AUTH_KEY) === "true";
    setAdminAuthenticated(authed);
  }, []);

  // Load projects on mount
  useEffect(() => {
    loadProjects()
      .then((data) => {
        setProjects(data);
        setLoadingProjects(false);
      })
      .catch((err) => {
        setLoadError(err.message);
        setLoadingProjects(false);
      });
  }, []);

  // Track page scroll to activate sticky styles
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Load resume link on mount
  useEffect(() => {
    loadResumeLink().then((url) => { if (url) setResumeLink(url); });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("theme", next);
      return next;
    });
  }, []);

  const toggleGridAspect = useCallback(() => {
    setIsSquareGrid((prev) => {
      const next = !prev;
      localStorage.setItem("isSquareGrid", String(next));
      // Save globally in Firestore so all visitors see the preferred grid layout!
      saveGridLayout(next).catch((err) => console.error("Failed to save grid layout globally:", err));
      return next;
    });
  }, []);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
  }, []);

  // Auto-dismiss top alert toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleAdminAuth = useCallback((password) => {
    if (password === "sunny6787") {
      setAdminAuthenticated(true);
      sessionStorage.setItem(ADMIN_AUTH_KEY, "true");
      setAdminAuthOpen(false);
      showToast("Logged in to Admin mode", "success");
      return true;
    }
    return false;
  }, [showToast]);

  const handleLogout = useCallback(() => {
    setAdminAuthenticated(false);
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
    setIsSortMode(false);
    setIsDeleteMode(false);
    setDeleteConfirm(null);
    setAdminOpen(false);
    showToast("Logged out of Admin mode", "info");
  }, [showToast]);

  const openProjectModal = useCallback(
    async (project, index) => {
      if (isSortMode) return;
      if (isDeleteMode) {
        setDeleteError("");
        setDeleteConfirm({ project, index });
        return;
      }
      let targetProject = project;
      if (project._id && !project.fullDetails) {
        try {
          document.body.style.cursor = "wait";
          const details = await loadProjectDetails(project._id);
          if (details) {
            setProjects((prev) => {
              const updated = [...prev];
              updated[index] = details;
              return updated;
            });
            targetProject = details;
          }
        } catch (e) {
          console.error("Failed to load project details", e);
        } finally {
          document.body.style.cursor = "default";
        }
      }
      setModalProject(targetProject);
      setModalIndex(index);
      setActiveFilter("pc");
      const pc = targetProject.pcImages || [];
      const old = targetProject.images || [];
      setCurrentImages(pc.length ? pc : old);
      setCurrentImageIndex(0);
      document.body.style.overflow = "hidden";
    },
    [isSortMode, isDeleteMode]
  );

  const closeProjectModal = useCallback(() => {
    setModalProject(null);
    setModalIndex(null);
    setFullscreenOpen(false);
    document.body.style.overflow = "";
  }, []);

  const handleFilterChange = useCallback(
    (filter) => {
      if (!modalProject) return;
      setActiveFilter(filter);
      const pc = modalProject.pcImages || [];
      const mobile = modalProject.mobileImages || [];
      const old = modalProject.images || [];
      let images = [];
      if (filter === "pc") images = pc.length ? pc : old;
      else if (filter === "mobile") images = mobile;
      else images = [...(pc.length ? pc : old), ...mobile];
      setCurrentImages(images);
      setCurrentImageIndex(0);
    },
    [modalProject]
  );

  const handleProjectsUpdate = useCallback((updated) => {
    setProjects(updated);
  }, []);

  const openAdminAdd = useCallback(() => {
    setAdminMode("add");
    setAdminEditIndex(null);
    setAdminOpen(true);
  }, []);

  const openAdminEdit = useCallback((index) => {
    setAdminMode("edit");
    setAdminEditIndex(index);
    setAdminOpen(true);
  }, []);

  const toggleDeleteMode = useCallback(() => {
    setModalProject(null);
    setModalIndex(null);
    setFullscreenOpen(false);
    document.body.style.overflow = "";
    setIsSortMode(false);
    setIsDeleteMode((v) => !v);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    const targetIndex = deleteConfirm.index;
    setDeletingProject(true);
    setDeleteError("");
    const updated = [...projects];
    updated.splice(targetIndex, 1);
    try {
      await persistProjects(updated);
      setProjects(updated);
      setDeleteConfirm(null);
      if (updated.length === 0) setIsDeleteMode(false);
      showToast("Project deleted", "success");
    } catch (err) {
      setDeleteError(err.message || "Failed to delete project.");
    } finally {
      setDeletingProject(false);
    }
  }, [deleteConfirm, projects, showToast]);

  const handleInlineProjectSave = useCallback(
    async (projectIndex, updatedProject, preferredTab) => {
      const updated = [...projects];
      updated[projectIndex] = updatedProject;
      await persistProjects(updated);
      setProjects(updated);
      setModalProject(updatedProject);

      const tab = preferredTab || activeFilter;
      const pc = updatedProject.pcImages?.length ? updatedProject.pcImages : updatedProject.images || [];
      const mobile = updatedProject.mobileImages || [];
      const nextImages = tab === "mobile" ? mobile : pc;
      setCurrentImages(nextImages);
      setCurrentImageIndex((prev) =>
        nextImages.length === 0 ? 0 : Math.min(prev, nextImages.length - 1)
      );
      showToast("Project saved successfully", "success");
    },
    [projects, activeFilter, showToast]
  );

  const handleLinkClick = useCallback((href, label) => {
    if (!href || href === "#" || !/^https?:\/\//i.test(href.trim())) {
      setLinkError({ open: true, message: `${label} link is not available yet.` });
      return false;
    }
    return true;
  }, []);

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)", color: "var(--text)" }}>
      {/* TOP ALERT TOAST */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="app-top-toast"
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            role="alert"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[180] px-5 py-2.5 rounded-full shadow-xl border flex items-center gap-2.5 text-sm font-semibold whitespace-nowrap"
            style={{
              background:
                toast.type === "error"
                  ? "#dc2626"
                  : toast.type === "info"
                    ? "#334155"
                    : "#16a34a",
              color: "#ffffff",
              borderColor: "rgba(255,255,255,0.2)",
            }}
          >
            {toast.type === "success" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            )}
            <span>{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-1 opacity-80 hover:opacity-100 cursor-pointer leading-none text-base"
              aria-label="Dismiss alert"
            >
              &times;
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER */}
      <Header
        adminAuthenticated={adminAuthenticated}
        onAdminToggle={() => setAdminAuthOpen(true)}
        onAdminAdd={openAdminAdd}
        onAdminResume={() => setResumeUploadOpen(true)}
        onAdminDelete={toggleDeleteMode}
        isDeleteMode={isDeleteMode}
        onAdminSort={() => {
          setIsDeleteMode(false);
          setIsSortMode((v) => !v);
        }}
        isSortMode={isSortMode}
        onAdminLogout={handleLogout}
        theme={theme}
        onThemeToggle={toggleTheme}
        resumeLink={resumeLink}
        isScrolled={isScrolled}
        isSquareGrid={isSquareGrid}
        onToggleGridAspect={toggleGridAspect}
      />

      {/* Spacer to push content below the fixed header on page load */}
      <div className="h-20" />

      {/* HEADING */}
      <div className="text-center py-4 px-4">
        <h1 className="font-bold tracking-widest mt-0 mb-0 text-3xl md:text-5xl">
          {isDeleteMode
            ? "Select a Project to Delete"
            : isSortMode
              ? "Drag and Move Projects"
              : "My Projects"}
        </h1>
        {isDeleteMode && (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setIsDeleteMode(false)}
              className="px-4 py-1.5 rounded-full text-xs font-semibold border cursor-pointer hover:opacity-80 transition-opacity"
              style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
            >
              Done Deleting
            </button>
          </div>
        )}
      </div>

      {/* PROJECT GRID */}
      <ProjectGrid
        projects={projects}
        loading={loadingProjects}
        error={loadError}
        isSortMode={isSortMode}
        isDeleteMode={isDeleteMode}
        onProjectClick={openProjectModal}
        onProjectsReorder={handleProjectsUpdate}
        isSquareGrid={isSquareGrid}
      />

      {/* PROJECT MODAL */}
      <AnimatePresence>
        {modalProject && (
          <ProjectModal
            project={modalProject}
            index={modalIndex}
            currentImages={currentImages}
            currentIndex={currentImageIndex}
            activeFilter={activeFilter}
            adminAuthenticated={adminAuthenticated}
            onClose={closeProjectModal}
            onFilterChange={handleFilterChange}
            onImageIndexChange={setCurrentImageIndex}
            onFullscreen={() => setFullscreenOpen(true)}
            onEdit={() => {
              closeProjectModal();
              openAdminEdit(modalIndex);
            }}
            onLinkClick={handleLinkClick}
            onProjectSave={handleInlineProjectSave}
          />
        )}
      </AnimatePresence>

      {/* FULLSCREEN VIEWER */}
      {fullscreenOpen && (
        <FullscreenViewer
          images={currentImages}
          index={currentImageIndex}
          onIndexChange={setCurrentImageIndex}
          onClose={() => setFullscreenOpen(false)}
        />
      )}

      {/* LINK ERROR */}
      <LinkErrorModal
        open={linkError.open}
        message={linkError.message}
        onClose={() => setLinkError({ open: false, message: "" })}
      />

      {/* ADMIN AUTH */}
      <AdminAuthModal
        open={adminAuthOpen}
        onAuth={handleAdminAuth}
        onCancel={() => setAdminAuthOpen(false)}
      />

      {/* RESUME LINK */}
      <ResumeUploadModal
        open={resumeUploadOpen}
        onClose={() => setResumeUploadOpen(false)}
        currentLink={resumeLink}
        onLinkSaved={(url) => setResumeLink(url)}
      />

      {/* DELETE CONFIRMATION POPUP */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            key="delete-confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget && !deletingProject) setDeleteConfirm(null);
            }}
          >
            <motion.div
              key="delete-confirm-card"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="rounded-2xl shadow-2xl border p-6 w-full max-w-sm"
              style={{
                background: "var(--card-bg)",
                color: "var(--text)",
                borderColor: "var(--border-color)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-bold text-lg mb-2">Delete Project?</h3>
              <p className="text-sm opacity-75 mb-5">
                Are you sure you want to delete{" "}
                <strong className="font-semibold">
                  &ldquo;{deleteConfirm.project?.title || "Untitled Project"}&rdquo;
                </strong>
                ? This cannot be undone.
              </p>
              {deleteError && <p className="text-xs text-red-500 mb-3">{deleteError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(null)}
                  disabled={deletingProject}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer hover:opacity-75 disabled:opacity-40"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deletingProject}
                  className="px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-85 disabled:opacity-40"
                  style={{ background: "#e74c3c", color: "#fff" }}
                >
                  {deletingProject ? "Deleting..." : "Delete"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADMIN PANEL */}
      {adminAuthenticated && (
        <AdminPanel
          open={adminOpen}
          mode={adminMode}
          editIndex={adminEditIndex}
          projects={projects}
          onClose={() => setAdminOpen(false)}
          onProjectsUpdate={handleProjectsUpdate}
          onOpenModal={openProjectModal}
          onSaved={() => showToast("Project saved successfully", "success")}
        />
      )}
    </div>
  );
}

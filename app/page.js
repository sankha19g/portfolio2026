"use client";

import { useEffect, useCallback, useState, useMemo } from "react";
import { loadProjects, loadProjectDetails, loadResumeLink, loadGridLayout, saveGridLayout, persistProjects } from "@/lib/projectsApi";
import Header from "@/components/Header";
import ProjectGrid from "@/components/ProjectGrid";
import DatabaseView from "@/components/DatabaseView";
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
  const [adminPage, setAdminPage] = useState("projects"); // "projects" | "database"
  const [adminNavOpen, setAdminNavOpen] = useState(false);
  const [adminTab, setAdminTab] = useState("main"); // "main" | "archived"
  const [toast, setToast] = useState(null); // { message, type: "success" | "info" | "error" }
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminAuthOpen, setAdminAuthOpen] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { project, index }
  const [deletingProject, setDeletingProject] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [archiveConfirm, setArchiveConfirm] = useState(null); // { project, index, nextArchived }
  const [archivingProject, setArchivingProject] = useState(false);
  const [resumeUploadOpen, setResumeUploadOpen] = useState(false);
  const [resumeLink, setResumeLink] = useState("https://flowcv.com/resume/254chbkj0ep4");
  const [isSortMode, setIsSortMode] = useState(false);
  const [adminEditIndex, setAdminEditIndex] = useState(null);
  const [adminMode, setAdminMode] = useState("add"); // 'add' | 'edit'
  const [contextMenu, setContextMenu] = useState(null); // { x, y, project, index }

  // View & search state
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "list"
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentImages, setCurrentImages] = useState([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState("pc");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isSquareGrid, setIsSquareGrid] = useState(false);

  // Restore theme, view mode & grid preference on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") setTheme("dark");

    const savedView = localStorage.getItem("projectViewMode");
    if (savedView === "list" || savedView === "grid") setViewMode(savedView);

    const savedGrid = localStorage.getItem("isSquareGrid") === "true";
    setIsSquareGrid(savedGrid);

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

  // Track page scroll
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Load resume link on mount
  useEffect(() => {
    loadResumeLink().then((url) => { if (url) setResumeLink(url); });
  }, []);

  // Close context menu on Escape or click anywhere
  useEffect(() => {
    if (!contextMenu) return;
    const onKey = (e) => { if (e.key === "Escape") setContextMenu(null); };
    const onClick = () => setContextMenu(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, [contextMenu]);

  // Filter projects for public vs admin tabs + public search (name & tech stack)
  const { visibleProjects, visibleIndices, mainCount, archivedCount } = useMemo(() => {
    const main = [];
    const archived = [];
    projects.forEach((p, idx) => {
      if (p.archived) archived.push({ p, idx });
      else main.push({ p, idx });
    });

    let chosen = adminAuthenticated && adminTab === "archived" ? archived : main;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      chosen = chosen.filter(({ p }) => {
        const titleMatch = (p.title || "").toLowerCase().includes(q);
        const techMatch = Array.isArray(p.tech)
          ? p.tech.some((t) => (t || "").toLowerCase().includes(q))
          : false;
        return titleMatch || techMatch;
      });
    }
    return {
      visibleProjects: chosen.map((x) => x.p),
      visibleIndices: chosen.map((x) => x.idx),
      mainCount: main.length,
      archivedCount: archived.length,
    };
  }, [projects, adminAuthenticated, adminTab, searchQuery]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("theme", next);
      return next;
    });
  }, []);

  const handleSetViewMode = useCallback((mode) => {
    setViewMode(mode);
    localStorage.setItem("projectViewMode", mode);
  }, []);

  const toggleGridAspect = useCallback(() => {
    setIsSquareGrid((prev) => {
      const next = !prev;
      localStorage.setItem("isSquareGrid", String(next));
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
    setAdminPage("projects");
    setAdminNavOpen(false);
    setAdminTab("main");
    setIsSortMode(false);
    setIsDeleteMode(false);
    setDeleteConfirm(null);
    setArchiveConfirm(null);
    setContextMenu(null);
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
    setAdminPage("projects");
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

  const handleConfirmArchive = useCallback(async () => {
    if (!archiveConfirm) return;
    const { index: projectIndex, nextArchived } = archiveConfirm;
    const target = projects[projectIndex];
    if (!target) {
      setArchiveConfirm(null);
      return;
    }
    setArchivingProject(true);
    const updated = [...projects];
    updated[projectIndex] = { ...target, archived: nextArchived };
    try {
      await persistProjects(updated);
      setProjects(updated);
      setArchiveConfirm(null);
      showToast(
        nextArchived ? "Moved to Archived projects" : "Restored to Main projects",
        "success"
      );
    } catch (err) {
      showToast(err.message || "Failed to update archive status", "error");
    } finally {
      setArchivingProject(false);
    }
  }, [archiveConfirm, projects, showToast]);

  const handleDbProjectSave = useCallback(
    async (projectIndex, updatedProject) => {
      const updated = [...projects];
      updated[projectIndex] = updatedProject;
      await persistProjects(updated);
      setProjects(updated);
      showToast("Project saved successfully", "success");
    },
    [projects, showToast]
  );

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

  // Clamp context menu position within viewport
  const menuPos = useMemo(() => {
    if (!contextMenu) return { left: 0, top: 0 };
    const menuW = 210;
    const menuH = 110;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    return {
      left: Math.min(contextMenu.x, vw - menuW - 12),
      top: Math.min(contextMenu.y, vh - menuH - 12),
    };
  }, [contextMenu]);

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
          setAdminPage("projects");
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
      <div className="h-[75px]" />

      {/* ADMIN LEFT HAMBURGER BUTTON + SLIDE-IN DRAWER */}
      {adminAuthenticated && (
        <>
          <div className="px-4 pt-3 flex items-center">
            <button
              type="button"
              onClick={() => setAdminNavOpen((v) => !v)}
              aria-label="Toggle admin menu"
              title="Admin menu"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border cursor-pointer transition-all hover:opacity-85"
              style={{
                background: "var(--card-bg)",
                borderColor: "var(--border-color)",
                color: "var(--text)",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                {adminNavOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </>
                )}
              </svg>
            </button>
          </div>

          <AnimatePresence>
            {adminNavOpen && (
              <>
                <motion.div
                  key="admin-nav-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setAdminNavOpen(false)}
                  className="fixed inset-0 top-[75px] z-[80] bg-black/40 backdrop-blur-[2px]"
                />
                <motion.aside
                  key="admin-nav-drawer"
                  initial={{ x: "-100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-100%" }}
                  transition={{ type: "tween", duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                  className="fixed left-0 top-[75px] bottom-0 z-[90] w-60 border-r shadow-2xl p-4 flex flex-col gap-2"
                  style={{
                    borderColor: "var(--border-color)",
                    background: "var(--card-bg)",
                    color: "var(--text)",
                  }}
                >
                  <div className="flex items-center justify-between px-2 pb-2 mb-1 border-b" style={{ borderColor: "var(--border-color)" }}>
                    <span className="text-xs font-bold uppercase tracking-wider opacity-60">
                      Admin Menu
                    </span>
                    <button
                      type="button"
                      onClick={() => setAdminNavOpen(false)}
                      className="text-xl leading-none opacity-70 hover:opacity-100 cursor-pointer"
                      aria-label="Close admin menu"
                    >
                      &times;
                    </button>
                  </div>
                  {[
                    {
                      id: "projects",
                      label: "Projects",
                      icon: (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="7" height="7" />
                          <rect x="14" y="3" width="7" height="7" />
                          <rect x="14" y="14" width="7" height="7" />
                          <rect x="3" y="14" width="7" height="7" />
                        </svg>
                      ),
                    },
                    {
                      id: "database",
                      label: "Database",
                      icon: (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <ellipse cx="12" cy="5" rx="9" ry="3" />
                          <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                          <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                        </svg>
                      ),
                    },
                  ].map((item) => {
                    const active = adminPage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setAdminPage(item.id);
                          setAdminNavOpen(false);
                          setIsDeleteMode(false);
                          setIsSortMode(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer border-none"
                        style={{
                          background: active ? "var(--primary-color)" : "transparent",
                          color: active ? "var(--btn-text)" : "var(--text)",
                        }}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </motion.aside>
              </>
            )}
          </AnimatePresence>
        </>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="w-full min-w-0 pt-2">
        {adminAuthenticated && adminPage === "database" ? (
          <DatabaseView
            projects={projects}
            onOpenProject={openProjectModal}
            onSaveProject={handleDbProjectSave}
          />
        ) : (
          <>
            {/* Admin top tabs: Main Projects vs Archived Projects */}
            {adminAuthenticated && (
              <div className="flex justify-center px-4 mb-2">
                <div
                  className="inline-flex p-1 rounded-full border relative"
                  style={{
                    background: "var(--bg-secondary)",
                    borderColor: "var(--border-color)",
                  }}
                >
                  {[
                    { id: "main", label: `Main Projects (${mainCount})` },
                    { id: "archived", label: `🔒 Archived Projects (${archivedCount})` },
                  ].map((tab) => {
                    const isActive = adminTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setAdminTab(tab.id);
                          setIsDeleteMode(false);
                          setIsSortMode(false);
                        }}
                        className="relative px-4 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer transition-colors border-none bg-transparent whitespace-nowrap"
                        style={{ color: isActive ? "var(--btn-text)" : "var(--text)" }}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="adminProjectsTabIndicator"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full"
                            style={{ background: "var(--primary-color)" }}
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* HEADING + right-aligned Search & Grid/List toggle */}
            <div className="max-w-[1200px] mx-auto px-4 py-4 mb-2">
              <div className="relative flex flex-col sm:flex-row items-center justify-center gap-3">
                <h1 className="font-bold tracking-widest mt-0 mb-0 text-3xl md:text-5xl text-center">
                  {isDeleteMode
                    ? "Select a Project to Delete"
                    : isSortMode
                      ? "Drag and Move Projects"
                      : adminAuthenticated && adminTab === "archived"
                        ? "Archived Projects"
                        : "My Projects"}
                </h1>

                <div className="flex items-center gap-2 sm:absolute sm:right-0 sm:top-1/2 sm:-translate-y-1/2">
                  {/* Expandable Public Search */}
                  <div className="flex items-center">
                    <AnimatePresence initial={false}>
                      {searchOpen && (
                        <motion.div
                          key="public-search-input"
                          initial={{ width: 0, opacity: 0 }}
                          animate={{ width: 190, opacity: 1 }}
                          exit={{ width: 0, opacity: 0 }}
                          transition={{ type: "tween", duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                          className="overflow-hidden mr-1.5"
                        >
                          <div className="relative flex items-center">
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search name or tech..."
                              autoFocus
                              aria-label="Search projects by name or tech stack"
                              className="w-full h-9 pl-3 pr-7 rounded-lg border text-xs outline-none"
                              style={{
                                background: "var(--card-bg)",
                                borderColor: "var(--border-color)",
                                color: "var(--text)",
                              }}
                            />
                            {searchQuery && (
                              <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                aria-label="Clear search"
                                className="absolute right-1.5 text-sm opacity-60 hover:opacity-100 cursor-pointer leading-none"
                              >
                                &times;
                              </button>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen((prev) => {
                          if (prev) setSearchQuery("");
                          return !prev;
                        });
                      }}
                      aria-label={searchOpen ? "Close search" : "Search projects"}
                      title={searchOpen ? "Close search" : "Search projects"}
                      className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-all hover:opacity-80 active:scale-95 shrink-0"
                      style={{
                        background: searchOpen ? "var(--primary-color)" : "var(--bg-secondary)",
                        borderColor: searchOpen ? "var(--primary-color)" : "var(--border-color)",
                        color: searchOpen ? "var(--btn-text)" : "var(--text)",
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                    </button>
                  </div>

                  {/* Grid / List View Toggle */}
                  <button
                    type="button"
                    onClick={() => handleSetViewMode(viewMode === "grid" ? "list" : "grid")}
                    aria-label={viewMode === "grid" ? "Switch to list view" : "Switch to grid view"}
                    title={viewMode === "grid" ? "Switch to list view" : "Switch to grid view"}
                    className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-all hover:opacity-80 active:scale-95 shrink-0"
                    style={{
                      background: "var(--bg-secondary)",
                      borderColor: "var(--border-color)",
                      color: "var(--text)",
                    }}
                  >
                    {viewMode === "grid" ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="8" y1="6" x2="21" y2="6" />
                        <line x1="8" y1="12" x2="21" y2="12" />
                        <line x1="8" y1="18" x2="21" y2="18" />
                        <line x1="3" y1="6" x2="3.01" y2="6" />
                        <line x1="3" y1="12" x2="3.01" y2="12" />
                        <line x1="3" y1="18" x2="3.01" y2="18" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="7" height="7" />
                        <rect x="14" y="3" width="7" height="7" />
                        <rect x="14" y="14" width="7" height="7" />
                        <rect x="3" y="14" width="7" height="7" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
              {adminAuthenticated && adminTab === "archived" && !isDeleteMode && !isSortMode && (
                <p className="text-xs opacity-60 mt-2 text-center">
                  🔒 Not visible to public visitors. Long press any project to restore or delete.
                </p>
              )}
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

            {/* PROJECT GRID / LIST */}
            <ProjectGrid
              projects={visibleProjects}
              indices={visibleIndices}
              allProjects={projects}
              loading={loadingProjects}
              error={loadError}
              isSortMode={isSortMode}
              isDeleteMode={isDeleteMode}
              viewMode={viewMode}
              adminAuthenticated={adminAuthenticated}
              onProjectClick={openProjectModal}
              onProjectContextMenu={(payload) => setContextMenu(payload)}
              onProjectsReorder={handleProjectsUpdate}
              isSquareGrid={isSquareGrid}
            />
          </>
        )}
      </main>

      {/* LONG-PRESS CONTEXT MENU (Admin mode) */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            key="project-context-menu"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.14 }}
            className="fixed z-[170] w-52 rounded-xl shadow-2xl border p-1.5 flex flex-col gap-1"
            style={{
              left: menuPos.left,
              top: menuPos.top,
              background: "var(--card-bg)",
              borderColor: "var(--border-color)",
              color: "var(--text)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-2.5 py-1 text-[11px] font-semibold opacity-50 truncate border-b mb-0.5" style={{ borderColor: "var(--border-color)" }}>
              {contextMenu.project?.title || "Untitled Project"}
            </div>
            <button
              type="button"
              onClick={() => {
                const { project, index } = contextMenu;
                const nextArchived = !project?.archived;
                setContextMenu(null);
                setArchiveConfirm({ project, index, nextArchived });
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-2"
            >
              <span>{contextMenu.project?.archived ? "Send to Main Projects" : "Send to Archive"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const { project, index } = contextMenu;
                setContextMenu(null);
                setDeleteError("");
                setDeleteConfirm({ project, index });
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium hover:bg-red-500/10 transition-colors cursor-pointer"
              style={{ color: "#e74c3c" }}
            >
              Delete Project
            </button>
          </motion.div>
        )}
      </AnimatePresence>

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
                Are you sure you want to delete the project{" "}
                <strong className="font-semibold">
                  &ldquo;{deleteConfirm.project?.title || "Untitled Project"}&rdquo;
                </strong>
                ?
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

      {/* ARCHIVE / RESTORE CONFIRMATION POPUP */}
      <AnimatePresence>
        {archiveConfirm && (
          <motion.div
            key="archive-confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget && !archivingProject) setArchiveConfirm(null);
            }}
          >
            <motion.div
              key="archive-confirm-card"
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
              <h3 className="font-bold text-lg mb-2">
                {archiveConfirm.nextArchived ? "Send to Archive?" : "Send to Main Projects?"}
              </h3>
              <p className="text-sm opacity-75 mb-5">
                {archiveConfirm.nextArchived
                  ? "Are you sure you want to send to archive? "
                  : "Are you sure you want to send to main projects? "}
                <strong className="font-semibold">
                  &ldquo;{archiveConfirm.project?.title || "Untitled Project"}&rdquo;
                </strong>
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setArchiveConfirm(null)}
                  disabled={archivingProject}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer hover:opacity-75 disabled:opacity-40"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmArchive}
                  disabled={archivingProject}
                  className="px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-85 disabled:opacity-40"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  {archivingProject
                    ? "Moving..."
                    : archiveConfirm.nextArchived
                      ? "Archive"
                      : "Move to Main"}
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

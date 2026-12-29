"use client";

import { useState, useMemo, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";

export default function DatabaseView({ projects, onOpenProject, onSaveProject }) {
  const [filter, setFilter] = useState("all"); // "all" | "main" | "archived"
  const [isEditMode, setIsEditMode] = useState(false);

  // Small cell edit popup state
  // { field: "title" | "live" | "github" | "tech", project, index }
  const [editor, setEditor] = useState(null);
  const [nameDraft, setNameDraft] = useState("");
  const [linkDraft, setLinkDraft] = useState("");
  const [techDraft, setTechDraft] = useState([]);
  const [newTechInput, setNewTechInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Close editor on Escape
  useEffect(() => {
    if (!editor) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) setEditor(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, saving]);

  const counts = useMemo(() => {
    const main = projects.filter((p) => !p.archived).length;
    const archived = projects.filter((p) => Boolean(p.archived)).length;
    return { all: projects.length, main, archived };
  }, [projects]);

  const rows = useMemo(() => {
    return projects
      .map((project, originalIndex) => ({ project, originalIndex }))
      .filter(({ project }) => {
        if (filter === "main") return !project.archived;
        if (filter === "archived") return Boolean(project.archived);
        return true;
      });
  }, [projects, filter]);

  const stripHtmlLen = (html) => {
    if (!html || typeof html !== "string") return false;
    const plain = html.replace(/<[^>]+>/g, "").trim();
    return plain.length > 0;
  };

  const openCellEditor = (e, field, project, index) => {
    if (!isEditMode) return;
    e.preventDefault();
    if (field === "title") {
      setNameDraft(project.title || "");
    } else if (field === "live") {
      setLinkDraft("");
    } else if (field === "github") {
      setLinkDraft("");
    } else if (field === "tech") {
      setTechDraft(Array.isArray(project.tech) ? [...project.tech] : []);
      setNewTechInput("");
    }
    setEditor({ field, project, index });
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

  const handleSaveEditor = async () => {
    if (!editor || !onSaveProject) return;
    const { field, project, index } = editor;
    let updatedProject = { ...project };

    if (field === "title") {
      const trimmed = nameDraft.trim();
      if (!trimmed) return;
      updatedProject.title = trimmed;
    } else if (field === "live") {
      updatedProject.live = linkDraft.trim();
    } else if (field === "github") {
      updatedProject.github = linkDraft.trim();
    } else if (field === "tech") {
      updatedProject.tech = techDraft;
    }

    setSaving(true);
    try {
      await onSaveProject(index, updatedProject);
      setEditor(null);
    } finally {
      setSaving(false);
    }
  };

  const editableCellClass = isEditMode
    ? "cursor-context-menu hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#7b3ff2] hover:outline-offset-[-2px]"
    : "";

  return (
    <div className="w-full px-4 md:px-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Database</h1>
          <p className="text-xs opacity-60 mt-1">
            {isEditMode
              ? "Edit mode unlocked — right-click Name, Website Link, GitHub Link, or Tech Stack to edit."
              : `Overview of all projects at a glance (${rows.length} shown)`}
          </p>
        </div>

        {/* Lock/Edit toggle + Filter dropdown */}
        <div className="flex items-center gap-3 flex-wrap self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setIsEditMode((v) => {
                if (v) setEditor(null);
                return !v;
              });
            }}
            aria-label={isEditMode ? "Lock table editing" : "Unlock table editing"}
            title={isEditMode ? "Edit mode unlocked (click to lock)" : "Locked (click to unlock edit mode)"}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border cursor-pointer transition-all hover:opacity-85 shrink-0"
            style={{
              background: isEditMode ? "var(--primary-color)" : "var(--card-bg)",
              borderColor: isEditMode ? "var(--primary-color)" : "var(--border-color)",
              color: isEditMode ? "var(--btn-text)" : "var(--text)",
            }}
          >
            {isEditMode ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 9.9-1" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            )}
          </button>

          <div className="flex items-center gap-2">
            <label htmlFor="dbFilterSelect" className="text-xs font-semibold opacity-70">
              Filter:
            </label>
            <select
              id="dbFilterSelect"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold outline-none cursor-pointer"
              style={{
                background: "var(--card-bg)",
                borderColor: "var(--border-color)",
                color: "var(--text)",
              }}
            >
              <option value="all">All ({counts.all})</option>
              <option value="main">Main ({counts.main})</option>
              <option value="archived">Archived ({counts.archived})</option>
            </select>
          </div>
        </div>
      </div>

      {/* Excel-style table */}
      <div
        className="w-full overflow-x-auto rounded-xl border shadow-sm"
        style={{
          borderColor: "var(--border-color)",
          background: "var(--card-bg)",
        }}
      >
        <table className="w-full border-collapse text-xs sm:text-sm min-w-[920px]">
          <thead>
            <tr style={{ background: "var(--bg-secondary)" }}>
              {[
                "Sl No",
                "Name",
                "Live Website Link",
                "GitHub Link",
                "Tech Stack",
                "Status",
                "Description",
                "Mobile Photos",
              ].map((heading) => (
                <th
                  key={heading}
                  className="text-left font-semibold px-3 py-2.5 border whitespace-nowrap"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="text-center py-10 opacity-60 border"
                  style={{ borderColor: "var(--border-color)" }}
                >
                  No projects match this filter.
                </td>
              </tr>
            ) : (
              rows.map(({ project, originalIndex }, idx) => {
                const isArchived = Boolean(project.archived);
                const hasLive = project.live && /^https?:\/\//i.test(project.live.trim());
                const hasGithub = project.github && /^https?:\/\//i.test(project.github.trim());
                const hasDesc = stripHtmlLen(project.description);
                const hasMobile = Array.isArray(project.mobileImages) && project.mobileImages.length > 0;
                const techText = Array.isArray(project.tech) && project.tech.length
                  ? project.tech.join(", ")
                  : "—";

                return (
                  <tr
                    key={project._id || originalIndex}
                    className="transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <td
                      className="px-3 py-2.5 border font-mono text-xs text-center w-14"
                      style={{ borderColor: "var(--border-color)" }}
                    >
                      {idx + 1}
                    </td>
                    <td
                      onContextMenu={(e) => openCellEditor(e, "title", project, originalIndex)}
                      className={`px-3 py-2.5 border font-semibold ${editableCellClass}`}
                      style={{ borderColor: "var(--border-color)" }}
                      title={isEditMode ? "Right-click to edit Name" : undefined}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProject(project, originalIndex)}
                        className="text-left hover:underline cursor-pointer bg-transparent border-none p-0 font-semibold flex items-center gap-1.5"
                        style={{ color: "var(--text)" }}
                      >
                        {isArchived && <span aria-label="Archived">🔒</span>}
                        <span>{project.title || "Untitled Project"}</span>
                      </button>
                    </td>
                    <td
                      onContextMenu={(e) => openCellEditor(e, "live", project, originalIndex)}
                      className={`px-3 py-2.5 border max-w-[180px] truncate ${editableCellClass}`}
                      style={{ borderColor: "var(--border-color)" }}
                      title={isEditMode ? "Right-click to edit Live Website Link" : project.live || undefined}
                    >
                      {hasLive ? (
                        <a
                          href={project.live}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline opacity-85 hover:opacity-100"
                          style={{ color: "var(--text)" }}
                        >
                          {project.live.replace(/^https?:\/\//i, "")}
                        </a>
                      ) : (
                        <span className="opacity-40">—</span>
                      )}
                    </td>
                    <td
                      onContextMenu={(e) => openCellEditor(e, "github", project, originalIndex)}
                      className={`px-3 py-2.5 border max-w-[180px] truncate ${editableCellClass}`}
                      style={{ borderColor: "var(--border-color)" }}
                      title={isEditMode ? "Right-click to edit GitHub Link" : project.github || undefined}
                    >
                      {hasGithub ? (
                        <a
                          href={project.github}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline opacity-85 hover:opacity-100"
                          style={{ color: "var(--text)" }}
                        >
                          {project.github.replace(/^https?:\/\/(www\.)?github\.com\//i, "")}
                        </a>
                      ) : (
                        <span className="opacity-40">—</span>
                      )}
                    </td>
                    <td
                      onContextMenu={(e) => openCellEditor(e, "tech", project, originalIndex)}
                      className={`px-3 py-2.5 border max-w-[220px] ${editableCellClass}`}
                      style={{ borderColor: "var(--border-color)" }}
                      title={isEditMode ? "Right-click to edit Tech Stack" : undefined}
                    >
                      <span className="line-clamp-2 text-xs">{techText}</span>
                    </td>
                    <td
                      className="px-3 py-2.5 border text-center font-semibold text-xs whitespace-nowrap"
                      style={{
                        borderColor: "var(--border-color)",
                        background: isArchived
                          ? "rgba(239, 68, 68, 0.2)"
                          : "rgba(34, 197, 94, 0.2)",
                        color: isArchived ? "#dc2626" : "#15803d",
                      }}
                    >
                      {isArchived ? "Archived" : "Main"}
                    </td>
                    <td
                      className="px-3 py-2.5 border text-center font-semibold text-xs"
                      style={{
                        borderColor: "var(--border-color)",
                        background: hasDesc ? "transparent" : "rgba(239, 68, 68, 0.2)",
                        color: hasDesc ? "var(--text)" : "#dc2626",
                      }}
                    >
                      {hasDesc ? "Yes" : "No"}
                    </td>
                    <td
                      className="px-3 py-2.5 border text-center font-semibold text-xs"
                      style={{
                        borderColor: "var(--border-color)",
                        background: hasMobile ? "transparent" : "rgba(239, 68, 68, 0.2)",
                        color: hasMobile ? "var(--text)" : "#dc2626",
                      }}
                    >
                      {hasMobile ? "Yes" : "No"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* SMALL SEPARATE EDIT POPUPS FOR EACH CELL */}
      <AnimatePresence>
        {editor && (
          <motion.div
            key="db-cell-editor-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[165] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setEditor(null);
            }}
          >
            <motion.div
              key={`db-cell-editor-${editor.field}`}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="w-full max-w-sm rounded-2xl p-5 shadow-2xl border"
              style={{
                background: "var(--card-bg)",
                color: "var(--text)",
                borderColor: "var(--border-color)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-base">
                  {editor.field === "title" && "Edit Project Name"}
                  {editor.field === "live" && "Edit Live Website Link"}
                  {editor.field === "github" && "Edit GitHub Link"}
                  {editor.field === "tech" && "Edit Tech Stack"}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  disabled={saving}
                  className="text-xl leading-none opacity-70 hover:opacity-100 cursor-pointer disabled:opacity-40"
                  aria-label="Close editor"
                >
                  &times;
                </button>
              </div>

              {/* NAME EDITOR */}
              {editor.field === "title" && (
                <div className="flex flex-col gap-2 mb-5">
                  <label className="text-xs font-semibold opacity-70">Project Name</label>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveEditor();
                      }
                    }}
                    placeholder="Enter project name"
                    className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                    style={{
                      background: "var(--bg)",
                      borderColor: "var(--border-color)",
                      color: "var(--text)",
                    }}
                    autoFocus
                  />
                </div>
              )}

              {/* LINK EDITOR (Live Website or GitHub) */}
              {(editor.field === "live" || editor.field === "github") && (
                <div className="flex flex-col gap-3 mb-5">
                  <div>
                    <div className="text-xs font-semibold opacity-70 mb-1">Previous Link</div>
                    <div
                      className="px-3 py-2 rounded-lg border text-xs break-all select-all"
                      style={{
                        background: "var(--bg-secondary)",
                        borderColor: "var(--border-color)",
                        color: "var(--text)",
                      }}
                    >
                      {(editor.field === "live" ? editor.project.live : editor.project.github) || "None"}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold opacity-70 block mb-1">
                      New Link (replaces previous)
                    </label>
                    <input
                      type="url"
                      value={linkDraft}
                      onChange={(e) => setLinkDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveEditor();
                        }
                      }}
                      placeholder={
                        editor.field === "github"
                          ? "https://github.com/username/repo"
                          : "https://..."
                      }
                      className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                      style={{
                        background: "var(--bg)",
                        borderColor: "var(--border-color)",
                        color: "var(--text)",
                      }}
                      autoFocus
                    />
                  </div>
                </div>
              )}

              {/* TECH STACK EDITOR */}
              {editor.field === "tech" && (
                <div className="mb-5">
                  <div className="flex gap-2 mb-3">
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
                      placeholder="Add tag (e.g. React)"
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
                  <div className="flex flex-wrap gap-2 min-h-[38px] max-h-44 overflow-y-auto">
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
                </div>
              )}

              {/* Footer buttons */}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-75 disabled:opacity-40"
                  style={{ borderColor: "var(--border-color)", color: "var(--text)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditor}
                  disabled={saving || (editor.field === "title" && !nameDraft.trim())}
                  className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-40"
                  style={{ background: "var(--primary-color)", color: "var(--btn-text)" }}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

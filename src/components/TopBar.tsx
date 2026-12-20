import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Download,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Image as ImageIcon,
  Moon,
  Save,
  SaveAll,
  Sun,
} from "lucide-react";
import { AppLogo } from "./AppLogo";

interface TopBarProps {
  docName: string;
  isDirty: boolean;
  hasPath: boolean;
  theme: "light" | "dark";
  onRename: (nextName: string) => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  docName,
  isDirty,
  hasPath,
  theme,
  onRename,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onExportPng,
  onExportSvg,
  onExportJson,
  onToggleTheme,
}: TopBarProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(docName);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftName(docName);
  }, [docName]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    }
    if (exportOpen) {
      window.addEventListener("mousedown", handleOutsideClick);
    }
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, [exportOpen]);

  function commitRename() {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRename(trimmed);
    } else {
      setDraftName(docName);
    }
    setEditing(false);
  }

  return (
    <header className="excalidraw-app-topbar">
      <div className="excalidraw-app-section">
        <div className="excalidraw-app-brand">
          <AppLogo size={22} />
          <span className="excalidraw-app-brand-name">Excalidraw-App</span>
        </div>

        {editing ? (
          <input
            ref={inputRef}
            className="excalidraw-app-doc-input"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraftName(docName);
                setEditing(false);
              }
            }}
            aria-label="Board name"
          />
        ) : (
          <button
            type="button"
            className="excalidraw-app-doc-button"
            onClick={() => setEditing(true)}
            title="Click to rename board"
          >
            <span
              className={`excalidraw-app-dot ${isDirty ? "excalidraw-app-dot-dirty" : "excalidraw-app-dot-saved"}`}
            />
            <span className="excalidraw-app-doc-name">{docName}</span>
          </button>
        )}
      </div>

      <div className="excalidraw-app-pill-group">
        <button
          type="button"
          className="excalidraw-app-btn"
          onClick={onNew}
          title="New board (Ctrl+N)"
        >
          <FilePlus2 size={14} />
          <span>New</span>
        </button>

        <button
          type="button"
          className="excalidraw-app-btn"
          onClick={onOpen}
          title="Open .excalidraw file (Ctrl+O)"
        >
          <FolderOpen size={14} />
          <span>Open</span>
        </button>

        <button
          type="button"
          className={`excalidraw-app-btn ${isDirty ? "excalidraw-app-btn-primary" : ""}`}
          onClick={onSave}
          title="Save board (Ctrl+S)"
        >
          <Save size={14} />
          <span>Save</span>
        </button>

        <button
          type="button"
          className="excalidraw-app-btn"
          onClick={onSaveAs}
          title="Save as... (Ctrl+Shift+S)"
        >
          <SaveAll size={14} />
          <span>Save As</span>
        </button>

        <div className="excalidraw-app-menu-wrapper" ref={exportRef}>
          <button
            type="button"
            className="excalidraw-app-btn"
            onClick={() => setExportOpen((prev) => !prev)}
            title="Export image or file"
          >
            <Download size={14} />
            <span>Export</span>
            <ChevronDown size={12} />
          </button>

          {exportOpen && (
            <div className="excalidraw-app-dropdown" role="menu">
              <button
                type="button"
                className="excalidraw-app-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportPng();
                }}
              >
                <span className="excalidraw-app-dropdown-item-left">
                  <ImageIcon size={14} />
                  Export PNG
                </span>
                <span className="excalidraw-app-dropdown-hint">Ctrl+Shift+E</span>
              </button>

              <button
                type="button"
                className="excalidraw-app-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportSvg();
                }}
              >
                <span className="excalidraw-app-dropdown-item-left">
                  <FileCode2 size={14} />
                  Export SVG
                </span>
                <span className="excalidraw-app-dropdown-hint">Vector</span>
              </button>

              <button
                type="button"
                className="excalidraw-app-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportJson();
                }}
              >
                <span className="excalidraw-app-dropdown-item-left">
                  <SaveAll size={14} />
                  Save .excalidraw
                </span>
                <span className="excalidraw-app-dropdown-hint">Source</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="excalidraw-app-section">
        <span
          className="excalidraw-app-status"
          title={hasPath ? "Linked to local file" : "Stored locally in app cache"}
        >
          <span
            className={`excalidraw-app-dot ${isDirty ? "excalidraw-app-dot-dirty" : "excalidraw-app-dot-saved"}`}
          />
          {isDirty ? "Unsaved" : hasPath ? "Saved" : "Local"}
        </span>

        <button
          type="button"
          className="excalidraw-app-btn excalidraw-app-btn-icon"
          onClick={onToggleTheme}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}

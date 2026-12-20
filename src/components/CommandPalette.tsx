import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

export interface PaletteCommand {
  id: string;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}

export function CommandPalette({
  open,
  commands,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => cmd.label.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  function runCommand(cmd: PaletteCommand | undefined) {
    if (!cmd) return;
    onClose();
    cmd.action();
  }

  return (
    <div
      className="excalidraw-app-palette-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="excalidraw-app-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIndex((prev) =>
              filtered.length ? (prev + 1) % filtered.length : 0
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIndex((prev) =>
              filtered.length
                ? (prev - 1 + filtered.length) % filtered.length
                : 0
            );
          } else if (e.key === "Enter") {
            e.preventDefault();
            runCommand(filtered[selectedIndex]);
          }
        }}
      >
        <div className="excalidraw-app-palette-input-wrap">
          <Search size={15} className="excalidraw-app-palette-search-icon" />
          <input
            ref={inputRef}
            className="excalidraw-app-palette-input"
            placeholder="Type a command..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="excalidraw-app-palette-list">
          {filtered.length === 0 ? (
            <div className="excalidraw-app-palette-empty">No matching commands</div>
          ) : (
            filtered.map((cmd, index) => (
              <button
                key={cmd.id}
                type="button"
                className={`excalidraw-app-palette-item ${
                  index === selectedIndex ? "is-active" : ""
                }`}
                onMouseMove={() => setSelectedIndex(index)}
                onClick={() => runCommand(cmd)}
              >
                <span className="excalidraw-app-palette-item-left">
                  {cmd.icon}
                  <span>{cmd.label}</span>
                </span>
                {cmd.shortcut && (
                  <kbd className="excalidraw-app-palette-kbd">{cmd.shortcut}</kbd>
                )}
              </button>
            ))
          )}
        </div>

        <div className="excalidraw-app-palette-footer">
          <span>↑↓ Navigate</span>
          <span>↵ Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}

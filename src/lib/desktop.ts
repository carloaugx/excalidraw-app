import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { getCurrentWindow } from "@tauri-apps/api/window";

export interface LoadedDocument {
  path: string | null;
  name: string;
  content: string;
}

export interface SavedDocument {
  path: string | null;
  name: string;
}

export function isTauri(): boolean {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
}

function basename(filePath: string): string {
  const parts = filePath.split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
}

export function ensureExtension(filename: string, ext: string): string {
  const normalizedExt = ext.startsWith(".") ? ext : `.${ext}`;
  return filename.toLowerCase().endsWith(normalizedExt.toLowerCase())
    ? filename
    : `${filename}${normalizedExt}`;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!/^https?:\/\//i.test(url)) return;
  if (!isTauri()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await invoke("open_external_url", { url });
}

export async function setWindowTitle(title: string): Promise<void> {
  if (typeof document !== "undefined") {
    document.title = title;
  }
  if (!isTauri()) return;
  try {
    await getCurrentWindow().setTitle(title);
  } catch {
    // Ignore title errors when window permissions are unavailable
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function pickBrowserTextFile(accept: string): Promise<LoadedDocument | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const content = await file.text();
      resolve({ path: null, name: file.name, content });
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function openExcalidrawFile(): Promise<LoadedDocument | null> {
  if (!isTauri()) {
    return pickBrowserTextFile(".excalidraw,.json,application/json");
  }

  const selected = await open({
    multiple: false,
    directory: false,
    title: "Open Excalidraw Board",
    filters: [
      { name: "Excalidraw", extensions: ["excalidraw", "json"] },
      { name: "All Files", extensions: ["*"] },
    ],
  });

  if (!selected || typeof selected !== "string") {
    return null;
  }

  const content = await readTextFile(selected);
  return {
    path: selected,
    name: basename(selected),
    content,
  };
}

export async function saveExcalidrawFileAs(
  content: string,
  suggestedName: string
): Promise<SavedDocument | null> {
  const defaultPath = ensureExtension(suggestedName || "untitled", ".excalidraw");

  if (!isTauri()) {
    const blob = new Blob([content], { type: "application/json" });
    downloadBlob(blob, defaultPath);
    return { path: null, name: defaultPath };
  }

  const target = await save({
    title: "Save Excalidraw Board",
    defaultPath,
    filters: [
      { name: "Excalidraw", extensions: ["excalidraw"] },
      { name: "JSON", extensions: ["json"] },
    ],
  });

  if (!target) {
    return null;
  }

  const finalPath = ensureExtension(target, ".excalidraw");
  await writeTextFile(finalPath, content);
  return {
    path: finalPath,
    name: basename(finalPath),
  };
}

export async function saveExcalidrawFile(
  content: string,
  currentPath: string | null,
  suggestedName: string
): Promise<SavedDocument | null> {
  if (isTauri() && currentPath) {
    await writeTextFile(currentPath, content);
    return {
      path: currentPath,
      name: basename(currentPath),
    };
  }
  return saveExcalidrawFileAs(content, suggestedName);
}

export async function exportPngFile(
  blob: Blob,
  suggestedName: string
): Promise<SavedDocument | null> {
  const baseName = suggestedName.replace(/\.excalidraw$/i, "").replace(/\.json$/i, "");
  const defaultPath = ensureExtension(baseName || "excalidraw-app-board", ".png");

  if (!isTauri()) {
    downloadBlob(blob, defaultPath);
    return { path: null, name: defaultPath };
  }

  const target = await save({
    title: "Export PNG Image",
    defaultPath,
    filters: [{ name: "PNG Image", extensions: ["png"] }],
  });

  if (!target) {
    return null;
  }

  const finalPath = ensureExtension(target, ".png");
  const buffer = await blob.arrayBuffer();
  await writeFile(finalPath, new Uint8Array(buffer));
  return {
    path: finalPath,
    name: basename(finalPath),
  };
}

export async function exportSvgFile(
  svgString: string,
  suggestedName: string
): Promise<SavedDocument | null> {
  const baseName = suggestedName.replace(/\.excalidraw$/i, "").replace(/\.json$/i, "");
  const defaultPath = ensureExtension(baseName || "excalidraw-app-board", ".svg");

  if (!isTauri()) {
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, defaultPath);
    return { path: null, name: defaultPath };
  }

  const target = await save({
    title: "Export SVG Vector",
    defaultPath,
    filters: [{ name: "SVG Image", extensions: ["svg"] }],
  });

  if (!target) {
    return null;
  }

  const finalPath = ensureExtension(target, ".svg");
  await writeTextFile(finalPath, svgString);
  return {
    path: finalPath,
    name: basename(finalPath),
  };
}

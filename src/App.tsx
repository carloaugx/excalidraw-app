import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DefaultSidebar,
  Excalidraw,
  exportToBlob,
  exportToSvg,
  getSceneVersion,
  MainMenu,
  serializeAsJSON,
  WelcomeScreen,
} from "@excalidraw/excalidraw";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  Check,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Github,
  HelpCircle,
  Image as ImageIcon,
  Map as MapIcon,
  Moon,
  PanelRight,
  Save,
  SaveAll,
  Search,
  Sun,
  Trash2,
  Zap,
} from "lucide-react";
import { TopBar } from "./components/TopBar";
import { AppLogo } from "./components/AppLogo";
import {
  CommandPalette,
  type PaletteCommand,
} from "./components/CommandPalette";
import { Minimap, type MinimapViewport } from "./components/Minimap";
import {
  exportPngFile,
  exportSvgFile,
  isTauri,
  openExcalidrawFile,
  openExternalUrl,
  saveExcalidrawFile,
  saveExcalidrawFileAs,
  setWindowTitle,
} from "./lib/desktop";

const AUTOSAVE_KEY = "excalidraw-app:autosave:v1";
const THEME_KEY = "excalidraw-app:theme:v1";
const BG_COLOR_KEY = "excalidraw-app:bg-color:v1";
const DEFAULT_DOC_NAME = "Untitled Board";
const DEFAULT_BG_COLOR = "#fdf8f6";
const GITHUB_URL = "https://github.com/carloaugx/excalidraw-app";
const DEFAULT_CANVAS_HINT =
  "To move canvas, hold mouse wheel or spacebar while dragging, or use the hand tool";
const DEFAULT_ACTIVE_TOOL: AppState["activeTool"] = {
  type: "selection",
  customType: null,
  locked: true,
  lastActiveTool: null,
};

interface ToastState {
  message: string;
  isError?: boolean;
}

interface StoredAutosave {
  docName: string;
  elements: readonly ExcalidrawElement[];
  files?: BinaryFiles;
  appState?: Partial<AppState>;
}

function loadInitialTheme(): "light" | "dark" {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") return stored;
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
    // ignore storage errors
  }
  return "light";
}

function loadInitialBgColor(): string {
  try {
    const stored = localStorage.getItem(BG_COLOR_KEY);
    if (stored) return stored;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_BG_COLOR;
}

function createDefaultInitialData(): {
  docName: string;
  initialData: ExcalidrawInitialDataState;
} {
  return {
    docName: DEFAULT_DOC_NAME,
    initialData: {
      appState: {
        viewBackgroundColor: loadInitialBgColor(),
        activeTool: DEFAULT_ACTIVE_TOOL,
      },
    },
  };
}

function loadInitialAutosave(): {
  docName: string;
  initialData: ExcalidrawInitialDataState;
} {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return createDefaultInitialData();
    const parsed = JSON.parse(raw) as StoredAutosave;
    if (!Array.isArray(parsed.elements)) return createDefaultInitialData();
    return {
      docName: parsed.docName || DEFAULT_DOC_NAME,
      initialData: {
        elements: parsed.elements,
        files: parsed.files,
        appState: {
          viewBackgroundColor:
            parsed.appState?.viewBackgroundColor ?? loadInitialBgColor(),
          ...(parsed.appState?.gridSize !== undefined
            ? { gridSize: parsed.appState.gridSize }
            : {}),
          activeTool: DEFAULT_ACTIVE_TOOL,
        },
      },
    };
  } catch {
    return createDefaultInitialData();
  }
}

export function App() {
  const [boot] = useState(loadInitialAutosave);
  const [theme, setTheme] = useState<"light" | "dark">(loadInitialTheme);
  const [docName, setDocName] = useState(boot.docName);
  const [currentPath, setCurrentPath] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [minimapElements, setMinimapElements] = useState<readonly ExcalidrawElement[]>(
    boot.initialData.elements ?? []
  );
  const [minimapViewport, setMinimapViewport] = useState<MinimapViewport>(() => ({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    width: typeof window !== "undefined" ? window.innerWidth : 1280,
    height: typeof window !== "undefined" ? window.innerHeight - 44 : 776,
    theme,
    bgColor: boot.initialData.appState?.viewBackgroundColor ?? DEFAULT_BG_COLOR,
  }));
  const [toast, setToast] = useState<ToastState | null>(null);

  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const canvasContainerRef = useRef<HTMLElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const skipDirtyRef = useRef(true);
  const lastElementVersionRef = useRef<number>(-1);
  const lastAutosaveKeyRef = useRef<string>("");
  const lastBgColorRef = useRef<string>(
    boot.initialData.appState?.viewBackgroundColor ?? DEFAULT_BG_COLOR
  );
  const minimapOpenRef = useRef(false);
  const lastMinimapElVersionRef = useRef<number>(-1);
  const lastMinimapVpKeyRef = useRef<string>("");

  useEffect(() => {
    minimapOpenRef.current = minimapOpen;
  }, [minimapOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    function onExternalLinkClick(e: MouseEvent) {
      const target = e.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!/^https?:\/\//i.test(href)) return;
      e.preventDefault();
      void openExternalUrl(href).catch(() => {
        showToast("Failed to open link in browser", true);
      });
    }
    window.addEventListener("click", onExternalLinkClick, true);
    return () => window.removeEventListener("click", onExternalLinkClick, true);
  }, [showToast]);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    function syncHint() {
      const viewer = container?.querySelector(".HintViewer");
      if (!viewer) return;
      const nativeSpan = viewer.querySelector(":scope > span:first-child");
      const text = nativeSpan?.textContent?.trim().replace(/\.$/, "") ?? "";
      const existing = viewer.querySelector(":scope > .excalidraw-app-hint-custom-el");

      if (text === DEFAULT_CANVAS_HINT) {
        if (!existing) {
          const custom = document.createElement("span");
          custom.className = "excalidraw-app-hint-custom-el";
          custom.innerHTML =
            'To move canvas, hold <kbd class="excalidraw-app-hint-kbd">Scroll wheel</kbd> or <kbd class="excalidraw-app-hint-kbd">Space</kbd> while dragging, or use the hand tool';
          viewer.appendChild(custom);
        }
        if (!viewer.classList.contains("excalidraw-app-hint-custom")) {
          viewer.classList.add("excalidraw-app-hint-custom");
        }
      } else {
        if (viewer.classList.contains("excalidraw-app-hint-custom")) {
          viewer.classList.remove("excalidraw-app-hint-custom");
        }
        if (existing) existing.remove();
      }
    }

    syncHint();
    const observer = new MutationObserver(syncHint);
    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const prefix = isDirty ? "● " : "";
    void setWindowTitle(`${prefix}${docName} — Excalidraw-App`);
  }, [docName, isDirty]);

  const serializeScene = useCallback((): string | null => {
    const api = apiRef.current;
    if (!api) return null;
    return serializeAsJSON(
      api.getSceneElements(),
      api.getAppState(),
      api.getFiles(),
      "local"
    );
  }, []);

  const handleSceneChange = useCallback(
    (
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles
    ) => {
      const sceneVersion = getSceneVersion(elements);

      if (minimapOpenRef.current) {
        if (sceneVersion !== lastMinimapElVersionRef.current) {
          lastMinimapElVersionRef.current = sceneVersion;
          setMinimapElements([...elements]);
        }
        const vpKey = `${Math.round(appState.scrollX)}:${Math.round(appState.scrollY)}:${appState.zoom.value.toFixed(3)}:${appState.width}:${appState.height}:${appState.viewBackgroundColor}`;
        if (vpKey !== lastMinimapVpKeyRef.current) {
          lastMinimapVpKeyRef.current = vpKey;
          setMinimapViewport({
            scrollX: appState.scrollX,
            scrollY: appState.scrollY,
            zoom: appState.zoom.value,
            width: appState.width || window.innerWidth,
            height: appState.height || window.innerHeight - 44,
            theme,
            bgColor: appState.viewBackgroundColor || DEFAULT_BG_COLOR,
          });
        }
      }

      const currentBgColor = appState.viewBackgroundColor || DEFAULT_BG_COLOR;
      if (currentBgColor !== lastBgColorRef.current) {
        lastBgColorRef.current = currentBgColor;
        try {
          localStorage.setItem(BG_COLOR_KEY, currentBgColor);
        } catch {
          // ignore storage errors
        }
      }

      const autosaveKey = `${sceneVersion}:${docName}:${currentBgColor}:${appState.gridSize ?? ""}`;

      if (skipDirtyRef.current) {
        skipDirtyRef.current = false;
        lastElementVersionRef.current = sceneVersion;
        lastAutosaveKeyRef.current = autosaveKey;
        return;
      }

      if (sceneVersion !== lastElementVersionRef.current) {
        lastElementVersionRef.current = sceneVersion;
        setIsDirty(true);
      }

      if (autosaveKey === lastAutosaveKeyRef.current) {
        return;
      }
      lastAutosaveKeyRef.current = autosaveKey;

      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(() => {
        try {
          const payload: StoredAutosave = {
            docName,
            elements,
            files,
            appState: {
              viewBackgroundColor: appState.viewBackgroundColor,
              gridSize: appState.gridSize,
            },
          };
          localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
        } catch {
          // Ignore quota errors on large embedded images
        }
      }, 650);
    },
    [docName, theme]
  );

  const handleNew = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    if (isDirty) {
      const confirmed = window.confirm(
        "Create a new board? Unsaved changes on the current board will be cleared."
      );
      if (!confirmed) return;
    }
    const lastBgColor =
      api.getAppState().viewBackgroundColor || lastBgColorRef.current || loadInitialBgColor();
    lastBgColorRef.current = lastBgColor;
    skipDirtyRef.current = true;
    lastElementVersionRef.current = -1;
    lastAutosaveKeyRef.current = "";
    api.resetScene();
    api.updateScene({
      appState: {
        viewBackgroundColor: lastBgColor,
        activeTool: DEFAULT_ACTIVE_TOOL,
      },
    });
    setDocName(DEFAULT_DOC_NAME);
    setCurrentPath(null);
    setIsDirty(false);
    try {
      localStorage.setItem(BG_COLOR_KEY, lastBgColor);
      localStorage.removeItem(AUTOSAVE_KEY);
    } catch {
      // ignore
    }
    showToast("New board ready");
  }, [isDirty, showToast]);

  const handleOpen = useCallback(async () => {
    try {
      const loaded = await openExcalidrawFile();
      if (!loaded) return;

      const parsed = JSON.parse(loaded.content);
      if (!Array.isArray(parsed.elements)) {
        throw new Error("Invalid .excalidraw file");
      }

      const api = apiRef.current;
      if (!api) return;

      skipDirtyRef.current = true;
      lastElementVersionRef.current = -1;
      lastAutosaveKeyRef.current = "";

      if (parsed.files && typeof parsed.files === "object") {
        api.addFiles(Object.values(parsed.files));
      }

      api.updateScene({
        elements: parsed.elements,
        appState: parsed.appState
          ? {
              viewBackgroundColor: parsed.appState.viewBackgroundColor,
              gridSize: parsed.appState.gridSize,
            }
          : undefined,
      });
      api.scrollToContent(parsed.elements, { fitToContent: true });

      setDocName(loaded.name);
      setCurrentPath(loaded.path);
      setIsDirty(false);
      showToast(`Opened ${loaded.name}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to open file";
      showToast(message, true);
    }
  }, [showToast]);

  const handleSave = useCallback(async () => {
    try {
      const content = serializeScene();
      if (!content) return;
      const saved = await saveExcalidrawFile(content, currentPath, docName);
      if (!saved) return;
      setCurrentPath(saved.path);
      setDocName(saved.name);
      setIsDirty(false);
      showToast(`Saved ${saved.name}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save file";
      showToast(message, true);
    }
  }, [currentPath, docName, serializeScene, showToast]);

  const handleSaveAs = useCallback(async () => {
    try {
      const content = serializeScene();
      if (!content) return;
      const saved = await saveExcalidrawFileAs(content, docName);
      if (!saved) return;
      setCurrentPath(saved.path);
      setDocName(saved.name);
      setIsDirty(false);
      showToast(`Saved as ${saved.name}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save file";
      showToast(message, true);
    }
  }, [docName, serializeScene, showToast]);

  const handleExportPng = useCallback(async () => {
    const api = apiRef.current;
    if (!api) return;
    const elements = api.getSceneElements();
    if (!elements.length) {
      showToast("Board is empty", true);
      return;
    }
    try {
      const blob = await exportToBlob({
        elements,
        appState: {
          ...api.getAppState(),
          exportWithDarkMode: theme === "dark",
          exportBackground: true,
        },
        files: api.getFiles(),
        mimeType: "image/png",
      });
      const saved = await exportPngFile(blob, docName);
      if (saved) showToast(`Exported ${saved.name}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "PNG export failed";
      showToast(message, true);
    }
  }, [docName, showToast, theme]);

  const handleExportSvg = useCallback(async () => {
    const api = apiRef.current;
    if (!api) return;
    const elements = api.getSceneElements();
    if (!elements.length) {
      showToast("Board is empty", true);
      return;
    }
    try {
      const svg = await exportToSvg({
        elements,
        appState: {
          ...api.getAppState(),
          exportWithDarkMode: theme === "dark",
          exportBackground: true,
        },
        files: api.getFiles(),
      });
      const saved = await exportSvgFile(svg.outerHTML, docName);
      if (saved) showToast(`Exported ${saved.name}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "SVG export failed";
      showToast(message, true);
    }
  }, [docName, showToast, theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleToggleMinimap = useCallback(() => {
    const next = !minimapOpenRef.current;
    minimapOpenRef.current = next;
    if (next && apiRef.current) {
      const api = apiRef.current;
      const appState = api.getAppState();
      const els = api.getSceneElements();
      lastMinimapElVersionRef.current = getSceneVersion(els);
      const vpW = appState.width || window.innerWidth;
      const vpH = appState.height || window.innerHeight - 44;
      lastMinimapVpKeyRef.current = `${Math.round(appState.scrollX)}:${Math.round(appState.scrollY)}:${appState.zoom.value.toFixed(3)}:${vpW}:${vpH}:${appState.viewBackgroundColor}`;
      setMinimapElements([...els]);
      setMinimapViewport({
        scrollX: appState.scrollX,
        scrollY: appState.scrollY,
        zoom: appState.zoom.value,
        width: vpW,
        height: vpH,
        theme,
        bgColor: appState.viewBackgroundColor || DEFAULT_BG_COLOR,
      });
    }
    setMinimapOpen(next);
  }, [theme]);

  useEffect(() => {
    const api = apiRef.current;
    if (!minimapOpen || !api) return;
    const unsubscribe = api.onScrollChange((scrollX, scrollY, zoom) => {
      const appState = api.getAppState();
      const vpW = appState.width || window.innerWidth;
      const vpH = appState.height || window.innerHeight - 44;
      const vpKey = `${Math.round(scrollX)}:${Math.round(scrollY)}:${zoom.value.toFixed(3)}:${vpW}:${vpH}:${appState.viewBackgroundColor}`;
      if (vpKey === lastMinimapVpKeyRef.current) return;
      lastMinimapVpKeyRef.current = vpKey;
      setMinimapViewport({
        scrollX,
        scrollY,
        zoom: zoom.value,
        width: vpW,
        height: vpH,
        theme,
        bgColor: appState.viewBackgroundColor || DEFAULT_BG_COLOR,
      });
    });
    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [minimapOpen, theme]);

  const handleMinimapPan = useCallback((scrollX: number, scrollY: number) => {
    apiRef.current?.updateScene({
      appState: { scrollX, scrollY },
    });
  }, []);

  const paletteCommands = useMemo<PaletteCommand[]>(
    () => [
      {
        id: "new",
        label: "New board",
        shortcut: "Ctrl+N",
        icon: <FilePlus2 size={15} />,
        action: handleNew,
      },
      {
        id: "open",
        label: "Open .excalidraw file",
        shortcut: "Ctrl+O",
        icon: <FolderOpen size={15} />,
        action: () => void handleOpen(),
      },
      {
        id: "save",
        label: "Save board",
        shortcut: "Ctrl+S",
        icon: <Save size={15} />,
        action: () => void handleSave(),
      },
      {
        id: "save-as",
        label: "Save as...",
        shortcut: "Ctrl+Shift+S",
        icon: <SaveAll size={15} />,
        action: () => void handleSaveAs(),
      },
      {
        id: "export-png",
        label: "Export PNG",
        shortcut: "Ctrl+Shift+E",
        icon: <ImageIcon size={15} />,
        action: () => void handleExportPng(),
      },
      {
        id: "export-svg",
        label: "Export SVG",
        icon: <FileCode2 size={15} />,
        action: () => void handleExportSvg(),
      },
      {
        id: "search",
        label: "Find on canvas",
        shortcut: "Ctrl+F",
        icon: <Search size={15} />,
        action: () => {
          apiRef.current?.toggleSidebar({
            name: "default",
            tab: "search",
            force: true,
          });
        },
      },
      {
        id: "sidebar",
        label: "Toggle sidebar",
        icon: <PanelRight size={15} />,
        action: () => {
          apiRef.current?.toggleSidebar({ name: "default" });
        },
      },
      {
        id: "minimap",
        label: minimapOpen ? "Hide minimap" : "Show minimap",
        icon: <MapIcon size={15} />,
        action: handleToggleMinimap,
      },
      {
        id: "theme",
        label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
        icon: theme === "dark" ? <Sun size={15} /> : <Moon size={15} />,
        action: handleToggleTheme,
      },
      {
        id: "help",
        label: "Help & shortcuts",
        shortcut: "?",
        icon: <HelpCircle size={15} />,
        action: () => {
          apiRef.current?.updateScene({
            appState: { openDialog: { name: "help" } },
          });
        },
      },
      {
        id: "clear",
        label: "Reset the canvas",
        icon: <Trash2 size={15} />,
        action: handleNew,
      },
    ],
    [
      handleExportPng,
      handleExportSvg,
      handleNew,
      handleOpen,
      handleSave,
      handleSaveAs,
      handleToggleMinimap,
      handleToggleTheme,
      minimapOpen,
      theme,
    ]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (e.key === "/" || (key === "p" && e.shiftKey)) {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (key === "s" && e.shiftKey) {
        e.preventDefault();
        void handleSaveAs();
      } else if (key === "s") {
        e.preventDefault();
        void handleSave();
      } else if (key === "o") {
        e.preventDefault();
        void handleOpen();
      } else if (key === "n" && !e.shiftKey) {
        e.preventDefault();
        handleNew();
      } else if (key === "e" && e.shiftKey) {
        e.preventDefault();
        void handleExportPng();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleExportPng, handleNew, handleOpen, handleSave, handleSaveAs]);

  return (
    <div className="excalidraw-app-shell">
      <TopBar
        docName={docName}
        isDirty={isDirty}
        hasPath={Boolean(currentPath)}
        theme={theme}
        onRename={(next) => {
          setDocName(next);
          setIsDirty(true);
        }}
        onNew={handleNew}
        onOpen={() => void handleOpen()}
        onSave={() => void handleSave()}
        onSaveAs={() => void handleSaveAs()}
        onExportPng={() => void handleExportPng()}
        onExportSvg={() => void handleExportSvg()}
        onExportJson={() => void handleSaveAs()}
        onToggleTheme={handleToggleTheme}
      />

      <main className="excalidraw-app-canvas-container" ref={canvasContainerRef}>
        <Excalidraw
          excalidrawAPI={(api) => {
            apiRef.current = api;
          }}
          initialData={boot.initialData}
          theme={theme}
          onChange={handleSceneChange}
          UIOptions={{
            canvasActions: {
              changeViewBackgroundColor: true,
              clearCanvas: true,
              export: { saveFileToDisk: true },
              loadScene: true,
              saveToActiveFile: false,
              toggleTheme: false,
              saveAsImage: true,
            },
          }}
        >
          <DefaultSidebar.Trigger
            icon={<PanelRight size={16} />}
            title="Toggle sidebar"
          />

          <MainMenu>
            <MainMenu.DefaultItems.LoadScene />
            <MainMenu.DefaultItems.SaveAsImage />
            <MainMenu.DefaultItems.Export />
            <MainMenu.DefaultItems.SearchMenu />
            <MainMenu.Item
              icon={<Zap size={16} />}
              shortcut="Ctrl+/"
              onSelect={() => setPaletteOpen(true)}
            >
              Command palette
            </MainMenu.Item>
            <MainMenu.DefaultItems.Help />
            <MainMenu.DefaultItems.ClearCanvas />
            <MainMenu.Separator />
            <MainMenu.ItemLink
              icon={<Github size={16} />}
              href={GITHUB_URL}
            >
              GitHub
            </MainMenu.ItemLink>
            <MainMenu.Separator />
            <MainMenu.DefaultItems.ChangeCanvasBackground />
          </MainMenu>

          <WelcomeScreen>
            <WelcomeScreen.Hints.ToolbarHint />
            <WelcomeScreen.Hints.MenuHint />
            <WelcomeScreen.Hints.HelpHint />
            <WelcomeScreen.Center>
              <WelcomeScreen.Center.Logo>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <AppLogo size={38} />
                  <span
                    style={{
                      fontSize: 30,
                      fontWeight: 700,
                      letterSpacing: "-0.03em",
                    }}
                  >
                    Excalidraw-App
                  </span>
                </div>
              </WelcomeScreen.Center.Logo>
              <WelcomeScreen.Center.Heading>
                Your local desktop whiteboard.
                <br />
                Sketch freely, save anywhere.
              </WelcomeScreen.Center.Heading>
              <WelcomeScreen.Center.Menu>
                <WelcomeScreen.Center.MenuItemLoadScene />
                <WelcomeScreen.Center.MenuItemHelp />
              </WelcomeScreen.Center.Menu>
            </WelcomeScreen.Center>
          </WelcomeScreen>
        </Excalidraw>

        <Minimap
          open={minimapOpen}
          elements={minimapElements}
          viewport={minimapViewport}
          onToggle={handleToggleMinimap}
          onPanTo={handleMinimapPan}
        />
      </main>

      <CommandPalette
        open={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />

      {toast && (
        <div
          className={`excalidraw-app-toast ${toast.isError ? "excalidraw-app-toast-error" : ""}`}
          role="status"
          aria-live="polite"
        >
          {!toast.isError && <Check size={14} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;

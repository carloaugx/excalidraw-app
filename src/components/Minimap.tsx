import { useEffect, useRef } from "react";
import { Map as MapIcon } from "lucide-react";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";

export interface MinimapViewport {
  scrollX: number;
  scrollY: number;
  zoom: number;
  width: number;
  height: number;
  theme: "light" | "dark";
  bgColor: string;
}

interface MinimapProps {
  open: boolean;
  elements: readonly ExcalidrawElement[];
  viewport: MinimapViewport;
  onToggle: () => void;
  onPanTo: (scrollX: number, scrollY: number) => void;
}

const MAP_WIDTH = 216;
const MAP_HEIGHT = 136;
const PADDING = 8;

interface Transform {
  minX: number;
  minY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

function getElementRect(el: ExcalidrawElement) {
  const x1 = Math.min(el.x, el.x + el.width);
  const y1 = Math.min(el.y, el.y + el.height);
  const x2 = Math.max(el.x, el.x + el.width);
  const y2 = Math.max(el.y, el.y + el.height);
  return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 };
}

function normalizeViewport(vp: MinimapViewport) {
  return {
    zoom: Number.isFinite(vp.zoom) && vp.zoom > 0 ? vp.zoom : 1,
    width: Number.isFinite(vp.width) && vp.width > 0 ? vp.width : window.innerWidth,
    height:
      Number.isFinite(vp.height) && vp.height > 0 ? vp.height : window.innerHeight - 44,
    scrollX: Number.isFinite(vp.scrollX) ? vp.scrollX : 0,
    scrollY: Number.isFinite(vp.scrollY) ? vp.scrollY : 0,
  };
}

function computeTransform(
  visible: readonly ExcalidrawElement[],
  vp: ReturnType<typeof normalizeViewport>
): Transform {
  const { zoom, width, height, scrollX, scrollY } = vp;

  const vpLeft = -scrollX;
  const vpTop = -scrollY;
  const vpRight = vpLeft + width / zoom;
  const vpBottom = vpTop + height / zoom;

  let minX = vpLeft;
  let minY = vpTop;
  let maxX = vpRight;
  let maxY = vpBottom;

  for (const el of visible) {
    const r = getElementRect(el);
    if (!Number.isFinite(r.x1) || !Number.isFinite(r.y1)) continue;
    minX = Math.min(minX, r.x1);
    minY = Math.min(minY, r.y1);
    maxX = Math.max(maxX, r.x2);
    maxY = Math.max(maxY, r.y2);
  }

  const worldW = Math.max(maxX - minX, 1);
  const worldH = Math.max(maxY - minY, 1);

  const availW = MAP_WIDTH - PADDING * 2;
  const availH = MAP_HEIGHT - PADDING * 2;
  const scale = Math.min(availW / worldW, availH / worldH);

  const drawnW = worldW * scale;
  const drawnH = worldH * scale;

  return {
    minX,
    minY,
    scale,
    offsetX: (MAP_WIDTH - drawnW) / 2,
    offsetY: (MAP_HEIGHT - drawnH) / 2,
  };
}

export function Minimap({
  open,
  elements,
  viewport,
  onToggle,
  onPanTo,
}: MinimapProps) {
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformRef = useRef<Transform | null>(null);
  const draggingRef = useRef(false);

  // Align the minimap button flush against the right edge of Excalidraw's zoom controls
  useEffect(() => {
    function syncPosition() {
      const anchor = anchorRef.current;
      const parent = anchor?.parentElement;
      if (!anchor || !parent) return;
      const zoomEl = parent.querySelector(".zoom-actions") as HTMLElement | null;
      if (!zoomEl) return;
      const parentRect = parent.getBoundingClientRect();
      const zoomRect = zoomEl.getBoundingClientRect();
      anchor.style.left = `${zoomRect.right - parentRect.left - 1}px`;
      anchor.style.bottom = `${parentRect.bottom - zoomRect.bottom}px`;
      const btn = anchor.querySelector(".excalidraw-app-minimap-toggle") as HTMLElement | null;
      if (btn) {
        btn.style.height = `${zoomRect.height}px`;
      }
    }

    syncPosition();
    const raf = window.requestAnimationFrame(syncPosition);
    window.addEventListener("resize", syncPosition);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", syncPosition);
    };
  }, [viewport.zoom, viewport.width, viewport.height]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = MAP_WIDTH * dpr;
    canvas.height = MAP_HEIGHT * dpr;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // Outer card canvas background
    const isDark = viewport.theme === "dark";
    ctx.fillStyle = isDark ? "#22222c" : "#ffffff";
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    const visible = elements.filter((el) => !el.isDeleted);
    const nv = normalizeViewport(viewport);
    const tf = computeTransform(visible, nv);
    transformRef.current = tf;

    const toX = (x: number) => (x - tf.minX) * tf.scale + tf.offsetX;
    const toY = (y: number) => (y - tf.minY) * tf.scale + tf.offsetY;

    // 1) Draw current viewport rectangle as soft lavender block (matching excalidraw.com)
    const { zoom, width, height, scrollX, scrollY } = nv;

    const vx = toX(-scrollX);
    const vy = toY(-scrollY);
    const vw = (width / zoom) * tf.scale;
    const vh = (height / zoom) * tf.scale;

    ctx.fillStyle = isDark ? "rgba(130, 126, 255, 0.24)" : "#dcdaf7";
    ctx.fillRect(vx, vy, vw, vh);

    // 2) Draw elements as clean muted silhouette blocks on top
    ctx.fillStyle = isDark
      ? "rgba(210, 208, 250, 0.56)"
      : "rgba(128, 126, 168, 0.62)";
    for (const el of visible) {
      const r = getElementRect(el);
      const x = toX(r.x1);
      const y = toY(r.y1);
      const w = Math.max(r.w * tf.scale, 2);
      const h = Math.max(r.h * tf.scale, 2);
      ctx.fillRect(x, y, w, h);
    }
  }, [elements, open, viewport]);

  function panFromPointer(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    const tf = transformRef.current;
    if (!canvas || !tf) return;

    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;

    const worldX = (mx - tf.offsetX) / tf.scale + tf.minX;
    const worldY = (my - tf.offsetY) / tf.scale + tf.minY;

    const { zoom, width, height } = normalizeViewport(viewport);

    const nextScrollX = -(worldX - width / (2 * zoom));
    const nextScrollY = -(worldY - height / (2 * zoom));
    onPanTo(nextScrollX, nextScrollY);
  }

  return (
    <div className="excalidraw-app-minimap-anchor" ref={anchorRef}>
      {open && (
        <div className="excalidraw-app-minimap-card" aria-label="Canvas minimap">
          <canvas
            ref={canvasRef}
            className="excalidraw-app-minimap-canvas"
            style={{ width: MAP_WIDTH, height: MAP_HEIGHT }}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              panFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              panFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              e.currentTarget.releasePointerCapture(e.pointerId);
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
          />
        </div>
      )}

      <button
        type="button"
        className={`excalidraw-app-minimap-toggle ${open ? "is-open" : ""}`}
        onClick={onToggle}
        title={open ? "Hide minimap" : "Show minimap"}
        aria-label={open ? "Hide minimap" : "Show minimap"}
        aria-pressed={open}
      >
        <MapIcon size={16} strokeWidth={1.6} />
      </button>
    </div>
  );
}

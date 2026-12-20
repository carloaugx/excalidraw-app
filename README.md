<p align="center">
  <img src="assets/excalidraw-app.svg" alt="Excalidraw-App icon" width="96" height="96" />
</p>

<h1 align="center">Excalidraw-App</h1>

**Excalidraw-App** — a lightweight, offline-first **Linux desktop wrapper** of the [Excalidraw](https://github.com/excalidraw/excalidraw) whiteboard application, built with **Tauri v2 (Rust)** and packaged as a standalone **AppImage**.

<p align="center">
  <img src="assets/screenshots/app.png" alt="Excalidraw-App running on Linux" width="760" />
</p>

## Inspiration & Credits

This project uses the open-source codebase from **[Excalidraw](https://github.com/excalidraw/excalidraw)** (`https://github.com/excalidraw/excalidraw`), embedding its official package (`@excalidraw/excalidraw`) and adapting it to run locally on a **Linux desktop machine** in **AppImage** format — completely offline, with native file dialogs and no browser required.

This project was generated using the AI tool **Antigravity**.

## Features

- **Full Excalidraw canvas offline** — hand-drawn style, shapes, arrows, text, frames, libraries, and bundled fonts/locales copied locally inside the build
- **Compact desktop top bar** — inline board rename, dirty/saved status indicator (`Unsaved / Saved / Local`), and quick file actions (*New*, *Open*, *Save*, *Save As*, *Export*)
- **Custom Command Palette** (`Ctrl+/` or `Ctrl+Shift+P`) — keyboard-navigable palette for board actions, exports, sidebar, minimap, theme, and help
- **Interactive bottom-left Minimap** — seamlessly attached to the zoom controls with click-and-drag canvas panning
- **Native Open / Save / Save As dialogs** — direct `.excalidraw` file handling via Tauri plugins (`dialog`, `fs`), with graceful browser fallback during `npm run dev`
- **Native PNG & SVG export** — export images via `Ctrl+Shift+E` (PNG) or the *Export* dropdown (SVG / `.excalidraw`)
- **Local autosave** — preserves your current sketch in local storage across restarts
- **Synced Light / Dark theme** — switches both the desktop shell and Excalidraw canvas together
- **Streamlined desktop UI** — social links removed from the main menu (keeping GitHub) and extra promo links hidden in *Help* (keeping *Documentation*)
- **AppImage (Gear Lever ready) & `.deb`** packaging included

## Modular Architecture

The desktop shell is cleanly separated from the Tauri Rust backend:

- `src/App.tsx` — Main application shell, state management, keyboard shortcuts, autosave, and Excalidraw integration
- `src/components/TopBar.tsx` — Compact desktop toolbar with inline rename, file menu, status badge, and theme toggle
- `src/components/CommandPalette.tsx` — Custom keyboard-driven command palette (`Ctrl+/` / `Ctrl+Shift+P`)
- `src/components/Minimap.tsx` — Interactive canvas overview widget anchored to Excalidraw's zoom controls
- `src/components/AppLogo.tsx` — Vector application logo component
- `src/lib/desktop.ts` — Dual-mode adapter for Tauri native dialogs/filesystem with browser download/upload fallback
- `src/styles.css` — Light/Dark theme variables and desktop UI polish
- `src-tauri/` — Tauri v2 Rust backend (`src/lib.rs`, `src/main.rs`), capabilities (`capabilities/default.json`), app metadata (`tauri.conf.json`), and icons

### Keyboard Shortcuts

| Shortcut                   | Action                  |
| -------------------------- | ----------------------- |
| `Ctrl+N`                   | New board               |
| `Ctrl+O`                   | Open `.excalidraw` file |
| `Ctrl+S`                   | Save board              |
| `Ctrl+Shift+S`             | Save as…                |
| `Ctrl+Shift+E`             | Export PNG              |
| `Ctrl+F`                   | Search on canvas        |
| `Ctrl+/` or `Ctrl+Shift+P` | Open Command Palette    |

---

## 1. System Build Dependencies (Debian / Ubuntu)

Install the native WebKitGTK and GTK development packages once before compiling the Tauri backend:

```bash
sudo apt update
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

---

## 2. Development & Run from Source

```bash
npm install
npm run dev          # Frontend preview in browser (http://localhost:1420)
npm run tauri:dev    # Desktop app in development mode
```

To regenerate PNG/ICO/ICNS icons from the source SVG:

```bash
npx tauri icon src-tauri/icons/icon.svg
```

---

## 3. Packaging: Linux AppImage

### Build with the helper script (Recommended with Gear Lever)

```bash
./packaging/build-appimage.sh
```

Or run the npm script directly:

```bash
npm run appimage
```

Produces `src-tauri/target/release/bundle/appimage/Excalidraw-App_amd64.AppImage` (the helper script strips the version suffix automatically).

1. Make it executable and run it directly:
   ```bash
   chmod +x src-tauri/target/release/bundle/appimage/Excalidraw-App_amd64.AppImage
   ./src-tauri/target/release/bundle/appimage/Excalidraw-App_amd64.AppImage
   ```
2. Or open the `.AppImage` with **Gear Lever** (*Right-click → Open With → Gear Lever*) and click **Move to the app menu** — it will appear in your launcher as **Excalidraw-App**.

> **Tip (Wayland / Nvidia):** If you notice WebKitGTK rendering artifacts on Linux, launch with:
> `WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Excalidraw-App_amd64.AppImage`

---

## Note on `excalidraw.com` vs npm Package

This wrapper bundles the stable [`@excalidraw/excalidraw`](https://www.npmjs.com/package/@excalidraw/excalidraw) package (`v0.18.0`), which runs 100% locally without external services. Features on `excalidraw.com` that rely on newer unreleased code or cloud/AI backends (e.g. *Text to diagram*, *Wireframe to code*) are not included.

## License

MIT — see [LICENSE](LICENSE).

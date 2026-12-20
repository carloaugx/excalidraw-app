#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Installing frontend dependencies (if missing)..."
if [ ! -d "node_modules" ]; then
  npm install
fi

echo "==> Building Excalidraw-App AppImage..."
npm run appimage

APPIMAGE_DIR="src-tauri/target/release/bundle/appimage"
BUILT_APPIMAGE="$(ls -1t "${APPIMAGE_DIR}"/*.AppImage | head -n 1)"
FINAL_APPIMAGE="${APPIMAGE_DIR}/Excalidraw-App_amd64.AppImage"

if [ "${BUILT_APPIMAGE}" != "${FINAL_APPIMAGE}" ]; then
  mv -f "${BUILT_APPIMAGE}" "${FINAL_APPIMAGE}"
fi

echo ""
echo "==> Done!"
echo "    AppImage created at: ${FINAL_APPIMAGE}"
echo "    Run with: chmod +x \"${FINAL_APPIMAGE}\" && \"./${FINAL_APPIMAGE}\""

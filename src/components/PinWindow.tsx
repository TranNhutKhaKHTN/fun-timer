"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type DocPip = {
  requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
  window: Window | null;
};

function getDocPip(): DocPip | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { documentPictureInPicture?: DocPip }).documentPictureInPicture;
}

/** Chép toàn bộ CSS (Tailwind, font...) sang cửa sổ ghim để giao diện giống hệt trang chính */
function copyStyles(target: Window) {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const css = Array.from(sheet.cssRules)
        .map((r) => r.cssText)
        .join("\n");
      const style = target.document.createElement("style");
      style.textContent = css;
      target.document.head.appendChild(style);
    } catch {
      // Stylesheet khác nguồn: gắn lại bằng link
      if (sheet.href) {
        const link = target.document.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        target.document.head.appendChild(link);
      }
    }
  }
  target.document.documentElement.lang = document.documentElement.lang;
  target.document.body.className = document.body.className;
}

/**
 * Ghim bộ đếm thành một cửa sổ nhỏ luôn nổi trên mọi ứng dụng / mọi màn hình
 * (Document Picture-in-Picture — Chrome, Edge, Opera, Cốc Cốc bản desktop).
 */
export function usePinWindow() {
  const [pinWindow, setPinWindow] = useState<Window | null>(null);
  const [supported, setSupported] = useState(false);

  useEffect(() => setSupported(!!getDocPip()), []);

  const unpin = useCallback(() => {
    pinWindow?.close();
    setPinWindow(null);
  }, [pinWindow]);

  const pin = useCallback(async () => {
    const pip = getDocPip();
    if (!pip) {
      alert("Trình duyệt này chưa hỗ trợ ghim cửa sổ nổi. Hãy dùng Chrome, Edge hoặc Cốc Cốc bản máy tính nhé!");
      return;
    }
    if (pip.window) {
      pip.window.focus();
      return;
    }
    const w = await pip.requestWindow({ width: 300, height: 380 });
    copyStyles(w);
    w.document.title = document.title;
    w.addEventListener("pagehide", () => setPinWindow(null));
    setPinWindow(w);
  }, []);

  // Rời trang thì đóng luôn cửa sổ ghim
  useEffect(() => () => pinWindow?.close(), [pinWindow]);

  return { pinWindow, pinned: !!pinWindow, supported, pin, unpin };
}

/** Nội dung hiển thị trong cửa sổ ghim */
export function PinPortal({
  pinWindow,
  bg,
  color,
  children,
}: {
  pinWindow: Window | null;
  bg: string;
  color: string;
  children: ReactNode;
}) {
  // Đồng bộ tiêu đề cửa sổ ghim với tiêu đề tab (đang chạy bao lâu)
  useEffect(() => {
    if (!pinWindow) return;
    const id = setInterval(() => {
      if (pinWindow.document.title !== document.title) pinWindow.document.title = document.title;
    }, 500);
    return () => clearInterval(id);
  }, [pinWindow]);

  if (!pinWindow) return null;
  return createPortal(
    <div
      className="flex h-screen w-screen flex-col items-center justify-center gap-2 overflow-hidden p-3 select-none"
      style={{ background: bg, color }}
    >
      {children}
    </div>,
    pinWindow.document.body,
  );
}

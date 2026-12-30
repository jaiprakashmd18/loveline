"use client";

import { useEffect } from "react";

/** Keep browser chrome and the page's safe areas consistent with Settings. */
export function ThemeChrome() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const color = getComputedStyle(root).getPropertyValue("--background").trim();
      if (!color) return;
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => {
        if (meta.content !== color) meta.content = color;
      });
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class", "data-palette"] });
    return () => observer.disconnect();
  }, []);
  return null;
}

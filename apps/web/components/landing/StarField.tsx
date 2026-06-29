"use client";

import { useEffect, useRef } from "react";

export function StarField() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const stars: HTMLDivElement[] = [];
    for (let i = 0; i < 80; i++) {
      const s = document.createElement("div");
      const size = 1 + Math.random() * 2;
      const op = (0.2 + Math.random() * 0.5).toFixed(2);
      const dur = (2 + Math.random() * 3).toFixed(1);
      const delay = (Math.random() * 4).toFixed(1);
      s.style.cssText = `
        position: absolute;
        border-radius: 50%;
        background: var(--star-color);
        left: ${Math.random() * 100}%;
        top: ${Math.random() * 100}%;
        width: ${size}px;
        height: ${size}px;
        --star-op: ${op};
        animation: landingTwinkle ${dur}s ease-in-out ${delay}s infinite;
      `;
      container.appendChild(s);
      stars.push(s);
    }

    return () => {
      stars.forEach((s) => s.remove());
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 0,
        overflow: "hidden",
      }}
    />
  );
}

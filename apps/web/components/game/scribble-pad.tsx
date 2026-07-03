"use client";

import { useEffect, useRef } from "react";

interface ScribblePadProps {
  onClose: () => void;
}

const INK_COLOR = "#1e1b3a";
const LINE_WIDTH = 3;

// Free-hand scratch pad for working out a problem — always a plain white
// page + dark ink (like a physical notepad), independent of light/dark theme,
// so the kid's marks stay legible either way.
export function ScribblePad({ onClose }: ScribblePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function sizeToDisplay() {
      const el = canvasRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      el.width = rect.width * ratio;
      el.height = rect.height * ratio;
      const ctx = el.getContext("2d");
      if (ctx) {
        ctx.scale(ratio, ratio);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = LINE_WIDTH;
      }
    }

    // Size once on mount only — the pad's container is a fixed 50vh for the
    // whole time it's open (nothing else on screen resizes while it's up), and
    // setting canvas.width/height on a `resize` event would wipe the drawing
    // (mobile browsers fire `resize` when the address bar collapses on scroll).
    sizeToDisplay();
  }, []);

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawing.current = true;
    lastPoint.current = pointFromEvent(e);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing.current || !lastPoint.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    const point = pointFromEvent(e);
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
    lastPoint.current = point;
  }

  function stopDrawing() {
    isDrawing.current = false;
    lastPoint.current = null;
  }

  function handleClear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "50vh" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--color-kid-text-secondary)" }}>
          Scribble pad
        </span>
        <div style={{ display: "flex", gap: 12 }}>
          <button
            type="button"
            onClick={handleClear}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--color-kid-text-secondary)",
              fontSize: 13,
              fontWeight: 700,
              fontFamily: "var(--font-kid)",
              cursor: "pointer",
              padding: "4px 0",
            }}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--color-brand-400)",
              fontSize: 13,
              fontWeight: 700,
              fontFamily: "var(--font-kid)",
              cursor: "pointer",
              padding: "4px 0",
            }}
          >
            Done
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrawing}
        onPointerLeave={stopDrawing}
        aria-label="Scribble pad — draw notes to work out the problem"
        style={{
          flex: 1,
          minHeight: 0,
          width: "100%",
          background: "#ffffff",
          borderRadius: "var(--kid-radius-card)",
          border: "1px solid var(--kid-border)",
          touchAction: "none",
          cursor: "crosshair",
        }}
      />
    </div>
  );
}

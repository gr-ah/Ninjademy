import "@testing-library/jest-dom";

// jsdom doesn't implement canvas 2D rendering — stub just enough of the API
// for components like ScribblePad to mount without a "not implemented" error.
// Guarded: some tests (e.g. middleware) run in the "node" environment, where
// HTMLCanvasElement doesn't exist at all.
if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.getContext = (() => ({
    scale: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    clearRect: () => {},
    fillRect: () => {},
    save: () => {},
    restore: () => {},
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

// jsdom doesn't implement audio playback — Howler (lib/sound) falls back to
// HTMLAudioElement in this environment, which logs "not implemented" errors.
if (typeof HTMLMediaElement !== "undefined") {
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => {};
  HTMLMediaElement.prototype.load = () => {};
}

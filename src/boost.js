// Warm up backend immediately on page load so Render wakes during splash screen
if (import.meta.env.VITE_API_URL) {
  fetch(`${import.meta.env.VITE_API_URL}/health`, {
    mode: "no-cors",
    keepalive: true,
  }).catch(() => {});
}

// Guard against accidental 3-second polling intervals while keeping 1s call timers untouched
if (typeof window !== "undefined" && !window.__CF_TIMER_BOOSTED__) {
  window.__CF_TIMER_BOOSTED__ = true;
  const nativeSetInterval = window.setInterval.bind(window);
  window.setInterval = (fn, delay, ...args) => {
    const isPolling3s = typeof delay === "number" && delay >= 2500 && delay <= 3500;
    return nativeSetInterval(fn, isPolling3s ? 60000 : delay, ...args);
  };
}

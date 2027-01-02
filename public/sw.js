self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  const action = event.action || "open";
  const callData = event.notification.data || null;
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const target = clients[0];
      if (target) {
        if (action === "accept" || action === "open") target.focus();
        target.postMessage({ type: "CALL_NOTIFICATION_ACTION", action, callData });
      }
    })
  );
});
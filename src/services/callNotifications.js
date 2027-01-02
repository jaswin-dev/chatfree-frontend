import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const CALL_ACTION_TYPE_ID = "CHATFREE_INCOMING_CALL";
let swRegistration = null;
let initialized = false;

function callIdToNotifId(callId = "") {
  let hash = 0;
  for (let i = 0; i < callId.length; i++) {
    hash = (hash * 31 + callId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2000000000) || 1001;
}

export async function initCallNotifications({ onAccept, onDecline }) {
  if (initialized) return;
  initialized = true;

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.requestPermissions();
      await LocalNotifications.createChannel?.({
        id: "chatfree_calls",
        name: "Incoming Calls",
        description: "Voice and video call alerts",
        importance: 5,
        visibility: 1,
        vibration: true,
      });
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: CALL_ACTION_TYPE_ID,
            actions: [
              { id: "accept", title: "Accept", foreground: true },
              { id: "decline", title: "Decline", destructive: true, foreground: false },
            ],
          },
        ],
      });
      await LocalNotifications.addListener("localNotificationActionPerformed", (ev) => {
        const callData = ev.notification?.extra?.callData;
        if (!callData) return;
        if (ev.actionId === "accept" || ev.actionId === "tap") {
          onAccept?.(callData);
        } else if (ev.actionId === "decline") {
          onDecline?.(callData);
        }
      });
    } catch {
      // ignore native notification setup error
    }
    return;
  }

  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register("/sw.js");
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data?.type !== "CALL_NOTIFICATION_ACTION") return;
        const { action, callData } = event.data;
        if (!callData) return;
        if (action === "accept") onAccept?.(callData);
        if (action === "decline") onDecline?.(callData);
      });
    } catch {
      // ignore service worker error
    }
  }
}

export async function showIncomingCallNotification(title, body, callData) {
  const notifId = callIdToNotifId(callData?.callId);

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: notifId,
            title,
            body,
            channelId: "chatfree_calls",
            actionTypeId: CALL_ACTION_TYPE_ID,
            ongoing: true,
            autoCancel: true,
            extra: { callData },
          },
        ],
      });
      return;
    } catch {
      // fallback below
    }
  }

  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    if (swRegistration?.showNotification) {
      await swRegistration.showNotification(title, {
        body,
        icon: "/logo.jpg",
        badge: "/icon-192.png",
        tag: callData?.callId || "chatfree-call",
        renotify: true,
        requireInteraction: true,
        data: callData,
        actions: [
          { action: "accept", title: "Accept" },
          { action: "decline", title: "Decline" },
        ],
      });
    } else {
      new Notification(title, { body, icon: "/logo.jpg" });
    }
  }
}

export async function cancelCallNotification(callId) {
  if (!callId) return;
  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: callIdToNotifId(callId) }] });
    } catch {}
  } else if (swRegistration?.getNotifications) {
    try {
      const list = await swRegistration.getNotifications({ tag: callId });
      list.forEach((n) => n.close());
    } catch {}
  }
}
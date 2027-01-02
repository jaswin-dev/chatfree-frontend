import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sun,
  Moon,
  Lock,
  LockOpen,
  Settings,
  LogOut,
  Search,
  X,
  MessageSquare,
  Users,
  UserPlus,
  ArrowLeft,
  ShieldCheck,
  Eye,
  EyeOff,
  Download,
  FileText,
  Phone,
  PhoneOutgoing,
  PhoneIncoming,
  Video,
  VideoOff,
  Bell,
  BellOff,
  Smile,
  Star,
  Paperclip,
  SendHorizontal,
  Copy,
  Forward,
  CornerUpLeft,
  Pencil,
  Trash2,
  Mic,
  MicOff,
  PhoneOff,
  CheckCheck,
  Plus,
  Maximize2,
  ChevronRight,
  ChevronLeft,
  MonitorSmartphone,
  QrCode,
  User,
  Database,
  Smartphone,
  Laptop,
  Globe,
  Camera,
  Play,
  Upload,
  Ban,
  Tv,
  Volume2,
  Palette,
  Image as ImageIcon,
  Check,
  Share2,
  Cake,
  Gift,
  Sparkles,
} from "lucide-react";
import { DEV_CONFIG as ENV_DEV_CONFIG } from "./config/devConfig.js";
import { io as ioClient } from "socket.io-client";
import { apiRequest, API_BASE } from "./services/api.js";
import { uploadToCloudinary } from "./services/cloudinary.js";
import { connectSocket, disconnectSocket } from "./services/socket.js";
import {
  initCallNotifications,
  showIncomingCallNotification,
  cancelCallNotification,
} from "./services/callNotifications.js";
import {
  getOrCreateIdentityKeyPair,
  deriveSharedAesKey,
  deriveConversationAesKey,
  encryptText,
  decryptText,
} from "./services/crypto.js";
import {
  sendFirebasePhoneOtp,
  confirmFirebasePhoneOtp,
  signInWithFirebaseGoogle,
  firebaseSignOut,
} from "./services/firebase.js";

const EMOJI_CATS = {
  smileys: ["😀", "😂", "🥰", "😍", "😊", "😎", "🤩", "🥳", "😅", "😉", "🤔", "😮", "😢", "😭", "😡", "🤯", "😴", "🤗", "🤭", "😇", "🙃"],
  gestures: ["👍", "👎", "👏", "🙌", "🙏", "🤝", "✌️", "👌", "🤞", "💪", "👋", "🫶", "🫡", "✍️", "👀", "🎉", "🔥", "💯", "✨", "⚡", "🚀"],
  symbols: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💔", "💖", "💘", "⭐", "🌟", "💫", "✅", "❌", "⚠️", "🔒", "💬", "📌", "🎵"],
  objects: ["📱", "💻", "📷", "🎧", "☕", "🍕", "🍔", "🎂", "🎁", "🏆", "⚽", "🎮", "📚", "✈️", "🚗", "🏠", "🌙", "☀️", "🌈", "🌸", "🍀"],
};

const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "🙏", "👍"];
const DEFAULT_FAV_EMOJIS = ["❤️", "👍", "😂", "🔥", "🙏", "✨", "🎉", "😍"];

function formatTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getFirstLetter(name = "") {
  const ch = String(name || "").trim().charAt(0).toUpperCase();
  return ch || "C";
}

const Avatar = React.memo(function Avatar({ src, name, color = "#00a884", sizeClass = "w-9 h-9 text-sm", disablePreview = false }) {
  const [failed, setFailed] = useState(false);
  const lpTimerRef = useRef(null);
  const lpStartRef = useRef({ x: 0, y: 0 });
  const lpTriggeredRef = useRef(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  useEffect(() => () => clearTimeout(lpTimerRef.current), []);

  const handlePointerDown = (e) => {
    if (disablePreview) return;
    e.stopPropagation();
    lpTriggeredRef.current = false;
    lpStartRef.current = { x: e.clientX || 0, y: e.clientY || 0 };
    clearTimeout(lpTimerRef.current);
    lpTimerRef.current = setTimeout(() => {
      lpTriggeredRef.current = true;
      window.dispatchEvent(
        new CustomEvent("cf:avatar-preview", {
          detail: { src: src && !failed ? src : "", name: name || "User", color: color || "#00a884" },
        })
      );
    }, 420);
  };

  const handlePointerMove = (e) => {
    if (!lpTimerRef.current) return;
    const dx = Math.abs((e.clientX || 0) - lpStartRef.current.x);
    const dy = Math.abs((e.clientY || 0) - lpStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearTimeout(lpTimerRef.current);
      lpTimerRef.current = null;
    }
  };

  const cancelLongPress = () => {
    clearTimeout(lpTimerRef.current);
    lpTimerRef.current = null;
  };

  const handleClickCapture = (e) => {
    if (lpTriggeredRef.current) {
      e.preventDefault();
      e.stopPropagation();
      lpTriggeredRef.current = false;
    }
  };

  const commonProps = {
    "data-avatar-preview": disablePreview ? undefined : "true",
    onTouchStart: (e) => {
      if (!disablePreview) e.stopPropagation();
    },
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: cancelLongPress,
    onPointerLeave: cancelLongPress,
    onPointerCancel: cancelLongPress,
    onClickCapture: handleClickCapture,
    onContextMenu: (e) => {
      if (!disablePreview) e.preventDefault();
    },
  };

  if (src && !failed) {
    return (
      <img
        {...commonProps}
        src={src}
        alt={name || ""}
        draggable={false}
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 select-none`}
      />
    );
  }
  return (
    <div
      {...commonProps}
      className={`${sizeClass} rounded-full text-white font-semibold flex items-center justify-center shrink-0 select-none`}
      style={{ backgroundColor: color || "#00a884" }}
    >
      {getFirstLetter(name)}
    </div>
  );
});

const RTC_CONFIG = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
  ],
  iceCandidatePoolSize: 10,
};

function parseCallInvite(text = "") {
  const m = String(text || "").match(/^\[CALL_INVITE:([^:]+):(Voice|Video):([^\]]*)\]$/);
  if (!m) return null;
  return { callId: m[1], type: m[2], callerName: m[3] || "Someone" };
}

function parseGifMessage(text = "") {
  const m = String(text || "").match(/^\[GIF:(https?:\/\/[^\]]+)\]$/);
  return m ? m[1] : null;
}

function parseMediaMessage(text = "") {
  const m = String(text || "").match(/^\[MEDIA:(image|video|file)\|([^|]+)\|([^\]]*)\]$/);
  if (!m) return null;
  return { kind: m[1], url: m[2], name: m[3] || "attachment" };
}

async function downloadMediaFile(url, filename = "chatfree-file") {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
  } catch {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

function maskAccountId(val = "") {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.includes("@")) {
    const [u, d] = s.split("@");
    return `${u.slice(0, 2)}${"•".repeat(Math.max(2, u.length - 2))}@${d}`;
  }
  if (s.length > 4) return `${s.slice(0, 3)}${"•".repeat(Math.max(2, s.length - 5))}${s.slice(-2)}`;
  return "••••";
}

const FALLBACK_GIFS = [
  { id: "fb1", title: "Hello Wave", url: "https://media.tenor.com/images/0e3b9f5b9c0f3c6a8e8a4f2c9d8b7e6a/tenor.gif", preview: "https://media.giphy.com/media/ASd0Ukj0y3qMM/giphy.gif" },
  { id: "fb2", title: "Thumbs Up", url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif", preview: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif" },
  { id: "fb3", title: "Celebrate", url: "https://media.giphy.com/media/g9582DNuQppxC/giphy.gif", preview: "https://media.giphy.com/media/g9582DNuQppxC/giphy.gif" },
  { id: "fb4", title: "Laughing", url: "https://media.giphy.com/media/ZqlvCTNHpqrio/giphy.gif", preview: "https://media.giphy.com/media/ZqlvCTNHpqrio/giphy.gif" },
  { id: "fb5", title: "Love Heart", url: "https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif", preview: "https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif" },
  { id: "fb6", title: "Clapping", url: "https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif", preview: "https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif" },
];

const KLIPY_API_KEY = (import.meta.env.VITE_KLIPY_API_KEY || "").trim();

async function fetchOnlineGifs(query = "", customerId = "chatfree_user") {
  const q = query.trim();
  if (!KLIPY_API_KEY) {
    return q ? FALLBACK_GIFS.filter((g) => g.title.toLowerCase().includes(q.toLowerCase())) : FALLBACK_GIFS;
  }
  try {
    const cid = encodeURIComponent(customerId || "chatfree_user");
    const endpoint = q
      ? `https://api.klipy.com/api/v1/${encodeURIComponent(KLIPY_API_KEY)}/gifs/search?page=1&per_page=18&q=${encodeURIComponent(q)}&customer_id=${cid}`
      : `https://api.klipy.com/api/v1/${encodeURIComponent(KLIPY_API_KEY)}/gifs/trending?page=1&per_page=18&customer_id=${cid}`;
    const res = await fetch(endpoint);
    if (!res.ok) throw new Error("KLIPY API error");
    const json = await res.json();
    const rawList = json?.data?.data || json?.data || json?.results || [];
    const items = rawList
      .map((r, idx) => {
        const f = r.file || {};
        const url =
          f.sm?.gif?.url ||
          f.md?.gif?.url ||
          f.hd?.gif?.url ||
          f.xs?.gif?.url ||
          r.url ||
          "";
        const preview = f.xs?.gif?.url || f.sm?.gif?.url || url;
        return url ? { id: r.id || r.slug || `klipy-${idx}`, title: r.title || "GIF", url, preview } : null;
      })
      .filter(Boolean);
    return items.length > 0 ? items : FALLBACK_GIFS;
  } catch {
    return q ? FALLBACK_GIFS.filter((g) => g.title.toLowerCase().includes(q.toLowerCase())) : FALLBACK_GIFS;
  }
}

const MESSAGE_SOUND_PRESETS = [
  { id: "chime", label: "Chime (Default)", wave: "sine", step: 0.13, freqs: [587.33, 880] },
  { id: "pop", label: "Soft Pop", wave: "triangle", step: 0.08, freqs: [440, 659.25] },
  { id: "ding", label: "Crystal Ding", wave: "sine", step: 0.11, freqs: [1046.5, 1318.5] },
  { id: "pulse", label: "Subtle Pulse", wave: "sine", step: 0.12, freqs: [523.25, 659.25, 783.99] },
];

const CALL_SOUND_PRESETS = [
  { id: "classic", label: "Classic Ring (Default)", wave: "sine", step: 0.14, freqs: [660, 880, 660, 880] },
  { id: "melody", label: "Emerald Melody", wave: "triangle", step: 0.13, freqs: [523.25, 659.25, 783.99, 1046.5, 783.99] },
  { id: "radar", label: "Pulse Radar", wave: "sine", step: 0.12, freqs: [880, 880, 1174.66, 880] },
  { id: "gentle", label: "Soft Waves", wave: "sine", step: 0.18, freqs: [440, 554.37, 659.25, 554.37] },
];

function playNotificationTone(kind = "message", overridePreset = null) {
  try {
    const isCall = kind === "call";
    const selectedId =
      overridePreset ||
      localStorage.getItem(isCall ? "cf_call_sound" : "cf_msg_sound") ||
      (isCall ? "classic" : "chime");

    if (selectedId === "custom") {
      const customDataUrl = localStorage.getItem(isCall ? "cf_call_sound_custom" : "cf_msg_sound_custom");
      if (customDataUrl) {
        const audio = new Audio(customDataUrl);
        audio.volume = 0.85;
        audio.play().catch(() => {});
        return;
      }
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const presets = isCall ? CALL_SOUND_PRESETS : MESSAGE_SOUND_PRESETS;
    const preset = presets.find((p) => p.id === selectedId) || presets[0];
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    preset.freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = preset.wave || "sine";
      const t0 = now + idx * preset.step;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + Math.max(0.09, preset.step - 0.01));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + preset.step);
    });
    setTimeout(() => ctx.close().catch(() => {}), Math.ceil(preset.freqs.length * preset.step * 1000) + 300);
  } catch {
    // ignore autoplay restriction
  }
}

function StreamMedia({ stream, isVideo = false, muted = false, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);
  if (!stream) return null;
  if (isVideo) {
    return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
  }
  return <audio ref={ref} autoPlay muted={muted} className="hidden" />;
}

const GROUP_SENDER_COLORS = [
  "#10b981",
  "#38bdf8",
  "#f59e0b",
  "#a78bfa",
  "#fb7185",
  "#22d3ee",
  "#fb923c",
  "#f472b6",
];

function getSenderColor(senderId = "") {
  const s = String(senderId || "");
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return GROUP_SENDER_COLORS[hash % GROUP_SENDER_COLORS.length];
}

function detectCurrentDeviceInfo() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const isCapacitor = typeof window !== "undefined" && !!window.Capacitor?.isNativePlatform?.();
  const isElectron = ua.toLowerCase().includes("electron");
  let platform = "Web Browser";
  let kind = "web";
  if (isCapacitor && /android/i.test(ua)) {
    platform = "ChatFree Android App";
    kind = "mobile";
  } else if (isCapacitor && /iphone|ipad|ipod/i.test(ua)) {
    platform = "ChatFree iOS App";
    kind = "mobile";
  } else if (isElectron) {
    platform = /mac/i.test(ua) ? "ChatFree macOS Desktop" : /win/i.test(ua) ? "ChatFree Windows Desktop" : "ChatFree Desktop";
    kind = "desktop";
  } else if (/android/i.test(ua)) {
    platform = "Android Browser";
    kind = "mobile";
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    platform = "iOS Safari";
    kind = "mobile";
  } else if (/mac/i.test(ua)) {
    platform = "macOS Browser";
    kind = "desktop";
  } else if (/win/i.test(ua)) {
    platform = "Windows Browser";
    kind = "desktop";
  }
  const browser = /edg/i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
    ? "Chrome"
    : /safari/i.test(ua)
    ? "Safari"
    : /firefox/i.test(ua)
    ? "Firefox"
    : "App WebView";
  return { platform, kind, browser };
}

const CHAT_THEME_PRESETS = [
  { id: "emerald", label: "Emerald", accent: "#00a884", accentDark: "#008069", outDark: "#004437", outLight: "#d9fdd3", outTextDark: "#ecfdf5", outTextLight: "#064e3b", inTextDark: "#e6f7f1", inTextLight: "#0f172a" },
  { id: "ocean", label: "Ocean", accent: "#0ea5e9", accentDark: "#0284c7", outDark: "#0c3a54", outLight: "#e0f2fe", outTextDark: "#f0f9ff", outTextLight: "#0c4a6e", inTextDark: "#e0f2fe", inTextLight: "#0f172a" },
  { id: "violet", label: "Violet", accent: "#8b5cf6", accentDark: "#7c3aed", outDark: "#2e1b5b", outLight: "#ede9fe", outTextDark: "#f5f3ff", outTextLight: "#4c1d95", inTextDark: "#ede9fe", inTextLight: "#1e1b4b" },
  { id: "rose", label: "Rose", accent: "#f43f5e", accentDark: "#e11d48", outDark: "#4c1122", outLight: "#ffe4e6", outTextDark: "#fff1f2", outTextLight: "#881337", inTextDark: "#ffe4e6", inTextLight: "#1f1218" },
  { id: "amber", label: "Amber", accent: "#f59e0b", accentDark: "#d97706", outDark: "#4a2f06", outLight: "#fef3c7", outTextDark: "#fffbeb", outTextLight: "#78350f", inTextDark: "#fef3c7", inTextLight: "#1c1917" },
];

const CHAT_WALLPAPER_PRESETS = [
  { id: "default", label: "Default", darkBg: "#000000", lightBg: "#efeae2" },
  { id: "midnight", label: "Midnight", darkBg: "linear-gradient(160deg, #000000 0%, #09131c 100%)", lightBg: "linear-gradient(160deg, #f1f5f9 0%, #e2e8f0 100%)" },
  { id: "forest", label: "Aurora", darkBg: "linear-gradient(160deg, #000000 0%, #041f1a 100%)", lightBg: "linear-gradient(160deg, #ecfdf5 0%, #d1fae5 100%)" },
  { id: "dusk", label: "Dusk", darkBg: "linear-gradient(160deg, #040308 0%, #160c24 100%)", lightBg: "linear-gradient(160deg, #f5f3ff 0%, #ede9fe 100%)" },
];

const CHAT_SHAPE_PRESETS = [
  { id: "rounded", label: "Rounded", radius: 16, tail: 4 },
  { id: "pill", label: "Soft Pill", radius: 24, tail: 8 },
  { id: "minimal", label: "Minimal", radius: 8, tail: 2 },
  { id: "square", label: "Sharp", radius: 4, tail: 2 },
];

const APP_ICON_OPTIONS = [
  { id: "default", label: "Default", src: "./logo.jpg", banner: "./brand-banner.jpg", barColor: "#00a884" },
  { id: "sunset", label: "Sunset", src: "./logo-sunset.jpg", banner: "./banner-sunset.png", barColor: "#ff6b35" },
  { id: "violet", label: "Violet", src: "./logo-violet.jpg", banner: "./banner-violet.png", barColor: "#7c3aed" },
  { id: "neon", label: "Neon", src: "./logo-neon.jpg", banner: "./banner-neon.png", barColor: "#06b6d4" },
  { id: "royal", label: "Royal", src: "./logo-royal.jpg", banner: "./banner-royal.png", barColor: "#c99b3b" },
];

const CHAT_FONT_PRESETS = [
  { id: "default", label: "System", family: "inherit" },
  { id: "inter", label: "Clean Sans", family: "'Inter', 'SF Pro Text', -apple-system, sans-serif" },
  { id: "serif", label: "Classic Serif", family: "Georgia, 'Times New Roman', serif" },
  { id: "mono", label: "Monospace", family: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace" },
  { id: "rounded", label: "Rounded", family: "'SF Pro Rounded', 'Nunito', 'Quicksand', ui-rounded, sans-serif" },
  { id: "editorial", label: "Editorial", family: "'Palatino Linotype', 'Book Antiqua', Palatino, serif" },
  { id: "handwriting", label: "Handwritten", family: "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', cursive" },
  { id: "condensed", label: "Condensed", family: "'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', sans-serif" },
];

const DOUBLE_TAP_EMOJI_PRESETS = ["❤️", "👍", "😂", "🔥", "😮", "😍", "🎉", "🙏"];

const BIRTHDAY_WISHES = [
  "Happy Birthday! Wishing you an amazing year ahead! 🎉🎂",
  "Have the best birthday ever! 🥳✨",
  "Cheers to another awesome year! 🥂🎁",
  "Sending lots of happiness & cake your way! 🎂💐",
];

const BIRTHDAY_GIFTS = [
  { emoji: "🎂", label: "Cake", text: "🎂 Happy Birthday! Here's a birthday cake for you!" },
  { emoji: "🎁", label: "Gift", text: "🎁 Sent you a special Birthday Gift!" },
  { emoji: "💐", label: "Flowers", text: "💐 Wishing you a bright & joyful Birthday!" },
  { emoji: "🥳", label: "Party", text: "🥳🎉 Let's celebrate your Birthday!" },
  { emoji: "🎈", label: "Balloons", text: "🎈🎈 Happy Birthday!" },
  { emoji: "🥂", label: "Cheers", text: "🥂 Cheers to you on your Birthday!" },
];

function isBirthdayToday(dobStr = "") {
  if (!dobStr) return false;
  const m = String(dobStr).match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return false;
  const now = new Date();
  return Number(m[2]) === now.getMonth() + 1 && Number(m[3]) === now.getDate();
}

const APP_VERSION = (import.meta.env.VITE_APP_VERSION || "v1.0.0").trim();
const GITHUB_RELEASES_API = "https://api.github.com/repos/jaswin-dev/chatfree-frontend/releases/latest";

function isNewerVersion(latestTag = "", currentTag = "") {
  const parse = (v) =>
    String(v || "")
      .trim()
      .replace(/^v/i, "")
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(latestTag);
  const b = parse(currentTag);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i += 1) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

export default function App() {
  // Theme (managed in Settings + Auth screen)
  const [dark, setDark] = useState(() => localStorage.getItem("cf_theme") !== "light");

  // Developer-Controlled Encryption Config (in Settings)
  const [devConfig, setDevConfig] = useState({
    enableE2EE: ENV_DEV_CONFIG.ENABLE_E2EE,
    showEncryptionUI: ENV_DEV_CONFIG.SHOW_ENCRYPTION_UI,
    showCiphertext: false,
  });

  // Auth & User State
  const [token, setToken] = useState(() => localStorage.getItem("cf_token") || "");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_user_cache_v1") || "null");
    } catch {
      return null;
    }
  });
  const [keys, setKeys] = useState(null);

  // Login Form State
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [isExistingPhoneUser, setIsExistingPhoneUser] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Chats, Contacts, Calls & Navigation
  const [tab, setTab] = useState("chats");
  const [searchQuery, setSearchQuery] = useState("");
  const [chats, setChats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_chats_cache_v1") || "[]");
    } catch {
      return [];
    }
  });
  const [contacts, setContacts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_contacts_cache_v1") || "[]");
    } catch {
      return [];
    }
  });
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");

  // 4-second opening splash animation
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  // Live clock to auto-hide Call Join button after 2 minutes
  const [nowTs, setNowTs] = useState(() => Date.now());

  // Swipe-to-delete & Long-press-to-delete chat & call history states
  const [swipedChatId, setSwipedChatId] = useState(null);
  const [chatDeleteTarget, setChatDeleteTarget] = useState(null);
  const [swipedCallId, setSwipedCallId] = useState(null);
  const [callDeleteTarget, setCallDeleteTarget] = useState(null);
  const [showClearCallsConfirm, setShowClearCallsConfirm] = useState(false);

  // Call History & Multi-Participant Voice/Video Call
  const [callHistory, setCallHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_call_history_v1") || "[]");
    } catch {
      return [];
    }
  });
  const [callState, setCallState] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callCameraOff, setCallCameraOff] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [showAddCallMember, setShowAddCallMember] = useState(false);

  // Notifications & Mute State (Global + Per-Person)
  const [muteAllNotifications, setMuteAllNotifications] = useState(
    () => localStorage.getItem("cf_mute_all") === "true"
  );
  const [mutedChatIds, setMutedChatIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_muted_chats") || "[]");
    } catch {
      return [];
    }
  });

  // Manual Add Contact Form
  const [addIdentifier, setAddIdentifier] = useState("");
  const [addNickname, setAddNickname] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState("");

  // Private Vault PIN
  const [vaultPin, setVaultPin] = useState(() => localStorage.getItem("cf_vault_pin") || "1234");
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const pendingPrivateChatRef = useRef(null);
  const [pinInput, setPinInput] = useState("");

  // Custom Emojis (+ import), Online GIFs, Group Creation, Forgot PIN
  const [customEmojis, setCustomEmojis] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_custom_emojis_v1") || "[]");
    } catch {
      return [];
    }
  });
  const [showAddEmojiModal, setShowAddEmojiModal] = useState(false);
  const [customEmojiInput, setCustomEmojiInput] = useState("");
  const [emojiTargetMsgId, setEmojiTargetMsgId] = useState(null);

  const [gifQuery, setGifQuery] = useState("");
  const [gifResults, setGifResults] = useState([]);
  const [gifLoading, setGifLoading] = useState(false);

  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState("");
  const [groupSelectedIds, setGroupSelectedIds] = useState([]);
  const [groupCreating, setGroupCreating] = useState(false);
  const [showAddGroupMember, setShowAddGroupMember] = useState(false);
  const [allGroupUsers, setAllGroupUsers] = useState([]);
  const [groupUserSearch, setGroupUserSearch] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null); // { name, kind, percent }
  const [avatarUploadProgress, setAvatarUploadProgress] = useState(null); // number | null
  const [mediaPreview, setMediaPreview] = useState(null);

  const [showForgotPinModal, setShowForgotPinModal] = useState(false);
  const [forgotVerifyInput, setForgotVerifyInput] = useState("");
  const [forgotNewPin, setForgotNewPin] = useState("");
  const [forgotConfirmPin, setForgotConfirmPin] = useState("");
  const [forgotPinError, setForgotPinError] = useState("");

  // Composer Popovers & Message Actions
  const [showEmoji, setShowEmoji] = useState(false);
  const [emojiCat, setEmojiCat] = useState("smileys");
  const [showFavorites, setShowFavorites] = useState(false);
  const [favMessageIds, setFavMessageIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cf_fav_msgs") || "[]");
    } catch {
      return [];
    }
  });
  const [replyTarget, setReplyTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);
  const [forwardMsg, setForwardMsg] = useState(null);
  const [quickBarMsgId, setQuickBarMsgId] = useState(null);

  // Modals & Overlays
  const [showSettings, setShowSettings] = useState(false);
  const [settingsPage, setSettingsPage] = useState("main");
  const [pinStep, setPinStep] = useState(1);
  const [forgotPinStep, setForgotPinStep] = useState(1);
  const [chatThemeId, setChatThemeId] = useState(() => localStorage.getItem("cf_chat_theme") || "emerald");
  const [customTheme, setCustomTheme] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cf_chat_theme_custom") || "null"); } catch { return null; }
  });
  const [chatWallpaperId, setChatWallpaperId] = useState(() => localStorage.getItem("cf_chat_wallpaper") || "default");
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState(() => localStorage.getItem("cf_chat_wallpaper_custom") || "");
  const [chatShapeId, setChatShapeId] = useState(() => localStorage.getItem("cf_chat_shape") || "rounded");
  const [customShape, setCustomShape] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cf_chat_shape_custom") || "null"); } catch { return null; }
  });
  const [appIconId, setAppIconId] = useState(() => localStorage.getItem("cf_app_icon_id") || "default");
  const [myFontId, setMyFontId] = useState(() => localStorage.getItem("cf_my_font") || "default");
  const [myCustomFont, setMyCustomFont] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cf_my_font_custom") || "null"); } catch { return null; }
  });
  const [otherFontId, setOtherFontId] = useState(() => localStorage.getItem("cf_other_font") || "default");
  const [otherCustomFont, setOtherCustomFont] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cf_other_font_custom") || "null"); } catch { return null; }
  });
  const [fontTargetTab, setFontTargetTab] = useState("mine");
  const [doubleTapEmoji, setDoubleTapEmoji] = useState(() => localStorage.getItem("cf_double_tap_emoji") || "❤️");
  const [doubleTapCustomInput, setDoubleTapCustomInput] = useState("");
  const [contactDeleteTarget, setContactDeleteTarget] = useState(null);
  const [showGlobalStarred, setShowGlobalStarred] = useState(false);
  const [favMessagesMap, setFavMessagesMap] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cf_fav_msgs_data_v1") || "{}"); } catch { return {}; }
  });
  const [userDob, setUserDob] = useState(() => localStorage.getItem("cf_user_dob") || "");
  const [contactDobs, setContactDobs] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cf_contact_dobs_v1") || "{}"); } catch { return {}; }
  });
  const [showProfileShare, setShowProfileShare] = useState(false);
  const [profileShareTab, setProfileShareTab] = useState("share");
  const [profileScanInput, setProfileScanInput] = useState("");
  const [profileScanError, setProfileScanError] = useState("");
  const [profileScanBusy, setProfileScanBusy] = useState(false);
  const profileVideoRef = useRef(null);
  const profileStreamRef = useRef(null);
  const profileScanTimerRef = useRef(null);
  const [showAddContactDrawer, setShowAddContactDrawer] = useState(false);
  const [bdayBroadcastOpen, setBdayBroadcastOpen] = useState(false);
  const [bdaySending, setBdaySending] = useState(false);
  const [showQrLogin, setShowQrLogin] = useState(false);
  const [loginPairCode, setLoginPairCode] = useState("");
  const [loginPairStatus, setLoginPairStatus] = useState("idle");
  const pairSocketRef = useRef(null);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateDismissedThisLaunch, setUpdateDismissedThisLaunch] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(null);
  const [updateStatusText, setUpdateStatusText] = useState("");
  const [updateReadyUrl, setUpdateReadyUrl] = useState("");
  const [avatarLightbox, setAvatarLightbox] = useState(null);
  const [msgSound, setMsgSound] = useState(() => localStorage.getItem("cf_msg_sound") || "chime");
  const [callSound, setCallSound] = useState(() => localStorage.getItem("cf_call_sound") || "classic");
  const [customMsgSoundName, setCustomMsgSoundName] = useState(() => localStorage.getItem("cf_msg_sound_name") || "");
  const [customCallSoundName, setCustomCallSoundName] = useState(() => localStorage.getItem("cf_call_sound_name") || "");
  const [blockedUsers, setBlockedUsers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cf_blocked_users_v1") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const blockedUsersRef = useRef([]);
  const [blockSearch, setBlockSearch] = useState("");
  const [showQrLinker, setShowQrLinker] = useState(false);
  const [qrLinkerTab, setQrLinkerTab] = useState("scan");
  const [qrManualCode, setQrManualCode] = useState("");
  const [qrCameraError, setQrCameraError] = useState("");
  const qrVideoRef = useRef(null);
  const qrStreamRef = useRef(null);
  const qrScanTimerRef = useRef(null);
  const [deviceSessions, setDeviceSessions] = useState(() => {
    const cur = detectCurrentDeviceInfo();
    const nowIso = new Date().toISOString();
    let curId = localStorage.getItem("cf_device_id");
    if (!curId) {
      curId = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      try { localStorage.setItem("cf_device_id", curId); } catch {}
    }
    try {
      const saved = JSON.parse(localStorage.getItem("cf_device_sessions_v1") || "[]");
      const list = Array.isArray(saved) ? saved.filter((s) => s && s.id !== curId) : [];
      const current = { id: curId, ...cur, current: true, lastActive: nowIso };
      const merged = [current, ...list].slice(0, 8);
      localStorage.setItem("cf_device_sessions_v1", JSON.stringify(merged));
      return merged;
    } catch {
      return [{ id: curId, ...cur, current: true, lastActive: nowIso }];
    }
  });
  const [setName, setSetName] = useState("");
  const [setAbout, setSetAbout] = useState("");
  const [showChangePinForm, setShowChangePinForm] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [pinChangeError, setPinChangeError] = useState("");
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [safetyNumber, setSafetyNumber] = useState("");
  const [toast, setToast] = useState("");

  const socketRef = useRef(null);
  const aesKeyRef = useRef(null);
  const fallbackEcdhKeyRef = useRef(null);
  const convKeyCacheRef = useRef({});
  const msgCacheRef = useRef((() => {
    try {
      return JSON.parse(localStorage.getItem("cf_msgs_cache_v1") || "{}");
    } catch {
      return {};
    }
  })());

  function persistMsgCache() {
    try {
      const trimmed = {};
      for (const [cid, list] of Object.entries(msgCacheRef.current || {})) {
        if (Array.isArray(list)) trimmed[cid] = list.slice(-40);
      }
      localStorage.setItem("cf_msgs_cache_v1", JSON.stringify(trimmed));
    } catch {
      // ignore storage quota error
    }
  }
  const activeChatRef = useRef(null);
  const userRef = useRef(null);
  const chatsRef = useRef([]);
  const contactsRef = useRef([]);
  const callStateRef = useRef(null);
  const localStreamRef = useRef(null);
  const peersRef = useRef({});
  const pendingIceRef = useRef({});
  const muteAllRef = useRef(muteAllNotifications);
  const mutedChatIdsRef = useRef(mutedChatIds);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const chatLongPressRef = useRef(null);
  const swipeStartRef = useRef({ id: null, x: 0, y: 0, moved: false });
  const callLongPressRef = useRef(null);
  const callSwipeStartRef = useRef({ id: null, x: 0, y: 0, moved: false });
  const lastTapRef = useRef({ id: null, time: 0 });
  const toastTimerRef = useRef(null);
  const lastRefreshRef = useRef(0);

  useEffect(() => {
    activeChatRef.current = activeChat;
  }, [activeChat]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    chatsRef.current = chats;
    try {
      localStorage.setItem("cf_chats_cache_v1", JSON.stringify(chats.slice(0, 60)));
    } catch {
      // ignore storage quota
    }
  }, [chats]);

  useEffect(() => {
    contactsRef.current = contacts;
    try {
      localStorage.setItem("cf_contacts_cache_v1", JSON.stringify(contacts.slice(0, 200)));
    } catch {
      // ignore storage quota
    }
  }, [contacts]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    muteAllRef.current = muteAllNotifications;
    localStorage.setItem("cf_mute_all", String(muteAllNotifications));
  }, [muteAllNotifications]);

  useEffect(() => {
    mutedChatIdsRef.current = mutedChatIds;
    localStorage.setItem("cf_muted_chats", JSON.stringify(mutedChatIds));
  }, [mutedChatIds]);

  function triggerNotification(title, body, { chatId = null, isCall = false, callData = null } = {}) {
    if (muteAllRef.current) return;
    if (chatId && mutedChatIdsRef.current.includes(chatId)) return;
    playNotificationTone(isCall ? "call" : "message");
    try {
      if (isCall && callData) {
        showIncomingCallNotification(title, body, callData);
      } else if (window.chatfreeDesktop?.notify) {
        window.chatfreeDesktop.notify(title, body);
      } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(title, { body, icon: activeAppIcon.src });
      }
    } catch {
      // ignore notification error
    }
  }

  useEffect(() => {
    initCallNotifications({
      onAccept: (callObj) => acceptIncomingCall(callObj),
      onDecline: (callObj) => {
        if (callObj?.callId && callObj?.fromUser?.id) {
          socketRef.current?.emit("call:decline", {
            callId: callObj.callId,
            toUserId: callObj.fromUser.id,
          });
        }
        setIncomingCall((prev) => (prev?.callId === callObj?.callId ? null : prev));
        cancelCallNotification(callObj?.callId);
      },
    });
  }, []);

  function toggleMuteChat(chatId, chatTitle = "this chat") {
    if (!chatId) return;
    setMutedChatIds((prev) => {
      const isMuted = prev.includes(chatId);
      showToast(isMuted ? `Unmuted notifications for ${chatTitle}` : `Muted notifications for ${chatTitle}`);
      return isMuted ? prev.filter((id) => id !== chatId) : [...prev, chatId];
    });
  }

  function markChatRead(conversationId) {
    if (!conversationId) return;
    socketRef.current?.emit("message:read", { conversationId });
  }

  function showToast(msg) {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2400);
  }

  useEffect(() => {
    blockedUsersRef.current = blockedUsers;
    try {
      localStorage.setItem("cf_blocked_users_v1", JSON.stringify(blockedUsers));
    } catch {}
  }, [blockedUsers]);

  useEffect(() => {
    const onPreview = (e) => {
      if (e?.detail) setAvatarLightbox(e.detail);
    };
    window.addEventListener("cf:avatar-preview", onPreview);
    return () => window.removeEventListener("cf:avatar-preview", onPreview);
  }, []);

  function stopQrScanner() {
    if (qrScanTimerRef.current) {
      clearInterval(qrScanTimerRef.current);
      qrScanTimerRef.current = null;
    }
    if (qrStreamRef.current) {
      qrStreamRef.current.getTracks().forEach((t) => t.stop());
      qrStreamRef.current = null;
    }
    if (qrVideoRef.current) {
      qrVideoRef.current.srcObject = null;
    }
  }

  function completeDeviceLink(rawCode = "") {
    let cleaned = String(rawCode || "").trim();
    if (!cleaned) {
      showToast("Enter or scan a valid QR / pairing code");
      return;
    }
    try {
      if (cleaned.includes("chatfree://") || cleaned.startsWith("http")) {
        const u = new URL(cleaned.replace("chatfree://", "https://chatfree.app/"));
        cleaned = u.searchParams.get("code") || cleaned;
      }
    } catch {}
    cleaned = cleaned.trim().toUpperCase();
    stopQrScanner();

    if (!socketRef.current?.connected) {
      showToast("Not connected to server — try again");
      return;
    }

    socketRef.current.emit("device:link", { code: cleaned }, (res) => {
      if (res?.error) {
        showToast(res.error);
        return;
      }
      const label = res?.deviceLabel || "ChatFree Web / TV";
      const newSession = {
        id: `linked-${Date.now().toString(36)}`,
        platform: label,
        kind: /tv/i.test(label) ? "tv" : "desktop",
        browser: `Code ${cleaned}`,
        current: false,
        lastActive: new Date().toISOString(),
      };
      setDeviceSessions((prev) => {
        const next = [prev.find((x) => x.current), newSession, ...prev.filter((x) => !x.current)].filter(Boolean).slice(0, 10);
        try {
          localStorage.setItem("cf_device_sessions_v1", JSON.stringify(next));
        } catch {}
        return next;
      });
      setQrManualCode("");
      setShowQrLinker(false);
      showToast(`${label} signed in!`);
    });
  }

  useEffect(() => {
    if (!showSettings || settingsPage !== "devices" || !showQrLinker || qrLinkerTab !== "scan") {
      stopQrScanner();
      return;
    }
    let cancelled = false;
    setQrCameraError("");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setQrCameraError("Camera not available — enter the pairing code below.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        qrStreamRef.current = stream;
        if (qrVideoRef.current) {
          qrVideoRef.current.srcObject = stream;
          await qrVideoRef.current.play().catch(() => {});
        }
        if (typeof window !== "undefined" && "BarcodeDetector" in window) {
          const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
          qrScanTimerRef.current = setInterval(async () => {
            if (!qrVideoRef.current || qrVideoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(qrVideoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                completeDeviceLink(codes[0].rawValue);
              }
            } catch {}
          }, 450);
        }
      } catch {
        if (!cancelled) {
          setQrCameraError("Camera permission denied — paste or type the Web/TV code below.");
        }
      }
    })();
    return () => {
      cancelled = true;
      stopQrScanner();
    };
  }, [showSettings, settingsPage, showQrLinker, qrLinkerTab]);

  function handleSelectSound(kind, presetId) {
    const isCall = kind === "call";
    if (isCall) {
      setCallSound(presetId);
      localStorage.setItem("cf_call_sound", presetId);
    } else {
      setMsgSound(presetId);
      localStorage.setItem("cf_msg_sound", presetId);
    }
    playNotificationTone(kind, presetId);
  }

  function handleImportCustomSound(kind, e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      showToast("Audio file must be under 1.5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const isCall = kind === "call";
      try {
        localStorage.setItem(isCall ? "cf_call_sound_custom" : "cf_msg_sound_custom", dataUrl);
        localStorage.setItem(isCall ? "cf_call_sound_name" : "cf_msg_sound_name", file.name);
        localStorage.setItem(isCall ? "cf_call_sound" : "cf_msg_sound", "custom");
        if (isCall) {
          setCustomCallSoundName(file.name);
          setCallSound("custom");
        } else {
          setCustomMsgSoundName(file.name);
          setMsgSound("custom");
        }
        playNotificationTone(kind, "custom");
        showToast(`Imported ${isCall ? "call" : "message"} sound: ${file.name}`);
      } catch {
        showToast("Could not save audio — try a smaller file");
      }
    };
    reader.readAsDataURL(file);
  }

  function isUserBlocked(uid) {
    if (!uid) return false;
    return blockedUsers.some((b) => String(b.id) === String(uid));
  }

  function handleBlockUser(person) {
    const id = String(person?.id || person?._id || "");
    if (!id || id === String(user?.id)) return;
    setBlockedUsers((prev) => {
      if (prev.some((b) => String(b.id) === id)) return prev;
      return [
        {
          id,
          name: person.name || "User",
          avatarUrl: person.avatarUrl || "",
          avatarColor: person.avatarColor || "#00a884",
        },
        ...prev,
      ];
    });
    showToast(`Blocked ${person.name || "user"}`);
  }

  function handleUnblockUser(uid) {
    const target = blockedUsers.find((b) => String(b.id) === String(uid));
    setBlockedUsers((prev) => prev.filter((b) => String(b.id) !== String(uid)));
    showToast(`Unblocked ${target?.name || "user"}`);
  }

  const activeThemeObj = useMemo(() => {
    if (chatThemeId === "custom" && customTheme?.accent) return customTheme;
    return CHAT_THEME_PRESETS.find((t) => t.id === chatThemeId) || CHAT_THEME_PRESETS[0];
  }, [chatThemeId, customTheme]);

  const activeShapeObj = useMemo(() => {
    if (chatShapeId === "custom" && customShape?.radius !== undefined) return customShape;
    return CHAT_SHAPE_PRESETS.find((s) => s.id === chatShapeId) || CHAT_SHAPE_PRESETS[0];
  }, [chatShapeId, customShape]);

  const activeMyFontFamily = useMemo(() => {
    if (myFontId === "custom" && myCustomFont?.family) return myCustomFont.family;
    return (CHAT_FONT_PRESETS.find((f) => f.id === myFontId) || CHAT_FONT_PRESETS[0]).family;
  }, [myFontId, myCustomFont]);

  const activeOtherFontFamily = useMemo(() => {
    if (otherFontId === "custom" && otherCustomFont?.family) return otherCustomFont.family;
    return (CHAT_FONT_PRESETS.find((f) => f.id === otherFontId) || CHAT_FONT_PRESETS[0]).family;
  }, [otherFontId, otherCustomFont]);

  const activeAppIcon = useMemo(
    () => APP_ICON_OPTIONS.find((ic) => ic.id === appIconId) || APP_ICON_OPTIONS[0],
    [appIconId]
  );

  useEffect(() => {
    try {
      localStorage.setItem("cf_app_icon_id", activeAppIcon.id);
    } catch {}
    // Instantly update browser/PWA/Electron favicon & touch icon on this device only
    try {
      const iconHref = activeAppIcon.src;
      let link = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = iconHref;
      let apple = document.querySelector("link[rel='apple-touch-icon']");
      if (!apple) {
        apple = document.createElement("link");
        apple.rel = "apple-touch-icon";
        document.head.appendChild(apple);
      }
      apple.href = iconHref;
    } catch {}
    // Sync Electron Desktop Dock/Taskbar icon with rounded PNG dataUrl (works even in packaged app)
    syncDesktopAppIcon(activeAppIcon);
  }, [activeAppIcon]);

  function syncDesktopAppIcon(iconObj) {
    if (!window.chatfreeDesktop?.setAppIcon || !iconObj) return;
    if (iconObj.id === "default") {
      try { window.chatfreeDesktop.setAppIcon("default", null); } catch {}
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 512;
        const r = Math.round(size * 0.22);
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(size - r, 0);
        ctx.quadraticCurveTo(size, 0, size, r);
        ctx.lineTo(size, size - r);
        ctx.quadraticCurveTo(size, size, size - r, size);
        ctx.lineTo(r, size);
        ctx.quadraticCurveTo(0, size, 0, size - r);
        ctx.lineTo(0, r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/png");
        window.chatfreeDesktop.setAppIcon(iconObj.id, dataUrl);
      } catch {
        try { window.chatfreeDesktop.setAppIcon(iconObj.id, null); } catch {}
      }
    };
    img.onerror = () => {
      try { window.chatfreeDesktop.setAppIcon(iconObj.id, null); } catch {}
    };
    img.src = iconObj.src;
  }

  async function handleSelectAppIcon(id) {
    setAppIconId(id);
    const picked = APP_ICON_OPTIONS.find((ic) => ic.id === id) || APP_ICON_OPTIONS[0];
    // 1. Electron Desktop (macOS Dock + Windows/Linux Taskbar) — instant & per-device
    syncDesktopAppIcon(picked);
    // 2. Capacitor Mobile (Android & iOS Home Screen Launcher Icon) — per-device
    try {
      const capIcon = window.Capacitor?.Plugins?.AppIcon;
      if (capIcon) {
        const allAltIds = APP_ICON_OPTIONS.filter((x) => x.id !== "default").map((x) => x.id);
        if (picked.id === "default") {
          if (typeof capIcon.reset === "function") {
            await capIcon.reset({ suppressNotification: true, disable: allAltIds });
          } else if (typeof capIcon.change === "function") {
            await capIcon.change({ name: "default", suppressNotification: true, disable: allAltIds });
          }
        } else if (typeof capIcon.change === "function") {
          const disableList = ["default", ...allAltIds.filter((x) => x !== picked.id)];
          await capIcon.change({
            name: picked.id,
            suppressNotification: true,
            disable: disableList,
          });
        }
      }
    } catch {}
    showToast(`App icon changed to ${picked.label}`);
  }

  function handlePreviewOpeningAnimation() {
    setShowSettings(false);
    setSplashFading(false);
    setShowSplash(true);
    setTimeout(() => setSplashFading(true), 2200);
    setTimeout(() => setShowSplash(false), 2700);
  }

  function handleImportChatFont(side, e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isJson = file.name.toLowerCase().endsWith(".json");
    if (isJson) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          if (!parsed.family && !parsed.dataUrl) {
            showToast("Invalid font JSON (needs family or dataUrl)");
            return;
          }
          const fam = parsed.dataUrl
            ? side === "mine" ? "CFCustomMyFont" : "CFCustomOtherFont"
            : String(parsed.family);
          const payload = {
            name: String(parsed.name || file.name.replace(/\.json$/i, "")),
            family: fam,
            dataUrl: parsed.dataUrl || "",
          };
          if (side === "mine") {
            setMyCustomFont(payload);
            setMyFontId("custom");
            localStorage.setItem("cf_my_font_custom", JSON.stringify(payload));
            localStorage.setItem("cf_my_font", "custom");
          } else {
            setOtherCustomFont(payload);
            setOtherFontId("custom");
            localStorage.setItem("cf_other_font_custom", JSON.stringify(payload));
            localStorage.setItem("cf_other_font", "custom");
          }
          showToast(`Imported font "${payload.name}"`);
        } catch {
          showToast("Could not parse font JSON");
        }
      };
      reader.readAsText(file);
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      showToast("Font file must be under 2.5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const cleanName = file.name.replace(/\.(ttf|otf|woff2?|json)$/i, "");
      const fam = side === "mine" ? "CFCustomMyFont" : "CFCustomOtherFont";
      const payload = { name: cleanName, family: `'${fam}', sans-serif`, rawFamily: fam, dataUrl };
      try {
        if (side === "mine") {
          setMyCustomFont(payload);
          setMyFontId("custom");
          localStorage.setItem("cf_my_font_custom", JSON.stringify(payload));
          localStorage.setItem("cf_my_font", "custom");
        } else {
          setOtherCustomFont(payload);
          setOtherFontId("custom");
          localStorage.setItem("cf_other_font_custom", JSON.stringify(payload));
          localStorage.setItem("cf_other_font", "custom");
        }
        showToast(`Imported font "${cleanName}"`);
      } catch {
        showToast("Font too large for local storage");
      }
    };
    reader.readAsDataURL(file);
  }

  const chatWallpaperStyle = useMemo(() => {
    if (chatWallpaperId === "custom" && customWallpaperUrl) {
      return {
        backgroundImage: `url("${customWallpaperUrl}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      };
    }
    const wp = CHAT_WALLPAPER_PRESETS.find((w) => w.id === chatWallpaperId) || CHAT_WALLPAPER_PRESETS[0];
    return { background: dark ? wp.darkBg : wp.lightBg };
  }, [chatWallpaperId, customWallpaperUrl, dark]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cf_theme", dark ? "dark" : "light");
    const styleId = "cf-oled-dark-override";
    let st = document.getElementById(styleId);
    if (!st) {
      st = document.createElement("style");
      st.id = styleId;
      document.head.appendChild(st);
    }
    const ac = activeThemeObj.accent || "#00a884";
    const acDark = activeThemeObj.accentDark || ac;
    const outDark = activeThemeObj.outDark || "#004437";
    const outLight = activeThemeObj.outLight || "#d9fdd3";
    const myFontFace = myCustomFont?.dataUrl
      ? `@font-face { font-family: 'CFCustomMyFont'; src: url("${myCustomFont.dataUrl}"); font-display: swap; }`
      : "";
    const otherFontFace = otherCustomFont?.dataUrl
      ? `@font-face { font-family: 'CFCustomOtherFont'; src: url("${otherCustomFont.dataUrl}"); font-display: swap; }`
      : "";
    st.textContent = `
      ${myFontFace}
      ${otherFontFace}
      html.dark, html.dark body { background-color: #000000 !important; }
      html.dark .dark\:bg-cf-bgDark { background-color: #000000 !important; }
      html.dark .dark\:bg-cf-panelDark { background-color: #07090c !important; }
      html.dark .dark\:bg-cf-headerDark { background-color: #0e1217 !important; }
      html.dark .dark\:bg-cf-hoverDark,
      html.dark .dark\:hover\:bg-cf-hoverDark:hover { background-color: #161c24 !important; }
      .bg-cf-accent { background-color: ${ac} !important; }
      .hover\:bg-cf-accentDark:hover { background-color: ${acDark} !important; }
      .text-cf-accent { color: ${ac} !important; }
      .border-cf-accent { border-color: ${ac} !important; }
      html:not(.dark) .bg-cf-outLight { background-color: ${outLight} !important; }
      html.dark .dark\:bg-cf-outDark { background-color: ${outDark} !important; }
      html.dark .chat-pattern { background-color: #000000; }
    `;
  }, [dark, activeThemeObj, myCustomFont, otherCustomFont]);

  // Mobile hardware / gesture Back button navigation (Capacitor Android + browser popstate)
  const navBackRef = useRef(() => false);
  navBackRef.current = () => {
    if (avatarLightbox) { setAvatarLightbox(null); return true; }
    if (showProfileShare) { setShowProfileShare(false); return true; }
    if (bdayBroadcastOpen) { setBdayBroadcastOpen(false); return true; }
    if (mediaPreview) { setMediaPreview(null); return true; }
    if (showSettings) {
      if (showQrLinker) { setShowQrLinker(false); return true; }
      if (settingsPage !== "main") { setSettingsPage("main"); return true; }
      setShowSettings(false);
      return true;
    }
    if (showPinModal) { setShowPinModal(false); return true; }
    if (showForgotPinModal) { setShowForgotPinModal(false); return true; }
    if (showGroupModal) { setShowGroupModal(false); return true; }
    if (showAddContact) { setShowAddContact(false); return true; }
    if (chatDeleteTarget) { setChatDeleteTarget(null); return true; }
    if (actionMsg) { setActionMsg(null); return true; }
    if (showFavorites) { setShowFavorites(false); return true; }
    if (activeChat) { setActiveChat(null); return true; }
    return false;
  };

  useEffect(() => {
    const capApp = window.Capacitor?.Plugins?.App;
    let removeCapListener = null;
    if (capApp?.addListener) {
      const p = capApp.addListener("backButton", () => {
        const handled = navBackRef.current();
        if (!handled && capApp.exitApp) {
          capApp.exitApp();
        }
      });
      if (p && typeof p.then === "function") {
        p.then((h) => { removeCapListener = () => h?.remove?.(); }).catch(() => {});
      } else if (p?.remove) {
        removeCapListener = () => p.remove();
      }
    }
    const onPopState = () => {
      if (navBackRef.current()) {
        try { window.history.pushState({ cfNav: true }, ""); } catch {}
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (removeCapListener) removeCapListener();
    };
  }, []);

  useEffect(() => {
    const hasOverlay = Boolean(activeChat || showSettings || avatarLightbox || mediaPreview || showPinModal);
    if (hasOverlay && !window.history.state?.cfNav) {
      try { window.history.pushState({ cfNav: true }, ""); } catch {}
    }
  }, [activeChat, showSettings, avatarLightbox, mediaPreview, showPinModal]);

  function handleImportThemeFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (!parsed.accent) throw new Error("Missing accent");
        const next = {
          id: "custom",
          label: parsed.label || file.name.replace(/\.json$/i, ""),
          accent: parsed.accent,
          accentDark: parsed.accentDark || parsed.accent,
          outDark: parsed.outDark || "#004437",
          outLight: parsed.outLight || "#d9fdd3",
          outTextDark: parsed.outTextDark || "#ffffff",
          outTextLight: parsed.outTextLight || "#0f172a",
          inTextDark: parsed.inTextDark || "#f1f5f9",
          inTextLight: parsed.inTextLight || "#0f172a",
        };
        setCustomTheme(next);
        setChatThemeId("custom");
        localStorage.setItem("cf_chat_theme_custom", JSON.stringify(next));
        localStorage.setItem("cf_chat_theme", "custom");
        showToast("Theme imported");
      } catch {
        showToast("Invalid theme JSON (needs accent color)");
      }
    };
    reader.readAsText(file);
  }

  function handleImportWallpaperFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      showToast("Wallpaper must be under 2.5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      try {
        localStorage.setItem("cf_chat_wallpaper_custom", dataUrl);
        localStorage.setItem("cf_chat_wallpaper", "custom");
        setCustomWallpaperUrl(dataUrl);
        setChatWallpaperId("custom");
        showToast("Wallpaper applied");
      } catch {
        showToast("Image too large for local storage");
      }
    };
    reader.readAsDataURL(file);
  }

  function handleImportShapeFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        const radius = Math.max(0, Math.min(32, Number(parsed.radius)));
        const tail = Math.max(0, Math.min(20, Number(parsed.tail ?? 4)));
        if (Number.isNaN(radius)) throw new Error("Invalid radius");
        const next = { id: "custom", label: parsed.label || "Custom", radius, tail };
        setCustomShape(next);
        setChatShapeId("custom");
        localStorage.setItem("cf_chat_shape_custom", JSON.stringify(next));
        localStorage.setItem("cf_chat_shape", "custom");
        showToast("Message shape imported");
      } catch {
        showToast("Invalid shape JSON (needs radius number)");
      }
    };
    reader.readAsText(file);
  }

  function stopProfileScanner() {
    if (profileScanTimerRef.current) {
      clearInterval(profileScanTimerRef.current);
      profileScanTimerRef.current = null;
    }
    if (profileStreamRef.current) {
      profileStreamRef.current.getTracks().forEach((t) => t.stop());
      profileStreamRef.current = null;
    }
    if (profileVideoRef.current) {
      profileVideoRef.current.srcObject = null;
    }
  }

  async function handleAddByScannedProfile(rawValue = "") {
    const raw = String(rawValue || "").trim();
    if (!raw || profileScanBusy) return;
    let identifier = raw;
    try {
      if (raw.includes("chatfree://") || raw.startsWith("http")) {
        const u = new URL(raw.replace("chatfree://", "https://chatfree.app/"));
        identifier = u.searchParams.get("u") || u.pathname.split("/").filter(Boolean).pop() || raw;
      }
    } catch {}
    identifier = decodeURIComponent(identifier).trim();
    if (!identifier) return;
    setProfileScanBusy(true);
    setProfileScanError("");
    stopProfileScanner();
    try {
      const { contact } = await apiRequest("/api/auth/contacts", {
        method: "POST",
        token,
        body: { identifier, nickname: "" },
      });
      setContacts((prev) => {
        const exists = prev.some((c) => c.id === contact.id);
        return exists ? prev.map((c) => (c.id === contact.id ? contact : c)) : [contact, ...prev];
      });
      setProfileScanInput("");
      setShowProfileShare(false);
      showToast(`Added ${contact.name}`);
      startChat(contact.id, false);
    } catch (err) {
      setProfileScanError(err?.message || "User not found");
    } finally {
      setProfileScanBusy(false);
    }
  }

  useEffect(() => {
    if (!showProfileShare || profileShareTab !== "scan") {
      stopProfileScanner();
      return;
    }
    let cancelled = false;
    setProfileScanError("");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setProfileScanError("Camera unavailable — enter email, phone, or link below.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        profileStreamRef.current = stream;
        if (profileVideoRef.current) {
          profileVideoRef.current.srcObject = stream;
          await profileVideoRef.current.play().catch(() => {});
        }
        if (typeof window !== "undefined" && "BarcodeDetector" in window) {
          const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
          profileScanTimerRef.current = setInterval(async () => {
            if (!profileVideoRef.current || profileVideoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(profileVideoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                handleAddByScannedProfile(codes[0].rawValue);
              }
            } catch {}
          }, 450);
        }
      } catch {
        if (!cancelled) {
          setProfileScanError("Camera permission needed — enter email or phone below.");
        }
      }
    })();
    return () => {
      cancelled = true;
      stopProfileScanner();
    };
  }, [showProfileShare, profileShareTab]);

  async function sendBirthdayMessageToChat(targetChat, text) {
    if (!targetChat?._id || !text) return;
    try {
      const convKey = await getConversationKey(targetChat).catch(() => null);
      let payload = { text, isEncrypted: false };
      if (devConfig.enableE2EE && convKey) {
        const enc = await encryptText(convKey, text);
        payload = { ciphertext: enc.ciphertext, iv: enc.iv, isEncrypted: true };
      }
      const { message } = await apiRequest(`/api/chats/${targetChat._id}/messages`, {
        method: "POST",
        token,
        body: payload,
      });
      const localMsg = { ...message, text };
      const existing = msgCacheRef.current[targetChat._id] || [];
      if (!existing.some((m) => m._id === localMsg._id)) {
        const next = [...existing, localMsg];
        msgCacheRef.current[targetChat._id] = next;
        persistMsgCache();
        if (activeChatRef.current?._id === targetChat._id) {
          setMessages(next);
        }
      }
      showToast("Birthday wish sent!");
    } catch {
      showToast("Could not send wish");
    }
  }

  async function broadcastBirthdayToAllChats(text) {
    const targets = chats.filter((c) => !c.isPrivate).slice(0, 15);
    if (targets.length === 0) {
      showToast("No active chats to notify");
      return;
    }
    setBdaySending(true);
    try {
      await Promise.allSettled(targets.map((c) => sendBirthdayMessageToChat(c, text)));
      setBdayBroadcastOpen(false);
      showToast(`Sent birthday note to ${targets.length} chats!`);
    } finally {
      setBdaySending(false);
    }
  }

  // Check GitHub Releases on every app launch until user updates to latest version
  useEffect(() => {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
    const isNative = typeof window !== "undefined" && Boolean(window.Capacitor?.isNativePlatform?.());
    const isElectron = /electron/i.test(ua);
    if (!isNative && !isElectron) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(GITHUB_RELEASES_API, {
          headers: { Accept: "application/vnd.github+json" },
          cache: "no-store",
        });
        if (!res.ok) return;
        const rel = await res.json();
        const latestTag = String(rel?.tag_name || "").trim();
        if (!latestTag || !isNewerVersion(latestTag, APP_VERSION)) return;

        const assets = Array.isArray(rel?.assets) ? rel.assets : [];
        const isIos = /iphone|ipad|ipod/i.test(ua);
        const isAndroid = /android/i.test(ua);
        const apkAsset = assets.find((a) => /\.apk$/i.test(a?.name || ""));
        const ipaAsset = assets.find((a) => /\.ipa$/i.test(a?.name || ""));
        const downloadUrl =
          (isAndroid && apkAsset?.browser_download_url) ||
          (isIos && ipaAsset?.browser_download_url) ||
          rel?.html_url ||
          "https://github.com/jaswin-dev/chatfree-frontend/releases/latest";

        if (!cancelled) {
          setUpdateInfo({
            version: latestTag,
            notes: rel?.body || "",
            downloadUrl,
            releaseUrl: rel?.html_url || downloadUrl,
          });
        }
      } catch {
        // silent offline fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUpdateNow() {
    if (!updateInfo?.downloadUrl || updateProgress !== null) return;
    const url = updateInfo.downloadUrl;
    const fileName = /\.ipa$/i.test(url)
      ? `ChatFree-${updateInfo.version}.ipa`
      : `ChatFree-${updateInfo.version}.apk`;

    setUpdateProgress(2);
    setUpdateStatusText("Starting download…");
    setUpdateReadyUrl("");

    try {
      const res = await fetch(url);
      if (!res.ok || !res.body) throw new Error("Direct stream unavailable");

      const total = Number(res.headers.get("content-length") || 0);
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.length;
          if (total > 0) {
            const pct = Math.min(99, Math.round((received / total) * 100));
            setUpdateProgress(pct);
            setUpdateStatusText(
              `Downloading ${(received / (1024 * 1024)).toFixed(1)} / ${(total / (1024 * 1024)).toFixed(1)} MB`
            );
          } else {
            setUpdateProgress((p) => Math.min(95, (p || 5) + 4));
            setUpdateStatusText(`Downloading ${(received / (1024 * 1024)).toFixed(1)} MB…`);
          }
        }
      }

      const blob = new Blob(chunks, {
        type: /\.apk$/i.test(fileName)
          ? "application/vnd.android.package-archive"
          : "application/octet-stream",
      });
      const objUrl = URL.createObjectURL(blob);
      setUpdateProgress(100);
      setUpdateReadyUrl(objUrl);
      setUpdateStatusText("Download complete — open file to install");

      const a = document.createElement("a");
      a.href = objUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      // Fallback for GitHub redirect CORS: hand off cleanly to system downloader
      setUpdateProgress(100);
      setUpdateReadyUrl(url);
      setUpdateStatusText("Ready to install");
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }

  function requestNewPairCode() {
    if (pairSocketRef.current?.connected) {
      setLoginPairStatus("loading");
      pairSocketRef.current.emit("pair:request", (res) => {
        if (res?.code) {
          setLoginPairCode(res.code);
          setLoginPairStatus("waiting");
        } else {
          setLoginPairStatus("error");
        }
      });
    }
  }

  useEffect(() => {
    if (!showQrLogin || (token && user)) {
      if (pairSocketRef.current) {
        pairSocketRef.current.disconnect();
        pairSocketRef.current = null;
      }
      return;
    }
    setLoginPairStatus("loading");
    setLoginPairCode("");
    const ps = ioClient(`${API_BASE}/pair`, {
      transports: ["websocket", "polling"],
      reconnection: true,
    });
    pairSocketRef.current = ps;

    ps.on("connect", () => {
      ps.emit("pair:request", (res) => {
        if (res?.code) {
          setLoginPairCode(res.code);
          setLoginPairStatus("waiting");
        } else {
          setLoginPairStatus("error");
        }
      });
    });

    ps.on("connect_error", () => {
      setLoginPairStatus("error");
    });

    ps.on("pair:approved", ({ token: pairedToken, user: pairedUser }) => {
      if (!pairedToken || !pairedUser) return;
      try {
        localStorage.setItem("cf_token", pairedToken);
        localStorage.setItem("cf_user_cache_v1", JSON.stringify(pairedUser));
      } catch {}
      setToken(pairedToken);
      setUser(pairedUser);
      setShowQrLogin(false);
      ps.disconnect();
      pairSocketRef.current = null;
      showToast(`Signed in as ${pairedUser.name || "User"}`);
    });

    return () => {
      ps.disconnect();
      pairSocketRef.current = null;
    };
  }, [showQrLogin, token, user]);

  useEffect(() => {
    const tFade = setTimeout(() => setSplashFading(true), 3550);
    const tHide = setTimeout(() => setShowSplash(false), 4000);
    return () => {
      clearTimeout(tFade);
      clearTimeout(tHide);
    };
  }, []);

  useEffect(() => {
    const hasFreshCallInvite = messages.some(
      (m) =>
        parseCallInvite(m.text) &&
        m.createdAt &&
        Date.now() - new Date(m.createdAt).getTime() < 2 * 60 * 1000
    );
    if (!hasFreshCallInvite) return;
    const iv = setInterval(() => setNowTs(Date.now()), 5000);
    return () => clearInterval(iv);
  }, [messages]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  useEffect(() => {
    if (!callState || callState.status !== "connected") {
      if (!callState) setCallSeconds(0);
      return;
    }
    const iv = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(iv);
  }, [callState?.callId, callState?.status]);

  useEffect(() => {
    localStorage.setItem("cf_call_history_v1", JSON.stringify(callHistory));
  }, [callHistory]);

  useEffect(() => {
    if (devConfig.enableE2EE) {
      getOrCreateIdentityKeyPair().then(setKeys).catch(() => {});
    }
  }, [devConfig.enableE2EE]);

  useEffect(() => {
    localStorage.setItem("cf_fav_msgs", JSON.stringify(favMessageIds));
  }, [favMessageIds]);

  useEffect(() => {
    try { localStorage.setItem("cf_fav_msgs_data_v1", JSON.stringify(favMessagesMap)); } catch {}
  }, [favMessagesMap]);

  useEffect(() => {
    try { localStorage.setItem("cf_double_tap_emoji", doubleTapEmoji); } catch {}
  }, [doubleTapEmoji]);

  useEffect(() => {
    localStorage.setItem("cf_custom_emojis_v1", JSON.stringify(customEmojis));
  }, [customEmojis]);

  useEffect(() => {
    if (!showEmoji || emojiCat !== "gifs") return;
    let cancelled = false;
    setGifLoading(true);
    const t = setTimeout(async () => {
      const items = await fetchOnlineGifs(gifQuery, userRef.current?.id || "chatfree_user");
      if (!cancelled) {
        setGifResults(items);
        setGifLoading(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [showEmoji, emojiCat, gifQuery]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages.length, activeChat?._id]);

  // Derive & cache AES-256-GCM key bound to the exact conversation participants
  async function getConversationKey(chat) {
    if (!chat?._id) return null;
    if (convKeyCacheRef.current[chat._id]) return convKeyCacheRef.current[chat._id];
    const pIds = chat.isGroup
      ? [chat._id]
      : (chat.participants || []).map((p) => (typeof p === "string" ? p : p._id));
    const key = await deriveConversationAesKey(chat._id, pIds);
    convKeyCacheRef.current[chat._id] = key;
    return key;
  }

  async function decryptMessageObj(m, primaryKey, ecdhFallbackKey) {
    if (!m.isEncrypted) return m.plaintext || "";
    if (!m.ciphertext || !m.iv) return m.plaintext || "";
    if (primaryKey) {
      try {
        return await decryptText(primaryKey, m.ciphertext, m.iv);
      } catch {
        // try fallback key below
      }
    }
    if (ecdhFallbackKey) {
      try {
        return await decryptText(ecdhFallbackKey, m.ciphertext, m.iv);
      } catch {
        // unable to decrypt
      }
    }
    return "[Encrypted]";
  }

  async function prefetchRecentChats(conversations, authToken) {
    const list = (conversations || []).filter((c) => !c.isPrivate).slice(0, 25);
    await Promise.all(
      list.map(async (chat) => {
        if (!chat?._id) return;
        try {
          const [convKey, { messages: raw }] = await Promise.all([
            getConversationKey(chat),
            apiRequest(`/api/chats/${chat._id}/messages`, { token: authToken }),
          ]);
          const hydrated = await Promise.all(
            raw.map(async (m) => ({
              ...m,
              text: await decryptMessageObj(m, convKey, null),
            }))
          );
          msgCacheRef.current[chat._id] = hydrated;
          if (activeChatRef.current?._id === chat._id) {
            setMessages(hydrated);
          }
        } catch {
          // ignore background prefetch error
        }
      })
    );
    persistMsgCache();
  }

  async function refreshSessionLists(authToken = token, force = false) {
    if (!authToken) return;
    const now = Date.now();
    if (!force && now - lastRefreshRef.current < 60000) return;
    lastRefreshRef.current = now;
    try {
      const [{ conversations }, { contacts: people }] = await Promise.all([
        apiRequest("/api/chats", { token: authToken }),
        apiRequest("/api/auth/contacts", { token: authToken }),
      ]);
      setChats(conversations);
      setContacts(people);
    } catch {
      // ignore transient refresh error
    }
  }

  // Hydrate authenticated session & wire real-time Socket.IO listeners
  useEffect(() => {
    if (!token) return;
    let active = true;

    // Connect WebSocket immediately during splash (parallel with HTTP boot fetch)
    const sock = connectSocket(token);
    socketRef.current = sock;

    (async () => {
      try {
        const [{ user: me }, { conversations }, { contacts: people }] = await Promise.all([
          apiRequest("/api/auth/me", { token }),
          apiRequest("/api/chats", { token }),
          apiRequest("/api/auth/contacts", { token }),
        ]);
        if (!active) return;
        setUser(me);
        userRef.current = me;
        setChats(conversations);
        setContacts(people);
        try {
          localStorage.setItem("cf_user_cache_v1", JSON.stringify(me));
          localStorage.setItem("cf_chats_cache_v1", JSON.stringify(conversations));
          localStorage.setItem("cf_contacts_cache_v1", JSON.stringify(people));
        } catch {}
        lastRefreshRef.current = Date.now();
        prefetchRecentChats(conversations, token);

        if (typeof Notification !== "undefined" && Notification.permission === "default") {
          Notification.requestPermission().catch(() => {});
        }

        let hasConnectedOnce = false;
        sock.on("connect", () => {
          if (hasConnectedOnce) {
            refreshSessionLists(token);
          }
          hasConnectedOnce = true;
          if (activeChatRef.current?._id) {
            sock.emit("conversation:join", activeChatRef.current._id);
          }
        });

        sock.on("conversation:new", (convo) => {
          if (!convo?._id) return;
          setChats((prev) => [convo, ...prev.filter((c) => c._id !== convo._id)]);
        });

        sock.on("conversation:updated", (convo) => {
          if (!convo?._id) return;
          setChats((prev) => [convo, ...prev.filter((c) => c._id !== convo._id)]);
          if (activeChatRef.current?._id === convo._id) {
            setActiveChat(convo);
            activeChatRef.current = convo;
          }
        });

        sock.on("conversation:deleted", ({ conversationId }) => {
          setChats((prev) => prev.filter((c) => c._id !== conversationId));
          delete msgCacheRef.current[conversationId];
          if (activeChatRef.current?._id === conversationId) {
            setActiveChat(null);
            setMessages([]);
          }
        });

        sock.on("message:new", async (msg) => {
          const currentChat = activeChatRef.current;
          const msgChatId = msg.conversationId?._id || msg.conversationId;
          const senderId = msg.senderId?._id || msg.senderId;
          if (senderId && blockedUsersRef.current.some((b) => String(b.id) === String(senderId))) {
            return;
          }
          const isFromOther = senderId && senderId !== userRef.current?.id;
          const isCurrentOpen = Boolean(currentChat?._id && msgChatId === currentChat._id);
          const targetChat = isCurrentOpen
            ? currentChat
            : chatsRef.current.find((c) => c._id === msgChatId);

          const convKey = isCurrentOpen
            ? aesKeyRef.current || (await getConversationKey(currentChat))
            : targetChat
              ? await getConversationKey(targetChat).catch(() => null)
              : null;
          const text = await decryptMessageObj(
            msg,
            convKey,
            isCurrentOpen ? fallbackEcdhKeyRef.current : null
          );
          const hydratedMsg = { ...msg, text };

          // Update cache immediately for BOTH open and background chats
          const prevCached = msgCacheRef.current[msgChatId] || [];
          if (!prevCached.some((m) => m._id === msg._id)) {
            const tempIdx = prevCached.findIndex(
              (m) => m._isTemp && (m.senderId?._id || m.senderId) === senderId && m.text === text
            );
            const nextCached =
              tempIdx >= 0
                ? prevCached.map((m, i) => (i === tempIdx ? hydratedMsg : m))
                : [...prevCached, hydratedMsg];
            msgCacheRef.current[msgChatId] = nextCached;
            persistMsgCache();
            if (isCurrentOpen) setMessages(nextCached);
          }

          // Bump chat preview to top of list immediately
          setChats((prev) => {
            const idx = prev.findIndex((c) => c._id === msgChatId);
            if (idx === -1) return prev;
            const updated = {
              ...prev[idx],
              lastMessage: msg,
              updatedAt: msg.createdAt || new Date().toISOString(),
            };
            const next = [updated, ...prev.filter((_, i) => i !== idx)];
            try { localStorage.setItem("cf_chats_cache_v1", JSON.stringify(next)); } catch {}
            return next;
          });

          if (isFromOther && (!isCurrentOpen || document.visibilityState !== "visible")) {
            const savedContact = contactsRef.current.find((c) => c.id === senderId);
            const senderName = savedContact?.nickname || msg.senderId?.name || "New message";
            const inv = parseCallInvite(text);
            const preview = inv ? `Started a ${inv.type.toLowerCase()} call` : text || "Sent you a message";
            triggerNotification(senderName, preview, { chatId: msgChatId, isCall: false });
          }

          if (isCurrentOpen && isFromOther && document.visibilityState === "visible") {
            markChatRead(currentChat._id);
          }
        });

        sock.on("messages:read", ({ conversationId, readerId }) => {
          if (!conversationId || !readerId) return;
          const applyRead = (list) =>
            list.map((m) => {
              const sId = m.senderId?._id || m.senderId;
              if (String(sId) === String(readerId)) return m;
              const rb = Array.isArray(m.readBy) ? m.readBy : [];
              const hasReader = rb.some((r) => String(r?._id || r) === String(readerId));
              return {
                ...m,
                status: "read",
                readBy: hasReader ? rb : [...rb, readerId],
              };
            });

          if (msgCacheRef.current[conversationId]) {
            msgCacheRef.current[conversationId] = applyRead(msgCacheRef.current[conversationId]);
          }
          if (activeChatRef.current?._id === conversationId) {
            setMessages((prev) => applyRead(prev));
          }
        });

        sock.on("call:incoming", ({ callId, conversationId, type, fromUser }) => {
          if (!callId || !fromUser?.id) return;
          if (blockedUsersRef.current.some((b) => String(b.id) === String(fromUser.id))) {
            return;
          }
          const callObj = { callId, conversationId, type, fromUser };
          const callerName = fromUser.name || "Someone";
          triggerNotification(
            `Incoming ${type} Call`,
            `${callerName} is calling you on ChatFree`,
            { chatId: conversationId, isCall: true, callData: callObj }
          );
          setIncomingCall(callObj);
        });

        sock.on("call:accepted", async ({ callId, type = "Voice", conversationId = null, fromUser }) => {
          if (!callId || !fromUser?.id) return;
          const active = callStateRef.current;
          // If call maker already left the call, re-notify them so they can rejoin
          if (!active || active.callId !== callId) {
            const joinerName = fromUser.name || "Contact";
            triggerNotification(
              `Incoming ${type} Call`,
              `${joinerName} joined your ${type.toLowerCase()} call`,
              { chatId: conversationId, isCall: true }
            );
            setIncomingCall({ callId, conversationId, type, fromUser });
            return;
          }
          setCallState((prev) => {
            if (!prev || prev.callId !== callId) return prev;
            const exists = prev.participants.some((p) => p.id === fromUser.id);
            return {
              ...prev,
              status: "connected",
              participants: exists
                ? prev.participants
                : [
                    ...prev.participants,
                    {
                      id: fromUser.id,
                      name: fromUser.name || "Contact",
                      color: fromUser.avatarColor || "#00a884",
                      avatarUrl: fromUser.avatarUrl || "",
                    },
                  ],
            };
          });
          await initiatePeerOffer(callId, fromUser.id);
        });

        sock.on("call:declined", ({ callId }) => {
          const active = callStateRef.current;
          if (active && active.callId === callId && active.participants.length <= 1) {
            showToast("Call declined");
            cleanupCallMedia(true);
          }
        });

        sock.on("call:signal", async ({ callId, fromUserId, data }) => {
          if (!callId || !fromUserId || !data) return;
          await handleIncomingSignal(callId, fromUserId, data);
        });

        sock.on("call:ended", ({ callId, fromUserId }) => {
          cancelCallNotification(callId);
          setIncomingCall((prev) => (prev?.callId === callId ? null : prev));
          const active = callStateRef.current;
          if (!active || active.callId !== callId) return;
          closeSinglePeer(fromUserId);
          if (active.participants.length <= 1) {
            showToast("Call ended");
            cleanupCallMedia(true);
          }
        });

        sock.on("message:updated", async (msg) => {
          const currentChat = activeChatRef.current;
          const msgChatId = msg.conversationId?._id || msg.conversationId;
          if (!currentChat?._id || msgChatId !== currentChat._id) return;

          const convKey = aesKeyRef.current || (await getConversationKey(currentChat));
          const text = await decryptMessageObj(msg, convKey, fallbackEcdhKeyRef.current);
          setMessages((prev) => {
            const next = prev.map((m) => (m._id === msg._id ? { ...msg, text } : m));
            msgCacheRef.current[currentChat._id] = next;
            return next;
          });
        });

        sock.on("message:deleted", ({ messageId }) => {
          setMessages((prev) => {
            const next = prev.filter((m) => m._id !== messageId);
            if (activeChatRef.current?._id) msgCacheRef.current[activeChatRef.current._id] = next;
            return next;
          });
        });

        sock.on("presence:update", ({ userId, isOnline }) => {
          setContacts((prev) =>
            prev.map((c) => (c.id === userId ? { ...c, isOnline } : c))
          );
          setChats((prev) =>
            prev.map((ch) => ({
              ...ch,
              participants: ch.participants?.map((p) =>
                p._id === userId ? { ...p, isOnline } : p
              ),
            }))
          );
        });
      } catch {
        localStorage.removeItem("cf_token");
        setToken("");
      }
    })();

    const onFocus = () => {
      if (activeChatRef.current?._id) markChatRead(activeChatRef.current._id);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && activeChatRef.current?._id) {
        markChatRead(activeChatRef.current._id);
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      disconnectSocket();
    };
  }, [token]);

  async function exchangeFirebaseToken(idToken, displayName = "") {
    const data = await apiRequest("/api/auth/firebase", {
      method: "POST",
      body: { idToken, name: displayName, identityPublicKey: keys?.publicJwk || null },
    });
    localStorage.setItem("cf_token", data.token);
    setToken(data.token);
    setUser(data.user);
  }

  async function handleGoogleLogin() {
    setAuthError("");
    setAuthLoading(true);
    try {
      const idToken = await signInWithFirebaseGoogle();
      await exchangeFirebaseToken(idToken);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSendOtp(e) {
    e?.preventDefault?.();
    setAuthError("");
    setAuthLoading(true);
    try {
      // Check if phone is already registered so returning users only enter OTP
      const [checkRes, result] = await Promise.all([
        apiRequest("/api/auth/check-phone", {
          method: "POST",
          body: { phone },
        }).catch(() => ({ exists: false })),
        sendFirebasePhoneOtp(phone, "recaptcha-container"),
      ]);
      setIsExistingPhoneUser(Boolean(checkRes?.exists));
      setConfirmationResult(result);
      setResendTimer(30);
      showToast("Verification code sent");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const idToken = await confirmFirebasePhoneOtp(confirmationResult, otp.trim());
      await exchangeFirebaseToken(idToken, isExistingPhoneUser ? "" : nameInput.trim());
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleChangePhone() {
    setConfirmationResult(null);
    setOtp("");
    setIsExistingPhoneUser(false);
    setResendTimer(0);
    setAuthError("");
  }

  async function handleAddContact(e) {
    e.preventDefault();
    setAddError("");
    if (!addIdentifier.trim()) return;
    setAddLoading(true);
    try {
      const { contact } = await apiRequest("/api/auth/contacts", {
        method: "POST",
        token,
        body: { identifier: addIdentifier.trim(), nickname: addNickname.trim() },
      });
      setContacts((prev) => {
        const exists = prev.some((c) => c.id === contact.id);
        return exists ? prev.map((c) => (c.id === contact.id ? contact : c)) : [contact, ...prev];
      });
      setAddIdentifier("");
      setAddNickname("");
      showToast(`Added ${contact.name}`);
    } catch (err) {
      setAddError(err.message);
    } finally {
      setAddLoading(false);
    }
  }

  function getPeer(chat) {
    if (!chat) return null;
    return chat.participants?.find((p) => p._id !== user?.id) || chat.participants?.[0] || null;
  }

  function getChatTitle(chat) {
    if (!chat) return "";
    if (chat.isGroup) return chat.groupName || "Group";
    const peer = getPeer(chat);
    const saved = contacts.find((c) => c.id === peer?._id);
    return saved?.nickname || peer?.name || "Chat";
  }

  function isPendingGroupMember(chat) {
    if (!chat?.isGroup || !user?.id) return false;
    return (chat.pendingMembers || []).some((p) => String(p?._id || p) === String(user.id));
  }

  function loadAllGroupUsers() {
    const map = new Map();

    // 1. Add everyone from your Contacts
    contacts.forEach((c) => {
      if (c?.id && c.id !== user?.id) {
        map.set(c.id, c);
      }
    });

    // 2. Add everyone from your existing Chats
    chats.forEach((ch) => {
      (ch.participants || []).forEach((p) => {
        const pid = p?._id || p?.id;
        if (pid && String(pid) !== String(user?.id) && !map.has(String(pid))) {
          map.set(String(pid), {
            id: String(pid),
            name: ch.isGroup ? p.name : getChatTitle(ch),
            email: p.email || "",
            phone: p.phone || "",
            avatarUrl: p.avatarUrl || "",
            avatarColor: p.avatarColor || "#00a884",
          });
        }
      });
    });

    setAllGroupUsers(Array.from(map.values()));
  }

  async function handleCreateGroup(e) {
    e.preventDefault();
    if (!groupNameInput.trim()) return;
    setGroupCreating(true);
    try {
      const { conversation } = await apiRequest("/api/chats", {
        method: "POST",
        token,
        body: {
          isGroup: true,
          groupName: groupNameInput.trim(),
          participantIds: groupSelectedIds,
        },
      });
      setChats((prev) => [conversation, ...prev.filter((c) => c._id !== conversation._id)]);
      setShowCreateGroup(false);
      setGroupNameInput("");
      setGroupSelectedIds([]);
      setTab("chats");
      openChat(conversation);
      showToast(`Group "${conversation.groupName}" created`);
    } catch (err) {
      showToast(err.message || "Could not create group");
    } finally {
      setGroupCreating(false);
    }
  }

  async function handleAcceptGroup(chat) {
    if (!chat?._id) return;
    const chatId = chat._id;
    const prevChat = chat;
    const myId = String(user?.id || "");

    // Instant optimistic accept (0ms composer unlock & smooth join)
    const optimisticConv = {
      ...chat,
      pendingMembers: (chat.pendingMembers || []).filter(
        (m) => String(m?._id || m) !== myId
      ),
      participants: (chat.participants || []).some((p) => String(p?._id || p) === myId)
        ? chat.participants
        : [...(chat.participants || []), { _id: myId, name: user?.name, avatarUrl: user?.avatarUrl, avatarColor: user?.avatarColor }],
    };

    setChats((prev) => {
      const updated = prev.map((c) => (c._id === chatId ? optimisticConv : c));
      try { localStorage.setItem("cf_chats_cache_v1", JSON.stringify(updated)); } catch {}
      return updated;
    });
    setActiveChat(optimisticConv);
    activeChatRef.current = optimisticConv;
    socketRef.current?.emit("conversation:join", chatId);
    showToast(`Joined ${chat.groupName || "group"}`);

    try {
      const { conversation } = await apiRequest(`/api/chats/${chatId}/accept`, {
        method: "POST",
        token,
      });
      setChats((prev) => {
        const updated = prev.map((c) => (c._id === conversation._id ? conversation : c));
        try { localStorage.setItem("cf_chats_cache_v1", JSON.stringify(updated)); } catch {}
        return updated;
      });
      if (activeChatRef.current?._id === conversation._id) {
        setActiveChat(conversation);
        activeChatRef.current = conversation;
        openChat(conversation);
      }
    } catch (err) {
      setChats((prev) => prev.map((c) => (c._id === chatId ? prevChat : c)));
      if (activeChatRef.current?._id === chatId) {
        setActiveChat(prevChat);
        activeChatRef.current = prevChat;
      }
      showToast(err.message || "Could not accept group invite");
    }
  }

  async function handleExitGroup(chat) {
    if (!chat?._id) return;
    const chatId = chat._id;
    setChats((prev) => prev.filter((c) => c._id !== chatId));
    delete msgCacheRef.current[chatId];
    if (activeChatRef.current?._id === chatId) {
      setActiveChat(null);
      setMessages([]);
    }
    try {
      await apiRequest(`/api/chats/${chatId}/exit`, { method: "POST", token });
      showToast(`Exited ${chat.groupName || "group"}`);
    } catch (err) {
      showToast(err.message || "Could not exit group");
      refreshSessionLists(token);
    }
  }

  async function handleInviteToGroup(personId) {
    if (!activeChat?._id || !personId) return;
    try {
      const { conversation } = await apiRequest(`/api/chats/${activeChat._id}/members`, {
        method: "POST",
        token,
        body: { memberIds: [personId] },
      });
      setActiveChat(conversation);
      setChats((prev) => prev.map((c) => (c._id === conversation._id ? conversation : c)));
      setShowAddGroupMember(false);
      showToast("Invitation sent");
    } catch (err) {
      showToast(err.message || "Could not invite member");
    }
  }

  function handleSaveCustomEmojis(e) {
    e?.preventDefault?.();
    const raw = customEmojiInput.trim();
    if (!raw) return;
    const segments =
      typeof Intl !== "undefined" && Intl.Segmenter
        ? Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(raw))
            .map((s) => s.segment.trim())
            .filter(Boolean)
        : raw.split(/\s+/).filter(Boolean);
    if (segments.length === 0) return;
    setCustomEmojis((prev) => Array.from(new Set([...segments, ...prev])).slice(0, 80));
    if (emojiTargetMsgId) {
      handleReact(emojiTargetMsgId, segments[0]);
      setEmojiTargetMsgId(null);
      setActionMsg(null);
    }
    setCustomEmojiInput("");
    setShowAddEmojiModal(false);
    showToast(`Added ${segments.length} emoji${segments.length > 1 ? "s" : ""}`);
  }

  function handleImportEmojiFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        let parsed = [];
        try {
          const j = JSON.parse(text);
          if (Array.isArray(j)) parsed = j.map((x) => String(x).trim()).filter(Boolean);
        } catch {
          parsed =
            typeof Intl !== "undefined" && Intl.Segmenter
              ? Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text))
                  .map((s) => s.segment.trim())
                  .filter((ch) => ch && !/^[\s,;\[\]"]+$/.test(ch))
              : text.split(/[\s,;]+/).filter(Boolean);
        }
        if (parsed.length > 0) {
          setCustomEmojis((prev) => Array.from(new Set([...parsed, ...prev])).slice(0, 120));
          setShowAddEmojiModal(false);
          showToast(`Imported ${parsed.length} emojis`);
        } else {
          showToast("No emojis found in file");
        }
      } catch {
        showToast("Could not import emojis");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  async function handleSendGif(gifUrl) {
    if (!gifUrl || !activeChat) return;
    setShowEmoji(false);
    const currentChat = activeChat;
    const text = `[GIF:${gifUrl}]`;
    const convKey = aesKeyRef.current || (await getConversationKey(currentChat));
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg = {
      _id: tempId,
      _isTemp: true,
      conversationId: currentChat._id,
      senderId: { _id: user.id, name: user.name },
      text,
      reactions: [],
      createdAt: new Date().toISOString(),
      isEncrypted: devConfig.enableE2EE,
    };
    setMessages((prev) => {
      const next = [...prev, optimisticMsg];
      msgCacheRef.current[currentChat._id] = next;
      return next;
    });
    const onAck = (res) => {
      if (res?.message?._id) {
        setMessages((prev) => {
          const already = prev.some((m) => m._id === res.message._id);
          const next = already
            ? prev.filter((m) => m._id !== tempId)
            : prev.map((m) => (m._id === tempId ? { ...res.message, text } : m));
          msgCacheRef.current[currentChat._id] = next;
          return next;
        });
      }
    };
    if (devConfig.enableE2EE && convKey) {
      const { ciphertext, iv } = await encryptText(convKey, text);
      socketRef.current?.emit("message:send", { conversationId: currentChat._id, isEncrypted: true, ciphertext, iv }, onAck);
    } else {
      socketRef.current?.emit("message:send", { conversationId: currentChat._id, isEncrypted: false, plaintext: text }, onAck);
    }
  }

  function handleResetForgottenPin(e) {
    e.preventDefault();
    setForgotPinError("");
    const entered = forgotVerifyInput.trim().toLowerCase();
    const expectedEmail = (user?.email || "").trim().toLowerCase();
    const expectedPhone = (user?.phone || "").replace(/\s+/g, "").toLowerCase();
    const normalizedEnteredPhone = entered.replace(/\s+/g, "");
    const matchesEmail = expectedEmail && entered === expectedEmail;
    const matchesPhone =
      expectedPhone &&
      (normalizedEnteredPhone === expectedPhone ||
        (normalizedEnteredPhone.length >= 10 && expectedPhone.endsWith(normalizedEnteredPhone)));

    if (!matchesEmail && !matchesPhone) {
      setForgotPinError("Entered email or phone does not match your signed-in account.");
      return;
    }
    if (!/^\d{4}$/.test(forgotNewPin)) {
      setForgotPinError("New password must be exactly 4 digits.");
      return;
    }
    if (forgotNewPin !== forgotConfirmPin) {
      setForgotPinError("New passwords do not match.");
      return;
    }
    setVaultPin(forgotNewPin);
    localStorage.setItem("cf_vault_pin", forgotNewPin);
    setShowForgotPinModal(false);
    setShowPinModal(false);
    setForgotVerifyInput("");
    setForgotNewPin("");
    setForgotConfirmPin("");
    setForgotPinError("");
    setVaultUnlocked(true);
    setTab("private");
    showToast("Private password reset & unlocked");
  }

  async function openChat(chat, bypassPrivateGate = false) {
    if (chat?.isPrivate && !bypassPrivateGate && (!vaultUnlocked || tab !== "private")) {
      pendingPrivateChatRef.current = chat;
      setPinInput("");
      setShowPinModal(true);
      return;
    }
    setSwipedChatId(null);
    setActiveChat(chat);
    activeChatRef.current = chat;
    setShowEmoji(false);
    setShowFavorites(false);
    setQuickBarMsgId(null);
    setReplyTarget(null);
    setEditTarget(null);

    // Instant cached paint (0ms perceived latency)
    if (msgCacheRef.current[chat._id]) {
      setMessages(msgCacheRef.current[chat._id]);
    } else {
      setMessages([]);
    }

    if (isPendingGroupMember(chat)) {
      setMessages([]);
      return;
    }
    socketRef.current?.emit("conversation:join", chat._id);
    markChatRead(chat._id);

    const convKey = await getConversationKey(chat);
    aesKeyRef.current = convKey;

    if (devConfig.enableE2EE && keys) {
      const peer = getPeer(chat);
      try {
        fallbackEcdhKeyRef.current = await deriveSharedAesKey(
          keys.privateKey,
          peer?.identityPublicKey || keys.publicJwk
        );
      } catch {
        fallbackEcdhKeyRef.current = null;
      }
      try {
        const pIds = (chat.participants || []).map((p) => (typeof p === "string" ? p : p._id)).sort().join("|");
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${chat._id}:${pIds}`));
        const digits = Array.from(new Uint8Array(hash).slice(0, 20))
          .map((b) => String(b).padStart(3, "0"))
          .join("");
        setSafetyNumber(digits.match(/.{1,5}/g).join(" "));
      } catch {
        setSafetyNumber("");
      }
    }

    const { messages: raw } = await apiRequest(`/api/chats/${chat._id}/messages`, { token });
    const hydrated = await Promise.all(
      raw.map(async (m) => ({
        ...m,
        text: await decryptMessageObj(m, convKey, fallbackEcdhKeyRef.current),
      }))
    );
    if (activeChatRef.current?._id === chat._id) {
      msgCacheRef.current[chat._id] = hydrated;
      setMessages(hydrated);
    }
  }

  async function startChat(contactId, isPrivate = false) {
    // Check if this contact is already in Private — never create a duplicate and always ask password
    const existingPrivate = chatsRef.current.find(
      (c) =>
        !c.isGroup &&
        c.isPrivate &&
        (c.participants || []).some((p) => String(p?._id || p) === String(contactId))
    );
    if (existingPrivate) {
      pendingPrivateChatRef.current = existingPrivate;
      setPinInput("");
      setShowPinModal(true);
      return;
    }

    const { conversation } = await apiRequest("/api/chats", {
      method: "POST",
      token,
      body: { participantIds: [contactId], isPrivate },
    });
    setChats((prev) => {
      const filtered = prev.filter((c) => c._id !== conversation._id);
      return [conversation, ...filtered];
    });
    if (conversation.isPrivate) {
      if (!vaultUnlocked || !isPrivate) {
        pendingPrivateChatRef.current = conversation;
        setPinInput("");
        setShowPinModal(true);
        return;
      }
      setVaultUnlocked(true);
      setTab("private");
      openChat(conversation, true);
    } else {
      setTab("chats");
      openChat(conversation);
    }
  }

  async function handleDeleteChat(chat) {
    if (!chat?._id) return;
    const chatId = chat._id;
    setChatDeleteTarget(null);
    setSwipedChatId(null);
    // Optimistic instant removal
    setChats((prev) => prev.filter((c) => c._id !== chatId));
    delete msgCacheRef.current[chatId];
    if (activeChatRef.current?._id === chatId) {
      setActiveChat(null);
      setMessages([]);
    }
    try {
      await apiRequest(`/api/chats/${chatId}`, { method: "DELETE", token });
      showToast("Chat deleted");
    } catch (err) {
      showToast(err.message || "Could not delete chat");
      refreshSessionLists(token);
    }
  }

  async function handleDeleteContact(contact) {
    if (!contact?.id) return;
    const contactId = String(contact.id);
    setContactDeleteTarget(null);

    // 1. Optimistically remove from contacts list & cache
    setContacts((prev) => {
      const next = prev.filter((c) => String(c.id) !== contactId);
      try { localStorage.setItem("cf_contacts_cache_v1", JSON.stringify(next)); } catch {}
      return next;
    });

    // 2. Find any 1-on-1 direct chats with this contact and remove them too
    const matchingChats = chats.filter(
      (ch) => !ch.isGroup && String(getPeer(ch)?._id || "") === contactId
    );
    if (matchingChats.length > 0) {
      const matchIds = new Set(matchingChats.map((ch) => ch._id));
      setChats((prev) => {
        const next = prev.filter((ch) => !matchIds.has(ch._id));
        try { localStorage.setItem("cf_chats_cache_v1", JSON.stringify(next)); } catch {}
        return next;
      });
      matchingChats.forEach((ch) => {
        delete msgCacheRef.current[ch._id];
      });
      if (activeChatRef.current?._id && matchIds.has(activeChatRef.current._id)) {
        setActiveChat(null);
        setMessages([]);
      }
    }

    // 3. Persist deletion on backend (contact + matching direct chat(s))
    try {
      await Promise.allSettled([
        apiRequest(`/api/auth/contacts/${contactId}`, { method: "DELETE", token }),
        ...matchingChats.map((ch) =>
          apiRequest(`/api/chats/${ch._id}`, { method: "DELETE", token })
        ),
      ]);
      showToast(
        matchingChats.length > 0
          ? `Deleted ${contact.name} and chat`
          : `Deleted ${contact.name} from contacts`
      );
    } catch {
      showToast("Contact removed");
    }
  }

  // Swipe right-to-left & long-press handlers for chat rows
  function getEventXY(e) {
    const t = e.touches?.[0] || e.changedTouches?.[0] || e;
    return { x: t.clientX ?? 0, y: t.clientY ?? 0 };
  }

  function handleChatPointerDown(chat, e) {
    if (e?.target?.closest?.('[data-avatar-preview="true"]')) return;
    const { x, y } = getEventXY(e);
    swipeStartRef.current = { id: chat._id, x, y, moved: false };
    clearTimeout(chatLongPressRef.current);
    chatLongPressRef.current = setTimeout(() => {
      if (!swipeStartRef.current.moved) {
        setChatDeleteTarget(chat);
      }
    }, 450);
  }

  function handleChatPointerMove(chat, e) {
    if (swipeStartRef.current.id !== chat._id) return;
    const { x, y } = getEventXY(e);
    const dx = x - swipeStartRef.current.x;
    const dy = Math.abs(y - swipeStartRef.current.y);
    if (Math.abs(dx) > 10 || dy > 10) {
      swipeStartRef.current.moved = true;
      clearTimeout(chatLongPressRef.current);
    }
    if (dx < -45 && dy < 45) {
      setSwipedChatId(chat._id);
    } else if (dx > 30 && swipedChatId === chat._id) {
      setSwipedChatId(null);
    }
  }

  function handleChatPointerUp(chat, e) {
    clearTimeout(chatLongPressRef.current);
    if (swipeStartRef.current.id === chat._id) {
      const { x } = getEventXY(e);
      const dx = x - swipeStartRef.current.x;
      if (dx < -125) {
        setChatDeleteTarget(chat);
      }
    }
    swipeStartRef.current = { id: null, x: 0, y: 0, moved: false };
  }

  // Call history delete, clear all, swipe right-to-left & long-press handlers
  function handleDeleteCallEntry(call) {
    if (!call?.id) return;
    setCallHistory((prev) => prev.filter((c) => c.id !== call.id));
    setCallDeleteTarget(null);
    setSwipedCallId(null);
    showToast("Call removed from history");
  }

  function handleClearAllCalls() {
    setCallHistory([]);
    setShowClearCallsConfirm(false);
    setSwipedCallId(null);
    setCallDeleteTarget(null);
    showToast("Call history cleared");
  }

  function handleCallPointerDown(call, e) {
    const { x, y } = getEventXY(e);
    callSwipeStartRef.current = { id: call.id, x, y, moved: false };
    clearTimeout(callLongPressRef.current);
    callLongPressRef.current = setTimeout(() => {
      if (!callSwipeStartRef.current.moved) {
        setCallDeleteTarget(call);
      }
    }, 450);
  }

  function handleCallPointerMove(call, e) {
    if (callSwipeStartRef.current.id !== call.id) return;
    const { x, y } = getEventXY(e);
    const dx = x - callSwipeStartRef.current.x;
    const dy = Math.abs(y - callSwipeStartRef.current.y);
    if (Math.abs(dx) > 10 || dy > 10) {
      callSwipeStartRef.current.moved = true;
      clearTimeout(callLongPressRef.current);
    }
    if (dx < -45 && dy < 45) {
      setSwipedCallId(call.id);
    } else if (dx > 30 && swipedCallId === call.id) {
      setSwipedCallId(null);
    }
  }

  function handleCallPointerUp(call, e) {
    clearTimeout(callLongPressRef.current);
    if (callSwipeStartRef.current.id === call.id) {
      const { x } = getEventXY(e);
      const dx = x - callSwipeStartRef.current.x;
      if (dx < -125) {
        setCallDeleteTarget(call);
      }
    }
    callSwipeStartRef.current = { id: null, x: 0, y: 0, moved: false };
  }

  const privateToggleSeqRef = useRef({});

  async function handleTogglePrivateChat() {
    if (!activeChat) return;
    const chatId = activeChat._id;
    const prevPrivate = !!activeChat.isPrivate;
    const nextPrivate = !prevPrivate;
    const seq = (privateToggleSeqRef.current[chatId] || 0) + 1;
    privateToggleSeqRef.current[chatId] = seq;

    // Instant optimistic update (0ms lag)
    const optimisticChat = { ...activeChat, isPrivate: nextPrivate };
    setActiveChat((curr) => (curr && curr._id === chatId ? { ...curr, isPrivate: nextPrivate } : curr));
    setChats((prev) => {
      const updated = prev.map((c) => (c._id === chatId ? { ...c, isPrivate: nextPrivate } : c));
      try {
        localStorage.setItem("cf_chats_cache_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });
    showToast(nextPrivate ? "Moved to Private chats" : "Moved to regular Chats");

    try {
      const { conversation } = await apiRequest(`/api/chats/${chatId}/private`, {
        method: "PATCH",
        token,
        body: { isPrivate: nextPrivate },
      });
      // Ignore stale response if user tapped again while request was in flight
      if (privateToggleSeqRef.current[chatId] !== seq) return;
      setActiveChat((curr) => (curr && curr._id === chatId ? conversation : curr));
      setChats((prev) => {
        const updated = prev.map((c) => (c._id === conversation._id ? conversation : c));
        try {
          localStorage.setItem("cf_chats_cache_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
    } catch (err) {
      if (privateToggleSeqRef.current[chatId] !== seq) return;
      // Roll back smoothly on network error
      setActiveChat((curr) => (curr && curr._id === chatId ? { ...curr, isPrivate: prevPrivate } : curr));
      setChats((prev) => {
        const reverted = prev.map((c) => (c._id === chatId ? { ...c, isPrivate: prevPrivate } : c));
        try {
          localStorage.setItem("cf_chats_cache_v1", JSON.stringify(reverted));
        } catch {}
        return reverted;
      });
      showToast(err?.message || "Failed to update Private status");
    }
  }

  function autoResizeComposer(el) {
    if (!el) return;
    el.style.height = "auto";
    const maxH = window.innerWidth < 768 ? 120 : 168;
    const next = Math.min(Math.max(el.scrollHeight, 40), maxH);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > maxH ? "auto" : "hidden";
  }

  async function handleSendOrEdit(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeChat) return;

    const currentChat = activeChat;
    const convKey = aesKeyRef.current || (await getConversationKey(currentChat));

    if (editTarget) {
      const targetId = editTarget._id;
      setEditTarget(null);
      setDraft("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "40px";
        textareaRef.current.style.overflowY = "hidden";
      }
      // Optimistic instant edit
      setMessages((prev) => {
        const next = prev.map((m) => (m._id === targetId ? { ...m, text, edited: true } : m));
        msgCacheRef.current[currentChat._id] = next;
        return next;
      });
      if (devConfig.enableE2EE && convKey) {
        const { ciphertext, iv } = await encryptText(convKey, text);
        socketRef.current?.emit("message:edit", {
          messageId: targetId,
          isEncrypted: true,
          ciphertext,
          iv,
        });
      } else {
        socketRef.current?.emit("message:edit", {
          messageId: targetId,
          isEncrypted: false,
          plaintext: text,
        });
      }
      showToast("Message edited");
      return;
    }

    // Optimistic instant send (0ms perceived lag)
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const replyId = replyTarget?._id || null;
    const optimisticMsg = {
      _id: tempId,
      _isTemp: true,
      conversationId: currentChat._id,
      senderId: { _id: user.id, name: user.name },
      text,
      replyTo: replyId,
      reactions: [],
      createdAt: new Date().toISOString(),
      isEncrypted: devConfig.enableE2EE,
    };

    setDraft("");
    setReplyTarget(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "40px";
      textareaRef.current.style.overflowY = "hidden";
    }
    setMessages((prev) => {
      const next = [...prev, optimisticMsg];
      msgCacheRef.current[currentChat._id] = next;
      return next;
    });

    const onAck = (res) => {
      if (res?.message?._id) {
        setMessages((prev) => {
          const alreadyHasReal = prev.some((m) => m._id === res.message._id);
          const next = alreadyHasReal
            ? prev.filter((m) => m._id !== tempId)
            : prev.map((m) => (m._id === tempId ? { ...res.message, text } : m));
          msgCacheRef.current[currentChat._id] = next;
          return next;
        });
      }
    };

    if (devConfig.enableE2EE && convKey) {
      const { ciphertext, iv } = await encryptText(convKey, text);
      socketRef.current?.emit(
        "message:send",
        {
          conversationId: currentChat._id,
          isEncrypted: true,
          ciphertext,
          iv,
          replyTo: replyId,
        },
        onAck
      );
    } else {
      socketRef.current?.emit(
        "message:send",
        {
          conversationId: currentChat._id,
          isEncrypted: false,
          plaintext: text,
          replyTo: replyId,
        },
        onAck
      );
    }
  }

  function handleComposerKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendOrEdit(e);
    }
  }

  async function handleFileAttach(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeChat) return;
    const currentChat = activeChat;
    const kindGuess = file.type?.startsWith("image/")
      ? "image"
      : file.type?.startsWith("video/")
      ? "video"
      : "file";
    setUploadingMedia(true);
    setUploadProgress({ name: file.name, kind: kindGuess, percent: 5 });
    try {
      const { url, kind, name } = await uploadToCloudinary(file, {
        folder: "chatfree/media",
        onProgress: (percent) =>
          setUploadProgress({ name: file.name, kind: kindGuess, percent }),
      });
      const safeName = String(name || "file").replace(/[\|\]]/g, "_");
      const text = `[MEDIA:${kind}|${url}|${safeName}]`;
      const convKey = aesKeyRef.current || (await getConversationKey(currentChat));

      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const optimisticMsg = {
        _id: tempId,
        _isTemp: true,
        conversationId: currentChat._id,
        senderId: { _id: user.id, name: user.name },
        text,
        reactions: [],
        createdAt: new Date().toISOString(),
        isEncrypted: devConfig.enableE2EE,
      };
      setMessages((prev) => {
        const next = [...prev, optimisticMsg];
        msgCacheRef.current[currentChat._id] = next;
        return next;
      });

      const onAck = (res) => {
        if (res?.message?._id) {
          setMessages((prev) => {
            const already = prev.some((m) => m._id === res.message._id);
            const next = already
              ? prev.filter((m) => m._id !== tempId)
              : prev.map((m) => (m._id === tempId ? { ...res.message, text } : m));
            msgCacheRef.current[currentChat._id] = next;
            return next;
          });
        }
      };

      if (devConfig.enableE2EE && convKey) {
        const { ciphertext, iv } = await encryptText(convKey, text);
        socketRef.current?.emit("message:send", { conversationId: currentChat._id, isEncrypted: true, ciphertext, iv }, onAck);
      } else {
        socketRef.current?.emit("message:send", { conversationId: currentChat._id, isEncrypted: false, plaintext: text }, onAck);
      }
      showToast("Sent");
    } catch (err) {
      showToast(err.message || "Upload failed");
    } finally {
      setUploadingMedia(false);
      setTimeout(() => setUploadProgress(null), 400);
    }
  }

  function insertEmoji(emoji) {
    setDraft((prev) => prev + emoji);
    setTimeout(() => {
      textareaRef.current?.focus();
      autoResizeComposer(textareaRef.current);
    }, 0);
  }

  // ==================== REAL-TIME WEBRTC VOICE / VIDEO CALLS ====================
  async function acquireLocalMedia(type) {
    if (localStreamRef.current) return localStreamRef.current;
    if (!navigator.mediaDevices?.getUserMedia) return null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: type === "Video"
          ? { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } }
          : false,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch {
      if (type === "Video") {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          setCallCameraOff(true);
          showToast("Camera unavailable — joined with audio");
          return audioOnly;
        } catch {
          showToast("Microphone permission denied");
          return null;
        }
      }
      showToast("Microphone permission denied");
      return null;
    }
  }

  function closeSinglePeer(remoteUserId) {
    if (!remoteUserId) return;
    const pc = peersRef.current[remoteUserId];
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      delete peersRef.current[remoteUserId];
    }
    delete pendingIceRef.current[remoteUserId];
    setRemoteStreams((prev) => {
      if (!prev[remoteUserId]) return prev;
      const copy = { ...prev };
      delete copy[remoteUserId];
      return copy;
    });
  }

  function cleanupCallMedia(saveToHistory = false) {
    const current = callStateRef.current;
    if (saveToHistory && current) {
      const entry = {
        id: `call-${Date.now()}`,
        type: current.type,
        participants: current.participants,
        names: current.participants.map((p) => p.name).join(", "),
        startedAt: current.startedAt,
        durationSec: callSeconds,
      };
      setCallHistory((prev) => [entry, ...prev].slice(0, 50));
    }
    Object.keys(peersRef.current).forEach(closeSinglePeer);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStreams({});
    setCallState(null);
    callStateRef.current = null;
    setCallMuted(false);
    setCallCameraOff(false);
    setShowAddCallMember(false);
  }

  function getOrCreatePeer(callId, remoteUserId) {
    if (peersRef.current[remoteUserId]) return peersRef.current[remoteUserId];
    const pc = new RTCPeerConnection(RTC_CONFIG);
    peersRef.current[remoteUserId] = pc;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        socketRef.current?.emit("call:signal", {
          callId,
          toUserId: remoteUserId,
          data: { type: "candidate", candidate: ev.candidate },
        });
      }
    };

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [remoteUserId]: stream }));
        setCallState((prev) => (prev ? { ...prev, status: "connected" } : prev));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setCallState((prev) => (prev ? { ...prev, status: "connected" } : prev));
      }
    };

    return pc;
  }

  async function initiatePeerOffer(callId, remoteUserId) {
    try {
      const pc = getOrCreatePeer(callId, remoteUserId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socketRef.current?.emit("call:signal", {
        callId,
        toUserId: remoteUserId,
        data: { type: "offer", sdp: pc.localDescription },
      });
    } catch {
      // ignore transient offer error
    }
  }

  async function handleIncomingSignal(callId, fromUserId, data) {
    try {
      const pc = getOrCreatePeer(callId, fromUserId);
      if (data.type === "offer") {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        const queued = pendingIceRef.current[fromUserId] || [];
        for (const c of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        delete pendingIceRef.current[fromUserId];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socketRef.current?.emit("call:signal", {
          callId,
          toUserId: fromUserId,
          data: { type: "answer", sdp: pc.localDescription },
        });
        setCallState((prev) => (prev ? { ...prev, status: "connected" } : prev));
      } else if (data.type === "answer") {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        const queued = pendingIceRef.current[fromUserId] || [];
        for (const c of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        delete pendingIceRef.current[fromUserId];
        setCallState((prev) => (prev ? { ...prev, status: "connected" } : prev));
      } else if (data.type === "candidate" && data.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
        } else {
          pendingIceRef.current[fromUserId] = [
            ...(pendingIceRef.current[fromUserId] || []),
            data.candidate,
          ];
        }
      }
    } catch {
      // ignore transient signaling error
    }
  }

  async function sendCallInviteMessage(targetChat, callId, type) {
    if (!targetChat?._id || !userRef.current) return;
    const text = `[CALL_INVITE:${callId}:${type}:${userRef.current.name || "User"}]`;
    const convKey = await getConversationKey(targetChat).catch(() => null);
    if (devConfig.enableE2EE && convKey) {
      const { ciphertext, iv } = await encryptText(convKey, text);
      socketRef.current?.emit("message:send", {
        conversationId: targetChat._id,
        isEncrypted: true,
        ciphertext,
        iv,
      });
    } else {
      socketRef.current?.emit("message:send", {
        conversationId: targetChat._id,
        isEncrypted: false,
        plaintext: text,
      });
    }
  }

  async function startCall(type, initialPerson, chatForMessage = null) {
    const peerId = initialPerson.id || initialPerson._id || "peer";
    const callId = `call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const participant = {
      id: peerId,
      name: initialPerson.name || "Contact",
      color: initialPerson.avatarColor || initialPerson.color || "#00a884",
      avatarUrl: initialPerson.avatarUrl || "",
    };
    const targetChat =
      chatForMessage ||
      (activeChat && getPeer(activeChat)?._id === peerId ? activeChat : null) ||
      chats.find((c) => !c.isGroup && getPeer(c)?._id === peerId) ||
      null;

    setCallMuted(false);
    setCallCameraOff(false);
    setShowAddCallMember(false);
    setCallSeconds(0);

    const nextCall = {
      callId,
      type,
      status: "calling",
      conversationId: targetChat?._id || null,
      startedAt: new Date().toISOString(),
      participants: [participant],
    };
    setCallState(nextCall);
    callStateRef.current = nextCall;

    // Emit call:invite immediately so callee rings instantly while local camera/mic warms up
    socketRef.current?.emit("call:invite", {
      callId,
      conversationId: targetChat?._id || null,
      type,
      targetUserIds: [peerId],
      fromUser: {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl || "",
        avatarColor: user.avatarColor || "#00a884",
      },
    });

    await acquireLocalMedia(type);

    if (targetChat) {
      sendCallInviteMessage(targetChat, callId, type);
    }
  }

  async function acceptIncomingCall(callObj = incomingCall) {
    if (!callObj) return;
    cancelCallNotification(callObj.callId);
    setIncomingCall(null);
    setCallMuted(false);
    setCallCameraOff(false);
    setShowAddCallMember(false);
    setCallSeconds(0);

    const participant = {
      id: callObj.fromUser.id,
      name: callObj.fromUser.name || "Contact",
      color: callObj.fromUser.avatarColor || "#00a884",
      avatarUrl: callObj.fromUser.avatarUrl || "",
    };
    const nextCall = {
      callId: callObj.callId,
      type: callObj.type,
      status: "connecting",
      conversationId: callObj.conversationId || null,
      startedAt: new Date().toISOString(),
      participants: [participant],
    };
    setCallState(nextCall);
    callStateRef.current = nextCall;

    await acquireLocalMedia(callObj.type);

    socketRef.current?.emit("call:accept", {
      callId: callObj.callId,
      toUserId: callObj.fromUser.id,
      type: callObj.type,
      conversationId: callObj.conversationId || null,
      fromUser: {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl || "",
        avatarColor: user.avatarColor || "#00a884",
      },
    });
  }

  function declineIncomingCall() {
    if (incomingCall) {
      cancelCallNotification(incomingCall.callId);
      socketRef.current?.emit("call:decline", {
        callId: incomingCall.callId,
        toUserId: incomingCall.fromUser.id,
      });
    }
    setIncomingCall(null);
  }

  async function joinCallFromMessage(invite, msg) {
    const senderId = msg.senderId?._id || msg.senderId;
    const peer = getPeer(activeChat);
    const targetUserId = senderId !== user.id ? senderId : peer?._id;
    if (!targetUserId) return;

    if (incomingCall && incomingCall.callId === invite.callId) {
      await acceptIncomingCall(incomingCall);
      return;
    }

    setCallMuted(false);
    setCallCameraOff(false);
    setShowAddCallMember(false);
    setCallSeconds(0);

    const participant = {
      id: targetUserId,
      name: getChatTitle(activeChat) || invite.callerName,
      color: peer?.avatarColor || "#00a884",
      avatarUrl: peer?.avatarUrl || "",
    };
    const nextCall = {
      callId: invite.callId,
      type: invite.type,
      status: "connecting",
      conversationId: activeChat?._id || null,
      startedAt: new Date().toISOString(),
      participants: [participant],
    };
    setCallState(nextCall);
    callStateRef.current = nextCall;

    await acquireLocalMedia(invite.type);

    socketRef.current?.emit("call:accept", {
      callId: invite.callId,
      toUserId: targetUserId,
      type: invite.type,
      conversationId: activeChat?._id || null,
      fromUser: {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl || "",
        avatarColor: user.avatarColor || "#00a884",
      },
    });
  }

  function toggleCallMute() {
    setCallMuted((prev) => {
      const next = !prev;
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !next;
        });
      }
      return next;
    });
  }

  function toggleCallCamera() {
    setCallCameraOff((prev) => {
      const next = !prev;
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = !next;
        });
      }
      return next;
    });
  }

  function addPersonToCall(person) {
    if (!callState) return;
    const pid = person.id || person._id;
    if (callState.participants.some((p) => p.id === pid)) {
      setShowAddCallMember(false);
      return;
    }
    setCallState((prev) => ({
      ...prev,
      participants: [
        ...prev.participants,
        {
          id: pid,
          name: person.name,
          color: person.avatarColor || "#00a884",
          avatarUrl: person.avatarUrl || "",
        },
      ],
    }));
    socketRef.current?.emit("call:invite", {
      callId: callState.callId,
      conversationId: callState.conversationId,
      type: callState.type,
      targetUserIds: [pid],
      fromUser: {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl || "",
        avatarColor: user.avatarColor || "#00a884",
      },
    });
    const personChat = chats.find((c) => !c.isGroup && getPeer(c)?._id === pid);
    if (personChat) {
      sendCallInviteMessage(personChat, callState.callId, callState.type);
    }
    setShowAddCallMember(false);
    showToast(`Invited ${person.name} to ${callState.type.toLowerCase()} call`);
  }

  function endActiveCall() {
    if (callState) {
      socketRef.current?.emit("call:end", {
        callId: callState.callId,
        targetUserIds: callState.participants.map((p) => p.id),
      });
    }
    cleanupCallMedia(true);
  }

  // Double-tap / double-click to react & Long-press / right-click for action sheet
  function handleReact(messageId, emoji) {
    socketRef.current?.emit("message:react", { messageId, emoji });
    setQuickBarMsgId(null);
  }

  function handleBubblePointerDown(msg) {
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setActionMsg(msg);
    }, 450);
  }

  function handleBubblePointerUp(msg) {
    clearTimeout(longPressTimerRef.current);
    const now = Date.now();
    if (lastTapRef.current.id === msg._id && now - lastTapRef.current.time < 300) {
      lastTapRef.current = { id: null, time: 0 };
      handleReact(msg._id, doubleTapEmoji || "❤️");
      setQuickBarMsgId(msg._id);
    } else {
      lastTapRef.current = { id: msg._id, time: now };
    }
  }

  function handleBubblePointerCancel() {
    clearTimeout(longPressTimerRef.current);
  }

  function handleCopyMessage(msg) {
    navigator.clipboard?.writeText(msg.text || "");
    setActionMsg(null);
    showToast("Copied to clipboard");
  }

  function handleToggleFavoriteMsg(msg) {
    const exists = favMessageIds.includes(msg._id);
    setFavMessageIds((prev) =>
      exists ? prev.filter((id) => id !== msg._id) : [msg._id, ...prev]
    );
    setFavMessagesMap((prev) => {
      const next = { ...prev };
      if (exists) {
        delete next[msg._id];
      } else {
        const senderId = String(msg.sender?._id || msg.sender || "");
        const senderName =
          senderId === String(user?.id)
            ? "You"
            : msg.sender?.name || getChatTitle(activeChat) || "Contact";
        next[msg._id] = {
          _id: msg._id,
          text: msg.text || "",
          conversationId: msg.conversationId || activeChat?._id || "",
          chatTitle: activeChat ? getChatTitle(activeChat) : senderName,
          senderName,
          createdAt: msg.createdAt || new Date().toISOString(),
        };
      }
      return next;
    });
    showToast(exists ? "Removed from Starred" : "Added to Starred");
    setActionMsg(null);
  }

  function handleUseStarredMessage(sm) {
    if (!sm?.text) return;
    if (!activeChat && sm.conversationId) {
      const targetChat = chats.find((c) => c._id === sm.conversationId);
      if (targetChat) {
        setTab(targetChat.isPrivate ? "private" : "chats");
        openChat(targetChat, Boolean(targetChat.isPrivate));
      }
    }
    setDraft((prev) => (prev ? `${prev} ${sm.text}` : sm.text));
    setShowFavorites(false);
    setShowGlobalStarred(false);
    setShowSettings(false);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        autoResizeComposer(textareaRef.current);
      }
    }, 100);
  }

  async function handleQuickSendStarredMessage(sm) {
    if (!sm?.text || !activeChat?._id) {
      handleUseStarredMessage(sm);
      return;
    }
    setShowFavorites(false);
    const text = sm.text;
    const convKey = await getConversationKey(activeChat);
    if (devConfig.enableE2EE && convKey) {
      const { ciphertext, iv } = await encryptText(convKey, text);
      socketRef.current?.emit("message:send", {
        conversationId: activeChat._id,
        isEncrypted: true,
        ciphertext,
        iv,
      });
    } else {
      socketRef.current?.emit("message:send", {
        conversationId: activeChat._id,
        isEncrypted: false,
        text,
      });
    }
  }

  async function handleForwardToChat(targetChat) {
    if (!forwardMsg) return;
    const text = forwardMsg.text || "";
    const convKey = await getConversationKey(targetChat);
    if (devConfig.enableE2EE && convKey) {
      const { ciphertext, iv } = await encryptText(convKey, text);
      socketRef.current?.emit("message:send", {
        conversationId: targetChat._id,
        isEncrypted: true,
        ciphertext,
        iv,
        forwarded: true,
      });
    } else {
      socketRef.current?.emit("message:send", {
        conversationId: targetChat._id,
        isEncrypted: false,
        plaintext: text,
        forwarded: true,
      });
    }
    setForwardMsg(null);
    showToast(`Forwarded to ${getChatTitle(targetChat)}`);
  }

  function handleDeleteMessage(msg) {
    setMessages((prev) => {
      const next = prev.filter((m) => m._id !== msg._id);
      if (activeChatRef.current?._id) msgCacheRef.current[activeChatRef.current._id] = next;
      return next;
    });
    socketRef.current?.emit("message:delete", { messageId: msg._id });
    setActionMsg(null);
    showToast("Message deleted");
  }

  // Settings & Profile
  function openSettings() {
    setSetName(user?.name || "");
    setSetAbout(user?.about || "Available on ChatFree");
    setShowChangePinForm(false);
    setCurrentPinInput("");
    setNewPinInput("");
    setConfirmPinInput("");
    setPinChangeError("");
    setShowSettings(true);
  }

  function handleUpdatePrivatePin() {
    setPinChangeError("");
    if (currentPinInput !== vaultPin) {
      setPinChangeError("Current password is incorrect.");
      return;
    }
    if (!/^\d{4}$/.test(newPinInput)) {
      setPinChangeError("New password must be exactly 4 digits.");
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinChangeError("New passwords do not match.");
      return;
    }
    setVaultPin(newPinInput);
    localStorage.setItem("cf_vault_pin", newPinInput);
    setShowChangePinForm(false);
    setCurrentPinInput("");
    setNewPinInput("");
    setConfirmPinInput("");
    setPinChangeError("");
    showToast("Private password updated");
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      try { localStorage.setItem("cf_user_dob", userDob || ""); } catch {}
      const { user: updated } = await apiRequest("/api/auth/profile", {
        method: "PUT",
        token,
        body: { name: setName.trim(), about: setAbout.trim(), dob: userDob || "" },
      });
      setUser({ ...updated, dob: updated?.dob || userDob || "" });
      setShowSettings(false);
      showToast("Settings saved");
    } catch (err) {
      showToast(err.message || "Could not save settings");
    }
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarUploadProgress(5);
    try {
      const { url } = await uploadToCloudinary(file, {
        folder: "chatfree/avatars",
        onProgress: (pct) => setAvatarUploadProgress(pct),
      });
      const { user: updated } = await apiRequest("/api/auth/profile", {
        method: "PUT",
        token,
        body: { avatarUrl: url },
      });
      setUser(updated);
      showToast("Profile photo updated");
    } catch (err) {
      showToast(err.message || "Could not upload photo");
    } finally {
      setTimeout(() => setAvatarUploadProgress(null), 400);
    }
  }

  async function handleRemovePhoto() {
    const { user: updated } = await apiRequest("/api/auth/profile", {
      method: "PUT",
      token,
      body: { avatarUrl: "" },
    });
    setUser(updated);
    showToast("Profile photo removed");
  }

  function handleSelectTab(nextTab) {
    if (nextTab === "private" && !vaultUnlocked) {
      setPinInput("");
      setShowPinModal(true);
      return;
    }
    setTab(nextTab);
  }

  function handlePinSubmit(e) {
    e.preventDefault();
    if (pinInput === vaultPin) {
      const pending = pendingPrivateChatRef.current;
      pendingPrivateChatRef.current = null;
      setVaultUnlocked(true);
      setShowPinModal(false);
      setTab("private");
      showToast("Private chats unlocked");
      if (pending) {
        openChat(pending, true);
      }
    } else {
      showToast("Incorrect PIN (default: 1234)");
    }
  }

  async function handleLogout() {
    await firebaseSignOut().catch(() => {});
    localStorage.removeItem("cf_token");
    localStorage.removeItem("cf_user_cache_v1");
    localStorage.removeItem("cf_chats_cache_v1");
    localStorage.removeItem("cf_contacts_cache_v1");
    localStorage.removeItem("cf_msgs_cache_v1");
    msgCacheRef.current = {};
    disconnectSocket();
    setToken("");
    setUser(null);
    setActiveChat(null);
    setConfirmationResult(null);
    setIsExistingPhoneUser(false);
    setShowSettings(false);
    setVaultUnlocked(false);
  }

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.originalName?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q)
    );
  }, [contacts, searchQuery]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats
      .filter((c) => (tab === "private" ? c.isPrivate : !c.isPrivate))
      .filter((c) => !q || getChatTitle(c).toLowerCase().includes(q));
  }, [chats, tab, searchQuery, user?.id, contacts]);

  const callablePeople = useMemo(() => {
    const map = new Map();
    contacts.forEach((c) => map.set(c.id, c));
    chats.forEach((ch) => {
      const p = getPeer(ch);
      if (p?._id && !map.has(p._id)) {
        map.set(p._id, {
          id: p._id,
          name: getChatTitle(ch),
          avatarUrl: p.avatarUrl || "",
          avatarColor: p.avatarColor || "#00a884",
        });
      }
    });
    return Array.from(map.values());
  }, [contacts, chats, user?.id]);

  const starredMessages = useMemo(
    () => messages.filter((m) => favMessageIds.includes(m._id)),
    [messages, favMessageIds]
  );

  const allStarredMessages = useMemo(() => {
    const byId = new Map();
    messages.forEach((m) => {
      if (favMessageIds.includes(m._id)) {
        byId.set(m._id, {
          ...m,
          conversationId: m.conversationId || activeChat?._id || "",
          chatTitle: activeChat ? getChatTitle(activeChat) : "",
          senderName:
            String(m.sender?._id || m.sender || "") === String(user?.id)
              ? "You"
              : m.sender?.name || (activeChat ? getChatTitle(activeChat) : "Contact"),
        });
      }
    });
    favMessageIds.forEach((id) => {
      if (!byId.has(id) && favMessagesMap[id]) {
        byId.set(id, favMessagesMap[id]);
      }
    });
    return favMessageIds.map((id) => byId.get(id)).filter(Boolean);
  }, [messages, favMessageIds, favMessagesMap, activeChat, user?.id]);

  // ===================== 4-SECOND OPENING SPLASH ANIMATION =====================
  if (showSplash) {
    return (
      <div
        className={`fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center p-6 transition-opacity duration-500 ${
          splashFading ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="cf-splash-logo flex flex-col items-center gap-6 max-w-md w-full">
          <img
            src={activeAppIcon.banner}
            alt={ENV_DEV_CONFIG.APP_NAME}
            className="w-72 sm:w-96 max-w-[85vw] h-auto object-contain select-none"
          />
          <div className="w-44 h-1 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full cf-splash-bar"
              style={{ backgroundColor: activeAppIcon.barColor }}
            />
          </div>
        </div>
      </div>
    );
  }

  // ===================== AUTH SCREEN =====================
  if (!token || !user) {
    return (
      <section className="h-[100dvh] w-full bg-cf-bgLight dark:bg-cf-bgDark flex items-center justify-center p-4 overflow-y-auto safe-top safe-bottom text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-sm bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src={activeAppIcon.src}
                alt={ENV_DEV_CONFIG.APP_NAME}
                className="w-10 h-10 rounded-xl object-cover shadow-sm shrink-0"
              />
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {ENV_DEV_CONFIG.APP_NAME}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-cf-hoverDark text-slate-500 dark:text-slate-300 transition"
              title="Theme"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {authError && (
            <div className="text-xs text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2.5 leading-relaxed">
              {authError}
            </div>
          )}

          {showQrLogin ? (
            <div className="space-y-4 text-center">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Open ChatFree on your phone → Settings → Devices &amp; Sessions → Link a Device
              </div>
              {loginPairStatus === "loading" ? (
                <div className="py-12 text-xs text-slate-400">Generating pairing code…</div>
              ) : loginPairStatus === "error" ? (
                <div className="py-8 space-y-3">
                  <div className="text-xs text-rose-500">Could not connect to pairing server</div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowQrLogin(false);
                      setTimeout(() => setShowQrLogin(true), 50);
                    }}
                    className="px-4 py-2 rounded-xl bg-cf-accent text-white text-xs font-semibold"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-3">
                  <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm relative">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(`chatfree://link?code=${loginPairCode}`)}`}
                      alt="Login QR Code"
                      className="w-44 h-44 object-contain rounded-lg"
                    />
                    <img
                      src={activeAppIcon.src}
                      alt="ChatFree"
                      className="w-9 h-9 rounded-xl object-cover border-2 border-white shadow-md absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#141a22] font-mono text-base font-bold tracking-widest text-cf-accent">
                      {loginPairCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(loginPairCode);
                        showToast("Code copied");
                      }}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-[#141a22] hover:opacity-80"
                      title="Copy code"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={requestNewPairCode}
                    className="text-xs text-cf-accent hover:underline font-medium"
                  >
                    Generate new code
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowQrLogin(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-[#141a22] text-xs font-semibold hover:opacity-80 transition"
              >
                Back to Google / Phone Login
              </button>
            </div>
          ) : (
          <>
          <button
            type="button"
            onClick={() => setShowQrLogin(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent font-semibold text-xs transition flex items-center justify-center gap-2"
          >
            <QrCode className="w-4 h-4" />
            <span>Log in with QR / Code (Web &amp; TV)</span>
          </button>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={authLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-sm hover:opacity-90 disabled:opacity-50 transition flex items-center justify-center gap-2.5"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>{authLoading ? "Please wait..." : "Continue with Google"}</span>
          </button>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            <span>OR</span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={confirmationResult ? handleVerifyOtp : handleSendOtp} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Phone number
              </label>
              <input
                type="tel"
                required
                value={phone}
                disabled={Boolean(confirmationResult)}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 12345"
                className="w-full bg-slate-100 dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-base sm:text-sm outline-none focus:border-cf-accent disabled:opacity-60"
              />
            </div>

            {confirmationResult && (
              <div className="space-y-3">
                {!isExistingPhoneUser && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Your name"
                      className="w-full bg-slate-100 dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-base sm:text-sm outline-none focus:border-cf-accent"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Verification code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full bg-slate-100 dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-base sm:text-sm font-mono tracking-widest outline-none focus:border-cf-accent"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <button type="button" onClick={handleChangePhone} className="hover:text-slate-900 dark:hover:text-white transition">
                    Change number
                  </button>
                  <button
                    type="button"
                    disabled={resendTimer > 0 || authLoading}
                    onClick={handleSendOtp}
                    className="text-cf-accent hover:underline disabled:opacity-50"
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend code"}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white font-semibold text-sm transition disabled:opacity-60"
            >
              {authLoading
                ? "Please wait..."
                : confirmationResult
                ? "Verify & Sign In"
                : "Continue with Phone"}
            </button>
            <div id="recaptcha-container" />
          </form>
          </>
          )}
        </div>
      </section>
    );
  }

  // ===================== MAIN APP (Automatic Desktop & Mobile UI) =====================
  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-cf-panelLight dark:bg-cf-panelDark text-slate-900 dark:text-slate-100 select-none">
      {/* SIDEBAR */}
      <aside
        className={`${
          activeChat ? "hidden md:flex" : "flex"
        } w-full md:w-[340px] lg:w-[380px] shrink-0 border-r border-slate-200 dark:border-slate-800 flex-col bg-cf-panelLight dark:bg-cf-panelDark min-h-0`}
      >
        {/* Sidebar Header */}
        <header className="h-14 px-3.5 bg-cf-headerLight dark:bg-cf-headerDark flex items-center justify-between gap-2 shrink-0 safe-top">
          <button onClick={openSettings} className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition text-left">
            <Avatar src={user.avatarUrl} name={user.name} color={user.avatarColor} sizeClass="w-9 h-9 text-sm" />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user.name}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.about || "Available on ChatFree"}
              </div>
            </div>
          </button>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => {
                setGroupNameInput("");
                setGroupSelectedIds([]);
                setGroupUserSearch("");
                setShowCreateGroup(true);
                loadAllGroupUsers();
              }}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition"
              title="Create Group"
            >
              <Users className="w-[18px] h-[18px]" />
            </button>
            <button
              onClick={openSettings}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition"
              title="Settings"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 rounded-full hover:bg-rose-500/15 text-slate-600 dark:text-slate-300 hover:text-rose-500 transition"
              title="Log out"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Search + Tabs */}
        <div className="p-2.5 space-y-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 bg-cf-headerLight dark:bg-cf-headerDark rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              type="text"
              placeholder="Search"
              className="w-full bg-transparent text-base sm:text-sm outline-none placeholder:text-slate-400"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="p-1 text-slate-400 hover:text-slate-200">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1 text-xs">
            {["chats", "contacts", "calls", "private"].map((t) => (
              <button
                key={t}
                onClick={() => handleSelectTab(t)}
                className={`py-1.5 rounded-lg font-medium capitalize transition ${
                  tab === t
                    ? "bg-cf-accent/20 text-cf-accentDark dark:text-cf-accent"
                    : "bg-slate-100 dark:bg-cf-headerDark text-slate-600 dark:text-slate-300"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Private Vault Bar */}
        {tab === "private" && vaultUnlocked && (
          <div className="px-3.5 py-2 bg-cf-headerLight dark:bg-cf-headerDark border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs shrink-0">
            <span className="font-medium text-cf-accent flex items-center gap-1.5">
              <LockOpen className="w-3.5 h-3.5" /> Private chats
            </span>
            <button
              onClick={() => {
                setVaultUnlocked(false);
                setTab("chats");
                if (activeChat?.isPrivate) setActiveChat(null);
              }}
              className="px-2.5 py-1 rounded-md bg-slate-200 dark:bg-cf-hoverDark text-xs font-medium hover:opacity-80"
            >
              Lock
            </button>
          </div>
        )}

        {/* Manual Add Contact Form (Contacts tab only) */}
        {/* Own Birthday Celebration Banner (when today is user's DOB) */}
        {isBirthdayToday(user?.dob || userDob) && (
          <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-gradient-to-r from-cf-accent/20 via-amber-500/15 to-rose-500/15 border border-cf-accent/25 flex items-center gap-2.5 shrink-0">
            <span className="text-2xl">🎂</span>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                Happy Birthday, {user?.name}!
              </div>
              <button
                type="button"
                onClick={() => setBdayBroadcastOpen(true)}
                className="text-[11px] font-semibold text-cf-accent hover:underline"
              >
                Share birthday note to chats →
              </button>
            </div>
          </div>
        )}

        {tab === "contacts" && (
          <div className="p-3 border-b border-slate-200/70 dark:border-white/5 space-y-2.5 shrink-0">
            {/* Quick Action Pills */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setShowAddContactDrawer((v) => !v)}
                className={`py-2 px-2 rounded-2xl text-xs font-semibold flex flex-col items-center gap-1 border transition ${
                  showAddContactDrawer
                    ? "bg-cf-accent text-white border-cf-accent"
                    : "bg-white dark:bg-[#0d1116] border-black/5 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#141a22]"
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>Add</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileShareTab("scan");
                  setShowProfileShare(true);
                }}
                className="py-2 px-2 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#141a22] text-xs font-semibold flex flex-col items-center gap-1 transition"
              >
                <QrCode className="w-4 h-4 text-cf-accent" />
                <span>Scan QR</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileShareTab("share");
                  setShowProfileShare(true);
                }}
                className="py-2 px-2 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#141a22] text-xs font-semibold flex flex-col items-center gap-1 transition"
              >
                <Share2 className="w-4 h-4 text-cf-accent" />
                <span>My Card</span>
              </button>
            </div>

            {showAddContactDrawer && (
              <form
                onSubmit={handleAddContact}
                className="p-3 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 space-y-2"
              >
                <input
                  value={addIdentifier}
                  onChange={(e) => setAddIdentifier(e.target.value)}
                  placeholder="Email, phone (+91...), or name"
                  required
                  className="w-full bg-slate-100 dark:bg-[#141a22] rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                />
                <div className="flex gap-1.5">
                  <input
                    value={addNickname}
                    onChange={(e) => setAddNickname(e.target.value)}
                    placeholder="Nickname (optional)"
                    className="flex-1 min-w-0 bg-slate-100 dark:bg-[#141a22] rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                  />
                  <button
                    type="submit"
                    disabled={addLoading}
                    className="px-4 py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 disabled:opacity-50"
                  >
                    {addLoading ? "..." : "Add"}
                  </button>
                </div>
                {addError && <div className="text-[11px] text-rose-500">{addError}</div>}
              </form>
            )}
          </div>
        )}

        {/* Sidebar List */}
        <div className="flex-1 min-h-0 overflow-y-auto thin-scroll divide-y divide-slate-100 dark:divide-slate-800/70">
          {tab === "contacts" ? (
            filteredContacts.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-cf-accent/15 text-cf-accent flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
                <div className="text-xs text-slate-400">No contacts yet</div>
                <button
                  type="button"
                  onClick={() => setShowAddContactDrawer(true)}
                  className="px-4 py-2 rounded-xl bg-cf-accent text-white text-xs font-semibold"
                >
                  Add Contact
                </button>
              </div>
            ) : (
              <div className="p-3 space-y-3">
                {Object.entries(
                  [...filteredContacts]
                    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
                    .reduce((acc, c) => {
                      const letter = (String(c.name || "#").trim().charAt(0).toUpperCase() || "#").replace(/[^A-Z]/, "#");
                      if (!acc[letter]) acc[letter] = [];
                      acc[letter].push(c);
                      return acc;
                    }, {})
                ).map(([letter, group]) => (
                  <div key={letter} className="space-y-1.5">
                    <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {letter}
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                      {group.map((c) => {
                        const cDob = c.dob || contactDobs[c.id] || "";
                        const isBday = isBirthdayToday(cDob);
                        return (
                          <div
                            key={c.id}
                            className="px-3 py-2.5 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-[#141a22] transition"
                          >
                            <div
                              onClick={() => startChat(c.id, false)}
                              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                            >
                              <Avatar src={c.avatarUrl} name={c.name} color={c.avatarColor} sizeClass="w-10 h-10 text-sm" />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate flex items-center gap-1.5">
                                  <span className="truncate">{c.name}</span>
                                  {isBday && <span title="Birthday today!">🎂</span>}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {c.phone || c.email}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startChat(c.id, false)}
                                title="Message"
                                className="p-2 rounded-xl bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent transition"
                              >
                                <MessageSquare className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startChat(c.id, true)}
                                title="Private chat"
                                className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:opacity-80 text-slate-600 dark:text-slate-300 transition"
                              >
                                <Lock className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setContactDeleteTarget(c);
                                }}
                                title="Delete contact & chat"
                                className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : tab === "calls" ? (
            callHistory.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No call history yet. Start a voice or video call from any chat.
              </div>
            ) : (
              <div>
                <div className="px-3.5 py-2 bg-slate-50/70 dark:bg-cf-headerDark/50 flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800">
                  <span className="font-medium text-slate-500 dark:text-slate-400">
                    Recent calls ({callHistory.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowClearCallsConfirm(true)}
                    className="px-2.5 py-1 rounded-lg text-rose-500 hover:bg-rose-500/10 font-semibold transition flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear all</span>
                  </button>
                </div>
                {callHistory.map((call) => {
                  const first = call.participants?.[0] || { name: call.names, color: "#00a884" };
                  const isSwiped = swipedCallId === call.id;
                  return (
                    <div key={call.id} className="relative overflow-hidden border-b border-slate-100 dark:border-slate-800/70">
                      <div
                        onPointerDown={(e) => handleCallPointerDown(call, e)}
                        onPointerMove={(e) => handleCallPointerMove(call, e)}
                        onPointerUp={(e) => handleCallPointerUp(call, e)}
                        onPointerCancel={() => clearTimeout(callLongPressRef.current)}
                        onTouchStart={(e) => handleCallPointerDown(call, e)}
                        onTouchMove={(e) => handleCallPointerMove(call, e)}
                        onTouchEnd={(e) => handleCallPointerUp(call, e)}
                        onTouchCancel={() => clearTimeout(callLongPressRef.current)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setCallDeleteTarget(call);
                        }}
                        onClick={() => isSwiped && setSwipedCallId(null)}
                        className={`touch-pan-y px-3.5 py-3 flex items-center justify-between gap-2.5 bg-cf-panelLight dark:bg-cf-panelDark transition-transform duration-150 ${
                          isSwiped ? "-translate-x-20" : "translate-x-0"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar src={first.avatarUrl} name={first.name} color={first.color} sizeClass="w-10 h-10 text-sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{call.names}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <PhoneOutgoing className="w-3 h-3 text-cf-accent shrink-0" />
                              <span>{call.type}</span>
                              <span>·</span>
                              <span>{formatDuration(call.durationSec)}</span>
                              <span>·</span>
                              <span>{formatTime(call.startedAt)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startCall("Voice", first);
                            }}
                            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-cf-hoverDark text-cf-accent"
                            title="Voice Call"
                          >
                            <Phone className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startCall("Video", first);
                            }}
                            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-cf-hoverDark text-cf-accent"
                            title="Video Call"
                          >
                            <Video className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {isSwiped && (
                        <button
                          onClick={() => handleDeleteCallEntry(call)}
                          className="absolute inset-y-0 right-0 w-20 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex flex-col items-center justify-center gap-0.5"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredChats.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              {tab === "private"
                ? "No private chats yet."
                : "No chats yet. Add someone in Contacts to start messaging."}
            </div>
          ) : (
            filteredChats.map((chat) => {
              const peer = getPeer(chat);
              const title = getChatTitle(chat);
              const isSelected = activeChat?._id === chat._id;
              const isSwiped = swipedChatId === chat._id;
              return (
                <div key={chat._id} className="relative overflow-hidden">
                  <div
                    onPointerDown={(e) => handleChatPointerDown(chat, e)}
                    onPointerMove={(e) => handleChatPointerMove(chat, e)}
                    onPointerUp={(e) => handleChatPointerUp(chat, e)}
                    onPointerCancel={() => clearTimeout(chatLongPressRef.current)}
                    onTouchStart={(e) => handleChatPointerDown(chat, e)}
                    onTouchMove={(e) => handleChatPointerMove(chat, e)}
                    onTouchEnd={(e) => handleChatPointerUp(chat, e)}
                    onTouchCancel={() => clearTimeout(chatLongPressRef.current)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setChatDeleteTarget(chat);
                    }}
                    className={`touch-pan-y flex items-center transition-transform duration-150 ${
                      isSwiped ? "-translate-x-20" : "translate-x-0"
                    }`}
                  >
                    <button
                      onClick={() => (isSwiped ? setSwipedChatId(null) : openChat(chat))}
                      className={`w-full text-left px-3.5 py-3 flex items-center gap-3 shrink-0 transition ${
                        isSelected
                          ? "bg-slate-100 dark:bg-cf-hoverDark"
                          : "hover:bg-slate-50 dark:hover:bg-cf-headerDark/70"
                      }`}
                    >
                      <Avatar src={peer?.avatarUrl} name={title} color={peer?.avatarColor} sizeClass="w-10 h-10 text-sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium truncate">{title}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatTime(chat.updatedAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {isPendingGroupMember(chat)
                              ? "Group invite"
                              : chat.isGroup
                              ? `${chat.participants?.length || 1} members`
                              : peer?.isOnline
                              ? "Online"
                              : ""}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {mutedChatIds.includes(chat._id) && (
                              <BellOff className="w-3.5 h-3.5 text-slate-400" title="Muted" />
                            )}
                            {chat.isPrivate && <Lock className="w-3.5 h-3.5 text-cf-accent" />}
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>
                  {isSwiped && (
                    <button
                      onClick={() => handleDeleteChat(chat)}
                      className="absolute inset-y-0 right-0 w-20 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex flex-col items-center justify-center gap-0.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Mobile Bottom Navigation (automatic on mobile screens) */}
        <nav className="grid md:hidden grid-cols-5 border-t border-slate-200 dark:border-slate-800 bg-cf-headerLight dark:bg-cf-headerDark shrink-0 safe-bottom">
          <button
            onClick={() => handleSelectTab("chats")}
            className={`py-2 flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              tab === "chats" ? "text-cf-accent" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Chats</span>
          </button>
          <button
            onClick={() => handleSelectTab("contacts")}
            className={`py-2 flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              tab === "contacts" ? "text-cf-accent" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Contacts</span>
          </button>
          <button
            onClick={() => handleSelectTab("calls")}
            className={`py-2 flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              tab === "calls" ? "text-cf-accent" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Phone className="w-4 h-4" />
            <span>Calls</span>
          </button>
          <button
            onClick={() => handleSelectTab("private")}
            className={`py-2 flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              tab === "private" ? "text-cf-accent" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Private</span>
          </button>
          <button
            onClick={openSettings}
            className="py-2 flex flex-col items-center gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </nav>
      </aside>

      {/* CHAT PANE */}
      <section
        className={`${
          activeChat ? "flex" : "hidden md:flex"
        } flex-1 min-w-0 min-h-0 flex-col relative`}
      >
        {activeChat ? (
          <>
            {/* Chat Header */}
            <header className="h-14 px-2.5 sm:px-4 bg-cf-headerLight dark:bg-cf-headerDark border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 safe-top">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={() => setActiveChat(null)}
                  className="md:hidden p-2 -ml-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Avatar
                  src={getPeer(activeChat)?.avatarUrl}
                  name={getChatTitle(activeChat)}
                  color={getPeer(activeChat)?.avatarColor}
                  sizeClass="w-9 h-9 text-sm"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold truncate">{getChatTitle(activeChat)}</span>
                    {activeChat.isPrivate && (
                      <span className="px-1.5 py-0.5 rounded bg-cf-accent/15 text-cf-accent text-[10px] font-medium shrink-0">
                        Private
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {activeChat.isGroup
                      ? `${activeChat.participants?.length || 1} members${
                          activeChat.pendingMembers?.length
                            ? ` · ${activeChat.pendingMembers.length} invited`
                            : ""
                        }`
                      : getPeer(activeChat)?.isOnline
                      ? "Online"
                      : "Offline"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {devConfig.showEncryptionUI && devConfig.enableE2EE && (
                  <button
                    onClick={() => setShowSecurityModal(true)}
                    className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-cf-accent transition"
                    title="Encryption"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </button>
                )}
                {activeChat.isGroup && !isPendingGroupMember(activeChat) && (
                  <>
                    <button
                      onClick={() => {
                        setShowAddGroupMember((v) => {
                          if (!v) loadAllGroupUsers();
                          return !v;
                        });
                      }}
                      className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-cf-accent transition"
                      title="Invite member to group"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleExitGroup(activeChat)}
                      className="p-2 rounded-full hover:bg-rose-500/15 text-slate-600 dark:text-slate-300 hover:text-rose-500 transition"
                      title="Exit group"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => toggleMuteChat(activeChat._id, getChatTitle(activeChat))}
                  className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition ${
                    mutedChatIds.includes(activeChat._id)
                      ? "text-rose-400"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                  title={mutedChatIds.includes(activeChat._id) ? "Unmute notifications" : "Mute notifications"}
                >
                  {mutedChatIds.includes(activeChat._id) ? (
                    <BellOff className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={handleTogglePrivateChat}
                  className={`p-2 rounded-full transition-all duration-150 active:scale-90 ${
                    activeChat.isPrivate
                      ? "text-cf-accent bg-cf-accent/15 hover:bg-cf-accent/20"
                      : "text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                  title={activeChat.isPrivate ? "Private Chat ON (click to remove)" : "Move to Private Chat"}
                >
                  {activeChat.isPrivate ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() =>
                    startCall(
                      "Voice",
                      {
                        id: getPeer(activeChat)?._id,
                        name: getChatTitle(activeChat),
                        avatarUrl: getPeer(activeChat)?.avatarUrl,
                        avatarColor: getPeer(activeChat)?.avatarColor,
                      },
                      activeChat
                    )
                  }
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition"
                  title="Voice Call"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    startCall(
                      "Video",
                      {
                        id: getPeer(activeChat)?._id,
                        name: getChatTitle(activeChat),
                        avatarUrl: getPeer(activeChat)?.avatarUrl,
                        avatarColor: getPeer(activeChat)?.avatarColor,
                      },
                      activeChat
                    )
                  }
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition"
                  title="Video Call"
                >
                  <Video className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Peer Birthday Celebration Bar with Ready-Made Wishes, Emojis & Gifts */}
            {activeChat && !activeChat.isGroup && (() => {
              const peer = getPeer(activeChat);
              const peerDob = peer?.dob || contactDobs[peer?._id] || "";
              if (!isBirthdayToday(peerDob)) return null;
              return (
                <div className="px-3.5 py-2.5 bg-gradient-to-r from-cf-accent/15 via-amber-500/10 to-rose-500/15 border-b border-cf-accent/20 space-y-2 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <Cake className="w-4 h-4 text-cf-accent shrink-0" />
                      <span>It&apos;s {getChatTitle(activeChat)}&apos;s Birthday today! 🎉</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 thin-scroll">
                    {BIRTHDAY_GIFTS.map((g) => (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => sendBirthdayMessageToChat(activeChat, g.text)}
                        className="px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#0d1116] border border-black/5 dark:border-white/10 text-xs font-medium shrink-0 hover:scale-105 transition flex items-center gap-1"
                      >
                        <span>{g.emoji}</span>
                        <span>{g.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 thin-scroll">
                    {BIRTHDAY_WISHES.map((w, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendBirthdayMessageToChat(activeChat, w)}
                        className="px-3 py-1 rounded-xl bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-[11px] font-semibold shrink-0 transition"
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Messages */}
            <div
              onClick={() => {
                setShowEmoji(false);
                setShowFavorites(false);
                setQuickBarMsgId(null);
              }}
              style={chatWallpaperStyle}
              className="flex-1 min-h-0 overflow-y-auto thin-scroll px-3 py-3 sm:px-7 sm:py-4 space-y-2.5 chat-pattern" 
            >
              {messages.map((m) => {
                const senderObjId = String(m.senderId?._id || m.senderId || "");
                const mine = senderObjId === String(user.id);
                const isStarred = favMessageIds.includes(m._id);
                const replySrc = m.replyTo ? messages.find((x) => x._id === m.replyTo) : null;
                const groupSenderName = activeChat?.isGroup
                  ? mine
                    ? user?.name || "You"
                    : (() => {
                        const saved = contacts.find((ct) => String(ct.contactId?._id || ct.contactId) === senderObjId);
                        if (saved?.nickname) return saved.nickname;
                        if (m.senderId?.name) return m.senderId.name;
                        const part = (activeChat.participants || []).find((p) => String(p?._id || p) === senderObjId);
                        return part?.name || "Member";
                      })()
                  : null;
                const groupSenderColor = activeChat?.isGroup
                  ? mine
                    ? dark
                      ? "#5eead4"
                      : "#047857"
                    : getSenderColor(senderObjId)
                  : null;
                const callInvite = parseCallInvite(m.text);
                const isSeen =
                  m.status === "read" ||
                  (Array.isArray(m.readBy) &&
                    m.readBy.some((rid) => String(rid?._id || rid) !== String(user.id)));
                return (
                  <div key={m._id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                    {quickBarMsgId === m._id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mb-1 px-2 py-1 rounded-full bg-white dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 shadow-lg flex items-center gap-1.5 text-base"
                      >
                        {[...QUICK_REACTIONS, ...customEmojis.slice(0, 4)].map((em) => (
                          <button
                            key={em}
                            onClick={() => handleReact(m._id, em)}
                            className="hover:scale-125 transition px-0.5"
                          >
                            {em}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setEmojiTargetMsgId(m._id);
                            setCustomEmojiInput("");
                            setShowAddEmojiModal(true);
                          }}
                          className="w-6 h-6 rounded-full bg-slate-100 dark:bg-cf-hoverDark hover:bg-cf-accent/20 text-cf-accent flex items-center justify-center transition"
                          title="Add custom emoji"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <div
                      onPointerDown={() => handleBubblePointerDown(m)}
                      onPointerUp={() => handleBubblePointerUp(m)}
                      onPointerLeave={handleBubblePointerCancel}
                      onPointerCancel={handleBubblePointerCancel}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setActionMsg(m);
                      }}
                      style={{
                        borderRadius: `${activeShapeObj.radius}px`,
                        borderBottomRightRadius: mine ? `${activeShapeObj.tail}px` : `${activeShapeObj.radius}px`,
                        borderBottomLeftRadius: mine ? `${activeShapeObj.radius}px` : `${activeShapeObj.tail}px`,
                        backgroundColor: mine
                          ? dark
                            ? activeThemeObj.outDark || "#004437"
                            : activeThemeObj.outLight || "#d9fdd3"
                          : dark
                            ? "#0e1217"
                            : "#ffffff",
                        color: mine
                          ? dark
                            ? activeThemeObj.outTextDark || "#ffffff"
                            : activeThemeObj.outTextLight || "#0f172a"
                          : dark
                            ? activeThemeObj.inTextDark || "#f1f5f9"
                            : activeThemeObj.inTextLight || "#0f172a",
                        fontFamily: mine ? activeMyFontFamily : activeOtherFontFamily,
                      }}
                      className={`max-w-[82%] sm:max-w-[70%] px-3.5 py-2 text-sm shadow-sm cursor-pointer ${
                        mine
                          ? "bg-cf-outLight dark:bg-cf-outDark text-slate-900 dark:text-white"
                          : "bg-white dark:bg-cf-headerDark text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {activeChat?.isGroup && groupSenderName && (
                        <div
                          className="text-[11px] font-semibold mb-0.5 leading-tight truncate"
                          style={{ color: groupSenderColor }}
                        >
                          {groupSenderName}
                        </div>
                      )}
                      {m.forwarded && (
                        <div className="text-[10px] italic opacity-70 mb-0.5 flex items-center gap-1">
                          <Forward className="w-3 h-3" /> Forwarded
                        </div>
                      )}
                      {replySrc && (
                        <div className="mb-1.5 px-2 py-1 rounded-lg bg-black/5 dark:bg-black/25 border-l-2 border-cf-accent text-xs opacity-85 truncate">
                          {replySrc.text}
                        </div>
                      )}
                      {callInvite ? (
                        <div className="flex items-center gap-3 py-1 min-w-[205px]">
                          <div className="w-10 h-10 rounded-full bg-cf-accent/20 text-cf-accent flex items-center justify-center shrink-0">
                            {callInvite.type === "Video" ? (
                              <Video className="w-5 h-5" />
                            ) : (
                              <Phone className="w-5 h-5" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold">{callInvite.type} Call</div>
                            <div className="text-[11px] opacity-75 truncate">
                              Started by {callInvite.callerName}
                            </div>
                          </div>
                          {!mine &&
                            m.createdAt &&
                            nowTs - new Date(m.createdAt).getTime() < 2 * 60 * 1000 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  joinCallFromMessage(callInvite, m);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 transition"
                              >
                                Join
                              </button>
                            )}
                        </div>
                      ) : parseGifMessage(m.text) ? (
                        <img
                          src={parseGifMessage(m.text)}
                          alt="GIF"
                          loading="lazy"
                          className="rounded-xl max-w-[230px] sm:max-w-[260px] max-h-56 object-cover"
                        />
                      ) : parseMediaMessage(m.text) ? (
                        (() => {
                          const media = parseMediaMessage(m.text);
                          if (media.kind === "image") {
                            return (
                              <img
                                src={media.url}
                                alt={media.name}
                                loading="lazy"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMediaPreview(media);
                                }}
                                className="rounded-xl max-w-[240px] sm:max-w-[280px] max-h-64 object-cover cursor-zoom-in"
                              />
                            );
                          }
                          if (media.kind === "video") {
                            return (
                              <div className="relative group">
                                <video
                                  src={media.url}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  onClick={(e) => e.stopPropagation()}
                                  className="rounded-xl max-w-[250px] sm:max-w-[300px] max-h-64 bg-black block"
                                />
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onPointerUp={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const vid = e.currentTarget.parentElement?.querySelector("video");
                                    if (vid?.requestFullscreen) {
                                      vid.requestFullscreen().catch(() => setMediaPreview(media));
                                    } else if (vid?.webkitRequestFullscreen) {
                                      try {
                                        vid.webkitRequestFullscreen();
                                      } catch {
                                        setMediaPreview(media);
                                      }
                                    } else {
                                      setMediaPreview(media);
                                    }
                                  }}
                                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white transition"
                                  title="Full screen"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-2.5 py-1 min-w-[190px]"
                            >
                              <div className="w-9 h-9 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-medium truncate">{media.name}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => downloadMediaFile(media.url, media.name)}
                                className="px-2.5 py-1 rounded-lg bg-black/15 hover:bg-black/25 text-xs font-semibold flex items-center gap-1 shrink-0 transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                            </div>
                          );
                        })()
                      ) : (
                        <div className="whitespace-pre-wrap wrap-anywhere">{m.text}</div>
                      )}
                      {devConfig.showCiphertext && m.isEncrypted && m.ciphertext && (
                        <div className="mt-1 p-1.5 rounded bg-black/15 font-mono text-[10px] opacity-75 truncate">
                          {m.ciphertext.slice(0, 42)}…
                        </div>
                      )}
                      <div className="flex justify-end items-center gap-1 mt-1 text-[10px] opacity-70">
                        {isStarred && <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />}
                        {m.edited && <span>edited</span>}
                        <span>{formatTime(m.createdAt)}</span>
                        {mine && (
                          <CheckCheck
                            className={`w-3.5 h-3.5 ${
                              isSeen ? "text-sky-400" : "text-slate-400/75 dark:text-slate-300/60"
                            }`}
                          />
                        )}
                      </div>
                    </div>

                    {m.reactions && m.reactions.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {m.reactions.map((r, idx) => {
                          const isMyReaction = String(r.userId?._id || r.userId) === String(user.id);
                          return isMyReaction ? (
                            <button
                              key={`${r.emoji}-${idx}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleReact(m._id, r.emoji);
                              }}
                              title="Tap to remove your reaction"
                              className="px-2 py-0.5 rounded-full bg-white dark:bg-cf-headerDark border border-cf-accent/50 text-xs shadow-sm flex items-center gap-1 hover:opacity-80"
                            >
                              <span>{r.emoji}</span>
                              <span className="text-[10px] opacity-70">×</span>
                            </button>
                          ) : (
                            <span
                              key={`${r.emoji}-${idx}`}
                              title="Reacted by another user"
                              className="px-2 py-0.5 rounded-full bg-white dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 text-xs shadow-sm flex items-center"
                            >
                              <span>{r.emoji}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Live Photo / Video Upload Progress Bar */}
            {uploadProgress && (
              <div className="px-3.5 py-2.5 bg-cf-headerLight dark:bg-cf-headerDark border-t border-slate-200 dark:border-slate-800 space-y-1.5 shrink-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium truncate">
                    Uploading {uploadProgress.kind === "video" ? "video" : uploadProgress.kind === "image" ? "photo" : "file"}: {uploadProgress.name}
                  </span>
                  <span className="text-cf-accent font-semibold shrink-0">{uploadProgress.percent}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-cf-accent rounded-full transition-all duration-150"
                    style={{ width: `${uploadProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Reply / Edit Bar */}
            {(replyTarget || editTarget) && (
              <div className="px-3.5 py-2 bg-cf-headerLight dark:bg-cf-headerDark border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="border-l-4 border-cf-accent pl-2.5 min-w-0">
                  <div className="text-xs font-semibold text-cf-accent">
                    {editTarget ? "Editing message" : "Replying"}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {(editTarget || replyTarget).text}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setReplyTarget(null);
                    setEditTarget(null);
                    setDraft("");
                  }}
                  className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Add Member to Group Popover */}
            {showAddGroupMember && activeChat?.isGroup && (
              <div className="absolute top-16 right-3 z-30 w-64 bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-3 space-y-2 max-h-60 overflow-y-auto thin-scroll">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Invite to {activeChat.groupName}</span>
                  <button onClick={() => setShowAddGroupMember(false)} className="p-1 rounded-full hover:bg-black/10">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {(allGroupUsers.length ? allGroupUsers : contacts).filter(
                  (c) =>
                    !(activeChat.participants || []).some((p) => String(p?._id || p) === String(c.id)) &&
                    !(activeChat.pendingMembers || []).some((p) => String(p?._id || p) === String(c.id))
                ).length === 0 ? (
                  <div className="text-xs text-slate-400 py-2">No more users to invite.</div>
                ) : (
                  (allGroupUsers.length ? allGroupUsers : contacts)
                    .filter(
                      (c) =>
                        !(activeChat.participants || []).some((p) => String(p?._id || p) === String(c.id)) &&
                        !(activeChat.pendingMembers || []).some((p) => String(p?._id || p) === String(c.id))
                    )
                    .map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleInviteToGroup(c.id)}
                        className="w-full px-2 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-cf-hoverDark flex items-center justify-between text-xs"
                      >
                        <span className="truncate">{c.name}</span>
                        <span className="text-cf-accent font-semibold">Invite</span>
                      </button>
                    ))
                )}
              </div>
            )}

            {/* Categorized Emoji + Custom (+ Import) + Online GIFs Picker Popover */}
            {showEmoji && (
              <div className="absolute bottom-16 left-2.5 sm:left-4 z-30 bg-white dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-80 max-w-[calc(100%-20px)] overflow-hidden">
                <div className="flex items-center border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium">
                  {[
                    ["smileys", "Smileys"],
                    ["gestures", "Hands"],
                    ["symbols", "Hearts"],
                    ["custom", "Custom"],
                    ["gifs", "GIFs"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEmojiCat(key)}
                      className={`flex-1 py-2 transition ${
                        emojiCat === key
                          ? "text-cf-accent border-b-2 border-cf-accent"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setEmojiTargetMsgId(null);
                      setCustomEmojiInput("");
                      setShowAddEmojiModal(true);
                    }}
                    className="px-2.5 py-2 text-cf-accent hover:bg-cf-accent/10 transition"
                    title="Add or import custom emojis"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {emojiCat === "gifs" ? (
                  <div className="p-2.5 space-y-2">
                    <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-cf-panelDark rounded-xl px-2.5 py-1.5">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        value={gifQuery}
                        onChange={(e) => setGifQuery(e.target.value)}
                        placeholder="Search KLIPY GIFs..."
                        className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
                      />
                      {gifQuery && (
                        <button type="button" onClick={() => setGifQuery("")} className="text-slate-400">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto thin-scroll">
                      {gifLoading ? (
                        <div className="col-span-3 py-6 text-center text-xs text-slate-400">Loading GIFs…</div>
                      ) : gifResults.length === 0 ? (
                        <div className="col-span-3 py-6 text-center text-xs text-slate-400">No GIFs found</div>
                      ) : (
                        gifResults.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => handleSendGif(g.url)}
                            className="rounded-lg overflow-hidden bg-slate-100 dark:bg-cf-panelDark aspect-square hover:opacity-85 transition"
                            title={g.title}
                          >
                            <img src={g.preview} alt={g.title} loading="lazy" className="w-full h-full object-cover" />
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                ) : emojiCat === "custom" ? (
                  <div className="p-2.5 space-y-2 max-h-52 overflow-y-auto thin-scroll">
                    <button
                      type="button"
                      onClick={() => {
                        setEmojiTargetMsgId(null);
                        setCustomEmojiInput("");
                        setShowAddEmojiModal(true);
                      }}
                      className="w-full py-1.5 px-3 rounded-xl bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add / Import Emoji</span>
                    </button>
                    {customEmojis.length === 0 ? (
                      <div className="text-xs text-slate-400 text-center py-4">
                        No custom emojis yet. Tap + above to paste or import emojis.
                      </div>
                    ) : (
                      <div className="grid grid-cols-7 gap-1 text-lg">
                        {customEmojis.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => insertEmoji(em)}
                            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-cf-hoverDark transition"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-2.5 grid grid-cols-7 gap-1 text-lg max-h-48 overflow-y-auto thin-scroll">
                    {(EMOJI_CATS[emojiCat] || EMOJI_CATS.smileys).map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => insertEmoji(em)}
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-cf-hoverDark transition"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Favorites Popover */}
            {showFavorites && (
              <div className="absolute bottom-16 left-2.5 sm:left-12 z-30 bg-white dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-72 max-w-[calc(100%-20px)] overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-semibold">
                  <span>Favorites</span>
                  <button type="button" onClick={() => setShowFavorites(false)} className="p-1 rounded-full hover:bg-black/10">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-2.5 space-y-2.5 max-h-60 overflow-y-auto thin-scroll">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Favorite Emojis
                    </div>
                    <div className="flex flex-wrap gap-1 text-lg">
                      {DEFAULT_FAV_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => insertEmoji(em)}
                          className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-cf-hoverDark"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="border-t border-slate-200 dark:border-slate-700 pt-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Starred Messages
                    </div>
                    {starredMessages.length === 0 ? (
                      <div className="text-xs text-slate-400">Long-press a message to star it.</div>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {starredMessages.map((sm) => (
                          <div
                            key={sm._id}
                            onClick={() => handleUseStarredMessage(sm)}
                            className="p-2 rounded-xl bg-slate-100 dark:bg-cf-hoverDark hover:bg-cf-accent/10 cursor-pointer flex items-center justify-between gap-2 transition"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium text-slate-800 dark:text-slate-100">
                                {sm.text || "Media message"}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Tap to insert • {formatTime(sm.createdAt)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleQuickSendStarredMessage(sm);
                              }}
                              className="p-1.5 rounded-lg bg-cf-accent hover:bg-cf-accentDark text-white shrink-0 transition"
                              title="Send immediately"
                            >
                              <SendHorizontal className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleFavoriteMsg(sm);
                              }}
                              className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 shrink-0"
                              title="Unstar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Pending Group Invitation Action Bar OR Blocked Peer Bar OR Fixed Auto-expanding Composer */}
            {!activeChat.isGroup && isUserBlocked(getPeer(activeChat)?._id) ? (
              <div className="px-4 py-3.5 composer-safe bg-cf-headerLight dark:bg-cf-headerDark border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  You blocked <span className="font-semibold text-slate-900 dark:text-white">{getChatTitle(activeChat)}</span>. Unblock to send messages.
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblockUser(getPeer(activeChat)?._id)}
                  className="px-3.5 py-1.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 transition"
                >
                  Unblock
                </button>
              </div>
            ) : isPendingGroupMember(activeChat) ? (
              <div className="px-4 pt-3.5 composer-safe bg-cf-headerLight dark:bg-cf-headerDark border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <div className="text-xs text-slate-600 dark:text-slate-300 text-center sm:text-left">
                  You were invited to join <span className="font-semibold text-slate-900 dark:text-white">{activeChat.groupName}</span>.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAcceptGroup(activeChat)}
                    className="px-4 py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
                  >
                    Accept & Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExitGroup(activeChat)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
                  >
                    Exit Group
                  </button>
                </div>
              </div>
            ) : (
            <form
              onSubmit={handleSendOrEdit}
              className="px-2.5 sm:px-4 pt-3 composer-safe bg-cf-headerLight dark:bg-cf-headerDark border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  setShowEmoji((v) => !v);
                  setShowFavorites(false);
                }}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0 transition"
                title="Emojis"
              >
                <Smile className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFavorites((v) => !v);
                  setShowEmoji(false);
                }}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0 transition"
                title="Favorites"
              >
                <Star className="w-5 h-5" />
              </button>
              <label
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 transition"
                title="Attach"
              >
                <Paperclip className="w-5 h-5" />
                <input
                  type="file"
                  accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip"
                  disabled={uploadingMedia}
                  onChange={handleFileAttach}
                  className="hidden"
                />
              </label>
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  autoResizeComposer(e.target);
                }}
                onKeyDown={handleComposerKeyDown}
                placeholder="Type a message"
                style={{ height: "40px" }}
                className="flex-1 min-w-0 min-h-[40px] max-h-[168px] bg-white dark:bg-[#2a3942] border border-slate-200/70 dark:border-slate-700/60 rounded-2xl px-4 py-2 text-base sm:text-sm leading-[22px] outline-none focus:border-cf-accent placeholder:text-slate-400 resize-none overflow-y-hidden thin-scroll wrap-anywhere"
              />
              <button
                type="submit"
                className="w-10 h-10 flex items-center justify-center rounded-full bg-cf-accent hover:bg-cf-accentDark text-white shrink-0 shadow-sm transition"
                title="Send"
              >
                <SendHorizontal className="w-4 h-4" />
              </button>
            </form>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-slate-500 text-sm chat-pattern">
            <div className="bg-white rounded-3xl px-7 py-5 shadow-lg border border-slate-200/70">
              <img
                src={activeAppIcon.banner}
                alt={ENV_DEV_CONFIG.APP_NAME}
                className="w-56 sm:w-64 h-auto object-contain select-none"
              />
            </div>
            <span className="sr-only">ChatFree</span>
          </div>
        )}
      </section>

      {/* DELETE CHAT CONFIRMATION MODAL (X in top-right or click outside to close, Delete only) */}
      {chatDeleteTarget && (
        <div
          onClick={() => setChatDeleteTarget(null)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {chatDeleteTarget.isGroup
                  ? `Exit & remove ${getChatTitle(chatDeleteTarget)}?`
                  : `Delete chat with ${getChatTitle(chatDeleteTarget)}?`}
              </h3>
              <button
                onClick={() => setChatDeleteTarget(null)}
                className="p-1 -mt-1 -mr-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-slate-200 transition shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This removes the conversation and its messages from your chat list.
            </p>
            <button
              onClick={() => handleDeleteChat(chatDeleteTarget)}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* DELETE SINGLE CALL HISTORY MODAL (X in top-right or click outside to close, Delete only) */}
      {callDeleteTarget && (
        <div
          onClick={() => setCallDeleteTarget(null)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold">Delete call with {callDeleteTarget.names}?</h3>
              <button
                onClick={() => setCallDeleteTarget(null)}
                className="p-1 -mt-1 -mr-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-slate-200 transition shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This removes this call from your call history.
            </p>
            <button
              onClick={() => handleDeleteCallEntry(callDeleteTarget)}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* CLEAR ALL CALL HISTORY CONFIRMATION MODAL (X in top-right or click outside to close, Delete only) */}
      {showClearCallsConfirm && (
        <div
          onClick={() => setShowClearCallsConfirm(false)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold">Clear all call history?</h3>
              <button
                onClick={() => setShowClearCallsConfirm(false)}
                className="p-1 -mt-1 -mr-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-slate-200 transition shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This will delete all {callHistory.length} call entries from your history.
            </p>
            <button
              onClick={handleClearAllCalls}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
            >
              Delete all
            </button>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div
          onClick={() => {
            setShowSettings(false);
            setSettingsPage("main");
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full sm:h-auto sm:max-h-[90dvh] sm:max-w-md bg-[#f2f2f7] dark:bg-[#000000] sm:border border-slate-200 dark:border-white/10 sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Settings Header */}
            <div className="px-4 pt-4 pb-3 bg-[#f2f2f7] dark:bg-[#000000] flex items-center justify-between shrink-0">
              {settingsPage === "main" ? (
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white pl-1">Settings</h2>
              ) : (
                <button
                  type="button"
                  onClick={() => setSettingsPage("main")}
                  className="flex items-center gap-1.5 text-slate-900 dark:text-white font-semibold text-base hover:opacity-75 transition active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5" />
                  <span>
                    {settingsPage === "profile"
                      ? "Profile"
                      : settingsPage === "accounts"
                      ? "Accounts"
                      : settingsPage === "devices"
                      ? "Devices & Sessions"
                      : settingsPage === "appearance"
                      ? "Appearance"
                      : settingsPage === "chats"
                      ? "Chats"
                      : settingsPage === "notifications"
                      ? "Notifications & Sounds"
                      : settingsPage === "security"
                      ? "Security & Privacy"
                      : "Data & Storage"}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  setSettingsPage("main");
                }}
                className="p-2 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 transition"
                title="Close Settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Settings Body */}
            <div className="flex-1 overflow-y-auto thin-scroll px-4 pb-6 space-y-4">
              {settingsPage === "main" && (
                <>
                  {/* Profile summary card + Share Profile QR */}
                  <div className="w-full flex items-center gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5">
                    <button
                      type="button"
                      onClick={() => setSettingsPage("profile")}
                      className="flex-1 min-w-0 flex items-center gap-3 p-1 rounded-xl hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <Avatar src={user.avatarUrl} name={user.name} color={user.avatarColor} sizeClass="w-12 h-12 text-base" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user.about || user.email || user.phone || ""}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileShareTab("share");
                        setShowProfileShare(true);
                      }}
                      title="Share profile QR"
                      className="w-10 h-10 rounded-xl bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent flex items-center justify-center shrink-0 transition active:scale-95"
                    >
                      <QrCode className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Group 1: Starred, Contacts, Devices & Sessions */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSettings(false);
                        setSettingsPage("main");
                        setShowGlobalStarred(true);
                      }}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <Star className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Starred Messages</span>
                      {favMessageIds.length > 0 && (
                        <span className="text-xs font-medium text-slate-400">{favMessageIds.length}</span>
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowSettings(false);
                        setSettingsPage("main");
                        setTab("contacts");
                      }}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <Users className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Contacts</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPage("devices")}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <MonitorSmartphone className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Devices &amp; Sessions</span>
                      <QrCode className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  </div>

                  {/* Group 2: Accounts, Chats, Notifications, Security, Data & Storage */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setSettingsPage("accounts")}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <User className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Accounts</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPage("appearance")}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <Palette className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Appearance</span>
                      <span className="text-xs text-slate-400">{dark ? "Dark" : "Light"}</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsPage("chats");
                        setPinStep(1);
                      }}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <MessageSquare className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Chats</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPage("notifications")}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <Bell className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Notifications &amp; Sounds</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPage("security")}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Security &amp; Privacy</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPage("storage")}
                      className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                        <Database className="w-4 h-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">Data &amp; Storage</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  </div>

                  {/* Log out card */}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-3 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-500 font-semibold text-sm transition flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log out</span>
                  </button>
                </>
              )}

              {settingsPage === "profile" && (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 flex items-center gap-4">
                    <Avatar src={user.avatarUrl} name={user.name} color={user.avatarColor} sizeClass="w-16 h-16 text-xl" />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Profile photo</div>
                      {avatarUploadProgress !== null && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-cf-accent font-semibold">
                            <span>Uploading photo…</span>
                            <span>{avatarUploadProgress}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-cf-accent rounded-full transition-all duration-150"
                              style={{ width: `${avatarUploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-medium cursor-pointer transition">
                          Upload photo
                          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                        </label>
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-medium hover:opacity-80"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Name</label>
                      <input
                        required
                        value={setName}
                        onChange={(e) => setSetName(e.target.value)}
                        className="w-full bg-slate-100 dark:bg-[#141a22] rounded-xl px-3.5 py-2.5 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">About</label>
                      <input
                        value={setAbout}
                        onChange={(e) => setSetAbout(e.target.value)}
                        className="w-full bg-slate-100 dark:bg-[#141a22] rounded-xl px-3.5 py-2.5 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                        <Cake className="w-3.5 h-3.5 text-cf-accent" />
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={userDob}
                        onChange={(e) => {
                          setUserDob(e.target.value);
                          try { localStorage.setItem("cf_user_dob", e.target.value); } catch {}
                        }}
                        className="w-full bg-slate-100 dark:bg-[#141a22] rounded-xl px-3.5 py-2.5 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-2xl bg-cf-accent hover:bg-cf-accentDark text-white font-semibold text-sm transition"
                  >
                    Save Profile
                  </button>
                </form>
              )}

              {settingsPage === "accounts" && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                      <span className="text-sm text-slate-500 dark:text-slate-400">Signed in as</span>
                      <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {user.phone || user.email || user.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsPage("profile")}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-[#141a22] transition text-left"
                    >
                      <span className="text-sm font-medium text-slate-900 dark:text-white">Edit profile &amp; display name</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-rose-50 dark:hover:bg-rose-500/10 transition text-left"
                    >
                      <span className="text-sm font-medium text-rose-500">Log out of ChatFree</span>
                      <ChevronRight className="w-4 h-4 text-rose-400" />
                    </button>
                  </div>
                  <p className="px-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Logging out clears all locally cached chats, messages, and encryption keys from this device in ChatFree.
                  </p>
                </div>
              )}

              {settingsPage === "devices" && (
                <div className="space-y-4">
                  {/* Sleek Multi-Device Hero Card */}
                  <div className="rounded-3xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 p-5 text-center space-y-3.5">
                    <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-cf-accent/25 to-cf-accent/5 border border-cf-accent/20 flex items-center justify-center text-cf-accent">
                      <MonitorSmartphone className="w-8 h-8" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Use ChatFree on Web, Desktop &amp; TV
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {deviceSessions.length} active {deviceSessions.length === 1 ? "session" : "sessions"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQrLinker((v) => !v);
                        setQrLinkerTab("scan");
                      }}
                      className="w-full py-2.5 rounded-2xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98]"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>{showQrLinker ? "Close Scanner" : "Link a Device"}</span>
                    </button>

                    {showQrLinker && (
                      <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-3 text-left">
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
                          <button
                            type="button"
                            onClick={() => setQrLinkerTab("scan")}
                            className={`py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                              qrLinkerTab === "scan"
                                ? "bg-white dark:bg-[#161c24] text-slate-900 dark:text-white shadow-xs"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            <Camera className="w-3.5 h-3.5" />
                            Scan QR
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrLinkerTab("myqr")}
                            className={`py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                              qrLinkerTab === "myqr"
                                ? "bg-white dark:bg-[#161c24] text-slate-900 dark:text-white shadow-xs"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            <Tv className="w-3.5 h-3.5" />
                            Web / TV Code
                          </button>
                        </div>

                        {qrLinkerTab === "scan" ? (
                          <div className="space-y-2.5">
                            <div className="relative w-full aspect-square max-h-56 rounded-2xl bg-black overflow-hidden flex items-center justify-center border border-white/10">
                              <video ref={qrVideoRef} playsInline muted className="w-full h-full object-cover" />
                              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                <div className="w-36 h-36 rounded-2xl border-2 border-cf-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                              </div>
                              {qrCameraError && (
                                <div className="absolute inset-0 bg-black/85 p-4 flex flex-col items-center justify-center text-center gap-2">
                                  <Camera className="w-6 h-6 text-slate-400" />
                                  <div className="text-xs text-slate-300">{qrCameraError}</div>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                value={qrManualCode}
                                onChange={(e) => setQrManualCode(e.target.value)}
                                placeholder="Enter Web / TV pairing code"
                                className="flex-1 bg-slate-100 dark:bg-[#141a22] rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                              />
                              <button
                                type="button"
                                onClick={() => completeDeviceLink(qrManualCode)}
                                className="px-3.5 py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 transition"
                              >
                                Link
                              </button>
                            </div>
                          </div>
                        ) : (() => {
                          const myPairCode = `CF-${String(user?.id || "CHATFREE").slice(-6).toUpperCase()}`;
                          const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(`chatfree://link?code=${myPairCode}`)}`;
                          return (
                            <div className="py-2 flex flex-col items-center text-center space-y-3">
                              <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shadow-xs relative">
                                <img
                                  src={qrUrl}
                                  alt="Web / TV QR Code"
                                  className="w-40 h-40 object-contain rounded-lg"
                                />
                                <img
                                  src={activeAppIcon.src}
                                  alt="ChatFree"
                                  className="w-8 h-8 rounded-lg object-cover border-2 border-white shadow-md absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="text-sm font-mono font-bold tracking-widest text-cf-accent bg-cf-accent/10 px-4 py-2 rounded-xl">
                                  {myPairCode}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(myPairCode);
                                    showToast("Code copied");
                                  }}
                                  className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:opacity-80 transition"
                                  title="Copy code"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Scan QR or enter this code on ChatFree Web or Smart TV
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Current Device Row */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-white/5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Current Session
                    </div>
                    {deviceSessions
                      .filter((s) => s.current)
                      .map((s) => (
                        <div key={s.id} className="p-4 flex items-center gap-3.5">
                          <span className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                            {s.kind === "mobile" ? (
                              <Smartphone className="w-5 h-5" />
                            ) : s.kind === "desktop" ? (
                              <Laptop className="w-5 h-5" />
                            ) : (
                              <Globe className="w-5 h-5" />
                            )}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{s.platform}</span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-semibold">
                                Online
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {s.browser} • {user.email || user.phone || user.name}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>

                  {/* Linked Sessions List */}
                  {deviceSessions.filter((s) => !s.current).length > 0 && (
                    <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Linked Devices
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const onlyCur = deviceSessions.filter((s) => s.current);
                            setDeviceSessions(onlyCur);
                            try { localStorage.setItem("cf_device_sessions_v1", JSON.stringify(onlyCur)); } catch {}
                            showToast("All other sessions ended");
                          }}
                          className="text-[11px] font-semibold text-rose-500 hover:underline"
                        >
                          Terminate all
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-white/5">
                        {deviceSessions
                          .filter((s) => !s.current)
                          .map((s) => (
                            <div key={s.id} className="px-4 py-3 flex items-center gap-3">
                              <span className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 flex items-center justify-center shrink-0">
                                {s.kind === "tv" ? <Tv className="w-4 h-4" /> : s.kind === "mobile" ? <Smartphone className="w-4 h-4" /> : <Laptop className="w-4 h-4" />}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-semibold truncate">{s.platform}</div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {s.browser} • {formatTime(s.lastActive)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = deviceSessions.filter((x) => x.id !== s.id);
                                  setDeviceSessions(next);
                                  try { localStorage.setItem("cf_device_sessions_v1", JSON.stringify(next)); } catch {}
                                  showToast("Session ended");
                                }}
                                className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-500 text-[11px] font-semibold"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-3 rounded-2xl border border-rose-500/30 hover:bg-rose-500/10 text-rose-500 font-semibold text-xs transition"
                  >
                    Sign out of this device
                  </button>
                </div>
              )}

              {settingsPage === "appearance" && (
                <div className="space-y-4">
                  {/* Live Mini Preview */}
                  <div
                    style={chatWallpaperStyle}
                    className="rounded-2xl p-4 border border-black/10 dark:border-white/10 space-y-2 overflow-hidden"
                  >
                    <div className="flex justify-start">
                      <div
                        style={{
                          borderRadius: `${activeShapeObj.radius}px`,
                          borderBottomLeftRadius: `${activeShapeObj.tail}px`,
                          color: dark
                            ? activeThemeObj.inTextDark || "#f1f5f9"
                            : activeThemeObj.inTextLight || "#0f172a",
                          fontFamily: activeOtherFontFamily,
                        }}
                        className="px-3.5 py-2 text-xs bg-white dark:bg-[#0e1217] shadow-sm max-w-[75%]"
                      >
                        Hey! How does this look?
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div
                        style={{
                          borderRadius: `${activeShapeObj.radius}px`,
                          borderBottomRightRadius: `${activeShapeObj.tail}px`,
                          backgroundColor: dark
                            ? activeThemeObj.outDark || "#004437"
                            : activeThemeObj.outLight || "#d9fdd3",
                          color: dark
                            ? activeThemeObj.outTextDark || "#ffffff"
                            : activeThemeObj.outTextLight || "#0f172a",
                          fontFamily: activeMyFontFamily,
                        }}
                        className="px-3.5 py-2 text-xs shadow-sm max-w-[75%]"
                      >
                        Clean and super smooth!
                      </div>
                    </div>
                  </div>

                  {/* Mode Toggle */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setDark((d) => !d)}
                      className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-[#141a22] transition"
                    >
                      <span className="text-sm font-medium text-slate-900 dark:text-white">
                        {dark ? "Dark Mode" : "Light Mode"}
                      </span>
                      {dark ? <Sun className="w-4 h-4 text-cf-accent" /> : <Moon className="w-4 h-4 text-cf-accent" />}
                    </button>
                  </div>

                  {/* Chat Themes + Import */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Chat Themes</span>
                      <label className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:opacity-80 text-xs font-medium cursor-pointer flex items-center gap-1">
                        <Upload className="w-3 h-3 text-cf-accent" /> Import
                        <input type="file" accept=".json,application/json" onChange={handleImportThemeFile} className="hidden" />
                      </label>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {CHAT_THEME_PRESETS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setChatThemeId(t.id);
                            localStorage.setItem("cf_chat_theme", t.id);
                          }}
                          className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition ${
                            chatThemeId === t.id
                              ? "border-cf-accent bg-cf-accent/10"
                              : "border-transparent hover:bg-slate-100 dark:hover:bg-white/5"
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-full flex items-center justify-center text-white shadow-sm"
                            style={{ backgroundColor: t.accent }}
                          >
                            {chatThemeId === t.id && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span className="text-[10px] font-medium truncate w-full text-center">{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Chat Wallpaper + Import */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Chat Wallpaper</span>
                      <label className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:opacity-80 text-xs font-medium cursor-pointer flex items-center gap-1">
                        <ImageIcon className="w-3 h-3 text-cf-accent" /> Import
                        <input type="file" accept="image/*" onChange={handleImportWallpaperFile} className="hidden" />
                      </label>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {CHAT_WALLPAPER_PRESETS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            setChatWallpaperId(w.id);
                            localStorage.setItem("cf_chat_wallpaper", w.id);
                          }}
                          className={`flex flex-col items-center gap-1.5 p-1.5 rounded-xl border transition ${
                            chatWallpaperId === w.id
                              ? "border-cf-accent bg-cf-accent/10"
                              : "border-slate-200 dark:border-white/10"
                          }`}
                        >
                          <span
                            className="w-full h-11 rounded-lg border border-black/10 dark:border-white/10 flex items-center justify-center"
                            style={{ background: dark ? w.darkBg : w.lightBg }}
                          >
                            {chatWallpaperId === w.id && <Check className="w-4 h-4 text-cf-accent" />}
                          </span>
                          <span className="text-[10px] font-medium">{w.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Chat Message Shape + Import */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Chat Message Shape</span>
                      <label className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:opacity-80 text-xs font-medium cursor-pointer flex items-center gap-1">
                        <Upload className="w-3 h-3 text-cf-accent" /> Import
                        <input type="file" accept=".json,application/json" onChange={handleImportShapeFile} className="hidden" />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CHAT_SHAPE_PRESETS.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setChatShapeId(s.id);
                            localStorage.setItem("cf_chat_shape", s.id);
                          }}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition ${
                            chatShapeId === s.id
                              ? "border-cf-accent bg-cf-accent/10 text-cf-accent"
                              : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                          }`}
                        >
                          <span className="text-xs font-medium">{s.label}</span>
                          <span
                            className="w-8 h-5 bg-cf-accent/30 border border-cf-accent/60"
                            style={{
                              borderRadius: `${Math.min(s.radius, 12)}px`,
                              borderBottomRightRadius: `${Math.min(s.tail, 4)}px`,
                            }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* App Icon (built-in selection only — no import) */}
                                    {/* Message Fonts (My Messages & Other People + Import) */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">Message Fonts</span>
                      <label className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/10 hover:opacity-80 text-[11px] font-semibold cursor-pointer flex items-center gap-1 transition">
                        <Upload className="w-3 h-3" />
                        <span>Import</span>
                        <input
                          type="file"
                          accept=".ttf,.otf,.woff,.woff2,.json"
                          onChange={(e) => handleImportChatFont(fontTargetTab, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
                      <button
                        type="button"
                        onClick={() => setFontTargetTab("mine")}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                          fontTargetTab === "mine"
                            ? "bg-white dark:bg-[#161c24] text-slate-900 dark:text-white shadow-xs"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        My Messages
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontTargetTab("other")}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                          fontTargetTab === "other"
                            ? "bg-white dark:bg-[#161c24] text-slate-900 dark:text-white shadow-xs"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        Other People
                      </button>
                    </div>

                    {(() => {
                      const isMine = fontTargetTab === "mine";
                      const curId = isMine ? myFontId : otherFontId;
                      const curCustom = isMine ? myCustomFont : otherCustomFont;
                      const selectFont = (id) => {
                        if (isMine) {
                          setMyFontId(id);
                          localStorage.setItem("cf_my_font", id);
                        } else {
                          setOtherFontId(id);
                          localStorage.setItem("cf_other_font", id);
                        }
                      };
                      return (
                        <div className="grid grid-cols-2 gap-2">
                          {CHAT_FONT_PRESETS.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => selectFont(f.id)}
                              className={`px-3 py-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                                curId === f.id
                                  ? "border-cf-accent bg-cf-accent/10"
                                  : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate" style={{ fontFamily: f.family }}>
                                  Aa Bb
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {f.label}
                                </div>
                              </div>
                              {curId === f.id && <Check className="w-3.5 h-3.5 text-cf-accent shrink-0" />}
                            </button>
                          ))}
                          {curCustom?.name && (
                            <button
                              type="button"
                              onClick={() => selectFont("custom")}
                              className={`col-span-2 px-3 py-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                                curId === "custom"
                                  ? "border-cf-accent bg-cf-accent/10"
                                  : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate" style={{ fontFamily: curCustom.family }}>
                                  Aa Bb — {curCustom.name}
                                </div>
                                <div className="text-[11px] text-cf-accent">Imported font</div>
                              </div>
                              {curId === "custom" && <Check className="w-3.5 h-3.5 text-cf-accent shrink-0" />}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold block">App Icon &amp; Splash</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Applies instantly on this device only
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handlePreviewOpeningAnimation}
                        className="px-3 py-1.5 rounded-full bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-[11px] font-semibold flex items-center gap-1 shrink-0 transition"
                      >
                        <Play className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {APP_ICON_OPTIONS.map((ic) => {
                        const selected = activeAppIcon.id === ic.id;
                        return (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => handleSelectAppIcon(ic.id)}
                            className={`relative flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition active:scale-95 ${
                              selected
                                ? "border-cf-accent bg-cf-accent/10"
                                : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                            }`}
                          >
                            <div className="relative">
                              <img
                                src={ic.src}
                                alt={ic.label}
                                className="w-11 h-11 rounded-2xl object-cover shadow-md"
                              />
                              {selected && (
                                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-cf-accent text-white flex items-center justify-center shadow">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-semibold truncate w-full text-center">
                              {ic.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {settingsPage === "chats" && (
                <div className="space-y-4">
                  {/* Redesigned Private Passcode Card (Segmented 4-Box Stepper UI) */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-cf-accent/15 text-cf-accent flex items-center justify-center shrink-0">
                          <Lock className="w-5 h-5" />
                        </span>
                        <div>
                          <div className="text-sm font-semibold">Private Passcode</div>
                          <div className="flex items-center gap-1 mt-1">
                            {[0, 1, 2, 3].map((i) => (
                              <span key={i} className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                            ))}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowChangePinForm((v) => !v);
                          setPinStep(1);
                          setCurrentPinInput("");
                          setNewPinInput("");
                          setConfirmPinInput("");
                          setPinChangeError("");
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-xs font-semibold transition"
                      >
                        {showChangePinForm ? "Close" : "Change"}
                      </button>
                    </div>

                    {showChangePinForm && (
                      <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-4">
                        {/* Step Dots */}
                        <div className="flex items-center justify-center gap-2">
                          {[1, 2, 3].map((st) => (
                            <span
                              key={st}
                              className={`h-1.5 rounded-full transition-all ${
                                pinStep === st
                                  ? "w-6 bg-cf-accent"
                                  : pinStep > st
                                  ? "w-2 bg-cf-accent/50"
                                  : "w-2 bg-slate-200 dark:bg-white/10"
                              }`}
                            />
                          ))}
                        </div>

                        <div className="text-center text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {pinStep === 1
                            ? "Enter current passcode"
                            : pinStep === 2
                            ? "Choose new passcode"
                            : "Confirm new passcode"}
                        </div>

                        {/* 4-Box Segmented Passcode Input */}
                        {(() => {
                          const val = pinStep === 1 ? currentPinInput : pinStep === 2 ? newPinInput : confirmPinInput;
                          const setVal = (v) => {
                            const clean = v.replace(/\D/g, "").slice(0, 4);
                            setPinChangeError("");
                            if (pinStep === 1) {
                              setCurrentPinInput(clean);
                              if (clean.length === 4) {
                                if (clean === vaultPin) {
                                  setPinStep(2);
                                } else {
                                  setPinChangeError("Incorrect passcode");
                                }
                              }
                            } else if (pinStep === 2) {
                              setNewPinInput(clean);
                              if (clean.length === 4) setPinStep(3);
                            } else {
                              setConfirmPinInput(clean);
                            }
                          };
                          return (
                            <div className="relative flex items-center justify-center gap-3">
                              <input
                                type="password"
                                inputMode="numeric"
                                maxLength={4}
                                autoComplete="off"
                                autoFocus
                                value={val}
                                onChange={(e) => setVal(e.target.value)}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                              {[0, 1, 2, 3].map((idx) => (
                                <div
                                  key={idx}
                                  className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-xl font-bold transition ${
                                    val.length === idx
                                      ? "border-cf-accent bg-cf-accent/5"
                                      : val.length > idx
                                      ? "border-cf-accent/60 bg-slate-50 dark:bg-white/5"
                                      : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141a22]"
                                  }`}
                                >
                                  {val[idx] ? "•" : ""}
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                        {pinChangeError && (
                          <div className="text-center text-xs text-rose-500 font-medium">{pinChangeError}</div>
                        )}

                        <div className="flex items-center gap-2">
                          {pinStep > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPinChangeError("");
                                setPinStep((s) => Math.max(1, s - 1));
                              }}
                              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold transition"
                            >
                              Back
                            </button>
                          )}
                          {pinStep === 3 ? (
                            <button
                              type="button"
                              onClick={handleUpdatePrivatePin}
                              className="flex-1 py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
                            >
                              Save Passcode
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (pinStep === 1) {
                                  if (currentPinInput !== vaultPin) {
                                    setPinChangeError("Incorrect passcode");
                                    return;
                                  }
                                  setPinStep(2);
                                } else if (pinStep === 2) {
                                  if (newPinInput.length !== 4) {
                                    setPinChangeError("Enter 4 digits");
                                    return;
                                  }
                                  setPinStep(3);
                                }
                              }}
                              className="flex-1 py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
                            >
                              Continue
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setShowSettings(false);
                            setSettingsPage("main");
                            setForgotVerifyInput("");
                            setForgotNewPin("");
                            setForgotConfirmPin("");
                            setForgotPinError("");
                            setForgotPinStep(1);
                            setShowForgotPinModal(true);
                          }}
                          className="w-full text-center text-xs text-cf-accent hover:underline"
                        >
                          Forgot passcode?
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Double-Tap to React Emoji Customization */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-5 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-cf-accent/15 text-xl flex items-center justify-center shrink-0">
                          {doubleTapEmoji}
                        </span>
                        <div>
                          <div className="text-sm font-semibold">Double-Tap Reaction</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Quick emoji when double-tapping a message
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {DOUBLE_TAP_EMOJI_PRESETS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            setDoubleTapEmoji(em);
                            showToast(`Double-tap set to ${em}`);
                          }}
                          className={`py-2.5 rounded-xl text-xl flex items-center justify-center border transition active:scale-95 ${
                            doubleTapEmoji === em
                              ? "border-cf-accent bg-cf-accent/15"
                              : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141a22] hover:bg-slate-100 dark:hover:bg-white/10"
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        value={doubleTapCustomInput}
                        onChange={(e) => setDoubleTapCustomInput(e.target.value)}
                        placeholder="Custom emoji (e.g. 💯)"
                        maxLength={8}
                        className="flex-1 bg-slate-100 dark:bg-[#141a22] rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = doubleTapCustomInput.trim();
                          if (!clean) return;
                          setDoubleTapEmoji(clean);
                          setDoubleTapCustomInput("");
                          showToast(`Double-tap set to ${clean}`);
                        }}
                        className="px-4 py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 transition"
                      >
                        Set
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {settingsPage === "notifications" && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    <label className="flex items-center justify-between p-4 cursor-pointer">
                      <div>
                        <div className="text-sm font-medium">Mute all notifications</div>
                        
                      </div>
                      <input
                        type="checkbox"
                        checked={muteAllNotifications}
                        onChange={(e) => setMuteAllNotifications(e.target.checked)}
                        className="w-4 h-4 accent-cf-accent"
                      />
                    </label>
                  </div>

                  {/* Message Sound Picker & Import */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-cf-accent" />
                        <span className="text-sm font-semibold">Message Sound</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => playNotificationTone("message", msgSound)}
                        className="px-2.5 py-1 rounded-lg bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <Play className="w-3 h-3" /> Preview
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {MESSAGE_SOUND_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectSound("message", p.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium text-left border transition ${
                            msgSound === p.id
                              ? "border-cf-accent bg-cf-accent/15 text-cf-accent"
                              : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs font-medium cursor-pointer flex items-center justify-center gap-1.5 transition">
                        <Upload className="w-3.5 h-3.5 text-cf-accent" />
                        <span className="truncate">
                          {msgSound === "custom" && customMsgSoundName
                            ? `Custom: ${customMsgSoundName}`
                            : "Import custom message sound"}
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={(e) => handleImportCustomSound("message", e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Call Ringtone Picker & Import */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <PhoneIncoming className="w-4 h-4 text-cf-accent" />
                        <span className="text-sm font-semibold">Call Ringtone</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => playNotificationTone("call", callSound)}
                        className="px-2.5 py-1 rounded-lg bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <Play className="w-3 h-3" /> Preview
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CALL_SOUND_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectSound("call", p.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium text-left border transition ${
                            callSound === p.id
                              ? "border-cf-accent bg-cf-accent/15 text-cf-accent"
                              : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs font-medium cursor-pointer flex items-center justify-center gap-1.5 transition">
                        <Upload className="w-3.5 h-3.5 text-cf-accent" />
                        <span className="truncate">
                          {callSound === "custom" && customCallSoundName
                            ? `Custom: ${customCallSoundName}`
                            : "Import custom call ringtone"}
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={(e) => handleImportCustomSound("call", e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {typeof Notification !== "undefined" && Notification.permission !== "granted" && (
                    <button
                      type="button"
                      onClick={() =>
                        Notification.requestPermission().then((p) =>
                          showToast(p === "granted" ? "Notifications enabled" : "Permission not granted")
                        )
                      }
                      className="w-full py-3 px-4 rounded-2xl bg-cf-accent/15 text-cf-accent font-semibold text-xs text-center hover:bg-cf-accent/20 transition"
                    >
                      Enable device &amp; browser notifications
                    </button>
                  )}
                </div>
              )}

              {settingsPage === "security" && (
                <div className="space-y-4">
                  {/* Block a User section */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Ban className="w-4 h-4 text-rose-500" />
                        <span className="text-sm font-semibold">Blocked Users</span>
                      </div>
                      <span className="text-xs font-medium text-slate-400">{blockedUsers.length} blocked</span>
                    </div>

                    {blockedUsers.length > 0 && (
                      <div className="divide-y divide-slate-100 dark:divide-white/5 rounded-xl bg-slate-50 dark:bg-white/5 overflow-hidden">
                        {blockedUsers.map((b) => (
                          <div key={b.id} className="px-3 py-2.5 flex items-center gap-2.5">
                            <Avatar src={b.avatarUrl} name={b.name} color={b.avatarColor} sizeClass="w-8 h-8 text-xs" />
                            <div className="flex-1 min-w-0 text-xs font-medium truncate">{b.name}</div>
                            <button
                              type="button"
                              onClick={() => handleUnblockUser(b.id)}
                              className="px-2.5 py-1 rounded-lg bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-[11px] font-semibold transition"
                            >
                              Unblock
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Block a user</div>
                      <input
                        value={blockSearch}
                        onChange={(e) => setBlockSearch(e.target.value)}
                        placeholder="Search contacts or chats to block…"
                        className="w-full bg-slate-100 dark:bg-[#141a22] rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                      />
                      <div className="max-h-40 overflow-y-auto thin-scroll divide-y divide-slate-100 dark:divide-white/5 rounded-xl border border-slate-100 dark:border-white/5">
                        {(() => {
                          const poolMap = new Map();
                          contacts.forEach((ct) => {
                            const p = ct.contactId;
                            if (p?._id && String(p._id) !== String(user?.id)) {
                              poolMap.set(String(p._id), {
                                id: String(p._id),
                                name: ct.nickname || p.name || "User",
                                avatarUrl: p.avatarUrl || "",
                                avatarColor: p.avatarColor || "#00a884",
                              });
                            }
                          });
                          chats.forEach((ch) => {
                            if (!ch.isGroup) {
                              const p = getPeer(ch);
                              if (p?._id && String(p._id) !== String(user?.id) && !poolMap.has(String(p._id))) {
                                poolMap.set(String(p._id), {
                                  id: String(p._id),
                                  name: p.name || "User",
                                  avatarUrl: p.avatarUrl || "",
                                  avatarColor: p.avatarColor || "#00a884",
                                });
                              }
                            }
                          });
                          const q = blockSearch.trim().toLowerCase();
                          const candidates = Array.from(poolMap.values()).filter(
                            (p) => !isUserBlocked(p.id) && (!q || p.name.toLowerCase().includes(q))
                          );
                          if (candidates.length === 0) {
                            return (
                              <div className="p-3 text-center text-[11px] text-slate-400">
                                No matching users to block.
                              </div>
                            );
                          }
                          return candidates.slice(0, 12).map((p) => (
                            <div key={p.id} className="px-3 py-2 flex items-center gap-2.5">
                              <Avatar src={p.avatarUrl} name={p.name} color={p.avatarColor} sizeClass="w-8 h-8 text-xs" />
                              <div className="flex-1 min-w-0 text-xs font-medium truncate">{p.name}</div>
                              <button
                                type="button"
                                onClick={() => handleBlockUser(p)}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-[11px] font-semibold transition"
                              >
                                Block
                              </button>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Encryption controls */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    <label className="flex items-center justify-between p-4 cursor-pointer">
                      <div>
                        <div className="text-sm font-medium">End-to-End Encryption</div>
                        
                      </div>
                      <input
                        type="checkbox"
                        checked={devConfig.enableE2EE}
                        onChange={(e) => setDevConfig((d) => ({ ...d, enableE2EE: e.target.checked }))}
                        className="w-4 h-4 accent-cf-accent"
                      />
                    </label>
                    <label className="flex items-center justify-between p-4 cursor-pointer">
                      <span className="text-sm font-medium">Show Encryption UI</span>
                      <input
                        type="checkbox"
                        checked={devConfig.showEncryptionUI}
                        onChange={(e) => setDevConfig((d) => ({ ...d, showEncryptionUI: e.target.checked }))}
                        className="w-4 h-4 accent-cf-accent"
                      />
                    </label>
                    <label className="flex items-center justify-between p-4 cursor-pointer">
                      <span className="text-sm font-medium">Inspect Ciphertext</span>
                      <input
                        type="checkbox"
                        checked={devConfig.showCiphertext}
                        onChange={(e) => setDevConfig((d) => ({ ...d, showCiphertext: e.target.checked }))}
                        className="w-4 h-4 accent-cf-accent"
                      />
                    </label>
                  </div>
                </div>
              )}

              {settingsPage === "storage" && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    <div className="p-4 flex items-center justify-between text-sm">
                      <span className="text-slate-500 dark:text-slate-400">Cached chats</span>
                      <span className="font-semibold">{chats.length}</span>
                    </div>
                    <div className="p-4 flex items-center justify-between text-sm">
                      <span className="text-slate-500 dark:text-slate-400">Cached message threads</span>
                      <span className="font-semibold">{Object.keys(msgCacheRef.current || {}).length}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      msgCacheRef.current = {};
                      try {
                        localStorage.removeItem("cf_msgs_cache_v1");
                        localStorage.removeItem("cf_chats_cache_v1");
                        localStorage.removeItem("cf_contacts_cache_v1");
                      } catch {}
                      showToast("Local cache cleared");
                    }}
                    className="w-full py-3 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-500 font-semibold text-sm transition"
                  >
                    Clear local message cache
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN PROFILE PHOTO LIGHTBOX (long-press any avatar) */}
      {avatarLightbox && (
        <div
          onClick={() => setAvatarLightbox(null)}
          className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 cursor-pointer"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAvatarLightbox(null);
            }}
            aria-label="Close profile photo"
            className="fixed top-5 right-5 z-[85] w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center gap-4 max-w-[90vw]">
            {avatarLightbox.src ? (
              <img
                src={avatarLightbox.src}
                alt={avatarLightbox.name || "Profile photo"}
                className="max-w-[85vw] max-h-[72dvh] rounded-3xl object-contain shadow-2xl border border-white/10"
              />
            ) : (
              <div
                className="w-56 h-56 sm:w-64 sm:h-64 rounded-full text-white text-7xl font-bold flex items-center justify-center shadow-2xl"
                style={{ backgroundColor: avatarLightbox.color || "#00a884" }}
              >
                {getFirstLetter(avatarLightbox.name)}
              </div>
            )}
            <div className="text-base font-semibold text-white tracking-tight">
              {avatarLightbox.name}
            </div>
            
          </div>
        </div>
      )}

      {/* PROFILE SHARING & SCAN CODE MODAL (Distinct ChatFree Card Design) */}
      {showProfileShare && (
        <div
          onClick={() => setShowProfileShare(false)}
          className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#f2f2f7] dark:bg-[#07090c] border border-black/5 dark:border-white/10 rounded-3xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="px-4 pt-4 pb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowProfileShare(false)}
                className="w-9 h-9 rounded-full bg-white dark:bg-white/10 flex items-center justify-center text-slate-700 dark:text-white shadow-xs transition active:scale-90"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-slate-900 dark:text-white">Profile Card</span>
              <span className="w-9" />
            </div>

            {/* Segmented Switch */}
            <div className="px-4 pb-4">
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/5 dark:bg-white/10">
                <button
                  type="button"
                  onClick={() => setProfileShareTab("share")}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    profileShareTab === "share"
                      ? "bg-white dark:bg-[#161c24] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  My Card
                </button>
                <button
                  type="button"
                  onClick={() => setProfileShareTab("scan")}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    profileShareTab === "scan"
                      ? "bg-white dark:bg-[#161c24] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Scan Code
                </button>
              </div>
            </div>

            {profileShareTab === "share" ? (() => {
              const handleId = user?.phone || user?.email || user?.name || "";
              const shareUrl = `https://chatfree-frontend.vercel.app/?add=${encodeURIComponent(handleId)}`;
              const qrPayload = `chatfree://add?u=${encodeURIComponent(handleId)}`;
              const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(qrPayload)}`;
              return (
                <div className="px-4 pb-5 space-y-4">
                  {/* Distinct ChatFree Floating Pass Card */}
                  <div className="rounded-3xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 overflow-hidden shadow-lg">
                    <div className="h-16 bg-gradient-to-r from-cf-accent via-emerald-500 to-teal-500" />
                    <div className="px-5 pb-5 -mt-10 relative z-10 flex flex-col items-center text-center">
                      <div className="p-1 rounded-full bg-white dark:bg-[#0d1116] shadow-lg ring-2 ring-white dark:ring-[#0d1116]">
                        <Avatar src={user?.avatarUrl} name={user?.name} color={user?.avatarColor} sizeClass="w-20 h-20 text-2xl" disablePreview />
                      </div>
                      <div className="mt-2 text-base font-bold text-slate-900 dark:text-white">{user?.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-full">{handleId}</div>

                      <div className="mt-4 p-3 rounded-2xl bg-white border border-slate-200 shadow-inner relative">
                        <img
                          src={qrImgUrl}
                          alt="Profile QR Code"
                          className="w-44 h-44 object-contain rounded-lg"
                        />
                        <img
                          src={activeAppIcon.src}
                          alt="ChatFree"
                          className="w-9 h-9 rounded-xl object-cover border-2 border-white shadow-md absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                        />
                      </div>

                      <div className="mt-3 px-3 py-1 rounded-full bg-cf-accent/10 text-cf-accent text-[11px] font-semibold truncate max-w-full">
                        chatfree.app/u/{String(handleId).slice(0, 22)}
                      </div>
                    </div>
                  </div>

                  {/* Share Actions */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.share) {
                          navigator.share({
                            title: `Add ${user?.name} on ChatFree`,
                            text: `Chat with me on ChatFree: ${handleId}`,
                            url: shareUrl,
                          }).catch(() => {});
                        } else {
                          navigator.clipboard?.writeText(shareUrl);
                          showToast("Profile link copied");
                        }
                      }}
                      className="py-2.5 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 text-xs font-semibold flex flex-col items-center gap-1 hover:bg-slate-50 dark:hover:bg-[#141a22] transition"
                    >
                      <Share2 className="w-4 h-4 text-cf-accent" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(handleId);
                        showToast("Copied to clipboard");
                      }}
                      className="py-2.5 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 text-xs font-semibold flex flex-col items-center gap-1 hover:bg-slate-50 dark:hover:bg-[#141a22] transition"
                    >
                      <Copy className="w-4 h-4 text-cf-accent" />
                      <span>Copy</span>
                    </button>
                    <a
                      href={`sms:?body=${encodeURIComponent(`Add me on ChatFree: ${shareUrl}`)}`}
                      className="py-2.5 rounded-2xl bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 text-xs font-semibold flex flex-col items-center gap-1 hover:bg-slate-50 dark:hover:bg-[#141a22] transition"
                    >
                      <MessageSquare className="w-4 h-4 text-cf-accent" />
                      <span>SMS</span>
                    </a>
                  </div>
                </div>
              );
            })() : (
              <div className="px-4 pb-5 space-y-3">
                <div className="relative w-full aspect-square max-h-64 rounded-3xl bg-black overflow-hidden flex items-center justify-center border border-white/10">
                  <video ref={profileVideoRef} playsInline muted className="w-full h-full object-cover" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-44 h-44 rounded-3xl border-2 border-cf-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                  </div>
                  {profileScanError && (
                    <div className="absolute inset-0 bg-black/85 p-5 flex flex-col items-center justify-center text-center gap-2">
                      <Camera className="w-7 h-7 text-slate-400" />
                      <div className="text-xs text-slate-300">{profileScanError}</div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    value={profileScanInput}
                    onChange={(e) => setProfileScanInput(e.target.value)}
                    placeholder="Paste link, email, or phone to add"
                    className="flex-1 bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 rounded-2xl px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                  />
                  <button
                    type="button"
                    disabled={profileScanBusy}
                    onClick={() => handleAddByScannedProfile(profileScanInput)}
                    className="px-4 py-2.5 rounded-2xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 disabled:opacity-50 transition"
                  >
                    {profileScanBusy ? "..." : "Add"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BIRTHDAY BROADCAST MODAL (when today is your own birthday) */}
      {bdayBroadcastOpen && (
        <div
          onClick={() => setBdayBroadcastOpen(false)}
          className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎂</span>
                <h3 className="text-sm font-bold">Share Birthday Celebration</h3>
              </div>
              <button
                type="button"
                onClick={() => setBdayBroadcastOpen(false)}
                className="p-1.5 rounded-full bg-black/5 dark:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[
                `🎂 It's my Birthday today! Send some cake & wishes! 🎉`,
                `🥳 Celebrating another year today! Cheers! 🥂✨`,
                `🎁 Birthday vibes today! Drop a reaction! 🎈`,
              ].map((msg, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={bdaySending}
                  onClick={() => broadcastBirthdayToAllChats(msg)}
                  className="w-full p-3 rounded-2xl bg-slate-100 dark:bg-[#141a22] hover:bg-cf-accent/15 text-left text-xs font-medium transition disabled:opacity-50"
                >
                  {msg}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONTACT CONFIRMATION MODAL (also deletes direct chat) */}
      {contactDeleteTarget && (
        <div
          onClick={() => setContactDeleteTarget(null)}
          className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 rounded-3xl p-5 space-y-4 shadow-2xl text-center"
          >
            <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Delete {contactDeleteTarget.name}?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This will remove them from your contacts and delete your direct chat with them.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setContactDeleteTarget(null)}
                className="py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:opacity-80 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteContact(contactDeleteTarget)}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL STARRED MESSAGES MODAL (easy one-tap Reply from Settings) */}
      {showGlobalStarred && (
        <div
          onClick={() => setShowGlobalStarred(false)}
          className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[82vh] bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  <Star className="w-4 h-4 fill-amber-500" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Starred Messages</h3>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {allStarredMessages.length} saved
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGlobalStarred(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto thin-scroll p-4 space-y-2.5">
              {allStarredMessages.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Star className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                  <div className="text-xs text-slate-400">
                    Long-press any message in a chat to star it.
                  </div>
                </div>
              ) : (
                allStarredMessages.map((sm) => (
                  <div
                    key={sm._id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#141a22] border border-black/5 dark:border-white/5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-cf-accent truncate">
                        {sm.chatTitle || sm.senderName || "Chat"}
                      </span>
                      <span className="text-slate-400 shrink-0">{formatTime(sm.createdAt)}</span>
                    </div>
                    <div className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words line-clamp-3">
                      {sm.text || "Media message"}
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleToggleFavoriteMsg(sm)}
                        className="px-3 py-1.5 rounded-xl bg-slate-200/70 dark:bg-white/10 hover:opacity-80 text-[11px] font-semibold text-slate-600 dark:text-slate-300 transition"
                      >
                        Unstar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(sm.text || "");
                          showToast("Copied");
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-200/70 dark:bg-white/10 hover:opacity-80 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 transition"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseStarredMessage(sm)}
                        className="px-3.5 py-1.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-[11px] font-semibold flex items-center gap-1.5 transition"
                      >
                        <SendHorizontal className="w-3.5 h-3.5" />
                        <span>Use</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-APP UPDATE AVAILABLE MODAL — CLEAN SPOTLIGHT UI (MOBILE & WEB) */}
      {updateInfo && !updateDismissedThisLaunch && (
        <div className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[28px] overflow-hidden bg-[#0b0f14] text-white border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            {/* Emerald Mesh Spotlight Header */}
            <div className="relative px-6 pt-6 pb-5 bg-gradient-to-br from-[#062b23] via-[#093d31] to-[#00a884] overflow-hidden">
              <div className="flex items-center gap-3.5">
                <img
                  src={activeAppIcon.src}
                  alt="ChatFree"
                  className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white/25 shadow-lg shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-200/90">
                    New Release
                  </div>
                  <h3 className="text-lg font-extrabold tracking-tight leading-tight truncate">
                    ChatFree {updateInfo.version}
                  </h3>
                </div>
              </div>

              {/* Version Transition Pill */}
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/30 backdrop-blur-xs border border-white/15 text-[11px] font-mono">
                <span className="text-white/65">{APP_VERSION}</span>
                <span className="text-emerald-300">→</span>
                <span className="text-emerald-300 font-bold">{updateInfo.version}</span>
              </div>
            </div>

            {/* Clean Body */}
            <div className="p-5 space-y-4">
              {updateProgress !== null && (
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-slate-200 truncate">{updateStatusText}</span>
                    <span className="text-emerald-400 font-mono shrink-0 ml-2">{updateProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 rounded-full transition-all duration-200"
                      style={{ width: `${updateProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {updateProgress === 100 && updateReadyUrl ? (
                  <a
                    href={updateReadyUrl}
                    download={`ChatFree-${updateInfo.version}.apk`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-[#041b15] text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install {updateInfo.version}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={updateProgress !== null && updateProgress < 100}
                    onClick={handleUpdateNow}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 disabled:opacity-60 text-[#041b15] text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {updateProgress !== null && updateProgress < 100
                        ? `Updating… ${updateProgress}%`
                        : `Update to ${updateInfo.version}`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setUpdateDismissedThisLaunch(true)}
                  className="w-full py-2 rounded-xl text-[11px] font-medium text-slate-400 hover:text-white transition"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRIVATE PIN MODAL */}
      {showPinModal && (
        <div
          onClick={() => setShowPinModal(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-center space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="w-6" />
              <h3 className="text-sm font-semibold">Enter Private Password</h3>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePinSubmit} className="space-y-3">
              <input
                type="password"
                maxLength={4}
                inputMode="numeric"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="••••"
                className="w-full text-center text-xl font-mono tracking-[0.5em] bg-slate-100 dark:bg-cf-headerDark rounded-xl py-2.5 outline-none focus:ring-2 focus:ring-cf-accent"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition">
                Unlock
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setForgotVerifyInput("");
                  setForgotNewPin("");
                  setForgotConfirmPin("");
                  setForgotPinError("");
                  setForgotPinStep(1);
                            setShowForgotPinModal(true);
                }}
                className="text-xs text-cf-accent hover:underline"
              >
                Forgot password?
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FORGOT PRIVATE PASSWORD RESET MODAL */}
      {showForgotPinModal && (
        <div
          onClick={() => {
            setShowForgotPinModal(false);
            setForgotPinStep(1);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0d1116] border border-black/5 dark:border-white/10 rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-cf-accent/15 text-cf-accent flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-semibold">Reset Passcode</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowForgotPinModal(false);
                  setForgotPinStep(1);
                }}
                className="p-1.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-slate-500 dark:text-slate-300 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step Indicator Dots */}
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((st) => (
                <span
                  key={st}
                  className={`h-1.5 rounded-full transition-all ${
                    forgotPinStep === st
                      ? "w-6 bg-cf-accent"
                      : forgotPinStep > st
                      ? "w-2 bg-cf-accent/50"
                      : "w-2 bg-slate-200 dark:bg-white/10"
                  }`}
                />
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (forgotPinStep === 1) {
                  if (!forgotVerifyInput.trim()) {
                    setForgotPinError("Enter your registered email or phone");
                    return;
                  }
                  setForgotPinError("");
                  setForgotPinStep(2);
                } else if (forgotPinStep === 2) {
                  if (forgotNewPin.length !== 4) {
                    setForgotPinError("Enter 4 digits");
                    return;
                  }
                  setForgotPinError("");
                  setForgotPinStep(3);
                } else {
                  handleResetForgottenPin(e);
                }
              }}
              className="space-y-4"
            >
              {forgotPinStep === 1 && (
                <div className="space-y-3">
                  <div className="text-center text-xs text-slate-500 dark:text-slate-400">
                    Verify <span className="font-medium text-slate-800 dark:text-slate-200">{maskAccountId(user?.email || user?.phone)}</span>
                  </div>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={forgotVerifyInput}
                    onChange={(e) => {
                      setForgotPinError("");
                      setForgotVerifyInput(e.target.value);
                    }}
                    placeholder="Registered email or phone"
                    className="w-full bg-slate-100 dark:bg-[#141a22] rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                  />
                </div>
              )}

              {(forgotPinStep === 2 || forgotPinStep === 3) && (
                <div className="space-y-3">
                  <div className="text-center text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {forgotPinStep === 2 ? "Choose new passcode" : "Confirm new passcode"}
                  </div>
                  {(() => {
                    const val = forgotPinStep === 2 ? forgotNewPin : forgotConfirmPin;
                    const setVal = (v) => {
                      const clean = v.replace(/\D/g, "").slice(0, 4);
                      setForgotPinError("");
                      if (forgotPinStep === 2) {
                        setForgotNewPin(clean);
                        if (clean.length === 4) setForgotPinStep(3);
                      } else {
                        setForgotConfirmPin(clean);
                      }
                    };
                    return (
                      <div className="relative flex items-center justify-center gap-3">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          autoComplete="off"
                          autoFocus
                          value={val}
                          onChange={(e) => setVal(e.target.value)}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        {[0, 1, 2, 3].map((idx) => (
                          <div
                            key={idx}
                            className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-xl font-bold transition ${
                              val.length === idx
                                ? "border-cf-accent bg-cf-accent/5"
                                : val.length > idx
                                ? "border-cf-accent/60 bg-slate-50 dark:bg-white/5"
                                : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141a22]"
                            }`}
                          >
                            {val[idx] ? "•" : ""}
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {forgotPinError && (
                <div className="text-center text-xs text-rose-500 font-medium">{forgotPinError}</div>
              )}

              <div className="flex items-center gap-2">
                {forgotPinStep > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotPinError("");
                      setForgotPinStep((s) => Math.max(1, s - 1));
                    }}
                    className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/10 text-xs font-semibold transition"
                  >
                    Back
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-2xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
                >
                  {forgotPinStep === 3 ? "Reset Passcode" : "Continue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECURITY CODE MODAL */}
      {showSecurityModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Security Code</h3>
              <button onClick={() => setShowSecurityModal(false)} className="p-1 rounded-full hover:bg-black/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark font-mono text-xs text-cf-accent leading-6 break-words">
              {safetyNumber || "AES-256-GCM active"}
            </div>
            <button
              onClick={() => setShowSecurityModal(false)}
              className="w-full py-2 rounded-xl bg-cf-accent text-white text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* INCOMING CALL MODAL */}
      {incomingCall && !callState && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-[#111b21] border border-slate-700 rounded-3xl p-6 text-center text-white shadow-2xl space-y-5">
            <div className="flex flex-col items-center gap-3">
              <div className="p-1.5 rounded-full bg-cf-accent/20 animate-pulse">
                <Avatar
                  src={incomingCall.fromUser?.avatarUrl}
                  name={incomingCall.fromUser?.name}
                  color={incomingCall.fromUser?.avatarColor}
                  sizeClass="w-20 h-20 text-2xl"
                />
              </div>
              <div>
                <div className="text-lg font-semibold">{incomingCall.fromUser?.name || "Caller"}</div>
                <div className="text-xs text-cf-accent flex items-center justify-center gap-1.5 mt-1">
                  <PhoneIncoming className="w-3.5 h-3.5" />
                  <span>Incoming {incomingCall.type} Call…</span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                onClick={declineIncomingCall}
                className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-lg transition"
                title="Decline"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
              <button
                onClick={() => acceptIncomingCall(incomingCall)}
                className="w-14 h-14 rounded-full bg-cf-accent hover:bg-cf-accentDark flex items-center justify-center shadow-lg transition"
                title="Accept"
              >
                {incomingCall.type === "Video" ? (
                  <Video className="w-6 h-6" />
                ) : (
                  <Phone className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MULTI-PARTICIPANT VOICE / VIDEO CALL OVERLAY (SOLID OPAQUE) */}
      {callState && (
        <div className="fixed inset-0 z-50 bg-[#0b141a] flex flex-col justify-between px-4 sm:px-6 pt-8 pb-6 text-white safe-top safe-bottom">
          {/* Top Bar */}
          <div className="w-full max-w-2xl mx-auto flex items-center justify-between gap-3 shrink-0 pt-1">
            <div className="min-w-0">
              <div className="text-base font-semibold truncate">
                {callState.type} Call ({callState.participants.length + 1})
              </div>
              <div className="text-xs text-cf-accent font-medium mt-0.5">
                {callState.status === "connected"
                  ? formatDuration(callSeconds)
                  : callState.status === "connecting"
                  ? "Connecting…"
                  : "Calling…"}
              </div>
            </div>
            <button
              onClick={() => setShowAddCallMember((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-slate-700/70 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
            >
              <UserPlus className="w-4 h-4 text-cf-accent" />
              <span>Add person</span>
            </button>
          </div>

          {/* Participants Stage */}
          <div className="relative flex-1 min-h-0 w-full max-w-2xl mx-auto my-5 flex items-center justify-center">
            <div
              className={`w-full h-full max-h-[540px] grid gap-3 ${
                callState.participants.length > 1 ? "grid-cols-2" : "grid-cols-1"
              }`}
            >
              {callState.participants.map((p) => {
                const rStream = remoteStreams[p.id];
                const hasRemoteVideo =
                  callState.type === "Video" && rStream && rStream.getVideoTracks().length > 0;
                return (
                  <div
                    key={p.id}
                    className="relative rounded-3xl bg-[#111b21] border border-slate-800 overflow-hidden flex flex-col items-center justify-center gap-3 p-6 min-h-[220px]"
                  >
                    {rStream && (
                      <StreamMedia
                        stream={rStream}
                        isVideo={hasRemoteVideo}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    {!hasRemoteVideo && (
                      <>
                        <div
                          className={`p-1.5 rounded-full ${
                            callState.status !== "connected" ? "bg-cf-accent/20 animate-pulse" : ""
                          }`}
                        >
                          <Avatar src={p.avatarUrl} name={p.name} color={p.color} sizeClass="w-20 h-20 text-2xl" />
                        </div>
                        <div className="text-center">
                          <div className="text-base font-semibold">{p.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {callState.status === "connected"
                              ? callState.type === "Video"
                                ? "Connected (Audio)"
                                : "Voice connected"
                              : "Ringing…"}
                          </div>
                        </div>
                      </>
                    )}
                    {hasRemoteVideo && (
                      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs font-medium">
                        {p.name}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Local Self-View PIP for Video Calls */}
            {callState.type === "Video" && localStream && !callCameraOff && (
              <div className="absolute bottom-3 right-3 w-28 sm:w-36 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-slate-700 bg-black shadow-2xl">
                <StreamMedia
                  stream={localStream}
                  isVideo
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Add Person Drawer */}
          {showAddCallMember && (
            <div className="w-full max-w-sm mx-auto mb-3 bg-[#111b21] border border-slate-700 rounded-2xl p-3 space-y-2 max-h-52 overflow-y-auto thin-scroll shrink-0">
              <div className="flex items-center justify-between text-xs font-semibold px-1">
                <span>Add to {callState.type.toLowerCase()} call</span>
                <button onClick={() => setShowAddCallMember(false)}>
                  <X className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
              {callablePeople.filter((p) => !callState.participants.some((cp) => cp.id === p.id)).length === 0 ? (
                <div className="text-xs text-slate-400 px-1 py-2">No more contacts available to add.</div>
              ) : (
                callablePeople
                  .filter((p) => !callState.participants.some((cp) => cp.id === p.id))
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addPersonToCall(p)}
                      className="w-full px-2.5 py-2 rounded-xl hover:bg-[#202c33] flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar src={p.avatarUrl} name={p.name} color={p.avatarColor} sizeClass="w-7 h-7 text-xs" />
                        <span className="truncate">{p.name}</span>
                      </div>
                      <span className="text-cf-accent font-semibold">Add</span>
                    </button>
                  ))
              )}
            </div>
          )}

          {/* Call Controls */}
          <div className="flex items-center justify-center gap-4 shrink-0 pt-2">
            <button
              onClick={toggleCallMute}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                callMuted ? "bg-rose-500/20 text-rose-400" : "bg-[#202c33] hover:bg-[#2a3942]"
              }`}
              title={callMuted ? "Unmute mic" : "Mute mic"}
            >
              {callMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            {callState.type === "Video" && (
              <button
                onClick={toggleCallCamera}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                  callCameraOff ? "bg-rose-500/20 text-rose-400" : "bg-[#202c33] hover:bg-[#2a3942]"
                }`}
                title={callCameraOff ? "Turn camera on" : "Turn camera off"}
              >
                {callCameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>
            )}
            <button
              onClick={() => setShowAddCallMember((v) => !v)}
              className="w-12 h-12 rounded-full bg-[#202c33] hover:bg-[#2a3942] flex items-center justify-center transition"
              title="Add person"
            >
              <UserPlus className="w-5 h-5 text-cf-accent" />
            </button>
            <button
              onClick={endActiveCall}
              className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-lg transition"
              title="End call"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      {/* MESSAGE LONG-PRESS ACTION MENU */}
      {actionMsg && (
        <div
          onClick={() => setActionMsg(null)}
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden safe-bottom"
          >
            <div className="px-3 py-2.5 bg-cf-headerLight dark:bg-cf-headerDark border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1 text-lg">
              <div className="flex items-center gap-2 overflow-x-auto thin-scroll">
                {QUICK_REACTIONS.map((em) => (
                  <button
                    key={em}
                    onClick={() => {
                      handleReact(actionMsg._id, em);
                      setActionMsg(null);
                    }}
                    className="hover:scale-125 transition shrink-0"
                  >
                    {em}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEmojiTargetMsgId(actionMsg._id);
                    setCustomEmojiInput("");
                    setShowAddEmojiModal(true);
                  }}
                  className="w-7 h-7 rounded-full bg-slate-200/80 dark:bg-cf-hoverDark hover:bg-cf-accent/20 text-cf-accent flex items-center justify-center shrink-0 transition"
                  title="Add custom emoji"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setActionMsg(null)}
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-1.5 divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {parseMediaMessage(actionMsg.text) && (
                <button
                  onClick={() => {
                    const media = parseMediaMessage(actionMsg.text);
                    downloadMediaFile(media.url, media.name);
                    setActionMsg(null);
                    showToast("Saving...");
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-cf-hoverDark rounded-xl transition text-left text-cf-accent font-medium"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Save {parseMediaMessage(actionMsg.text).kind === "video" ? "video" : parseMediaMessage(actionMsg.text).kind === "image" ? "photo" : "file"}
                  </span>
                </button>
              )}
              {!parseMediaMessage(actionMsg.text) && (
                <button
                  onClick={() => handleCopyMessage(actionMsg)}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-cf-hoverDark rounded-xl transition text-left"
                >
                  <Copy className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                  <span>Copy</span>
                </button>
              )}
              <button
                onClick={() => {
                  setForwardMsg(actionMsg);
                  setActionMsg(null);
                }}
                className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-cf-hoverDark rounded-xl transition text-left"
              >
                <Forward className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                <span>Forward</span>
              </button>
              <button
                onClick={() => handleToggleFavoriteMsg(actionMsg)}
                className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-cf-hoverDark rounded-xl transition text-left"
              >
                <Star className="w-4 h-4 text-amber-400" />
                <span>{favMessageIds.includes(actionMsg._id) ? "Unfavorite" : "Favorite"}</span>
              </button>
              <button
                onClick={() => {
                  setReplyTarget(actionMsg);
                  setEditTarget(null);
                  setActionMsg(null);
                  textareaRef.current?.focus();
                }}
                className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-cf-hoverDark rounded-xl transition text-left"
              >
                <CornerUpLeft className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                <span>Reply</span>
              </button>
              {(actionMsg.senderId?._id || actionMsg.senderId) === user.id && (
                <button
                  onClick={() => {
                    setEditTarget(actionMsg);
                    setReplyTarget(null);
                    setDraft(actionMsg.text || "");
                    setActionMsg(null);
                    setTimeout(() => {
                      textareaRef.current?.focus();
                      autoResizeComposer(textareaRef.current);
                    }, 0);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-cf-hoverDark rounded-xl transition text-left"
                >
                  <Pencil className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                  <span>Edit</span>
                </button>
              )}
              <button
                onClick={() => handleDeleteMessage(actionMsg)}
                className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-rose-500/10 text-rose-500 rounded-xl transition text-left"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete for me</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORWARD MESSAGE MODAL */}
      {forwardMsg && (
        <div
          onClick={() => setForwardMsg(null)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 bg-cf-headerLight dark:bg-cf-headerDark flex items-center justify-between">
              <h3 className="text-sm font-semibold">Forward to</h3>
              <button onClick={() => setForwardMsg(null)} className="p-1 rounded-full hover:bg-black/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto thin-scroll divide-y divide-slate-100 dark:divide-slate-800">
              {chats.map((c) => (
                <button
                  key={c._id}
                  onClick={() => handleForwardToChat(c)}
                  className="w-full px-4 py-3 text-left text-sm hover:bg-slate-100 dark:hover:bg-cf-hoverDark flex items-center justify-between"
                >
                  <span>{getChatTitle(c)}</span>
                  {c.isPrivate && <Lock className="w-3.5 h-3.5 text-cf-accent" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CREATE GROUP MODAL — REDESIGNED */}
      {showCreateGroup && (() => {
        const pool = allGroupUsers.length ? allGroupUsers : contacts;
        const q = groupUserSearch.trim().toLowerCase();
        const filteredPool = pool.filter((u) => {
          if (!q) return true;
          return (
            u.name?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q) ||
            u.phone?.toLowerCase().includes(q)
          );
        });
        const selectedUsers = pool.filter((u) => groupSelectedIds.includes(u.id));
        const toggleMember = (id) =>
          setGroupSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          );
        const initials = (groupNameInput || "")
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();

        return (
          <div
            onClick={() => setShowCreateGroup(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[88vh] bg-white dark:bg-[#0b0f14] border border-black/5 dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              {/* Top Bar */}
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-cf-accent/15 text-cf-accent flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                      New Group
                    </h3>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {groupSelectedIds.length} {groupSelectedIds.length === 1 ? "member" : "members"} selected
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateGroup} className="flex-1 min-h-0 flex flex-col">
                <div className="p-5 pb-3 space-y-3.5 shrink-0">
                  {/* Live Group Avatar + Name */}
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cf-accent to-teal-500 text-white font-bold text-lg flex items-center justify-center shadow-md shrink-0">
                      {initials || <Users className="w-6 h-6" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <input
                        required
                        value={groupNameInput}
                        onChange={(e) => setGroupNameInput(e.target.value)}
                        placeholder="Group name (e.g. Friends, Team)"
                        className="w-full bg-slate-100 dark:bg-[#141a22] rounded-2xl px-4 py-3 text-base sm:text-sm font-medium outline-none focus:ring-2 focus:ring-cf-accent"
                      />
                    </div>
                  </div>

                  {/* Selected Members Chip Strip */}
                  {selectedUsers.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 thin-scroll">
                      {selectedUsers.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleMember(u.id)}
                          className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-cf-accent/15 text-cf-accent text-xs font-semibold shrink-0 hover:bg-cf-accent/25 transition"
                        >
                          <Avatar src={u.avatarUrl} name={u.name} color={u.avatarColor} sizeClass="w-5 h-5 text-[9px]" />
                          <span className="max-w-[90px] truncate">{u.name}</span>
                          <X className="w-3 h-3 opacity-75" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Search Pill */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={groupUserSearch}
                      onChange={(e) => setGroupUserSearch(e.target.value)}
                      placeholder="Search people to add..."
                      className="w-full bg-slate-100 dark:bg-[#141a22] rounded-2xl pl-9 pr-9 py-2.5 text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                    />
                    {groupUserSearch && (
                      <button
                        type="button"
                        onClick={() => setGroupUserSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Member Picker List */}
                <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-5 pb-3 space-y-1.5">
                  {filteredPool.length === 0 ? (
                    <div className="py-8 text-xs text-slate-400 text-center">
                      No matching people found.
                    </div>
                  ) : (
                    filteredPool.map((c) => {
                      const checked = groupSelectedIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleMember(c.id)}
                          className={`w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left border transition ${
                            checked
                              ? "bg-cf-accent/10 border-cf-accent/40"
                              : "bg-slate-50/70 dark:bg-[#11161d] border-transparent hover:bg-slate-100 dark:hover:bg-[#161d26]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar src={c.avatarUrl} name={c.name} color={c.avatarColor} sizeClass="w-9 h-9 text-xs" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {c.name}
                              </div>
                              {(c.phone || c.email) && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {c.phone || c.email}
                                </div>
                              )}
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition ${
                              checked
                                ? "bg-cf-accent border-cf-accent text-white"
                                : "border-slate-300 dark:border-white/20"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Sticky Footer */}
                <div className="p-4 border-t border-slate-100 dark:border-white/5 shrink-0">
                  <button
                    type="submit"
                    disabled={groupCreating}
                    className="w-full py-3 rounded-2xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-bold shadow-lg shadow-cf-accent/20 transition disabled:opacity-60"
                  >
                    {groupCreating
                      ? "Creating group…"
                      : groupSelectedIds.length > 0
                      ? `Create Group (${groupSelectedIds.length})`
                      : "Create Group"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ADD / IMPORT CUSTOM EMOJI MODAL */}
      {showAddEmojiModal && (
        <div
          onClick={() => setShowAddEmojiModal(false)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Add or Import Emojis</h3>
              <button
                type="button"
                onClick={() => setShowAddEmojiModal(false)}
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomEmojis} className="space-y-3">
              <input
                value={customEmojiInput}
                onChange={(e) => setCustomEmojiInput(e.target.value)}
                placeholder="Paste any emojis (e.g. 🥳🦄🫶🔥)"
                className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2.5 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
              >
                Add Emojis
              </button>
            </form>
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <label className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark hover:opacity-90 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition">
                <Plus className="w-3.5 h-3.5 text-cf-accent" />
                <span>Import from .txt or .json file</span>
                <input type="file" accept=".txt,.json" onChange={handleImportEmojiFile} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN IMAGE VIEWER + SAVE MODAL */}
      {mediaPreview && (
        <div
          onClick={() => setMediaPreview(null)}
          className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4 gap-4"
        >
          <div className="w-full max-w-3xl flex items-center justify-between text-white">
            <span className="text-xs font-medium truncate">{mediaPreview.name}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  downloadMediaFile(mediaPreview.url, mediaPreview.name);
                }}
                className="px-3 py-1.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => setMediaPreview(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {mediaPreview.kind === "video" ? (
            <video
              src={mediaPreview.url}
              controls
              autoPlay
              playsInline
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[82dvh] rounded-2xl bg-black shadow-2xl"
            />
          ) : (
            <img
              src={mediaPreview.url}
              alt={mediaPreview.name}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[82dvh] rounded-2xl object-contain shadow-2xl"
            />
          )}
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-5 z-50 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-slate-700 max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
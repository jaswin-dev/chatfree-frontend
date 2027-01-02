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
} from "lucide-react";
import { DEV_CONFIG as ENV_DEV_CONFIG } from "./config/devConfig.js";
import { apiRequest } from "./services/api.js";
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

const Avatar = React.memo(function Avatar({ src, name, color = "#00a884", sizeClass = "w-9 h-9 text-sm" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || ""}
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full text-white font-semibold flex items-center justify-center shrink-0`}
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

function playNotificationTone(kind = "message") {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = kind === "call" ? [660, 880, 660, 880] : [587.33, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.13);
    });
    setTimeout(() => ctx.close().catch(() => {}), 900);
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
        new Notification(title, { body, icon: "./logo.jpg" });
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
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cf_theme", dark ? "dark" : "light");
  }, [dark]);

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
    try {
      const { conversation } = await apiRequest(`/api/chats/${chat._id}/accept`, {
        method: "POST",
        token,
      });
      setChats((prev) => prev.map((c) => (c._id === conversation._id ? conversation : c)));
      setActiveChat(conversation);
      activeChatRef.current = conversation;
      socketRef.current?.emit("conversation:join", conversation._id);
      openChat(conversation);
      showToast(`Joined ${conversation.groupName}`);
    } catch (err) {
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

  // Swipe right-to-left & long-press handlers for chat rows
  function getEventXY(e) {
    const t = e.touches?.[0] || e.changedTouches?.[0] || e;
    return { x: t.clientX ?? 0, y: t.clientY ?? 0 };
  }

  function handleChatPointerDown(chat, e) {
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
      handleReact(msg._id, "❤️");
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
    setFavMessageIds((prev) => {
      const exists = prev.includes(msg._id);
      showToast(exists ? "Removed from Favorites" : "Added to Favorites");
      return exists ? prev.filter((id) => id !== msg._id) : [msg._id, ...prev];
    });
    setActionMsg(null);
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
      const { user: updated } = await apiRequest("/api/auth/profile", {
        method: "PUT",
        token,
        body: { name: setName.trim(), about: setAbout.trim() },
      });
      setUser(updated);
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
            src="./brand-banner.jpg"
            alt={ENV_DEV_CONFIG.APP_NAME}
            className="w-72 sm:w-96 max-w-[85vw] h-auto object-contain select-none"
          />
          <div className="w-44 h-1 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-cf-accent rounded-full cf-splash-bar" />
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
                src="./logo.jpg"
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
        {tab === "contacts" && (
          <form
            onSubmit={handleAddContact}
            className="p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-cf-headerDark/40 space-y-2 shrink-0"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <UserPlus className="w-3.5 h-3.5 text-cf-accent" />
              <span>Add person by email, number, or name</span>
            </div>
            <input
              value={addIdentifier}
              onChange={(e) => setAddIdentifier(e.target.value)}
              placeholder="Email, phone (+91...), or name"
              required
              className="w-full bg-white dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-cf-accent"
            />
            <div className="flex gap-1.5">
              <input
                value={addNickname}
                onChange={(e) => setAddNickname(e.target.value)}
                placeholder="Nickname (optional)"
                className="flex-1 min-w-0 bg-white dark:bg-cf-headerDark border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-cf-accent"
              />
              <button
                type="submit"
                disabled={addLoading}
                className="px-3.5 py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold shrink-0 disabled:opacity-50"
              >
                {addLoading ? "..." : "Add"}
              </button>
            </div>
            {addError && <div className="text-[11px] text-rose-500">{addError}</div>}
          </form>
        )}

        {/* Sidebar List */}
        <div className="flex-1 min-h-0 overflow-y-auto thin-scroll divide-y divide-slate-100 dark:divide-slate-800/70">
          {tab === "contacts" ? (
            filteredContacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No contacts added yet. Enter a person's email, phone number, or name above to add them.
              </div>
            ) : (
              filteredContacts.map((c) => (
                <div key={c.id} className="px-3.5 py-3 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={c.avatarUrl} name={c.name} color={c.avatarColor} sizeClass="w-10 h-10 text-sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{c.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {c.phone || c.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => startChat(c.id, false)}
                      className="px-2.5 py-1 rounded-lg bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-medium"
                    >
                      Chat
                    </button>
                    <button
                      onClick={() => startChat(c.id, true)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-cf-hoverDark text-xs font-medium"
                    >
                      Private
                    </button>
                  </div>
                </div>
              ))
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

            {/* Messages */}
            <div
              onClick={() => {
                setShowEmoji(false);
                setShowFavorites(false);
                setQuickBarMsgId(null);
              }}
              className="flex-1 min-h-0 overflow-y-auto thin-scroll px-3 py-3 sm:px-7 sm:py-4 space-y-2.5 chat-pattern"
            >
              {messages.map((m) => {
                const mine = (m.senderId?._id || m.senderId) === user.id;
                const isStarred = favMessageIds.includes(m._id);
                const replySrc = m.replyTo ? messages.find((x) => x._id === m.replyTo) : null;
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
                      className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 text-sm shadow-sm cursor-pointer ${
                        mine
                          ? "bg-cf-outLight dark:bg-cf-outDark text-slate-900 dark:text-white rounded-br-sm"
                          : "bg-white dark:bg-cf-headerDark text-slate-900 dark:text-slate-100 rounded-bl-sm"
                      }`}
                    >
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
                      <div className="text-xs text-slate-400">Long-press a message to favorite it.</div>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {starredMessages.map((sm) => (
                          <div key={sm._id} className="p-2 rounded-lg bg-slate-100 dark:bg-cf-hoverDark truncate">
                            {sm.text}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Pending Group Invitation Action Bar OR Fixed Auto-expanding Composer */}
            {isPendingGroupMember(activeChat) ? (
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
                src="./brand-banner.jpg"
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
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="px-5 py-3.5 bg-cf-headerLight dark:bg-cf-headerDark flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold">Settings</h2>
              <button onClick={() => setShowSettings(false)} className="p-1.5 rounded-full hover:bg-black/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSettings} className="p-5 space-y-4 overflow-y-auto thin-scroll">
              <div className="flex items-center gap-4">
                <Avatar src={user.avatarUrl} name={user.name} color={user.avatarColor} sizeClass="w-16 h-16 text-xl" />
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Profile photo</div>
                  {avatarUploadProgress !== null && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-cf-accent font-semibold">
                        <span>Uploading photo…</span>
                        <span>{avatarUploadProgress}%</span>
                      </div>
                      <div className="w-40 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full bg-cf-accent rounded-full transition-all duration-150"
                          style={{ width: `${avatarUploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 rounded-lg bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-medium cursor-pointer transition">
                      Upload photo
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-cf-headerDark text-xs font-medium hover:opacity-80"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Name</label>
                  <input
                    required
                    value={setName}
                    onChange={(e) => setSetName(e.target.value)}
                    className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Account</label>
                  <input
                    disabled
                    value={user.phone || user.email || ""}
                    className="w-full bg-slate-100/60 dark:bg-cf-headerDark/60 rounded-xl px-3.5 py-2 text-xs text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">About</label>
                  <input
                    value={setAbout}
                    onChange={(e) => setSetAbout(e.target.value)}
                    className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                  />
                </div>
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark">
                    <div className="flex items-center gap-2 min-w-0">
                      <Lock className="w-4 h-4 text-cf-accent shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold">Private chat password</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tracking-widest">
                          •••• (Protected)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangePinForm((v) => !v);
                        setCurrentPinInput("");
                        setNewPinInput("");
                        setConfirmPinInput("");
                        setPinChangeError("");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cf-accent/15 hover:bg-cf-accent/25 text-cf-accent text-xs font-semibold shrink-0 transition"
                    >
                      {showChangePinForm ? "Cancel" : "Change password"}
                    </button>
                  </div>

                  {showChangePinForm && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-cf-headerDark/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        autoComplete="off"
                        value={currentPinInput}
                        onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, ""))}
                        placeholder="Current 4-digit password"
                        className="w-full bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs font-mono tracking-widest outline-none focus:border-cf-accent"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        autoComplete="off"
                        value={newPinInput}
                        onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ""))}
                        placeholder="New 4-digit password"
                        className="w-full bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs font-mono tracking-widest outline-none focus:border-cf-accent"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        autoComplete="off"
                        value={confirmPinInput}
                        onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ""))}
                        placeholder="Confirm new password"
                        className="w-full bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs font-mono tracking-widest outline-none focus:border-cf-accent"
                      />
                      {pinChangeError && (
                        <div className="text-[11px] text-rose-500">{pinChangeError}</div>
                      )}
                      <button
                        type="button"
                        onClick={handleUpdatePrivatePin}
                        className="w-full py-2 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
                      >
                        Update private password
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSettings(false);
                          setForgotVerifyInput("");
                          setForgotNewPin("");
                          setForgotConfirmPin("");
                          setForgotPinError("");
                          setShowForgotPinModal(true);
                        }}
                        className="w-full text-[11px] text-cf-accent hover:underline pt-0.5"
                      >
                        Forgot current private password?
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="font-semibold text-slate-500 dark:text-slate-400">Appearance</div>
                <button
                  type="button"
                  onClick={() => setDark((d) => !d)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark hover:opacity-90 transition"
                >
                  <span className="font-medium">{dark ? "Dark mode" : "Light mode"}</span>
                  {dark ? <Sun className="w-4 h-4 text-cf-accent" /> : <Moon className="w-4 h-4 text-cf-accent" />}
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="font-semibold text-slate-500 dark:text-slate-400">Notifications</div>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark cursor-pointer">
                  <span className="font-medium">Mute all notifications</span>
                  <input
                    type="checkbox"
                    checked={muteAllNotifications}
                    onChange={(e) => setMuteAllNotifications(e.target.checked)}
                    className="w-4 h-4 accent-cf-accent"
                  />
                </label>
                {typeof Notification !== "undefined" && Notification.permission !== "granted" && (
                  <button
                    type="button"
                    onClick={() =>
                      Notification.requestPermission().then((p) =>
                        showToast(p === "granted" ? "Notifications enabled" : "Permission not granted")
                      )
                    }
                    className="w-full py-2 px-3 rounded-xl bg-cf-accent/15 text-cf-accent font-medium text-left hover:bg-cf-accent/20 transition"
                  >
                    Enable desktop & browser notifications
                  </button>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="font-semibold text-slate-500 dark:text-slate-400">Developer Controls</div>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark cursor-pointer">
                  <span className="font-medium">End-to-End Encryption</span>
                  <input
                    type="checkbox"
                    checked={devConfig.enableE2EE}
                    onChange={(e) => setDevConfig((d) => ({ ...d, enableE2EE: e.target.checked }))}
                    className="w-4 h-4 accent-cf-accent"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark cursor-pointer">
                  <span className="font-medium">Show Encryption UI</span>
                  <input
                    type="checkbox"
                    checked={devConfig.showEncryptionUI}
                    onChange={(e) => setDevConfig((d) => ({ ...d, showEncryptionUI: e.target.checked }))}
                    className="w-4 h-4 accent-cf-accent"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-cf-headerDark cursor-pointer">
                  <span className="font-medium">Inspect Ciphertext</span>
                  <input
                    type="checkbox"
                    checked={devConfig.showCiphertext}
                    onChange={(e) => setDevConfig((d) => ({ ...d, showCiphertext: e.target.checked }))}
                    className="w-4 h-4 accent-cf-accent"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white font-semibold text-xs transition">
                  Save
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-semibold text-xs transition"
                >
                  Log out
                </button>
              </div>
            </form>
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
          onClick={() => setShowForgotPinModal(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Reset Private Password</h3>
              <button
                type="button"
                onClick={() => setShowForgotPinModal(false)}
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verify your ChatFree account ({maskAccountId(user?.email || user?.phone)}) to set a new 4-digit private password.
            </p>
            <form onSubmit={handleResetForgottenPin} className="space-y-2.5">
              <input
                type="text"
                required
                value={forgotVerifyInput}
                onChange={(e) => setForgotVerifyInput(e.target.value)}
                placeholder="Enter your registered email or phone"
                className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2.5 text-base sm:text-xs outline-none focus:ring-2 focus:ring-cf-accent"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={forgotNewPin}
                onChange={(e) => setForgotNewPin(e.target.value.replace(/\D/g, ""))}
                placeholder="New 4-digit password"
                className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2.5 text-base sm:text-xs font-mono tracking-widest outline-none focus:ring-2 focus:ring-cf-accent"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={forgotConfirmPin}
                onChange={(e) => setForgotConfirmPin(e.target.value.replace(/\D/g, ""))}
                placeholder="Confirm new password"
                className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2.5 text-base sm:text-xs font-mono tracking-widest outline-none focus:ring-2 focus:ring-cf-accent"
              />
              {forgotPinError && <div className="text-xs text-rose-500">{forgotPinError}</div>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition"
              >
                Verify & Reset Password
              </button>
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

      {/* CREATE GROUP MODAL */}
      {showCreateGroup && (
        <div
          onClick={() => setShowCreateGroup(false)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-cf-panelDark border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 bg-cf-headerLight dark:bg-cf-headerDark flex items-center justify-between">
              <h3 className="text-sm font-semibold">Create Group</h3>
              <button
                type="button"
                onClick={() => setShowCreateGroup(false)}
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Group name
                </label>
                <input
                  required
                  value={groupNameInput}
                  onChange={(e) => setGroupNameInput(e.target.value)}
                  placeholder="e.g. Friends, Project Team"
                  className="w-full bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3.5 py-2 text-base sm:text-sm outline-none focus:ring-2 focus:ring-cf-accent"
                />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Invite members ({groupSelectedIds.length} selected)
                </div>
                <input
                  value={groupUserSearch}
                  onChange={(e) => setGroupUserSearch(e.target.value)}
                  placeholder="Search users..."
                  className="w-full mb-2 bg-slate-100 dark:bg-cf-headerDark rounded-xl px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cf-accent"
                />
                <div className="max-h-52 overflow-y-auto thin-scroll divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
                  {(allGroupUsers.length ? allGroupUsers : contacts).filter((u) => {
                    const q = groupUserSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      u.name?.toLowerCase().includes(q) ||
                      u.email?.toLowerCase().includes(q) ||
                      u.phone?.toLowerCase().includes(q)
                    );
                  }).length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center">
                      No users found.
                    </div>
                  ) : (
                    (allGroupUsers.length ? allGroupUsers : contacts)
                      .filter((u) => {
                        const q = groupUserSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          u.name?.toLowerCase().includes(q) ||
                          u.email?.toLowerCase().includes(q) ||
                          u.phone?.toLowerCase().includes(q)
                        );
                      })
                      .map((c) => {
                      const checked = groupSelectedIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-cf-hoverDark"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar src={c.avatarUrl} name={c.name} color={c.avatarColor} sizeClass="w-7 h-7 text-xs" />
                            <span className="text-xs font-medium truncate">{c.name}</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setGroupSelectedIds((prev) =>
                                prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                              )
                            }
                            className="w-4 h-4 accent-cf-accent"
                          />
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={groupCreating}
                className="w-full py-2.5 rounded-xl bg-cf-accent hover:bg-cf-accentDark text-white text-xs font-semibold transition disabled:opacity-60"
              >
                {groupCreating ? "Creating..." : "Create Group & Send Invites"}
              </button>
            </form>
          </div>
        </div>
      )}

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
const KEY_STORAGE = "chatfree_identity_keypair_v1";

function bufToB64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function b64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function getOrCreateIdentityKeyPair() {
  const saved = localStorage.getItem(KEY_STORAGE);
  if (saved) {
    const parsed = JSON.parse(saved);
    const privateKey = await crypto.subtle.importKey("jwk", parsed.privateJwk, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
    const publicKey = await crypto.subtle.importKey("jwk", parsed.publicJwk, { name: "ECDH", namedCurve: "P-256" }, true, []);
    return { privateKey, publicKey, publicJwk: parsed.publicJwk };
  }
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  localStorage.setItem(KEY_STORAGE, JSON.stringify({ publicJwk, privateJwk }));
  return { privateKey: pair.privateKey, publicKey: pair.publicKey, publicJwk };
}

export async function deriveSharedAesKey(myPrivateKey, peerPublicJwk) {
  const peerPublicKey = await crypto.subtle.importKey("jwk", peerPublicJwk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: peerPublicKey }, myPrivateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

// Deterministic per-conversation AES-256-GCM key bound strictly to that conversation's exact participants
export async function deriveConversationAesKey(conversationId, participantIds = []) {
  const sorted = [...participantIds].map(String).sort().join(":");
  const material = new TextEncoder().encode(`chatfree-e2ee-v2:${conversationId}:${sorted}`);
  const hash = await crypto.subtle.digest("SHA-256", material);
  return crypto.subtle.importKey("raw", hash, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptText(aesKey, plaintext) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, new TextEncoder().encode(plaintext));
  return { ciphertext: bufToB64(encrypted), iv: bufToB64(iv) };
}

export async function decryptText(aesKey, ciphertext, iv) {
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBuf(iv) }, aesKey, b64ToBuf(ciphertext));
  return new TextDecoder().decode(decrypted);
}

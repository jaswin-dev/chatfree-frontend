const API_BASE = (import.meta.env.VITE_API_URL || "https://chatfree-backend0100-git-main-jaswin2.vercel.app").replace(/\/$/, "");

export async function apiRequest(path, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error("Cannot reach the ChatFree server. Check the backend deployment and try again.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Server request failed (${res.status}). Please try again.`);
  }
  return data;
}
export { API_BASE };

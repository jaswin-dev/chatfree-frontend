export const DEV_CONFIG = {
  APP_NAME: "ChatFree",
  ENABLE_E2EE: (import.meta.env.VITE_ENABLE_E2EE ?? "true") === "true",
  SHOW_ENCRYPTION_UI: (import.meta.env.VITE_SHOW_ENCRYPTION_UI ?? "false") === "true",
};

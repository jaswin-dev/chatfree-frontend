// Free Cloudinary Unsigned Upload helper with real-time upload progress (XHR)
// Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in client/.env

const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "").trim();
const UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "").trim();

export function isCloudinaryConfigured() {
  return Boolean(CLOUD_NAME && UPLOAD_PRESET);
}

export function uploadToCloudinary(file, { folder = "chatfree", onProgress } = {}) {
  if (!file) return Promise.reject(new Error("No file selected"));

  const kind = file.type?.startsWith("image/")
    ? "image"
    : file.type?.startsWith("video/")
    ? "video"
    : "file";

  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", UPLOAD_PRESET);
      if (folder) formData.append("folder", folder);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onProgress === "function") {
          const pct = Math.min(99, Math.max(1, Math.round((ev.loaded / ev.total) * 100)));
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText || "{}");
        } catch {
          data = {};
        }
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          onProgress?.(100);
          resolve({
            url: data.secure_url,
            kind,
            name: file.name || `upload.${data.format || "bin"}`,
            size: file.size || 0,
            via: "cloudinary",
          });
        } else {
          reject(new Error(data?.error?.message || "Cloudinary upload failed"));
        }
      };

      xhr.onerror = () => reject(new Error("Network error while uploading to Cloudinary"));
      xhr.send(formData);
    });
  }

  // Fallback for images when Cloudinary env vars are not yet filled in
  if (kind === "image" && file.size <= 1.5 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onProgress === "function") {
          onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
      reader.onload = () => {
        onProgress?.(100);
        resolve({
          url: String(reader.result || ""),
          kind,
          name: file.name || "image.png",
          size: file.size || 0,
          via: "inline",
        });
      };
      reader.onerror = () => reject(new Error("Could not read image"));
      reader.readAsDataURL(file);
    });
  }

  return Promise.reject(
    new Error(
      "Add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in client/.env to upload videos and large files."
    )
  );
}

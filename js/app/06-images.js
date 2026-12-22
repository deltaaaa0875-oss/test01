// ============================================================================
// 6. IMAGE HANDLING & CLOUDINARY UPLOAD
// จัดการรูปอาหาร ย่อรูป และอัปโหลดขึ้น Cloudinary
// ============================================================================

const isValidImageUrl = url => typeof url === "string" && /^https?:\/\/\S+$/i.test(url.trim());

function toOptimizedCloudinaryUrl(secureUrl) {
  if (typeof secureUrl !== "string") return "";
  const trimmed = secureUrl.trim();
  const marker = "/image/upload/";
  const idx = trimmed.indexOf(marker);
  if (idx === -1 || !/^https:\/\/res\.cloudinary\.com\//i.test(trimmed)) return trimmed;
  const rest = trimmed.slice(idx + marker.length);
  if (/^(f_auto|q_auto|c_fill|w_\d+)/.test(rest)) return trimmed;
  return `${trimmed.slice(0, idx + marker.length)}f_auto,q_auto,c_fill,g_auto,w_720,h_480/${rest}`;
}

function stripCloudinaryTransform(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  const marker = "/image/upload/";
  const idx = trimmed.indexOf(marker);
  if (idx === -1 || !/^https:\/\/res\.cloudinary\.com\//i.test(trimmed)) return "";
  const rest = trimmed.slice(idx + marker.length);
  const stripped = rest.replace(/^[^/]*_(?:auto|fill|fit|scale|limit|pad|crop|thumb|lfill)[^/]*\//, "");
  if (!stripped || stripped === rest) return "";
  return `${trimmed.slice(0, idx + marker.length)}${stripped}`;
}

function formatImageUrlLabel(url) {
  if (!isValidImageUrl(url)) return "";
  try {
    const parsed = new URL(url);
    const tail = parsed.pathname.split("/").filter(Boolean).pop() || "";
    return tail ? `${parsed.hostname}/…/${tail}` : parsed.hostname;
  } catch {
    return url;
  }
}

function resolveItemPhoto(item, state) {
  if (item && isValidImageUrl(item.imageUrl)) return { url: item.imageUrl.trim() };
  if (item && Number.isInteger(item.image) && item.image >= 0 && item.image < 6) return { sprite: item.image };
  const match = state?.menu?.find(entry => (item?.itemId && entry.id === item.itemId) || entry.name === item?.name);
  if (match) {
    if (isValidImageUrl(match.imageUrl)) return { url: match.imageUrl.trim() };
    if (Number.isInteger(match.image) && match.image >= 0 && match.image < 6) return { sprite: match.image };
  }
  return { empty: true };
}

function photo(item, cls = "", state = null) {
  const resolved = resolveItemPhoto(item, state);
  if (resolved.url) {
    const loadMode = /\b(item-modal-photo|cart-thumb)\b/.test(cls) ? "eager" : "lazy";
    return `<div class="food-photo photo-custom is-loading ${cls}" aria-hidden="true"><img src="${escapeHtml(resolved.url)}" alt="" loading="${loadMode}" decoding="async" referrerpolicy="no-referrer"><span class="photo-fallback-icon">${icon("menu")}</span></div>`;
  }
  if (Number.isInteger(resolved.sprite)) {
    return `<div class="food-photo photo-${resolved.sprite} ${cls}" aria-hidden="true"></div>`;
  }
  return `<div class="food-photo photo-empty ${cls}" aria-hidden="true">${icon("menu")}</div>`;
}

async function optimizeImageForUpload(file) {
  if (file.type === "image/gif" || typeof document === "undefined" || typeof createImageBitmap !== "function") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const maxEdge = 1200;
    if (Math.max(width, height) <= maxEdge && file.size <= 350 * 1024) {
      bitmap.close?.();
      return file;
    }
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.82))
      || await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `menu-upload.${ext}`, { type: blob.type });
  } catch {
    return file;
  }
}

async function uploadMenuImageFile(file) {
  const cfg = readCloudinaryConfig();
  if (!isCloudinaryConfigured(cfg)) throw new Error(t("uploadErrNotConfigured"));
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) throw new Error(t("uploadErrInvalidType"));
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(t("uploadErrTooLarge"));

  const prepared = await optimizeImageForUpload(file);
  const body = new FormData();
  body.append("file", prepared, prepared.name || "menu-upload.webp");
  if (cfg.folder) body.append("folder", cfg.folder);

  let endpoint;
  if (cfg.signedEndpoint) {
    // Signed upload: your own backend / edge function signs and forwards the upload.
    endpoint = cfg.signedEndpoint;
  } else {
    body.append("upload_preset", cfg.uploadPreset);
    endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;
  }

  let res;
  try {
    res = await fetch(endpoint, { method: "POST", body });
  } catch {
    throw new Error(t("uploadErrFailed"));
  }

  let data = null;
  try { data = await res.json(); } catch { /* Non-JSON response */ }
  const uploadedUrl = data?.secure_url || data?.url;
  if (!res.ok || !uploadedUrl) {
    if (res.status === 413) throw new Error(t("uploadErrTooLarge"));
    throw new Error(data?.error?.message ? `${t("uploadErrFailed")} (${data.error.message})` : t("uploadErrFailed"));
  }

  return {
    url: toOptimizedCloudinaryUrl(uploadedUrl),
    width: data.width || 720,
    height: data.height || 480,
    bytes: data.bytes || prepared.size
  };
}

function resetUploadPreviewUI({ clearPreviewSrc = false, selectEmptyRadio = false } = {}) {
  const urlInput = dialog.querySelector("#menu-image-url");
  const preview = dialog.querySelector("#menu-upload-preview");
  const previewImg = dialog.querySelector("#menu-upload-img");
  const uploadBtnSpan = dialog.querySelector("#menu-upload-btn span");
  const statusEl = dialog.querySelector("#menu-upload-status");

  if (urlInput) urlInput.value = "";
  if (preview) preview.hidden = true;
  if (clearPreviewSrc && previewImg) previewImg.removeAttribute("src");
  if (uploadBtnSpan) uploadBtnSpan.textContent = t("uploadPhotoBtn");
  if (statusEl) {
    statusEl.textContent = t("uploadPhotoHint");
    statusEl.classList.remove("is-error", "is-success");
  }
  if (selectEmptyRadio) {
    const emptyRadio = dialog.querySelector('#menu-form input[name="image"][value=""]');
    if (emptyRadio) emptyRadio.checked = true;
  }
}

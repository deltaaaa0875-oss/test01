const app = document.querySelector("#app");
const dialog = document.querySelector("#dialog");
const toast = document.querySelector("#toast");
const toastMessage = document.querySelector("#toast-message");
const undoButton = toast.querySelector("[data-action=undo-status]");
const dismissToastButton = toast.querySelector("[data-action=dismiss-toast]");
const stateKey = "krua-na-soi-v1";
const categories = ["จานหลัก", "ของทานเล่น", "เครื่องดื่ม", "ของหวาน"];
const statuses = {
  free: ["โต๊ะว่าง", "free"],
  new: ["ออเดอร์ใหม่", "new"],
  cooking: ["กำลังทำ", "cooking"],
  served: ["เสิร์ฟแล้ว", "served"]
};
const sizeOptions = [
  { id: "regular", label: "ธรรมดา", extra: 0 },
  { id: "special", label: "พิเศษ", extra: 15 },
  { id: "jumbo", label: "จัมโบ้", extra: 30 }
];
const sizeMap = Object.fromEntries(sizeOptions.map(opt => [opt.id, opt]));

const noodleOptions = [
  { id: "sen-lek", label: "เส้นเล็ก" },
  { id: "sen-mee", label: "เส้นหมี่" },
  { id: "bamee", label: "บะหมี่" },
  { id: "sen-yai", label: "เส้นใหญ่" },
  { id: "woonsen", label: "วุ้นเส้น" }
];
const noodleMap = Object.fromEntries(noodleOptions.map(opt => [opt.id, opt]));

const paymentMethods = {
  cash: ["เงินสด", "banknote"],
  qr: ["สแกน QR", "qr"]
};

const supportsSize = item => item.category === "จานหลัก";
const supportsNoodle = item => /ก๋วยเตี๋ยว|เตี๋ยว|บะหมี่|เส้น|noodle|vermicelli|面|麵|粉/i.test(
  [item.name, item.i18n?.th?.name, item.i18n?.en?.name, item.i18n?.zh?.name].filter(Boolean).join(" ")
);

const seedMenu = [
  { id: "m1", name: "ก๋วยเตี๋ยวเรือหมู", category: "จานหลัก", price: 65, description: "น้ำซุปเข้มข้น หอมเครื่องเทศ เสิร์ฟพร้อมลูกชิ้นหมู", image: 0, available: true },
  { id: "m2", name: "ข้าวกะเพราหมูไข่ดาว", category: "จานหลัก", price: 85, description: "กะเพราหมูผัดพริกหอม ๆ กับไข่ดาวกรอบ", image: 1, available: true },
  { id: "m3", name: "เกี๊ยวหมูทอด", category: "ของทานเล่น", price: 55, description: "เกี๊ยวไส้หมูกรอบ เสิร์ฟคู่กับน้ำจิ้มหวาน", image: 2, available: true },
  { id: "m4", name: "ชาไทยเย็น", category: "เครื่องดื่ม", price: 45, description: "ชาไทยหอมเข้ม ชงกับนมสด", image: 3, available: true },
  { id: "m5", name: "ไอศกรีมกะทิ", category: "ของหวาน", price: 49, description: "ไอศกรีมกะทิกลิ่นหอม รสหวานกำลังดี", image: 4, available: true },
  { id: "m6", name: "ก๋วยเตี๋ยวต้มยำ", category: "จานหลัก", price: 75, description: "ต้มยำรสจัดจ้าน หอมมะนาวและถั่วคั่ว", image: 5, available: true }
];
const tableIds = Array.from({ length: 8 }, (_, index) => String(index + 1).padStart(2, "0"));
const initialState = () => {
  const item = (i, qty, extra = {}) => ({
    name: seedMenu[i].name,
    price: seedMenu[i].price,
    image: seedMenu[i].image,
    qty,
    takeaway: false,
    options: [],
    note: "",
    ...extra
  });
  return {
    menu: structuredClone(seedMenu),
    orders: [
      {
        id: 1,
        table: "01",
        status: "new",
        items: [
          item(0, 2, { size: "special", noodle: "sen-lek", price: 80, note: "ไม่เผ็ด ไม่ใส่ผัก" }),
          item(2, 1, { takeaway: true }),
          item(3, 2, { takeaway: true, note: "หวานน้อย" })
        ],
        createdAt: Date.now() - 120000
      },
      {
        id: 2,
        table: "02",
        status: "cooking",
        items: [
          item(1, 2, { size: "special", price: 100, note: "เผ็ดมาก" })
        ],
        createdAt: Date.now() - 480000
      },
      {
        id: 3,
        table: "04",
        status: "served",
        items: [
          item(5, 2, { size: "regular", noodle: "bamee", takeaway: true, note: "แยกน้ำ ไม่ถั่วงอก" }),
          item(3, 1)
        ],
        createdAt: Date.now() - 1260000
      },
      {
        id: 4,
        table: "07",
        status: "cooking",
        items: [
          item(0, 1, { size: "jumbo", noodle: "sen-mee", price: 95 }),
          item(1, 1, { size: "regular", takeaway: true, note: "ไม่เผ็ด" })
        ],
        createdAt: Date.now() - 360000
      }
    ],
    voids: [],
    nextId: 5
  };
};

let memory = initialState();
function readState() {
  try {
    const saved = localStorage.getItem(stateKey);
    if (saved) memory = JSON.parse(saved);
  } catch { /* Keep the current session usable if storage is disabled. */ }
  if (!Array.isArray(memory.voids)) memory.voids = [];
  return memory;
}
function saveState(next) {
  memory = next;
  try {
    localStorage.setItem(stateKey, JSON.stringify(next));
  } catch {
    return false;
  }
  return true;
}
let storageAvailable = saveState(readState());

const params = new URLSearchParams(location.search);
const hasTableParam = params.has("table");
const rawTableParam = (params.get("table") ?? "").trim();
const normalizedTableParam = /^\d{1,2}$/.test(rawTableParam) ? rawTableParam.padStart(2, "0") : rawTableParam;
const customerTable = hasTableParam ? tableIds.find(id => id === normalizedTableParam) : undefined;
const invalidTable = hasTableParam && !customerTable;

const cartStorageKey = customerTable ? `krua-na-soi-cart-${customerTable}` : null;
let cartLineCounter = 1;
function readCart() {
  if (!cartStorageKey) return [];
  try {
    const saved = localStorage.getItem(cartStorageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        cartLineCounter = parsed.reduce((max, line) => Math.max(max, Number(String(line.lineId).replace(/\D/g, "")) || 0), 0) + 1;
        return parsed.map(line => ({
          lineId: line.lineId,
          itemId: line.itemId,
          qty: line.qty || 1,
          takeaway: Boolean(line.takeaway),
          size: line.size || null,
          noodle: line.noodle || null,
          options: Array.isArray(line.options) ? line.options : [],
          note: line.note || ""
        }));
      }
    }
  } catch { /* Ignore storage errors. */ }
  return [];
}
function persistCart() {
  if (!cartStorageKey) return;
  try {
    if (cart.length) localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    else localStorage.removeItem(cartStorageKey);
  } catch { /* Ignore storage errors. */ }
}

let page = "counter";
let selected = "01";
let viewingTable = null;
let staffOrderTable = "01";
let staffOrderReturn = false;
let staffCategory = "all";
let staffMenuQuery = "";
let staffCart = [];
let filter = "all";
let category = "all";
let menuQuery = "";
let customerQuery = "";
let salesQuery = "";
let salesFilter = "all";
let salesPeriod = "day";
let salesDateKey = "";
let salesMonthKey = "";
let selectedPayMethod = "cash";
let draftItem = null;
let cart = readCart();
let toastTimer;
let pendingUndo;
let uploadInProgress = false;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const cloudinaryConfigKey = "krua-na-soi-cloudinary";
// Optional: fill in your Cloudinary credentials below for pre-configured production deployment
const CLOUDINARY_DEFAULTS = {
  cloudName: "we9vphln",
  uploadPreset: "menu_unsigned",
  folder: "menu-items"
};

function readCloudinaryConfig() {
  let saved = {};
  try {
    const raw = localStorage.getItem(cloudinaryConfigKey);
    if (raw) saved = JSON.parse(raw) || {};
  } catch { /* Ignore storage errors. */ }
  return {
    cloudName: String(saved.cloudName || CLOUDINARY_DEFAULTS.cloudName || "").trim(),
    uploadPreset: String(saved.uploadPreset || CLOUDINARY_DEFAULTS.uploadPreset || "").trim(),
    folder: String(saved.folder ?? CLOUDINARY_DEFAULTS.folder ?? "menu-items").trim()
  };
}

function saveCloudinaryConfig(next) {
  const clean = {
    cloudName: String(next.cloudName || "").trim(),
    uploadPreset: String(next.uploadPreset || "").trim(),
    folder: String(next.folder || "").trim()
  };
  try {
    localStorage.setItem(cloudinaryConfigKey, JSON.stringify(clean));
  } catch { /* Ignore storage errors. */ }
  return clean;
}

function isCloudinaryConfigured(cfg = readCloudinaryConfig()) {
  return Boolean(cfg.cloudName && cfg.uploadPreset);
}

const icons = {
  logo: '<path d="M3 13h18a9 9 0 0 1-18 0Zm3 8h12M8 9c-3-3 3-4 0-7m5 7c-3-3 3-4 0-7m5 7c-3-3 3-4 0-7"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
  menu: '<path d="M12 5.5C9 3.5 6 3 3 4v15c3-1 6-.5 9 1.5 3-2 6-2.5 9-1.5V4c-3-1-6-.5-9 1.5v15"/>',
  receipt: '<path d="M5 3l2 2 2-2 3 2 3-2 2 2 2-2v18l-2-2-2 2-3-2-3 2-2-2-2 2zM9 10h6m-6 4h6"/>',
  qr: '<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M7 7h3v3H7zm7 0h3v3h-3zm-7 7h3v3H7zm7 0h3v3h-3z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/>',
  table: '<path d="M3 8h18v4H3zm3 4v8m12-8v8M8 8V5h8v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-5 6h2"/>',
  banknote: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  edit: '<path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15z"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>',
  bag: '<path d="M5 8h14l2 13H3zm4 1V6a3 3 0 0 1 6 0v3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>'
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const money = value => "฿" + value.toLocaleString(currentLocale(), { maximumFractionDigits: 2 });
const orderNo = id => "#" + String(id).padStart(3, "0");
const total = items => items.reduce((sum, item) => sum + (item.voided ? 0 : item.price * item.qty), 0);
const activeItemCount = items => items.reduce((sum, item) => sum + (item.voided ? 0 : item.qty), 0);
const active = state => state.orders.filter(order => order.status !== "paid" && order.status !== "void");
const tableOrders = (state, table) => active(state).filter(order => order.table === table);
const tableStatus = orders => ["new", "cooking", "served"].find(status => orders.some(order => order.status === status)) || "free";
const matchesTableFilter = (status, choice) => choice === "all" || (choice === "busy" ? status !== "free" : status === choice);
const statusBadge = status => `<span class="status ${statuses[status][1]}"><i></i>${tStatus(status)}</span>`;
const time = epoch => {
  const formatted = new Intl.DateTimeFormat(currentLocale(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Bangkok" }).format(epoch);
  return currentLang === "th" ? `${formatted} น.` : formatted;
};
const dateOnly = epoch => new Intl.DateTimeFormat(currentLocale(), { dateStyle: "medium", timeZone: "Asia/Bangkok" }).format(epoch);
const dateKey = epoch => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(epoch);
const dateTime = epoch => {
  const formatted = new Intl.DateTimeFormat(currentLocale(), { dateStyle: "medium", timeStyle: "short", hourCycle: "h23", timeZone: "Asia/Bangkok" }).format(epoch);
  return currentLang === "th" ? `${formatted} น.` : formatted;
};

function todayKey() {
  return dateKey(Date.now());
}
function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
}
function formatKeyShort(key) {
  return new Intl.DateTimeFormat(currentLocale(), { dateStyle: "medium", timeZone: "Asia/Bangkok" }).format(parseKey(key));
}
function formatMonthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(currentLocale(), { month: "long", year: "numeric", timeZone: "Asia/Bangkok" }).format(new Date(Date.UTC(y, m - 1, 15, 5, 0, 0)));
}
function shiftDateKey(key, days) {
  const d = parseKey(key);
  d.setUTCDate(d.getUTCDate() + days);
  return dateKey(d.getTime());
}
function shiftMonthKey(ym, months) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 15, 5, 0, 0));
  return dateKey(d.getTime()).slice(0, 7);
}
function weekRange(key) {
  const d = parseKey(key);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Mon .. 6 = Sun
  const start = shiftDateKey(key, -dow);
  const end = shiftDateKey(start, 6);
  return { start, end };
}
function ensureSalesDate() {
  if (!salesDateKey) salesDateKey = todayKey();
  if (!salesMonthKey) salesMonthKey = todayKey().slice(0, 7);
}
const tableLink = table => {
  const url = new URL(location.href);
  url.hash = "";
  url.search = "";
  url.searchParams.set("table", table);
  return url.href;
};
const renderLogo = () => `<span class="brand-mark">${icon("logo")}</span><span><strong>${t("brandName")}</strong><small>${t("brandBranch")}</small></span>`;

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
const photo = (item, cls = "", state = null) => {
  const resolved = resolveItemPhoto(item, state);
  if (resolved.url) {
    return `<div class="food-photo photo-custom ${cls}" aria-hidden="true"><img src="${escape(resolved.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="photo-fallback-icon">${icon("menu")}</span></div>`;
  }
  if (Number.isInteger(resolved.sprite)) {
    return `<div class="food-photo photo-${resolved.sprite} ${cls}" aria-hidden="true"></div>`;
  }
  return `<div class="food-photo photo-empty ${cls}" aria-hidden="true">${icon("menu")}</div>`;
};

async function optimizeImageForUpload(file) {
  if (file.type === "image/gif" || typeof document === "undefined" || typeof createImageBitmap !== "function") return file;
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
  body.append("upload_preset", cfg.uploadPreset);
  if (cfg.folder) body.append("folder", cfg.folder);
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;
  let res;
  try {
    res = await fetch(endpoint, { method: "POST", body });
  } catch {
    throw new Error(t("uploadErrFailed"));
  }
  let data = null;
  try { data = await res.json(); } catch { /* Non-JSON response */ }
  if (!res.ok || !data?.secure_url) {
    if (res.status === 413) throw new Error(t("uploadErrTooLarge"));
    throw new Error(data?.error?.message ? `${t("uploadErrFailed")} (${data.error.message})` : t("uploadErrFailed"));
  }
  return {
    url: toOptimizedCloudinaryUrl(data.secure_url),
    width: data.width || 720,
    height: data.height || 480,
    bytes: data.bytes || prepared.size
  };
}

function renderServingBadge(takeaway, large = false) {
  const cls = large ? "serve-badge is-large" : "serve-badge";
  return takeaway
    ? `<span class="${cls} is-takeaway">${icon("bag")} ${t("takeaway")}</span>`
    : `<span class="${cls} is-dinein">${icon("logo")} ${t("dineIn")}</span>`;
}

function renderItemBadges(item, large = false) {
  const cls = large ? "opt-badge is-large" : "opt-badge";
  const parts = [];
  if (item.noodle && noodleMap[item.noodle]) {
    parts.push(`<span class="${cls} opt-noodle">${tNoodle(item.noodle)}</span>`);
  }
  if (item.size && sizeMap[item.size]) {
    const tone = item.size === "regular" ? "opt-size" : "opt-special";
    parts.push(`<span class="${cls} ${tone}">${tSize(item.size)}</span>`);
  }
  return parts.join("");
}

function renderPaymentBadge(method) {
  const key = method === "qr" ? "qr" : "cash";
  const [, glyph] = paymentMethods[key];
  return `<span class="pay-badge is-${key}">${icon(glyph)} ${tPayMethod(key).label}</span>`;
}

function syncToastPosition() {
  const hasCustomerBar = Boolean(customerTable && getCart(readState()).length);
  const hasStaffMobileBar = Boolean(!customerTable && page === "order" && staffCart.length && window.matchMedia("(max-width: 960px)").matches);
  toast.classList.toggle("above-cart", hasCustomerBar || hasStaffMobileBar);
}

function showToast(message, undo) {
  pendingUndo = undo;
  undoButton.hidden = !undo;
  dismissToastButton.hidden = !undo;
  toastMessage.textContent = message;
  syncToastPosition();
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    pendingUndo = null;
    undoButton.hidden = dismissToastButton.hidden = true;
    toast.classList.remove("visible");
  }, undo ? 8000 : 3200);
}

function saveAndRender(next, message, undo) {
  storageAvailable = saveState(next);
  render();
  if (message) showToast(storageAvailable ? message : message + t("sessionOnlySuffix"), undo);
}

const sections = {
  counter: ["ภาพรวมเคาน์เตอร์", "grid"],
  order: ["สั่งอาหาร", "bag"],
  menus: ["จัดการเมนู", "menu"],
  sales: ["ประวัติการขาย", "receipt"]
};

function staffLayout(content) {
  const nav = Object.entries(sections).map(([key, [, glyph]]) =>
    `<button class="nav-button ${page === key ? "active" : ""}" data-action="page" data-value="${key}" ${page === key ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${tSection(key)}</span></button>`).join("");
  const breadcrumbEnd = page === "counter" && viewingTable
    ? `<button type="button" class="breadcrumb-link" data-action="close-table">${tSection("counter")}</button>${icon("chevron")}<strong>${t("tableName", { table: viewingTable })}</strong>`
    : `<strong>${tSection(page)}</strong>`;
  return `<div class="staff-layout">
    <aside class="sidebar">
      <div class="brand">${renderLogo()}</div>
      <div class="sidebar-body"><p class="nav-label">${t("storeManage")}</p><nav aria-label="${t("storeManage")}">${nav}</nav></div>
      <div class="sidebar-bottom">
        <button class="nav-button preview-nav" data-action="customer">${icon("phone")}<span>${t("viewCustomerPage")}</span>${icon("chevron")}</button>
        <div class="profile"><span class="avatar">${t("avatarInitial")}</span><span><strong>${t("frontCounter")}</strong><small>${t("brandBranch")}</small></span></div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar"><div class="breadcrumb"><span>${t("posBreadcrumb")}</span>${icon("chevron")}${breadcrumbEnd}</div>
        <div class="top-actions">
          ${langSwitcher("staff-lang")}
          <button class="button secondary top-customer" data-action="customer" aria-label="${t("viewCustomerPage")}">${icon("phone")}<span>${t("customerPageShort")}</span></button>
          <button class="button secondary top-qr" data-action="qr">${icon("qr")}<span>${t("orderQr")}</span></button>
        </div>
      </header>
      <main class="staff-main" id="main">${content}</main>
    </div>
  </div>`;
}

function counterView(state) {
  if (viewingTable) return tableDetailView(state, viewingTable);
  const orders = active(state);
  const tables = tableIds.map(id => {
    const list = tableOrders(state, id);
    const dishCount = list.reduce((sum, order) => sum + activeItemCount(order.items), 0);
    const hasTakeaway = list.some(order => order.items.some(item => !item.voided && item.takeaway));
    return { id, status: tableStatus(list), amount: list.reduce((sum, order) => sum + total(order.items), 0), dishCount, hasTakeaway };
  });
  const occupied = tables.filter(table => table.status !== "free").length;
  const newOrders = orders.filter(order => order.status === "new").length;
  const openTotal = tables.reduce((sum, table) => sum + table.amount, 0);
  const stats = [
    ["table", t("statOccupied"), occupied, " / " + tableIds.length, "olive"],
    ["receipt", t("statNewOrders"), newOrders, t("statNewOrdersSuffix", { count: newOrders }), "orange"],
    ["wallet", t("statUnpaid"), money(openTotal), "", "plum"]
  ];
  const filterCounts = {
    all: tables.length,
    new: tables.filter(table => table.status === "new").length,
    busy: occupied,
    free: tables.length - occupied
  };
  const filters = [["all", t("filterAll")], ["new", t("filterNew")], ["busy", t("filterBusy")], ["free", t("filterFree")]];
  const visible = tables.filter(table => matchesTableFilter(table.status, filter));
  return `<section class="stats stats-top" aria-label="${t("statusSummaryAria")}">${stats.map(([glyph, label, amount, suffix, tone]) =>
      `<div class="stat"><span class="stat-icon ${tone}">${icon(glyph)}</span><div><p>${label}</p><strong>${amount}</strong><small>${suffix}</small></div></div>`).join("")}</section>
    <section class="floor">
      <div class="floor-head"><div><h2>${t("diningTablesTitle")}</h2><p>${t("diningTablesDesc")}</p></div></div>
      <div class="filters" aria-label="${t("filterTablesAria")}">${filters.map(([key, label]) => `<button data-action="filter" data-value="${key}" class="${filter === key ? "is-active" : ""}" aria-pressed="${filter === key}">${label} <span class="filter-count">${filterCounts[key]}</span></button>`).join("")}</div>
      <div class="table-grid table-grid-wide">${visible.map(table => `<button class="table-card" data-status="${table.status}" data-action="open-table" data-value="${table.id}">
        <span class="table-top"><span class="table-icon">${icon("table")}</span>${statusBadge(table.status)}</span>
        <strong class="table-number">${t("tableName", { table: table.id })}</strong>
        <span class="table-meta-row">
          <small>${table.status === "free" ? t("readyForGuests") : t("tableCardSummary", { count: table.dishCount, amount: money(table.amount) })}</small>
          ${table.hasTakeaway ? `<span class="mini-takeaway" title="${t("hasTakeawayTitle")}">${icon("bag")}</span>` : ""}
        </span>
      </button>`).join("") || `<p class="empty filter-empty">${filter === "new" ? t("emptyNoNewOrders") : t("emptyNoTablesInStatus")}</p>`}</div>
    </section>`;
}

function tableDetailView(state, tableId) {
  const orders = tableOrders(state, tableId);
  const status = tableStatus(orders);
  const amount = orders.reduce((sum, order) => sum + total(order.items), 0);
  const totalDishes = orders.reduce((sum, order) => sum + activeItemCount(order.items), 0);
  const unserved = orders.filter(order => order.status !== "served").length;
  return `<div class="table-detail-page">
    <div class="detail-topbar">
      <button type="button" class="button secondary back-btn" data-action="close-table">${icon("back")}<span>${t("backToTables")}</span></button>
      <div class="detail-table-id">
        <span class="detail-icon">${icon("table")}</span>
        <div>
          <h1>${t("tableName", { table: tableId })}</h1>
          <div class="detail-sub">${statusBadge(status)}${orders.length ? `<span class="detail-count">${t("tableOrderDishCount", { orders: orders.length, dishes: totalDishes })}</span>` : ""}</div>
        </div>
      </div>
      <div class="detail-top-actions">
        <button type="button" class="button primary detail-order-btn" data-action="start-staff-order" data-value="${tableId}">${icon("plus")}<span>${t("orderFoodBtn")}</span></button>
        <button type="button" class="button secondary detail-qr-btn" data-action="qr">${icon("qr")}<span>${t("qrTableBtn", { table: tableId })}</span></button>
      </div>
    </div>

    ${orders.length ? `<div class="visual-order-list">${orders.map(order => {
      const next = order.status === "new" ? t("acceptOrderBtn") : order.status === "cooking" ? t("markServedBtn") : "";
      const stepTone = order.status === "new" ? "is-accept" : "is-serve";
      const orderTotal = total(order.items);
      const no = orderNo(order.id);
      return `<article class="panel visual-ticket" data-order-status="${order.status}">
        <div class="visual-ticket-head">
          <div class="visual-ticket-title">
            <strong>${t("orderLabel", { no })}</strong>
            <span class="ticket-time">${icon("clock")} ${time(order.createdAt)}</span>
          </div>
          <div class="visual-ticket-right">
            ${statusBadge(order.status)}
            <strong class="ticket-sum">${money(orderTotal)}</strong>
          </div>
        </div>

        <div class="visual-dish-list">
          ${order.items.map((item, itemIdx) => {
            const displayName = itemName(item);
            return `<div class="visual-dish-card${item.takeaway && !item.voided ? " is-takeaway-card" : ""}${item.voided ? " is-voided-card" : ""}">
            <div class="visual-dish-media">
              ${photo(item, "visual-dish-photo", state)}
              <span class="dish-qty-pill" aria-label="${escape(t("qtyAria", { qty: item.qty }))}">×${item.qty}</span>
            </div>
            <div class="visual-dish-body">
              <div class="visual-dish-top">
                <h3>${escape(displayName)}</h3>
                <div class="visual-dish-top-right">
                  <strong class="visual-dish-price">${item.voided ? `<s>${money(item.qty * item.price)}</s>` : money(item.qty * item.price)}</strong>
                  ${item.voided ? "" : `<button type="button" class="icon-button dish-remove-btn" data-action="ask-remove-item" data-value="${order.id}:${itemIdx}" aria-label="${escape(t("removeItemAria", { name: displayName }))}" title="${escape(t("removeItemTitle"))}">${icon("trash")}</button>`}
                </div>
              </div>
              <div class="visual-badges">
                ${item.voided ? `<span class="void-inline-pill">${t("voidedNoCharge")}</span>` : `${renderServingBadge(Boolean(item.takeaway), true)}${renderItemBadges(item, true)}`}
              </div>
              ${item.note && !item.voided ? `<div class="visual-note-box">${icon("note")}<span><strong>${t("notePrefix")}</strong> ${escape(itemNoteText(item.note))}</span></div>` : ""}
            </div>
          </div>`;
          }).join("")}
        </div>

        ${next ? `<div class="visual-ticket-actions">
          <button class="button order-step order-step-lg ${stepTone}" data-action="advance" data-value="${order.id}">${icon("check")}<span>${next}</span></button>
          <button class="button danger-ghost order-cancel-lg" data-action="ask-cancel-order" data-value="${order.id}" aria-label="${escape(t("cancelOrderAria", { no }))}" title="${escape(t("cancelEntireOrderTitle"))}">${icon("trash")}</button>
        </div>` : `<div class="visual-ticket-actions">
          <div class="served-banner">${icon("check")} ${t("servedReadyBanner")}</div>
          <button class="button danger-ghost order-cancel-lg" data-action="ask-cancel-order" data-value="${order.id}" aria-label="${escape(t("cancelOrderAria", { no }))}" title="${escape(t("cancelEntireOrderTitle"))}">${icon("trash")}</button>
        </div>`}
      </article>`;
    }).join("")}</div>
    <div class="detail-checkout-bar">
      <div class="checkout-summary">
        <span>${t("tableCheckoutSummary", { table: tableId, dishes: totalDishes })}</span>
        <strong>${money(amount)}</strong>
      </div>
      <div class="checkout-cta">
        <button class="button primary checkout-pay-btn" data-action="payment" ${unserved ? 'disabled aria-describedby="payment-hint"' : ""}>${icon("wallet")} <span>${t("payBtn")}</span></button>
        ${unserved ? `<p class="order-hint" id="payment-hint">${t("unservedHint", { count: unserved })}</p>` : ""}
      </div>
    </div>` : `<div class="panel detail-empty-state">
      <span class="detail-empty-icon">${icon("menu")}</span>
      <h2>${t("tableEmptyTitle", { table: tableId })}</h2>
      <p>${t("tableEmptyDesc")}</p>
      <div class="detail-empty-actions">
        <button class="button primary" data-action="start-staff-order" data-value="${tableId}">${icon("plus")} ${t("orderForTableBtn", { table: tableId })}</button>
        <button class="button secondary" data-action="qr">${icon("qr")} ${t("openQrTableBtn", { table: tableId })}</button>
        <button class="button secondary" data-action="close-table">${icon("back")} ${t("backToTables")}</button>
      </div>
    </div>`}
  </div>`;
}

function orderItems(items) {
  return `<ul class="order-items">${items.map(item => `<li class="${item.voided ? "is-voided-item" : ""}">
    <span class="qty">${item.qty}×</span>
    <div>
      <span class="order-item-name">${escape(itemName(item))}${item.voided ? ` <span class="void-inline-tag">${t("voidedShort")}</span>` : ""}</span>
      ${item.voided ? "" : `<div class="inline-badges">${renderServingBadge(Boolean(item.takeaway))}${renderItemBadges(item)}</div>`}
      ${item.note && !item.voided ? `<small class="order-note">${t("notePrefix")} ${escape(itemNoteText(item.note))}</small>` : ""}
    </div>
    <strong>${item.voided ? `<s>${money(item.qty * item.price)}</s>` : money(item.qty * item.price)}</strong>
  </li>`).join("")}</ul>`;
}

function menuResults(state) {
  const q = menuQuery.trim().toLowerCase();
  const items = state.menu.filter(item => !q || itemSearchText(item).includes(q));
  return items.length ? `<div class="menu-table"><div class="menu-columns"><span>${t("colDish")}</span><span>${t("colPrice")}</span><span>${t("colStatus")}</span><span></span></div>
  ${items.map(item => {
    const displayName = itemName(item);
    return `<div class="menu-row"><div class="menu-name">${photo(item, "thumb")}<div><strong>${escape(displayName)}</strong><small>${escape(tCategory(item.category))}</small></div></div>
    <strong class="menu-price">${money(item.price)}</strong>
    <div class="menu-controls"><button class="availability-switch" type="button" role="switch" aria-checked="${item.available}" aria-label="${escape(t("toggleAvailAria", { name: displayName }))}" data-action="availability" data-value="${item.id}"><span class="switch-track" aria-hidden="true"></span><span aria-hidden="true">${item.available ? t("availOn") : t("availOff")}</span></button>
    <button class="icon-button" data-action="edit" data-value="${item.id}" aria-label="${escape(t("editItemAria", { name: displayName }))}">${icon("edit")}</button></div></div>`;
  }).join("")}</div>` : `<p class="empty">${t("emptyMenuSearch")}</p>`;
}
function menusView(state) {
  return `<div class="section-head"><div><h1>${t("manageMenuTitle")}</h1><p>${t("manageMenuDesc")}</p></div>
    <button class="button primary nowrap" data-action="edit">${icon("plus")} ${t("addMenuBtn")}</button></div>
    <section class="panel menu-panel"><label class="search-box">${icon("search")}<input type="search" id="menu-search" value="${escape(menuQuery)}" placeholder="${escape(t("menuSearchPlaceholder"))}" aria-label="${escape(t("menuSearchAria"))}"></label><div id="menu-results">${menuResults(state)}</div></section>`;
}

function salesPeriodInfo() {
  ensureSalesDate();
  const today = todayKey();
  const yesterday = shiftDateKey(today, -1);
  if (salesPeriod === "day") {
    const prefix = salesDateKey === today ? t("today") : salesDateKey === yesterday ? t("yesterday") : "";
    const dateText = formatKeyShort(salesDateKey);
    return {
      title: prefix ? `${prefix} (${dateText})` : dateText,
      shortLabel: prefix || dateText,
      matches: epoch => dateKey(epoch) === salesDateKey,
      isAtPresent: salesDateKey >= today
    };
  }
  if (salesPeriod === "week") {
    const { start, end } = weekRange(salesDateKey);
    const cur = weekRange(today);
    const isCurrent = start === cur.start;
    const rangeText = `${formatKeyShort(start)} – ${formatKeyShort(end)}`;
    return {
      title: isCurrent ? `${t("thisWeek")} (${rangeText})` : rangeText,
      shortLabel: isCurrent ? t("thisWeek") : rangeText,
      matches: epoch => { const k = dateKey(epoch); return k >= start && k <= end; },
      isAtPresent: start >= cur.start
    };
  }
  if (salesPeriod === "month") {
    const curMonth = today.slice(0, 7);
    const isCurrent = salesMonthKey === curMonth;
    const label = formatMonthLabel(salesMonthKey);
    return {
      title: isCurrent ? `${t("thisMonth")} (${label})` : label,
      shortLabel: isCurrent ? t("thisMonth") : label,
      matches: epoch => dateKey(epoch).slice(0, 7) === salesMonthKey,
      isAtPresent: salesMonthKey >= curMonth
    };
  }
  return {
    title: t("periodAll"),
    shortLabel: t("periodAll"),
    matches: () => true,
    isAtPresent: true
  };
}

function paidOrdersForPeriod(state) {
  const info = salesPeriodInfo();
  return state.orders.filter(order => order.status === "paid" && info.matches(order.paidAt));
}

function voidedOrdersForPeriod(state) {
  const info = salesPeriodInfo();
  return state.orders.filter(order => order.status === "void" && info.matches(order.voidedAt || order.createdAt));
}

function salesResults(state) {
  const query = salesQuery.trim().toLowerCase();
  if (salesFilter === "void") {
    const voidedOrders = voidedOrdersForPeriod(state).slice().reverse().filter(order => {
      if (!query) return true;
      const text = `${t("tableName", { table: order.table })} โต๊ะ ${order.table} table ${order.table} ${orderNo(order.id)} ${t("voidWholeOrderTag")} ยกเลิก void cancelled ${order.items.map(item => itemSearchText(item)).join(" ")}`.toLowerCase();
      return text.includes(query);
    });
    return voidedOrders.length ? voidedOrders.map(order => {
      const count = order.items.reduce((sum, item) => sum + item.qty, 0);
      const statusLabel = order.voidedStage ? tStatus(order.voidedStage) : "";
      return `<button type="button" class="sale-row is-void-row" data-action="sale-detail" data-value="${order.id}">
        <div class="sale-info">
          <div class="sale-title-row">
            <strong>${t("saleRowTitle", { table: order.table, no: orderNo(order.id) })}</strong>
            <span class="void-inline-tag">${t("voidWholeOrderTag")}</span>
            ${statusLabel ? `<span class="void-stage-badge">${t("voidStageLabel", { stage: statusLabel })}</span>` : ""}
          </div>
          <small>${t("saleRowMeta", { dt: dateTime(order.voidedAt || order.createdAt), count })}</small>
        </div>
        <div class="sale-right"><strong class="muted-zero">฿0</strong>${icon("chevron")}</div>
      </button>`;
    }).join("") : `<p class="empty">${query ? t("emptyVoidSearch") : t("emptyVoidPeriod")}</p>`;
  }
  const paid = paidOrdersForPeriod(state).slice().reverse().filter(order => {
    const method = order.paymentMethod === "qr" ? "qr" : "cash";
    if (salesFilter !== "all" && method !== salesFilter) return false;
    if (!query) return true;
    const text = `${t("tableName", { table: order.table })} โต๊ะ ${order.table} table ${order.table} ${orderNo(order.id)} ${tPayMethod(method).label} ${paymentMethods[method][0]} ${method} ${order.items.map(item => itemSearchText(item)).join(" ")}`.toLowerCase();
    return text.includes(query);
  });
  return paid.length ? paid.map(order => {
    const itemCount = activeItemCount(order.items);
    const voidCount = order.items.filter(item => item.voided).length;
    return `<button type="button" class="sale-row" data-action="sale-detail" data-value="${order.id}">
      <div class="sale-info">
        <div class="sale-title-row">
          <strong>${t("saleRowTitle", { table: order.table, no: orderNo(order.id) })}</strong>
          ${renderPaymentBadge(order.paymentMethod)}
          ${voidCount ? `<span class="void-inline-tag">${t("hasVoidItemsTag", { count: voidCount })}</span>` : ""}
        </div>
        <small>${t("saleRowMeta", { dt: dateTime(order.paidAt), count: itemCount })}</small>
      </div>
      <div class="sale-right"><strong>${money(total(order.items))}</strong>${icon("chevron")}</div>
    </button>`;
  }).join("") : `<p class="empty">${query || salesFilter !== "all" ? t("emptySalesFilter") : t("emptySalesPeriod")}</p>`;
}

function menuSalesBreakdown(state, paid) {
  const map = new Map();
  for (const order of paid) {
    for (const item of order.items) {
      if (item.voided) continue;
      const canonicalKey = item.itemId || SEED_BY_TH_NAME[item.name]?.id || item.name;
      const menuMatch = state.menu.find(entry => entry.id === canonicalKey || entry.name === item.name);
      const displayName = itemName(menuMatch || item);
      const resolvedPhoto = resolveItemPhoto(item, state);
      const existing = map.get(canonicalKey) || {
        name: displayName,
        image: Number.isInteger(resolvedPhoto.sprite) ? resolvedPhoto.sprite : null,
        imageUrl: resolvedPhoto.url || null,
        qty: 0,
        revenue: 0
      };
      existing.name = displayName;
      existing.qty += item.qty;
      existing.revenue += item.price * item.qty;
      map.set(canonicalKey, existing);
    }
  }
  const rows = [...map.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty);
  if (!rows.length) {
    return `<p class="empty">${t("emptyDishSales")}</p>`;
  }
  const maxRevenue = Math.max(...rows.map(row => row.revenue), 1);
  return `<div class="menu-sales-list">${rows.map(row => {
    const pct = Math.max(4, Math.round((row.revenue / maxRevenue) * 100));
    return `<div class="menu-sale-item">
      ${photo({ image: row.image, imageUrl: row.imageUrl, name: row.name }, "thumb")}
      <div class="menu-sale-body">
        <div class="menu-sale-top">
          <strong>${escape(row.name)}</strong>
          <div class="menu-sale-nums">
            <span class="menu-sale-qty">${t("soldPortions", { qty: row.qty })}</span>
            <strong>${money(row.revenue)}</strong>
          </div>
        </div>
        <div class="menu-sale-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
      </div>
    </div>`;
  }).join("")}</div>`;
}

function salesView(state) {
  const info = salesPeriodInfo();
  const today = todayKey();
  const yesterday = shiftDateKey(today, -1);
  const paid = paidOrdersForPeriod(state);
  const voidedOrders = voidedOrdersForPeriod(state);
  const cashOrders = paid.filter(order => order.paymentMethod !== "qr");
  const qrOrders = paid.filter(order => order.paymentMethod === "qr");
  const totalAmount = paid.reduce((sum, order) => sum + total(order.items), 0);
  const totalDishes = paid.reduce((sum, order) => sum + activeItemCount(order.items), 0);
  const cashAmount = cashOrders.reduce((sum, order) => sum + total(order.items), 0);
  const qrAmount = qrOrders.reduce((sum, order) => sum + total(order.items), 0);
  const periodTabs = [["day", t("periodDay")], ["week", t("periodWeek")], ["month", t("periodMonth")], ["all", t("periodAll")]];
  const filters = [
    ["all", t("filterAll"), paid.length],
    ["cash", tPayMethod("cash").label, cashOrders.length],
    ["qr", tPayMethod("qr").label, qrOrders.length],
    ...(voidedOrders.length ? [["void", t("voidWholeOrderTag"), voidedOrders.length]] : [])
  ];
  const dateNavigator = salesPeriod === "all" ? "" : `<div class="panel period-nav-bar">
    <div class="period-nav-main">
      <button type="button" class="icon-button period-step-btn" data-action="sales-step" data-value="-1" aria-label="${escape(t("prevPeriodAria"))}">${icon("back")}</button>
      <strong class="period-nav-label">${info.title}</strong>
      <button type="button" class="icon-button period-step-btn" data-action="sales-step" data-value="1" aria-label="${escape(t("nextPeriodAria"))}" ${info.isAtPresent ? "disabled" : ""}>${icon("chevron")}</button>
    </div>
    <div class="period-nav-tools">
      ${salesPeriod === "day" ? `<button type="button" class="quick-date-btn ${salesDateKey === today ? "is-active" : ""}" data-action="sales-quick-date" data-value="${today}">${t("today")}</button>
        <button type="button" class="quick-date-btn ${salesDateKey === yesterday ? "is-active" : ""}" data-action="sales-quick-date" data-value="${yesterday}">${t("yesterday")}</button>
        <input type="date" id="sales-date-input" class="period-input" value="${salesDateKey}" max="${today}" aria-label="${escape(t("pickDateAria"))}">` : ""}
      ${salesPeriod === "week" ? `<button type="button" class="quick-date-btn ${info.isAtPresent ? "is-active" : ""}" data-action="sales-quick-date" data-value="${today}">${t("thisWeek")}</button>` : ""}
      ${salesPeriod === "month" ? `<button type="button" class="quick-date-btn ${info.isAtPresent ? "is-active" : ""}" data-action="sales-quick-month" data-value="${today.slice(0, 7)}">${t("thisMonth")}</button>
        <input type="month" id="sales-month-input" class="period-input" value="${salesMonthKey}" max="${today.slice(0, 7)}" aria-label="${escape(t("pickMonthAria"))}">` : ""}
    </div>
  </div>`;
  return `<div class="section-head">
      <div><h1>${t("salesTitle")}</h1><p>${t("salesDesc")}</p></div>
      <div class="period-toggle" role="group" aria-label="${escape(t("selectPeriodAria"))}">
        ${periodTabs.map(([key, label]) => `<button type="button" class="period-btn ${salesPeriod === key ? "is-active" : ""}" data-action="sales-period" data-value="${key}" aria-pressed="${salesPeriod === key}">${label}</button>`).join("")}
      </div>
    </div>
    ${dateNavigator}
    <section class="stats stats-top" aria-label="${escape(t("salesStatsAria"))}">
      <div class="stat"><span class="stat-icon olive">${icon("wallet")}</span><div><p>${t("salesTotalStat", { bills: paid.length, dishes: totalDishes })}</p><strong>${money(totalAmount)}</strong></div></div>
      <div class="stat"><span class="stat-icon cash-tone">${icon("banknote")}</span><div><p>${t("salesCashStat", { bills: cashOrders.length })}</p><strong>${money(cashAmount)}</strong></div></div>
      <div class="stat"><span class="stat-icon qr-tone">${icon("qr")}</span><div><p>${t("salesQrStat", { bills: qrOrders.length })}</p><strong>${money(qrAmount)}</strong></div></div>
    </section>
    <section class="panel sales-breakdown-panel" aria-label="${escape(t("salesByDishAria"))}">
      <div class="breakdown-head">
        <h2>${t("salesByDishHead", { period: info.shortLabel })}</h2>
        <span>${t("itemsCount", { count: totalDishes })}</span>
      </div>
      ${menuSalesBreakdown(state, paid)}
    </section>
    <div class="panel sales-panel">
      <div class="sales-top">
        <div class="filters sales-filters" aria-label="${escape(t("filterPayMethodAria"))}">${filters.map(([key, label, count]) => `<button data-action="sales-filter" data-value="${key}" class="${salesFilter === key ? "is-active" : ""}" aria-pressed="${salesFilter === key}">${label} <span class="filter-count">${count}</span></button>`).join("")}</div>
        <label class="search-box sales-search">${icon("search")}<input type="search" id="sales-search" value="${escape(salesQuery)}" placeholder="${escape(t("salesSearchPlaceholder"))}" aria-label="${escape(t("salesSearchAria"))}"></label>
      </div>
      <div id="sales-results">${salesResults(state)}</div>
    </div>`;
}

function lineUnitPrice(item, sizeId) {
  const extra = sizeId && sizeMap[sizeId] ? sizeMap[sizeId].extra : 0;
  return item.price + extra;
}
function resolveCart(state, list) {
  return list
    .map(line => {
      const item = state.menu.find(entry => entry.id === line.itemId && entry.available);
      if (!item) return null;
      const size = supportsSize(item) ? (line.size && sizeMap[line.size] ? line.size : "regular") : null;
      const noodle = supportsNoodle(item) ? (line.noodle && noodleMap[line.noodle] ? line.noodle : "sen-lek") : null;
      return {
        ...item,
        basePrice: item.price,
        price: lineUnitPrice(item, size),
        lineId: line.lineId,
        qty: line.qty,
        takeaway: Boolean(line.takeaway),
        size,
        noodle,
        options: line.options || [],
        note: line.note || ""
      };
    })
    .filter(Boolean);
}
function getCart(state) {
  return resolveCart(state, cart);
}
function getStaffCart(state) {
  return resolveCart(state, staffCart);
}
function cartQtyForItem(itemId, list = cart) {
  return list.filter(line => line.itemId === itemId).reduce((sum, line) => sum + line.qty, 0);
}

function staffMenuGrid(state) {
  const query = staffMenuQuery.trim().toLowerCase();
  const visible = state.menu.filter(item =>
    item.available
    && (staffCategory === "all" || item.category === staffCategory)
    && (!query || itemSearchText(item).includes(query))
  );
  return visible.length ? visible.map(item => {
    const itemQty = cartQtyForItem(item.id, staffCart);
    const displayName = itemName(item);
    const displayDesc = itemDesc(item);
    return `<article class="food-card is-clickable" data-action="staff-open-item" data-value="${item.id}" role="button" tabindex="0" aria-label="${escape(t("staffCardAria", { name: displayName, price: money(item.price) }))}">
      <div class="food-card-media">${photo(item)}${itemQty ? `<span class="card-cart-badge">${t("selectedBadge", { qty: itemQty })}</span>` : ""}</div>
      <div class="food-info"><h3>${escape(displayName)}</h3><p>${escape(displayDesc)}</p>
        <div class="food-bottom"><strong>${money(item.price)}</strong>
          <span class="add-pill">${icon("plus")}<span>${itemQty ? t("addMoreBtn") : t("selectBtn")}</span></span>
        </div>
      </div>
    </article>`;
  }).join("") : `<p class="empty">${query ? t("emptyMenuSearch") : t("emptyCategoryMenu")}</p>`;
}

function staffOrderView(state) {
  const chosen = getStaffCart(state);
  const qty = chosen.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = total(chosen);
  return `<div class="staff-order-page${qty ? " has-staff-cart" : ""}">
    <div class="staff-order-header">
      <div class="staff-order-title-row">
        ${staffOrderReturn ? `<button type="button" class="button secondary back-btn" data-action="back-from-staff-order">${icon("back")}<span>${t("backToTableBtn", { table: staffOrderTable })}</span></button>` : ""}
        <div>
          <h1>${t("staffOrderTitle")}</h1>
          <p>${t("staffOrderDesc")}</p>
        </div>
      </div>
      <div class="staff-table-picker" role="radiogroup" aria-label="${escape(t("pickTableToOrderAria"))}">
        ${tableIds.map(id => {
          const status = tableStatus(tableOrders(state, id));
          const isCurrent = staffOrderTable === id;
          return `<button type="button" class="table-pill ${isCurrent ? "is-selected" : ""}" data-status="${status}" data-action="staff-select-table" data-value="${id}" role="radio" aria-checked="${isCurrent}">
            <i class="dot ${status}" aria-hidden="true"></i><span>${t("tableName", { table: id })}</span>
          </button>`;
        }).join("")}
      </div>
    </div>

    <div class="staff-order-grid">
      <section class="staff-order-menu">
        <div class="customer-menu-bar">
          <div class="filters staff-cat-filters" aria-label="${escape(t("menuCategoriesAria"))}">${["all", ...categories].map(catKey => `<button data-action="staff-category" data-value="${catKey}" class="${staffCategory === catKey ? "is-active" : ""}" aria-pressed="${staffCategory === catKey}">${tCategory(catKey)}</button>`).join("")}</div>
          <label class="search-box staff-menu-search">${icon("search")}<input type="search" id="staff-menu-search" value="${escape(staffMenuQuery)}" placeholder="${escape(t("foodSearchPlaceholder"))}" aria-label="${escape(t("foodSearchAria"))}"></label>
        </div>
        <div class="food-grid staff-food-grid" id="staff-food-grid">${staffMenuGrid(state)}</div>
      </section>

      <aside class="panel staff-cart-panel" aria-label="${escape(t("staffCartAria", { table: staffOrderTable }))}">
        <div class="order-head">
          <div class="order-title">
            <span class="detail-icon">${icon("bag")}</span>
            <div><small>${t("orderingForLabel")}</small><h2>${t("tableName", { table: staffOrderTable })}</h2></div>
          </div>
          ${qty ? `<button type="button" class="button danger-ghost clear-cart-btn" data-action="staff-clear-cart">${t("clearBtn")}</button>` : ""}
        </div>
        <div class="staff-cart-body">
          ${chosen.length ? chosen.map(line => `<div class="cart-entry">
            <div class="cart-row">
              <div class="cart-dish-head">${photo(line, "cart-thumb")}<div><strong>${escape(itemName(line))}</strong><small>${money(line.price * line.qty)}</small></div></div>
              ${quantityControl(line, line.qty, "staff-line", line.lineId)}
            </div>
            <div class="inline-badges">${renderServingBadge(Boolean(line.takeaway))}${renderItemBadges(line)}</div>
            ${line.note ? `<small class="order-note">${t("notePrefix")} ${escape(itemNoteText(line.note))}</small>` : ""}
            <div class="cart-entry-actions">
              <button type="button" class="split-note-btn" data-action="staff-edit-line" data-value="${line.lineId}">${icon("edit")} ${t("editOptionsBtn")}</button>
            </div>
          </div>`).join("") : `<div class="empty order-empty">${icon("menu")}<strong>${t("emptyStaffCartTitle")}</strong><small>${t("emptyStaffCartDesc")}</small></div>`}
        </div>
        <div class="order-footer">
          <div class="total"><span>${t("totalWithCount", { qty })}</span><strong>${money(cartTotal)}</strong></div>
          <button type="button" class="button primary full staff-submit-btn" data-action="staff-submit-order" ${qty ? "" : "disabled"}>${icon("check")} ${t("submitTableOrderBtn", { table: staffOrderTable })}</button>
        </div>
      </aside>
    </div>

    ${qty ? `<div class="staff-mobile-cart-bar"><button type="button" class="button primary full" data-action="staff-open-cart">${icon("bag")} <span>${t("mobileTableCart", { table: staffOrderTable })} <small>${t("dotItemsCount", { qty })}</small></span><strong>${money(cartTotal)}</strong></button></div>` : ""}
  </div>`;
}
function quantityControl(item, qty, actionPrefix = "cart", targetValue = item.id) {
  const displayName = itemName(item);
  return `<div class="stepper"><button data-action="${actionPrefix}-minus" data-value="${targetValue}" aria-label="${escape(t("decreaseItemAria", { name: displayName }))}">${icon("minus")}</button><strong>${qty}</strong><button data-action="${actionPrefix}-plus" data-value="${targetValue}" aria-label="${escape(t("increaseItemAria", { name: displayName }))}">${icon("plus")}</button></div>`;
}

function invalidTableView() {
  return `<div class="customer">
    <header class="customer-head"><div class="brand"><span class="brand-mark">${icon("logo")}</span><strong>${t("brandName")}</strong></div><div class="customer-head-actions">${langSwitcher("customer-lang")}</div></header>
    <main class="customer-main">
      <section class="panel invalid-table">
        <span class="invalid-icon">${icon("alert")}</span>
        <h1>${t("invalidTableTitle")}</h1>
        <p>${t("invalidTableBody", { table: escape(rawTableParam || t("unspecifiedTable")) })}</p>
      </section>
    </main>
  </div>`;
}

function customerMenuGrid(state) {
  const query = customerQuery.trim().toLowerCase();
  const visible = state.menu.filter(item =>
    item.available
    && (category === "all" || item.category === category)
    && (!query || itemSearchText(item).includes(query))
  );
  return visible.length ? visible.map(item => {
    const itemQty = cartQtyForItem(item.id);
    const displayName = itemName(item);
    const displayDesc = itemDesc(item);
    return `<article class="food-card is-clickable" data-action="open-item" data-value="${item.id}" role="button" tabindex="0" aria-label="${escape(t("customerCardAria", { name: displayName, price: money(item.price) }))}">
      <div class="food-card-media">${photo(item)}${itemQty ? `<span class="card-cart-badge">${t("inCartBadge", { qty: itemQty })}</span>` : ""}</div>
      <div class="food-info"><h3>${escape(displayName)}</h3><p>${escape(displayDesc)}</p>
        <div class="food-bottom"><strong>${money(item.price)}</strong>
          <span class="add-pill">${icon("plus")}<span>${itemQty ? t("addMoreBtn") : t("selectBtn")}</span></span>
        </div>
      </div>
    </article>`;
  }).join("") : `<p class="empty">${query ? t("emptyMenuSearch") : t("emptyCategoryMenu")}</p>`;
}

function customerView(state) {
  const chosen = getCart(state);
  const qty = chosen.reduce((sum, item) => sum + item.qty, 0);
  const orders = tableOrders(state, customerTable);
  return `<div class="customer${qty ? " has-cart" : ""}">
    <header class="customer-head"><div class="brand"><span class="brand-mark">${icon("logo")}</span><strong>${t("brandName")}</strong></div><div class="customer-head-actions">${langSwitcher("customer-lang")}<span class="customer-table">${t("tableName", { table: customerTable })}</span><button class="button customer-orders" data-action="my-orders" aria-label="${escape(t("customerOrdersAria", { table: customerTable, count: orders.length }))}">${icon("receipt")} ${t("customerOrdersBtn")}${orders.length ? `<span aria-hidden="true">${orders.length}</span>` : ""}</button></div></header>
    <main class="customer-main">
      <section class="customer-hero"><div><h1>${t("customerHeroTitle")}</h1><p>${t("customerHeroDesc")}</p></div></section>
      <div class="customer-menu-head">
        <div class="customer-menu-bar">
          <h2 id="customer-menu-title" tabindex="-1">${t("customerMenuHeading")}</h2>
          <label class="search-box customer-search">${icon("search")}<input type="search" id="customer-search" value="${escape(customerQuery)}" placeholder="${escape(t("foodSearchPlaceholder"))}" aria-label="${escape(t("foodSearchAria"))}"></label>
        </div>
        <div class="filters" aria-label="${escape(t("menuCategoriesAria"))}">${["all", ...categories].map(catKey => `<button data-action="category" data-value="${catKey}" class="${category === catKey ? "is-active" : ""}" aria-pressed="${category === catKey}">${tCategory(catKey)}</button>`).join("")}</div>
      </div>
      <div class="food-grid" id="customer-food-grid">${customerMenuGrid(state)}</div>
    </main>
    ${qty ? `<div class="cart-bar"><button class="button primary full" data-action="cart">${icon("bag")} <span>${t("viewCartBtn")} <small>${t("dotItemsCount", { qty })}</small></span><strong>${money(total(chosen))}</strong></button></div>` : ""}
  </div>`;
}

function render() {
  const state = readState();
  const focused = document.activeElement;
  const action = focused?.closest("#app") ? focused.dataset.action : null;
  const value = focused?.dataset.value;
  app.innerHTML = invalidTable
    ? invalidTableView()
    : customerTable
      ? customerView(state)
      : staffLayout(({ counter: counterView, order: staffOrderView, menus: menusView, sales: salesView })[page](state));
  syncToastPosition();
  if (action) {
    const replacement = [...app.querySelectorAll("[data-action]")].find(button => button.dataset.action === action && button.dataset.value === value);
    replacement?.focus({ preventScroll: true });
  }
}

function modal(title, content, compact = false) {
  dialog.className = compact ? "dialog-compact" : "";
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close" aria-label="${escape(t("close"))}">${icon("close")}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}

function qrModal(table = viewingTable ?? selected ?? tableIds[0]) {
  const link = tableLink(table);
  modal(t("orderQr"), `<div class="qr-content"><label class="field qr-field">${t("selectTableLabel")} <select id="qr-table">${tableIds.map(id => `<option value="${id}" ${id === table ? "selected" : ""}>${t("tableName", { table: id })}</option>`).join("")}</select></label>
    <canvas id="qr-canvas" role="img" aria-label="${escape(t("qrCanvasAria", { table }))}"></canvas><p id="qr-message">${t("qrScanMsg", { table })}</p>
    ${location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? `<p class="qr-note">${t("qrLocalhostNote")}</p>` : ""}
    <div class="modal-actions"><a class="button secondary" href="${escape(link)}" target="_blank" rel="noopener">${icon("phone")} ${t("openCustomerPageBtn")}</a><button class="button primary" data-action="copy" data-value="${table}">${icon("copy")} ${t("copyLinkBtn")}</button></div></div>`, true);
  const canvas = document.querySelector("#qr-canvas");
  if (!drawQR(canvas, link)) {
    canvas.hidden = true;
    document.querySelector("#qr-message").textContent = t("qrTooLongMsg");
  }
}

function payModal(state) {
  const table = viewingTable ?? selected;
  const orders = tableOrders(state, table);
  if (!orders.length || orders.some(order => order.status !== "served")) return;
  const amount = orders.reduce((sum, order) => sum + total(order.items), 0);
  const cashInfo = tPayMethod("cash");
  const qrInfo = tPayMethod("qr");
  const selectedInfo = tPayMethod(selectedPayMethod);
  modal(t("payModalTitle", { table }), `<div class="payment-content" id="payment-modal-body">
    <div class="payment-amount"><small>${t("amountDueLabel")}</small><strong>${money(amount)}</strong></div>
    <div class="payment-methods" role="radiogroup" aria-label="${escape(t("selectPayMethodAria"))}">
      <button type="button" class="pay-method-btn ${selectedPayMethod === "cash" ? "is-selected is-cash" : ""}" data-action="pay-method" data-value="cash" role="radio" aria-checked="${selectedPayMethod === "cash"}">
        <span class="pay-method-icon">${icon("banknote")}</span>
        <strong>${cashInfo.label}</strong>
        <small>${cashInfo.desc}</small>
      </button>
      <button type="button" class="pay-method-btn ${selectedPayMethod === "qr" ? "is-selected is-qr" : ""}" data-action="pay-method" data-value="qr" role="radio" aria-checked="${selectedPayMethod === "qr"}">
        <span class="pay-method-icon">${icon("qr")}</span>
        <strong>${qrInfo.label}</strong>
        <small>${qrInfo.desc}</small>
      </button>
    </div>
    <button class="button primary full checkout-confirm-btn" data-action="confirm-pay" data-value="${orders.map(order => order.id).join(",")}">${icon("check")} ${t("confirmPayBtn", { method: selectedInfo.label })}</button>
  </div>`, true);
}

function confirmCancelOrderModal(order) {
  const itemCount = activeItemCount(order.items);
  const no = orderNo(order.id);
  modal(t("confirmCancelOrderTitle", { no }), `<div class="confirm-void">
    <p>${t("confirmCancelOrderBody", { no, table: order.table, count: itemCount, amount: money(total(order.items)) })}</p>
    <div class="modal-actions">
      <button type="button" class="button secondary" data-action="close">${t("keepOrderBtn")}</button>
      <button type="button" class="button danger-solid" data-action="cancel-order" data-value="${order.id}">${icon("trash")} ${t("confirmCancelOrderBtn")}</button>
    </div>
  </div>`, true);
}

function confirmRemoveItemModal(order, itemIdx) {
  const item = order.items[itemIdx];
  if (!item || item.voided) return;
  const remainingActive = order.items.filter((entry, idx) => !entry.voided && idx !== itemIdx).length;
  const willRemoveOrder = remainingActive === 0;
  modal(t("confirmRemoveItemTitle"), `<div class="confirm-void">
    <p>${t("confirmRemoveItemBody", { name: escape(itemName(item)), qty: item.qty, amount: money(item.price * item.qty), no: orderNo(order.id) })}${willRemoveOrder ? `<br><small>${t("lastItemCancelWarning")}</small>` : ""}</p>
    <div class="modal-actions">
      <button type="button" class="button secondary" data-action="close">${t("keepItemBtn")}</button>
      <button type="button" class="button danger-solid" data-action="remove-order-item" data-value="${order.id}:${itemIdx}">${icon("trash")} ${t("confirmRemoveItemBtn")}</button>
    </div>
  </div>`, true);
}

function editModal(item) {
  uploadInProgress = false;
  const currentImageUrl = isValidImageUrl(item?.imageUrl) ? item.imageUrl.trim() : "";
  const selectedImg = currentImageUrl ? null : (Number.isInteger(item?.image) ? String(item.image) : "");
  const imageChoices = [
    ...Array.from({ length: 6 }, (_, index) => `<label class="photo-choice"><input type="radio" name="image" value="${index}" ${selectedImg === String(index) ? "checked" : ""}><span class="food-photo photo-${index} choice-thumb" aria-label="${escape(t("samplePhotoAria", { index: index + 1 }))}"></span></label>`),
    `<label class="photo-choice"><input type="radio" name="image" value="" ${selectedImg === "" ? "checked" : ""}><span class="food-photo photo-empty choice-thumb" aria-label="${escape(t("noPhotoAria"))}">${icon("menu")}</span></label>`
  ].join("");
  const currentNameVal = item ? (itemRawLangField(item, currentLang, "name") || item.name || "") : "";
  const currentDescVal = item ? (itemRawLangField(item, currentLang, "description") || item.description || "") : "";
  const otherLangs = LANGS.filter(entry => entry.code !== currentLang);
  const otherLangFields = otherLangs.map(entry => `<div class="i18n-lang-group">
    <label class="field">${t("fieldLangName", { lang: entry.label })}<input name="name_${entry.code}" maxlength="80" value="${escape(item ? itemRawLangField(item, entry.code, "name") : "")}"></label>
    <label class="field">${t("fieldLangDesc", { lang: entry.label })}<textarea name="desc_${entry.code}" maxlength="240" rows="2">${escape(item ? itemRawLangField(item, entry.code, "description") : "")}</textarea></label>
  </div>`).join("");
  modal(item ? t("editMenuModalTitle") : t("addMenuModalTitle"), `<form id="menu-form" data-id="${item?.id || ""}" class="form">
    <label class="field">${t("fieldDishName")}<input name="name" required maxlength="80" value="${escape(currentNameVal)}" placeholder="${escape(t("fieldDishNamePlaceholder"))}"></label>
    <div class="form-grid"><label class="field">${t("fieldCategory")}<select name="category">${categories.map(catKey => `<option value="${escape(catKey)}" ${item?.category === catKey ? "selected" : ""}>${escape(tCategory(catKey))}</option>`).join("")}</select></label>
    <label class="field">${t("fieldPrice")}<input name="price" type="number" inputmode="decimal" min="1" max="99999" step="0.01" required value="${item?.price ?? ""}"></label></div>
    <label class="field">${t("fieldDescription")}<textarea name="description" maxlength="240" rows="3" placeholder="${escape(t("fieldDescriptionPlaceholder"))}">${escape(currentDescVal)}</textarea></label>
    <details class="i18n-details"><summary>${t("i18nSectionToggle")}</summary><div class="i18n-details-body">${otherLangFields}</div></details>
    <fieldset class="field photo-picker">
      <legend>${t("fieldPhotoLegend")}</legend>
      <input type="hidden" name="imageUrl" id="menu-image-url" value="${escape(currentImageUrl)}">
      <input type="file" id="menu-image-file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden>
      <div class="photo-upload-box">
        <div class="upload-preview-card" id="menu-upload-preview" ${currentImageUrl ? "" : "hidden"}>
          <div class="food-photo photo-custom upload-preview-thumb"><img id="menu-upload-img" src="${escape(currentImageUrl)}" alt="" referrerpolicy="no-referrer"><span class="photo-fallback-icon">${icon("menu")}</span></div>
          <div class="upload-preview-info">
            <span class="upload-badge">${t("uploadCustomBadge")}</span>
            <small id="menu-upload-meta">${currentImageUrl ? escape(formatImageUrlLabel(currentImageUrl)) : ""}</small>
          </div>
          <button type="button" class="button danger-ghost upload-remove-btn" data-action="remove-uploaded-photo">${icon("trash")}<span>${t("removeUploadedPhotoBtn")}</span></button>
        </div>
        <div class="upload-controls">
          <button type="button" class="button secondary upload-trigger-btn" id="menu-upload-btn" data-action="pick-upload-photo">${icon("upload")}<span>${currentImageUrl ? t("changePhotoBtn") : t("uploadPhotoBtn")}</span></button>
          <small class="upload-hint" id="menu-upload-status" role="status" aria-live="polite">${t("uploadPhotoHint")}</small>
        </div>
      </div>
      <span class="photo-sub-label">${t("uploadSampleHeading")}</span>
      <div class="photo-grid">${imageChoices}</div>
    </fieldset>
    <label class="checkbox"><input name="available" type="checkbox" ${item?.available === false ? "" : "checked"}> ${t("fieldAvailableCheckbox")}</label>
    <div class="modal-actions modal-actions-split">${item ? `<button type="button" class="button danger-ghost" data-action="delete-menu" data-value="${item.id}">${icon("trash")} ${t("deleteMenuBtn")}</button>` : "<span></span>"}<div class="modal-actions"><button type="button" class="button secondary" data-action="close">${t("cancelBtn")}</button><button class="button primary" id="menu-save-btn" type="submit">${icon("check")} ${t("saveMenuBtn")}</button></div></div></form>`);
}

function saleDetailModal(order) {
  const isVoidedOrder = order.status === "void";
  const statusLabel = order.voidedStage ? tStatus(order.voidedStage) : "";
  modal(t("saleModalTitle", { table: order.table, no: orderNo(order.id) }), `<div class="dialog-body">
    <div class="sale-meta">
      <span>${isVoidedOrder ? t("voidedAtLabel", { dt: dateTime(order.voidedAt || order.createdAt) }) : t("paidAtLabel", { dt: dateTime(order.paidAt) })}</span>
      <div class="sale-meta-badges">
        ${isVoidedOrder
          ? `<span class="void-inline-tag">${t("voidWholeOrderTag")}</span>${statusLabel ? `<span class="void-stage-badge">${t("voidStageLabel", { stage: statusLabel })}</span>` : ""}`
          : `${renderPaymentBadge(order.paymentMethod)}<span class="status served"><i></i>${tStatus("paid")}</span>`}
      </div>
    </div>
    ${orderItems(order.items)}
  </div>
  <div class="dialog-footer"><div class="total"><span>${isVoidedOrder ? t("totalPaidVoided") : t("totalPaid")}</span><strong>${money(total(order.items))}</strong></div></div>`, true);
}

function itemModal(state) {
  if (!draftItem) return;
  const item = state.menu.find(entry => entry.id === draftItem.itemId && entry.available);
  if (!item) { dialog.close(); return; }
  const showSize = supportsSize(item);
  const showNoodle = supportsNoodle(item);
  const unitPrice = lineUnitPrice(item, showSize ? draftItem.size : null);
  const totalPrice = unitPrice * draftItem.qty;
  modal(escape(itemName(item)), `<div class="dialog-body item-modal-body">
    <div class="item-modal-hero">
      ${photo(item, "item-modal-photo")}
      <div class="item-modal-meta">
        <p>${escape(itemDesc(item))}</p>
        <strong>${t("startingFrom", { price: money(item.price) })}</strong>
      </div>
    </div>

    <div class="opt-section">
      <div class="opt-section-head"><strong>${t("servingTypeTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
      <div class="serve-toggle" role="group" aria-label="${escape(t("servingTypeTitle"))}">
        <button type="button" class="serve-toggle-btn ${!draftItem.takeaway ? "is-active is-dinein" : ""}" data-action="draft-serve" data-value="false" aria-pressed="${!draftItem.takeaway}">${icon("logo")} ${t("dineIn")}</button>
        <button type="button" class="serve-toggle-btn ${draftItem.takeaway ? "is-active is-takeaway" : ""}" data-action="draft-serve" data-value="true" aria-pressed="${draftItem.takeaway}">${icon("bag")} ${t("takeaway")}</button>
      </div>
    </div>

    ${showNoodle ? `<div class="opt-section">
      <div class="opt-section-head"><strong>${t("chooseNoodleTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
      <div class="option-chips" role="radiogroup" aria-label="${escape(t("chooseNoodleTitle"))}">
        ${noodleOptions.map(opt => `<button type="button" class="opt-chip opt-noodle ${draftItem.noodle === opt.id ? "is-selected" : ""}" data-action="draft-noodle" data-value="${opt.id}" role="radio" aria-checked="${draftItem.noodle === opt.id}">${tNoodle(opt.id)}</button>`).join("")}
      </div>
    </div>` : ""}

    ${showSize ? `<div class="opt-section">
      <div class="opt-section-head"><strong>${t("chooseSizeTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
      <div class="size-grid" role="radiogroup" aria-label="${escape(t("chooseSizeAria"))}">
        ${sizeOptions.map(opt => `<button type="button" class="size-card ${draftItem.size === opt.id ? "is-selected" : ""}" data-action="draft-size" data-value="${opt.id}" role="radio" aria-checked="${draftItem.size === opt.id}">
          <strong>${tSize(opt.id)}</strong>
          <span>${opt.extra ? "+" + money(opt.extra) : t("basePriceLabel")}</span>
        </button>`).join("")}
      </div>
    </div>` : ""}

    <label class="field cart-note">${t("noteFieldLabel")} <span>${t("optionalLabel")}</span><textarea rows="2" maxlength="120" id="draft-note" placeholder="${escape(t("notePlaceholder"))}">${escape(draftItem.note)}</textarea></label>
  </div>
  <div class="dialog-footer item-modal-footer">
    <div class="stepper">
      <button type="button" data-action="draft-minus" aria-label="${escape(t("decreaseQtyAria"))}" ${draftItem.qty <= 1 ? "disabled" : ""}>${icon("minus")}</button>
      <strong>${draftItem.qty}</strong>
      <button type="button" data-action="draft-plus" aria-label="${escape(t("increaseQtyAria"))}">${icon("plus")}</button>
    </div>
    <button type="button" class="button primary item-add-btn" data-action="draft-confirm">
      <span>${draftItem.lineId ? t("updateCartBtn") : t("addToCartBtn")}</span>
      <strong>${money(totalPrice)}</strong>
    </button>
  </div>`);
}

function staffCartModal(state) {
  const chosen = getStaffCart(state);
  modal(t("cartModalTitle", { table: staffOrderTable }), chosen.length ? `<div class="dialog-body"><div class="cart-list">${chosen.map(line => `<div class="cart-entry">
    <div class="cart-row">
      <div class="cart-dish-head">${photo(line, "cart-thumb")}<div><strong>${escape(itemName(line))}</strong><small>${money(line.price * line.qty)}</small></div></div>
      ${quantityControl(line, line.qty, "staff-line", line.lineId)}
    </div>
    <div class="inline-badges">${renderServingBadge(Boolean(line.takeaway))}${renderItemBadges(line)}</div>
    ${line.note ? `<small class="order-note">${t("notePrefix")} ${escape(itemNoteText(line.note))}</small>` : ""}
    <div class="cart-entry-actions">
      <button type="button" class="split-note-btn" data-action="staff-edit-line" data-value="${line.lineId}">${icon("edit")} ${t("editOptionsBtn")}</button>
    </div>
  </div>`).join("")}</div></div>
    <div class="dialog-footer"><div class="total"><span>${t("totalLabel")}</span><strong>${money(total(chosen))}</strong></div><button class="button primary full" data-action="staff-submit-order">${icon("check")} ${t("submitTableOrderBtn", { table: staffOrderTable })}</button></div>` : `<p class="empty">${t("emptyCart")}</p>`);
}

function cartModal(state) {
  const chosen = getCart(state);
  modal(t("cartModalTitle", { table: customerTable }), chosen.length ? `<div class="dialog-body"><div class="cart-list">${chosen.map(line => `<div class="cart-entry">
    <div class="cart-row">
      <div class="cart-dish-head">${photo(line, "cart-thumb")}<div><strong>${escape(itemName(line))}</strong><small>${money(line.price * line.qty)}</small></div></div>
      ${quantityControl(line, line.qty, "line", line.lineId)}
    </div>
    <div class="inline-badges">${renderServingBadge(Boolean(line.takeaway))}${renderItemBadges(line)}</div>
    ${line.note ? `<small class="order-note">${t("notePrefix")} ${escape(itemNoteText(line.note))}</small>` : ""}
    <div class="cart-entry-actions">
      <button type="button" class="split-note-btn" data-action="edit-cart-line" data-value="${line.lineId}">${icon("edit")} ${t("editOptionsBtn")}</button>
    </div>
  </div>`).join("")}</div></div>
    <div class="dialog-footer"><div class="total"><span>${t("totalLabel")}</span><strong>${money(total(chosen))}</strong></div><button class="button primary full" data-action="submit-order">${icon("check")} ${t("submitTableOrderBtn", { table: customerTable })}</button></div>` : `<p class="empty">${t("emptyCart")}</p>`);
}

function orderConfirmation(id, amount, createdAt) {
  modal(t("orderSentTitle"), `<div class="order-confirmation">
    <span class="confirmation-mark">${icon("check")}</span>
    <p>${t("tableName", { table: customerTable })} <span aria-hidden="true">·</span> ${t("orderLabel", { no: `<strong>${orderNo(id)}</strong>` })}</p>
    <p class="confirm-meta">${t("orderSentMeta", { amount: money(amount), time: time(createdAt) })}</p>
    <div class="confirmation-actions"><button class="button secondary" data-action="order-more">${t("orderMoreBtn")}</button><button class="button primary" data-action="my-orders">${icon("receipt")} ${t("trackStatusBtn")}</button></div>
  </div>`, true);
  const heading = dialog.querySelector("#dialog-title");
  heading.tabIndex = -1;
  heading.focus();
}

function myOrders(state) {
  const orders = tableOrders(state, customerTable);
  const grandTotal = orders.reduce((sum, order) => sum + total(order.items), 0);
  modal(t("myOrdersTitle", { table: customerTable }), orders.length ? `<div class="dialog-body customer-order-list">${orders.map(order => `<div class="ticket"><div class="ticket-head"><div><strong>${t("orderLabel", { no: orderNo(order.id) })}</strong><small>${time(order.createdAt)}</small></div>${statusBadge(order.status)}</div>${orderItems(order.items)}<div class="ticket-subtotal"><span>${t("orderSubtotal")}</span><strong>${money(total(order.items))}</strong></div></div>`).join("")}</div>
    <div class="dialog-footer"><div class="total"><span>${t("grandTotalOrders", { count: orders.length })}</span><strong>${money(grandTotal)}</strong></div></div>` : `<div class="customer-order-list"><p class="empty">${t("noOpenOrders")}</p></div>`);
}

function addCartLine(itemId) {
  const lineId = "l" + (cartLineCounter++);
  cart.push({ lineId, itemId, qty: 1, takeaway: false, options: [], note: "" });
  persistCart();
  return lineId;
}

dialog.addEventListener("close", () => {
  uploadInProgress = false;
});

dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  const clickedInside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  if (!clickedInside) dialog.close();
});

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, value } = button.dataset;
  const state = readState();
  switch (action) {
    case "set-lang":
      if (setLang(value)) {
        render();
        app.querySelector(`[data-action="set-lang"][data-value="${value}"]`)?.focus({ preventScroll: true });
      }
      break;
    case "pick-upload-photo": {
      if (uploadInProgress) break;
      if (!isCloudinaryConfigured()) {
        const statusEl = dialog.querySelector("#menu-upload-status");
        if (statusEl) {
          statusEl.textContent = t("uploadErrNotConfigured");
          statusEl.classList.remove("is-success");
          statusEl.classList.add("is-error");
        }
        break;
      }
      const fileInput = dialog.querySelector("#menu-image-file");
      if (fileInput) {
        fileInput.value = "";
        fileInput.click();
      }
      break;
    }
    case "remove-uploaded-photo": {
      const urlInput = dialog.querySelector("#menu-image-url");
      const preview = dialog.querySelector("#menu-upload-preview");
      const previewImg = dialog.querySelector("#menu-upload-img");
      const uploadBtn = dialog.querySelector("#menu-upload-btn span");
      const statusEl = dialog.querySelector("#menu-upload-status");
      if (urlInput) urlInput.value = "";
      if (preview) preview.hidden = true;
      if (previewImg) previewImg.removeAttribute("src");
      if (uploadBtn) uploadBtn.textContent = t("uploadPhotoBtn");
      if (statusEl) {
        statusEl.textContent = t("uploadPhotoHint");
        statusEl.classList.remove("is-error", "is-success");
      }
      const emptyRadio = dialog.querySelector('#menu-form input[name="image"][value=""]');
      if (emptyRadio) emptyRadio.checked = true;
      break;
    }
    case "page":
      page = value;
      if (value !== "counter") viewingTable = null;
      if (value === "order") {
        staffOrderReturn = false;
        staffOrderTable = viewingTable ?? selected ?? "01";
      }
      render();
      window.scrollTo(0, 0);
      break;
    case "start-staff-order":
      staffOrderTable = value || viewingTable || selected || "01";
      selected = staffOrderTable;
      staffOrderReturn = true;
      page = "order";
      render();
      window.scrollTo(0, 0);
      break;
    case "back-from-staff-order":
      page = "counter";
      viewingTable = staffOrderTable;
      selected = staffOrderTable;
      render();
      window.scrollTo(0, 0);
      break;
    case "staff-select-table":
      staffOrderTable = value;
      selected = value;
      render();
      break;
    case "staff-category":
      staffCategory = value;
      render();
      break;
    case "staff-clear-cart":
      staffCart = [];
      render();
      showToast(t("toastClearedStaffCart"));
      break;
    case "staff-open-cart":
      staffCartModal(state);
      break;
    case "staff-open-item": {
      const item = state.menu.find(entry => entry.id === value && entry.available);
      if (!item) break;
      draftItem = {
        mode: "staff",
        lineId: null,
        itemId: item.id,
        qty: 1,
        takeaway: false,
        size: supportsSize(item) ? "regular" : null,
        noodle: supportsNoodle(item) ? "sen-lek" : null,
        options: [],
        note: ""
      };
      itemModal(state);
      break;
    }
    case "staff-edit-line": {
      const line = staffCart.find(entry => entry.lineId === value);
      if (!line) break;
      draftItem = {
        mode: "staff",
        lineId: line.lineId,
        itemId: line.itemId,
        qty: line.qty,
        takeaway: Boolean(line.takeaway),
        size: line.size || null,
        noodle: line.noodle || null,
        options: [...(line.options || [])],
        note: line.note || ""
      };
      itemModal(state);
      break;
    }
    case "staff-line-plus":
    case "staff-line-minus": {
      const line = staffCart.find(entry => entry.lineId === value);
      if (!line) break;
      const inDialog = dialog.open;
      const bodyScroll = dialog.querySelector(".dialog-body")?.scrollTop || 0;
      if (action === "staff-line-plus") line.qty = Math.min(99, line.qty + 1);
      else {
        line.qty -= 1;
        if (line.qty <= 0) staffCart = staffCart.filter(entry => entry.lineId !== value);
      }
      render();
      if (inDialog) {
        staffCartModal(state);
        const body = dialog.querySelector(".dialog-body");
        if (body) body.scrollTop = bodyScroll;
      }
      break;
    }
    case "staff-submit-order": {
      const chosen = getStaffCart(state);
      if (!chosen.length) break;
      const items = chosen.map(({ id, name, i18n, price, image, imageUrl, qty, takeaway, size, noodle, note }) => ({
        itemId: id,
        name,
        ...(i18n ? { i18n: structuredClone(i18n) } : {}),
        price,
        image: Number.isInteger(image) ? image : null,
        ...(isValidImageUrl(imageUrl) ? { imageUrl: imageUrl.trim() } : {}),
        qty,
        takeaway: Boolean(takeaway),
        size: size || null,
        noodle: noodle || null,
        options: [],
        note: note.trim()
      }));
      const id = state.nextId++;
      state.orders.push({ id, table: staffOrderTable, status: "new", items, createdAt: Date.now() });
      staffCart = [];
      if (dialog.open) dialog.close();
      selected = staffOrderTable;
      viewingTable = staffOrderTable;
      page = "counter";
      saveAndRender(state, t("toastStaffOrderSent", { no: orderNo(id), table: staffOrderTable }));
      window.scrollTo(0, 0);
      break;
    }
    case "open-table":
      selected = value;
      viewingTable = value;
      render();
      window.scrollTo(0, 0);
      break;
    case "close-table":
      viewingTable = null;
      render();
      window.scrollTo(0, 0);
      break;
    case "filter":
      filter = value;
      render();
      break;
    case "customer": {
      const targetTable = viewingTable ?? selected;
      if (targetTable) window.open(tableLink(targetTable), "_blank", "noopener");
      else qrModal();
      break;
    }
    case "qr":
      qrModal();
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText(tableLink(value));
        showToast(t("toastLinkCopied"));
      } catch {
        modal(t("copyModalTitle", { table: value }), `<label class="field">${t("copyModalLabel")}<input readonly id="copy-link" value="${escape(tableLink(value))}"></label>`, true);
        document.querySelector("#copy-link").select();
      }
      break;
    case "close":
      dialog.close();
      break;
    case "edit":
      editModal(state.menu.find(item => item.id === value));
      break;
    case "delete-menu": {
      if (button.dataset.confirm !== "yes") {
        button.dataset.confirm = "yes";
        button.classList.add("danger-solid");
        button.innerHTML = `${icon("trash")} ${t("confirmDeleteMenuBtn")}`;
        break;
      }
      const index = state.menu.findIndex(item => item.id === value);
      if (index === -1) break;
      const [removed] = state.menu.splice(index, 1);
      dialog.close();
      saveAndRender(state, t("toastDeletedMenu", { name: itemName(removed) }));
      break;
    }
    case "availability": {
      const item = state.menu.find(entry => entry.id === value);
      if (!item) break;
      item.available = !item.available;
      saveAndRender(state, item.available ? t("toastMenuAvailOn") : t("toastMenuAvailOff"));
      break;
    }
    case "sale-detail": {
      const order = state.orders.find(entry => entry.id === Number(value) && (entry.status === "paid" || entry.status === "void"));
      if (order) saleDetailModal(order);
      break;
    }
    case "advance": {
      const order = state.orders.find(order => order.id === Number(value));
      if (!order || !["new", "cooking"].includes(order.status)) break;
      const previous = order.status;
      order.status = order.status === "new" ? "cooking" : "served";
      order.statusRevision = (order.statusRevision ?? 0) + 1;
      const msgKey = order.status === "cooking" ? "toastAcceptedCooking" : "toastMarkedServed";
      saveAndRender(state, t(msgKey, { no: orderNo(order.id) }), { type: "status", id: order.id, previous, status: order.status, revision: order.statusRevision });
      break;
    }
    case "ask-cancel-order": {
      const order = state.orders.find(entry => entry.id === Number(value) && entry.status !== "paid" && entry.status !== "void");
      if (order) confirmCancelOrderModal(order);
      break;
    }
    case "ask-remove-item": {
      const [orderIdStr, itemIdxStr] = String(value).split(":");
      const order = state.orders.find(entry => entry.id === Number(orderIdStr) && entry.status !== "paid" && entry.status !== "void");
      const itemIdx = Number(itemIdxStr);
      if (order && order.items[itemIdx] && !order.items[itemIdx].voided) confirmRemoveItemModal(order, itemIdx);
      break;
    }
    case "remove-order-item": {
      const [orderIdStr, itemIdxStr] = String(value).split(":");
      const order = state.orders.find(entry => entry.id === Number(orderIdStr) && entry.status !== "paid" && entry.status !== "void");
      const itemIdx = Number(itemIdxStr);
      if (!order || !order.items[itemIdx] || order.items[itemIdx].voided) break;
      dialog.close();
      const targetItem = order.items[itemIdx];
      targetItem.voided = true;
      targetItem.voidedAt = Date.now();
      const remainingActive = order.items.filter(entry => !entry.voided).length;
      if (remainingActive === 0) {
        const previousStatus = order.status;
        order.voidedStage = previousStatus;
        order.voidedAt = Date.now();
        order.status = "void";
        saveAndRender(state, t("toastCancelledOrder", { no: orderNo(order.id) }), { type: "void-order", orderId: order.id, previousStatus, newlyVoidedIdx: [itemIdx], table: order.table });
      } else {
        saveAndRender(state, t("toastRemovedItem", { name: itemName(targetItem), no: orderNo(order.id) }), { type: "remove-item", orderId: order.id, itemIdx, itemRef: structuredClone(targetItem), itemName: itemName(targetItem), table: order.table });
      }
      break;
    }
    case "cancel-order": {
      const order = state.orders.find(entry => entry.id === Number(value));
      if (!order || order.status === "paid" || order.status === "void") break;
      const previousStatus = order.status;
      const newlyVoidedIdx = [];
      const now = Date.now();
      order.items.forEach((item, idx) => {
        if (!item.voided) {
          item.voided = true;
          item.voidedAt = now;
          newlyVoidedIdx.push(idx);
        }
      });
      order.voidedStage = previousStatus;
      order.voidedAt = now;
      order.status = "void";
      dialog.close();
      saveAndRender(state, t("toastCancelledOrder", { no: orderNo(order.id) }), { type: "void-order", orderId: order.id, previousStatus, newlyVoidedIdx, table: order.table });
      break;
    }
    case "undo-status": {
      if (!pendingUndo) break;
      if (pendingUndo.type === "remove-item") {
        const { orderId, itemIdx, itemRef, itemName: fallbackName, table } = pendingUndo;
        const order = state.orders.find(entry => entry.id === orderId && entry.status !== "paid" && entry.status !== "void");
        if (!order || !order.items[itemIdx]) {
          showToast(t("toastCannotRestoreItem"));
          break;
        }
        delete order.items[itemIdx].voided;
        delete order.items[itemIdx].voidedAt;
        selected = table;
        viewingTable = table;
        saveAndRender(state, t("toastRestoredItem", { name: itemRef ? itemName(itemRef) : fallbackName, no: orderNo(orderId) }));
        break;
      }
      if (pendingUndo.type === "void-order") {
        const { orderId, previousStatus, newlyVoidedIdx, table } = pendingUndo;
        const order = state.orders.find(entry => entry.id === orderId && entry.status === "void");
        if (!order) {
          showToast(t("toastCannotRestoreOrder"));
          break;
        }
        order.status = previousStatus;
        delete order.voidedStage;
        delete order.voidedAt;
        for (const idx of newlyVoidedIdx || []) {
          if (order.items[idx]) {
            delete order.items[idx].voided;
            delete order.items[idx].voidedAt;
          }
        }
        selected = table;
        viewingTable = table;
        saveAndRender(state, t("toastRestoredOrder", { no: orderNo(orderId) }));
        break;
      }
      const { id, previous, status, revision } = pendingUndo;
      const order = state.orders.find(entry => entry.id === id);
      if (!order || order.status !== status || order.statusRevision !== revision) {
        showToast(t("toastOrderStatusChangedNoUndo"));
        break;
      }
      order.status = previous;
      order.statusRevision++;
      selected = order.table;
      viewingTable = order.table;
      saveAndRender(state, t("toastRestoredStatus", { no: orderNo(id) }));
      app.querySelector(`[data-action="advance"][data-value="${id}"]`)?.focus({ preventScroll: true });
      break;
    }
    case "dismiss-toast": {
      pendingUndo = null;
      clearTimeout(toastTimer);
      undoButton.hidden = dismissToastButton.hidden = true;
      toast.classList.remove("visible");
      toastMessage.textContent = "";
      break;
    }
    case "sales-filter":
      salesFilter = value;
      render();
      break;
    case "sales-period":
      ensureSalesDate();
      salesPeriod = ["day", "week", "month", "all"].includes(value) ? value : "day";
      render();
      break;
    case "sales-step": {
      ensureSalesDate();
      const delta = Number(value) || 0;
      const today = todayKey();
      if (salesPeriod === "day") {
        const next = shiftDateKey(salesDateKey, delta);
        if (next <= today) salesDateKey = next;
      } else if (salesPeriod === "week") {
        const next = shiftDateKey(salesDateKey, delta * 7);
        if (weekRange(next).start <= weekRange(today).start) salesDateKey = next;
      } else if (salesPeriod === "month") {
        const next = shiftMonthKey(salesMonthKey, delta);
        if (next <= today.slice(0, 7)) salesMonthKey = next;
      }
      render();
      break;
    }
    case "sales-quick-date":
      salesDateKey = value;
      render();
      break;
    case "sales-quick-month":
      salesMonthKey = value;
      render();
      break;
    case "payment":
      selectedPayMethod = "cash";
      payModal(state);
      break;
    case "pay-method":
      selectedPayMethod = value === "qr" ? "qr" : "cash";
      payModal(state);
      dialog.querySelector(`[data-action="pay-method"][data-value="${selectedPayMethod}"]`)?.focus({ preventScroll: true });
      break;
    case "confirm-pay": {
      const table = viewingTable ?? selected;
      const orders = tableOrders(state, table);
      if (!orders.length || orders.some(order => order.status !== "served") || orders.map(order => order.id).join(",") !== value) {
        dialog.close();
        showToast(t("toastOrdersChangedRecheck"));
        break;
      }
      const paidAt = Date.now();
      orders.forEach(order => { order.status = "paid"; order.paidAt = paidAt; order.paymentMethod = selectedPayMethod; });
      dialog.close();
      viewingTable = null;
      saveAndRender(state, t("toastPaidAndClosed", { method: tPayMethod(selectedPayMethod).label, table }));
      break;
    }
    case "category":
      category = value;
      render();
      break;
    case "open-item": {
      const item = state.menu.find(entry => entry.id === value && entry.available);
      if (!item) break;
      draftItem = {
        mode: "customer",
        lineId: null,
        itemId: item.id,
        qty: 1,
        takeaway: false,
        size: supportsSize(item) ? "regular" : null,
        noodle: supportsNoodle(item) ? "sen-lek" : null,
        options: [],
        note: ""
      };
      itemModal(state);
      break;
    }
    case "edit-cart-line": {
      const line = cart.find(entry => entry.lineId === value);
      if (!line) break;
      draftItem = {
        mode: "customer",
        lineId: line.lineId,
        itemId: line.itemId,
        qty: line.qty,
        takeaway: Boolean(line.takeaway),
        size: line.size || null,
        noodle: line.noodle || null,
        options: [...(line.options || [])],
        note: line.note || ""
      };
      itemModal(state);
      break;
    }
    case "draft-serve": {
      if (!draftItem) break;
      const bodyScroll = dialog.querySelector(".dialog-body")?.scrollTop || 0;
      draftItem.takeaway = value === "true";
      itemModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = bodyScroll;
      break;
    }
    case "draft-size": {
      if (!draftItem || !sizeMap[value]) break;
      const bodyScroll = dialog.querySelector(".dialog-body")?.scrollTop || 0;
      draftItem.size = value;
      itemModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = bodyScroll;
      break;
    }
    case "draft-noodle": {
      if (!draftItem || !noodleMap[value]) break;
      const bodyScroll = dialog.querySelector(".dialog-body")?.scrollTop || 0;
      draftItem.noodle = value;
      itemModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = bodyScroll;
      break;
    }
    case "draft-plus":
    case "draft-minus": {
      if (!draftItem) break;
      const bodyScroll = dialog.querySelector(".dialog-body")?.scrollTop || 0;
      draftItem.qty = Math.min(99, Math.max(1, draftItem.qty + (action === "draft-plus" ? 1 : -1)));
      itemModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = bodyScroll;
      break;
    }
    case "draft-confirm": {
      if (!draftItem) break;
      const item = state.menu.find(entry => entry.id === draftItem.itemId && entry.available);
      if (!item) { dialog.close(); break; }
      const normalized = {
        itemId: item.id,
        qty: draftItem.qty,
        takeaway: Boolean(draftItem.takeaway),
        size: supportsSize(item) ? (draftItem.size || "regular") : null,
        noodle: supportsNoodle(item) ? (draftItem.noodle || "sen-lek") : null,
        options: [...draftItem.options].sort(),
        note: draftItem.note.trim()
      };
      const wasEditing = Boolean(draftItem.lineId);
      const isStaffMode = draftItem.mode === "staff";
      const targetCart = isStaffMode ? staffCart : cart;
      if (wasEditing) {
        const existing = targetCart.find(entry => entry.lineId === draftItem.lineId);
        if (existing) Object.assign(existing, normalized);
      } else {
        const signature = JSON.stringify([normalized.itemId, normalized.takeaway, normalized.size, normalized.noodle, normalized.options, normalized.note]);
        const same = targetCart.find(entry => JSON.stringify([entry.itemId, Boolean(entry.takeaway), entry.size || null, entry.noodle || null, [...(entry.options || [])].sort(), (entry.note || "").trim()]) === signature);
        if (same) same.qty = Math.min(99, same.qty + normalized.qty);
        else targetCart.push({ lineId: "l" + (cartLineCounter++), ...normalized });
      }
      if (!isStaffMode) persistCart();
      draftItem = null;
      render();
      if (wasEditing) {
        if (isStaffMode && window.matchMedia("(max-width: 960px)").matches) staffCartModal(state);
        else if (!isStaffMode) cartModal(state);
        else dialog.close();
      } else {
        dialog.close();
        showToast(isStaffMode ? t("toastAddedForTable", { name: itemName(item), table: staffOrderTable }) : t("toastAddedToCart", { name: itemName(item) }));
      }
      break;
    }
    case "line-plus":
    case "line-minus": {
      const line = cart.find(entry => entry.lineId === value);
      if (!line) break;
      const bodyScroll = dialog.querySelector(".dialog-body")?.scrollTop || 0;
      if (action === "line-plus") line.qty = Math.min(99, line.qty + 1);
      else {
        line.qty -= 1;
        if (line.qty <= 0) cart = cart.filter(entry => entry.lineId !== value);
      }
      persistCart();
      render();
      cartModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = bodyScroll;
      const controls = [...dialog.querySelectorAll("[data-value]")];
      const replacement = controls.find(control => control.dataset.value === value && control.dataset.action === action);
      (replacement || dialog.querySelector("[data-action=close]"))?.focus({ preventScroll: true });
      break;
    }
    case "cart":
      cartModal(state);
      break;
    case "my-orders":
      myOrders(state);
      dialog.querySelector("[data-action=close]").focus();
      break;
    case "order-more": {
      dialog.close();
      const heading = app.querySelector("#customer-menu-title");
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
      break;
    }
    case "submit-order": {
      const chosen = getCart(state);
      if (chosen.length !== cart.length) {
        cart = chosen.map(({ lineId, id, qty, takeaway, size, noodle, options, note }) => ({ lineId, itemId: id, qty, takeaway, size, noodle, options, note }));
        persistCart();
        render();
        cartModal(state);
        showToast(t("toastSomeUnavailable"));
        break;
      }
      if (!chosen.length) { cartModal(state); break; }
      const items = chosen.map(({ id, name, i18n, price, image, imageUrl, qty, takeaway, size, noodle, options, note }) => ({
        itemId: id,
        name,
        ...(i18n ? { i18n: structuredClone(i18n) } : {}),
        price,
        image: Number.isInteger(image) ? image : null,
        ...(isValidImageUrl(imageUrl) ? { imageUrl: imageUrl.trim() } : {}),
        qty,
        takeaway: Boolean(takeaway),
        size: size || null,
        noodle: noodle || null,
        options: [...options],
        note: note.trim()
      }));
      const id = state.nextId++;
      const createdAt = Date.now();
      const orderAmount = total(items);
      state.orders.push({ id, table: customerTable, status: "new", items, createdAt });
      cart = [];
      persistCart();
      dialog.close();
      saveAndRender(state);
      orderConfirmation(id, orderAmount, createdAt);
      break;
    }
  }
});

document.addEventListener("submit", event => {
  if (event.target.id !== "menu-form") return;
  event.preventDefault();
  if (uploadInProgress) {
    showToast(t("uploadInProgressNotice"));
    return;
  }
  const form = new FormData(event.target);
  const primaryName = String(form.get("name")).trim();
  const input = event.target.elements.namedItem("name");
  if (!primaryName) {
    input.setCustomValidity(t("dishNameRequiredMsg"));
    input.reportValidity();
    return;
  }
  const primaryDesc = String(form.get("description") || "").trim();
  const state = readState();
  const id = event.target.dataset.id;
  const existing = state.menu.find(item => item.id === id);
  const i18n = {};
  for (const entry of LANGS) {
    if (entry.code === currentLang) {
      i18n[entry.code] = { name: primaryName, description: primaryDesc };
    } else {
      i18n[entry.code] = {
        name: String(form.get("name_" + entry.code) || "").trim(),
        description: String(form.get("desc_" + entry.code) || "").trim()
      };
    }
  }
  const canonicalName = i18n.th.name || primaryName;
  const canonicalDesc = i18n.th.description || primaryDesc;
  const rawImageUrl = String(form.get("imageUrl") || "").trim();
  const imageUrl = isValidImageUrl(rawImageUrl) ? rawImageUrl : null;
  const rawImage = form.get("image");
  const image = imageUrl ? null : (rawImage === "" || rawImage === null ? null : Number(rawImage));
  const changes = { name: canonicalName, category: form.get("category"), price: Number(form.get("price")), description: canonicalDesc, i18n, image, imageUrl, available: form.has("available") };
  if (existing) Object.assign(existing, changes);
  else state.menu.push({ id: "m-" + Date.now(), ...changes });
  dialog.close();
  if (!existing) menuQuery = "";
  saveAndRender(state, t("toastMenuSaved"));
});

document.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest('.food-card[data-action="open-item"], .food-card[data-action="staff-open-item"]');
  if (!card) return;
  event.preventDefault();
  card.click();
});

document.addEventListener("input", event => {
  if (event.target.id === "draft-note" && draftItem) {
    draftItem.note = event.target.value;
  }
  if (event.target.id === "staff-menu-search") {
    staffMenuQuery = event.target.value;
    document.querySelector("#staff-food-grid").innerHTML = staffMenuGrid(readState());
  }
  if (event.target.id === "menu-search") {
    menuQuery = event.target.value;
    document.querySelector("#menu-results").innerHTML = menuResults(readState());
  }
  if (event.target.id === "sales-search") {
    salesQuery = event.target.value;
    document.querySelector("#sales-results").innerHTML = salesResults(readState());
  }
  if (event.target.id === "customer-search") {
    customerQuery = event.target.value;
    document.querySelector("#customer-food-grid").innerHTML = customerMenuGrid(readState());
  }
  if (event.target.name === "name" && event.target.closest("#menu-form")) event.target.setCustomValidity("");
});

document.addEventListener("change", async event => {
  if (event.target.id === "menu-image-file") {
    const file = event.target.files?.[0];
    if (!file) return;
    const statusEl = dialog.querySelector("#menu-upload-status");
    const uploadBtn = dialog.querySelector("#menu-upload-btn");
    const saveBtn = dialog.querySelector("#menu-save-btn");
    const urlInput = dialog.querySelector("#menu-image-url");
    const preview = dialog.querySelector("#menu-upload-preview");
    const previewImg = dialog.querySelector("#menu-upload-img");
    const previewMeta = dialog.querySelector("#menu-upload-meta");
    uploadInProgress = true;
    if (uploadBtn) uploadBtn.disabled = true;
    if (saveBtn) saveBtn.disabled = true;
    if (statusEl) {
      statusEl.textContent = t("uploadingPhotoStatus");
      statusEl.classList.remove("is-error", "is-success");
    }
    try {
      const result = await uploadMenuImageFile(file);
      if (!dialog.open || !dialog.querySelector("#menu-form")) return;
      if (urlInput) urlInput.value = result.url;
      if (previewImg) {
        previewImg.closest(".photo-custom")?.classList.remove("is-broken");
        previewImg.src = result.url;
      }
      if (preview) preview.hidden = false;
      const kb = Math.max(1, Math.round((result.bytes || 0) / 1024));
      if (previewMeta) previewMeta.textContent = formatImageUrlLabel(result.url);
      if (uploadBtn) {
        const labelSpan = uploadBtn.querySelector("span");
        if (labelSpan) labelSpan.textContent = t("changePhotoBtn");
      }
      if (statusEl) {
        statusEl.textContent = t("uploadSuccessMeta", { kb });
        statusEl.classList.add("is-success");
      }
      dialog.querySelectorAll('#menu-form input[name="image"]').forEach(radio => { radio.checked = false; });
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = err?.message || t("uploadErrFailed");
        statusEl.classList.add("is-error");
      }
    } finally {
      uploadInProgress = false;
      if (uploadBtn) uploadBtn.disabled = false;
      if (saveBtn) saveBtn.disabled = false;
      event.target.value = "";
    }
    return;
  }
  if (event.target.name === "image" && event.target.closest("#menu-form")) {
    const urlInput = dialog.querySelector("#menu-image-url");
    const preview = dialog.querySelector("#menu-upload-preview");
    const uploadBtnSpan = dialog.querySelector("#menu-upload-btn span");
    const statusEl = dialog.querySelector("#menu-upload-status");
    if (urlInput) urlInput.value = "";
    if (preview) preview.hidden = true;
    if (uploadBtnSpan) uploadBtnSpan.textContent = t("uploadPhotoBtn");
    if (statusEl) {
      statusEl.textContent = t("uploadPhotoHint");
      statusEl.classList.remove("is-error", "is-success");
    }
    return;
  }
  if (event.target.id === "qr-table") {
    qrModal(event.target.value);
    document.querySelector("#qr-table").focus();
  }
  if (event.target.id === "sales-date-input" && event.target.value) {
    salesDateKey = event.target.value;
    render();
  }
  if (event.target.id === "sales-month-input" && event.target.value) {
    salesMonthKey = event.target.value;
    render();
  }
});

document.addEventListener("error", event => {
  const img = event.target;
  if (img && img.tagName === "IMG" && img.closest(".photo-custom")) {
    img.closest(".photo-custom").classList.add("is-broken");
  }
}, true);

window.addEventListener("storage", event => {
  if (event.key !== stateKey) return;
  const nextState = readState();
  render();
  if (!dialog.open) return;
  if (dialog.querySelector("#payment-modal-body")) {
    dialog.close();
    showToast(t("toastStorageTableUpdated"));
  } else if (dialog.querySelector(".cart-list") || dialog.querySelector('[data-action="submit-order"]')) {
    const chosen = getCart(nextState);
    if (chosen.length !== cart.length) {
      cart = chosen.map(({ lineId, id, qty, takeaway, size, noodle, options, note }) => ({ lineId, itemId: id, qty, takeaway, size, noodle, options, note }));
      persistCart();
      cartModal(nextState);
      showToast(t("toastStorageCartUnavailable"));
    }
  } else if (customerTable && dialog.querySelector(".customer-order-list")) {
    myOrders(nextState);
  }
});
syncDocumentLang();
render();

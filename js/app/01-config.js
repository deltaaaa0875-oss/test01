// ============================================================================
// 1. CONFIGURATION & CONSTANTS
// ค่าคงที่, ตัวเลือกเมนู, ตารางสถานะ, ไอคอน SVG และค่า Cloudinary
// ============================================================================

const stateKey = "krua-na-soi-v1";
const corruptBackupKey = "krua-na-soi-corrupt-backup";
const cloudinaryConfigKey = "krua-na-soi-cloudinary";
const sheetsConfigKey = "krua-na-soi-sheets-config";
const sheetsQueueKey = "krua-na-soi-sheet-queue";
const backendConfigKey = "krua-na-soi-backend-config";
const backendWriteQueueKey = "krua-na-soi-backend-queue";
const backendCacheKey = "krua-na-soi-backend-cache";
const voiceConfigKey = "krua-na-soi-voice-config";
const staffPinHashKey = "krua-na-soi-staff-pin-hash";
const staffPinLockKey = "krua-na-soi-staff-pin-lock";
const staffSessionKey = "krua-na-soi-staff-unlocked";
const staffRememberKey = "krua-na-soi-staff-remember";
const staffCartSessionKey = "krua-na-soi-staff-cart";
const lastCustomerTableKey = "krua-na-soi-last-table";
const syncChannelName = "krua-na-soi-sync";

const SCHEMA_VERSION = 2;
const DEFAULT_TABLE_COUNT = 8;
const MIN_TABLE_COUNT = 1;
const MAX_TABLE_COUNT = 50;
const SALES_PAGE_SIZE = 25;
const SHEETS_MAX_AUTO_ATTEMPTS = 5;
const STORAGE_QUOTA_BYTES = 5 * 1024 * 1024;
const STORAGE_WARN_RATIO = 0.75;
const PIN_SALT = "krua-na-soi-pin-v1:";
// SHA-256 of PIN_SALT + custom staff PIN. Change the PIN in Settings, then paste the new hash here before deploying.
const STAFF_DEFAULT_PIN_HASH = "320a9a5da88aaa3662d7bb02de0a55c1a7956446fc42d422e80e39c2f28a8960";
const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 30 * 1000;

function normalizePinHash(val) {
  const str = String(val || "").trim().toLowerCase();
  return /^[a-f0-9]{64}$/.test(str) ? str : "";
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif"
]);

// Credentials are intentionally empty: configure them in Settings (or fill in for a pre-configured deployment).
const CLOUDINARY_DEFAULTS = {
  cloudName: "",
  uploadPreset: "",
  folder: "menu-items",
  signedEndpoint: ""
};

const BACKEND_DEFAULTS = {
  provider: "local",
  supabaseUrl: "",
  supabaseAnonKey: "",
  storeId: "default",
  restBaseUrl: "",
  restPollMs: 5000
};

function getSiteConfig() {
  return (typeof window !== "undefined" && window.POS_SITE_CONFIG && typeof window.POS_SITE_CONFIG === "object" && !Array.isArray(window.POS_SITE_CONFIG))
    ? window.POS_SITE_CONFIG
    : {};
}

function hasConfiguredSiteConfig() {
  const cfg = getSiteConfig();
  if (typeof cfg.staffPinHash === "string" && /^[a-f0-9]{64}$/i.test(cfg.staffPinHash.trim())) return true;
  if (cfg.cloudinary && typeof cfg.cloudinary === "object" && (String(cfg.cloudinary.cloudName || "").trim() || String(cfg.cloudinary.signedEndpoint || "").trim())) return true;
  if (cfg.sheets && typeof cfg.sheets === "object" && String(cfg.sheets.webAppUrl || "").trim()) return true;
  if (cfg.backend && typeof cfg.backend === "object" && !Array.isArray(cfg.backend)) {
    const provider = String(cfg.backend.provider || "local").trim().toLowerCase();
    const url = provider === "supabase"
      ? String(cfg.backend.supabaseUrl || "").trim()
      : (provider === "rest" ? String(cfg.backend.restBaseUrl || "").trim() : "");
    if (provider !== "local" && /^https?:\/\/\S+$/i.test(url)) return true;
  }
  if (Array.isArray(cfg.categories) && cfg.categories.length > 0) return true;
  if (Array.isArray(cfg.multiNoodleCategories)) return true;
  if (cfg.defaultNoodlePreset && typeof cfg.defaultNoodlePreset === "object" && !Array.isArray(cfg.defaultNoodlePreset)) return true;
  if (Array.isArray(cfg.menu) && cfg.menu.length > 0) return true;
  if (cfg.productionMode === true) return true;
  if (cfg.tableCount !== undefined && cfg.tableCount !== null && String(cfg.tableCount).trim() !== "") {
    const tc = Number(cfg.tableCount);
    if (Number.isFinite(tc) && tc !== DEFAULT_TABLE_COUNT) return true;
  }
  return false;
}

const DEFAULT_CATEGORIES = ["จานหลัก", "ของทานเล่น", "เครื่องดื่ม", "ของหวาน"];
const MAX_CATEGORIES = 30;
const MAX_CATEGORY_NAME_LEN = 40;
const RESERVED_CATEGORY_KEYS = new Set(["all", "ทั้งหมด"]);
const categories = [...DEFAULT_CATEGORIES];

function normalizeCategories(raw, { fallbackToDefault = true } = {}) {
  const out = [];
  const seen = new Set();
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (typeof entry !== "string") continue;
      const clean = entry.trim().slice(0, MAX_CATEGORY_NAME_LEN);
      const key = clean.toLowerCase();
      if (!clean || RESERVED_CATEGORY_KEYS.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
      if (out.length >= MAX_CATEGORIES) break;
    }
  }
  if (!out.length && fallbackToDefault) {
    return [...DEFAULT_CATEGORIES];
  }
  return out;
}

function getCategories(state) {
  return normalizeCategories(state?.settings?.categories, { fallbackToDefault: true });
}

function getRemovedDefaultCategories(state) {
  const activeSet = new Set(getCategories(state).map(c => c.toLowerCase()));
  return DEFAULT_CATEGORIES.filter(cat => !activeSet.has(cat.toLowerCase()));
}

function normalizeMultiNoodleCategories(raw, allowedCategories = null) {
  if (!Array.isArray(raw)) return [];
  const allowedMap = Array.isArray(allowedCategories)
    ? new Map(allowedCategories.map(cat => [cat.toLowerCase(), cat]))
    : null;
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const clean = entry.trim().slice(0, MAX_CATEGORY_NAME_LEN);
    const key = clean.toLowerCase();
    if (!clean || RESERVED_CATEGORY_KEYS.has(key) || seen.has(key)) continue;
    if (allowedMap) {
      const canonical = allowedMap.get(key);
      if (!canonical) continue;
      seen.add(key);
      out.push(canonical);
    } else {
      seen.add(key);
      out.push(clean);
    }
    if (out.length >= MAX_CATEGORIES) break;
  }
  return out;
}

function inferDefaultMultiNoodleCategories(menu = [], activeCategories = DEFAULT_CATEGORIES) {
  const cats = normalizeCategories(activeCategories, { fallbackToDefault: true });
  const catMap = new Map(cats.map(cat => [cat.toLowerCase(), cat]));
  const inferred = [];
  const seen = new Set();
  if (Array.isArray(menu)) {
    for (const item of menu) {
      if (!item || typeof item !== "object" || !supportsNoodle(item)) continue;
      const key = String(item.category || "").trim().toLowerCase();
      const canonical = catMap.get(key);
      if (canonical && !seen.has(key)) {
        seen.add(key);
        inferred.push(canonical);
      }
    }
  }
  if (inferred.length > 0) return inferred;
  return cats.includes("จานหลัก") ? ["จานหลัก"] : [];
}

function getMultiNoodleCategories(state) {
  const activeCats = getCategories(state);
  if (Array.isArray(state?.settings?.multiNoodleCategories)) {
    return normalizeMultiNoodleCategories(state.settings.multiNoodleCategories, activeCats);
  }
  return inferDefaultMultiNoodleCategories(state?.menu, activeCats);
}

function isCategoryMultiNoodleEnabled(state, category) {
  const key = String(category || "").trim().toLowerCase();
  if (!key) return false;
  return getMultiNoodleCategories(state).some(cat => cat.toLowerCase() === key);
}

function getMaxNoodleChoicesForItem(state, item) {
  return isCategoryMultiNoodleEnabled(state, item?.category) ? MAX_NOODLE_CHOICES : 1;
}

function normalizeDefaultNoodlePreset(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const hiddenNoodles = normalizeHiddenNoodles(raw.hiddenNoodles);
  const customNoodles = normalizeCustomNoodles(raw.customNoodles);
  const disabledNoodles = normalizeDisabledNoodles(raw.disabledNoodles, customNoodles);
  return { hiddenNoodles, customNoodles, disabledNoodles };
}

function getDefaultNoodlePreset(state) {
  return normalizeDefaultNoodlePreset(state?.settings?.defaultNoodlePreset);
}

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

function normalizeSizePrices(raw, basePrice = 0) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  let hasAny = false;
  for (const opt of sizeOptions) {
    const num = Number(raw[opt.id]);
    if (Number.isFinite(num) && num > 0) {
      out[opt.id] = Math.round((num + Number.EPSILON) * 100) / 100;
      hasAny = true;
    }
  }
  if (!hasAny) return null;
  const fallbackBase = out.regular || (Number.isFinite(Number(basePrice)) && Number(basePrice) > 0 ? Math.round((Number(basePrice) + Number.EPSILON) * 100) / 100 : 1);
  for (const opt of sizeOptions) {
    if (!(opt.id in out)) {
      out[opt.id] = Math.round((fallbackBase + opt.extra + Number.EPSILON) * 100) / 100;
    }
  }
  return out;
}

const supportsTakeaway = item => item?.allowTakeaway !== false;

function normalizeTakeawayPrice(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function normalizeTakeawaySizePrices(raw, customSizes = []) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const valid = new Set([
    ...Object.keys(sizeMap),
    ...(Array.isArray(customSizes) ? customSizes.map(c => c?.id).filter(Boolean) : [])
  ]);
  const out = {};
  let hasAny = false;
  for (const [key, val] of Object.entries(raw)) {
    const id = String(key || "").trim();
    if (!valid.has(id) || val === null || val === undefined || val === "") continue;
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      out[id] = Math.round((num + Number.EPSILON) * 100) / 100;
      hasAny = true;
    }
  }
  return hasAny ? out : null;
}

function normalizeTakeawayDisabledSizes(raw, customSizes = []) {
  return normalizeDisabledSizes(raw, customSizes);
}

function getItemTakeawayDisabledSizes(item) {
  return normalizeTakeawayDisabledSizes(item?.takeawayDisabledSizes, getItemCustomSizes(item));
}

function isSizeAllowedForTakeaway(item, sizeId) {
  if (!supportsTakeaway(item)) return false;
  if (!sizeId) return true;
  return !getItemTakeawayDisabledSizes(item).includes(sizeId);
}

function isSizeAvailableForServing(item, sizeId, takeaway = false) {
  if (!isSizeAvailableForItem(item, sizeId)) return false;
  if (takeaway && !isSizeAllowedForTakeaway(item, sizeId)) return false;
  return true;
}

function getAvailableSizesForServing(item, takeaway = false) {
  return getItemSizeOptions(item).filter(opt => isSizeAvailableForServing(item, opt.id, takeaway));
}

function getDefaultSizeForServing(item, takeaway = false) {
  return getAvailableSizesForServing(item, takeaway)[0]?.id || null;
}

function getItemSizePrices(item) {
  const base = Number.isFinite(Number(item?.price)) && Number(item.price) > 0 ? Number(item.price) : 0;
  const custom = normalizeSizePrices(item?.sizePrices, base);
  if (custom) return custom;
  return {
    regular: Math.round((base + Number.EPSILON) * 100) / 100,
    special: Math.round((base + (sizeMap.special?.extra || 15) + Number.EPSILON) * 100) / 100,
    jumbo: Math.round((base + (sizeMap.jumbo?.extra || 30) + Number.EPSILON) * 100) / 100
  };
}

function normalizeDisabledSizes(raw, customSizes = []) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set([
    ...Object.keys(sizeMap),
    ...(Array.isArray(customSizes) ? customSizes.map(c => c?.id).filter(Boolean) : [])
  ]);
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    const id = String(entry || "").trim();
    if (valid.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
function normalizeCustomSizes(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(Object.keys(sizeMap));
  const out = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const id = String(entry.id || "").trim();
    const label = String(entry.label || "").trim().slice(0, 40);
    const num = Number(entry.price);
    if (!id || !label || !Number.isFinite(num) || num <= 0 || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label, price: Math.round((num + Number.EPSILON) * 100) / 100 });
    if (out.length >= 20) break;
  }
  return out;
}
function normalizeCustomNoodles(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(Object.keys(noodleMap));
  const out = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const id = String(entry.id || "").trim();
    const label = String(entry.label || "").trim().slice(0, 40);
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label });
    if (out.length >= 20) break;
  }
  return out;
}
function normalizeHiddenSizes(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    const id = String(entry || "").trim();
    if (sizeMap[id] && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
function normalizeHiddenNoodles(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    const id = String(entry || "").trim();
    if (noodleMap[id] && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
function getItemHiddenSizes(item) {
  return normalizeHiddenSizes(item?.hiddenSizes);
}
function getItemHiddenNoodles(item) {
  return normalizeHiddenNoodles(item?.hiddenNoodles);
}
function getItemCustomSizes(item) {
  return normalizeCustomSizes(item?.customSizes);
}
function getItemCustomNoodles(item) {
  return normalizeCustomNoodles(item?.customNoodles);
}
function getItemSizeOptions(item) {
  const basePrices = getItemSizePrices(item);
  const hidden = new Set(getItemHiddenSizes(item));
  return [
    ...sizeOptions.filter(opt => !hidden.has(opt.id)).map(opt => ({ id: opt.id, label: opt.label, extra: opt.extra, price: basePrices[opt.id], custom: false })),
    ...getItemCustomSizes(item).map(c => ({ id: c.id, label: c.label, extra: 0, price: c.price, custom: true }))
  ];
}
function getItemNoodleOptions(item) {
  const hidden = new Set(getItemHiddenNoodles(item));
  return [
    ...noodleOptions.filter(opt => !hidden.has(opt.id)).map(opt => ({ id: opt.id, label: opt.label, custom: false })),
    ...getItemCustomNoodles(item).map(c => ({ id: c.id, label: c.label, custom: true }))
  ];
}
function findItemSizeOption(item, sizeId) {
  if (!sizeId) return null;
  return getItemSizeOptions(item).find(opt => opt.id === sizeId) || null;
}
function findItemNoodleOption(item, noodleId) {
  if (!noodleId) return null;
  return getItemNoodleOptions(item).find(opt => opt.id === noodleId) || null;
}
function getItemDisabledSizes(item) {
  return normalizeDisabledSizes(item?.disabledSizes, getItemCustomSizes(item));
}
function isSizeAvailableForItem(item, sizeId) {
  return Boolean(findItemSizeOption(item, sizeId)) && !getItemDisabledSizes(item).includes(sizeId);
}
function getAvailableSizesForItem(item) {
  const disabled = new Set(getItemDisabledSizes(item));
  return getItemSizeOptions(item).filter(opt => !disabled.has(opt.id));
}
function getDefaultSizeForItem(item) {
  return getAvailableSizesForItem(item)[0]?.id || null;
}
const MAX_NOODLE_CHOICES = 2;

function normalizeSelectedNoodles(rawNoodles, fallbackSingle = null, max = MAX_NOODLE_CHOICES) {
  const source = Array.isArray(rawNoodles) && rawNoodles.length > 0
    ? rawNoodles
    : (fallbackSingle ? [fallbackSingle] : []);
  const seen = new Set();
  const out = [];
  for (const entry of source) {
    const id = String(entry || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

function getSelectedNoodles(entry) {
  return normalizeSelectedNoodles(entry?.noodles, entry?.noodle);
}

function normalizeNoodleLabels(rawLabels, singleId = null, singleLabel = null) {
  const out = {};
  if (rawLabels && typeof rawLabels === "object" && !Array.isArray(rawLabels)) {
    for (const [k, v] of Object.entries(rawLabels)) {
      const id = String(k || "").trim();
      const label = String(v || "").trim().slice(0, 40);
      if (id && label) out[id] = label;
    }
  }
  const cleanSingleId = String(singleId || "").trim();
  const cleanSingleLabel = String(singleLabel || "").trim().slice(0, 40);
  if (cleanSingleId && cleanSingleLabel && !out[cleanSingleId]) {
    out[cleanSingleId] = cleanSingleLabel;
  }
  return out;
}

function resolveSingleNoodleLabel(item, noodleId, opt = null) {
  const id = opt?.id || noodleId || "";
  if (id && noodleMap[id]) return typeof tNoodle === "function" ? tNoodle(id) : noodleMap[id].label;
  if (opt?.label) return opt.label;
  if (id && item?.noodleLabels && typeof item.noodleLabels === "object" && item.noodleLabels[id]) {
    return item.noodleLabels[id];
  }
  if (id && id === item?.noodle && item?.noodleLabel) return item.noodleLabel;
  if (!id && item?.noodleLabel) return item.noodleLabel;
  const found = id ? findItemNoodleOption(item, id) : null;
  return found?.label || "";
}

function resolveNoodleEntries(item) {
  const ids = getSelectedNoodles(item);
  const unavailableSet = new Set(Array.isArray(item?.unavailableNoodles) ? item.unavailableNoodles : []);
  const entries = [];
  for (const id of ids) {
    const label = resolveSingleNoodleLabel(item, id);
    if (!label) continue;
    entries.push({
      id,
      label,
      unavailable: unavailableSet.has(id) || (unavailableSet.size === 0 && Boolean(item?.noodleUnavailable))
    });
  }
  if (!entries.length && item?.noodleLabel) {
    entries.push({
      id: item?.noodle || "",
      label: item.noodleLabel,
      unavailable: Boolean(item?.noodleUnavailable)
    });
  }
  return entries;
}

function resolveNoodleLabel(item, opt = null) {
  if (opt) return resolveSingleNoodleLabel(item, opt.id, opt);
  const entries = resolveNoodleEntries(item);
  return entries.map(entry => entry.label).join(" + ");
}
function resolveSizeLabel(item, opt = null) {
  const id = opt?.id || item?.size || "";
  if (id && sizeMap[id]) return typeof tSize === "function" ? tSize(id) : sizeMap[id].label;
  if (opt?.label) return opt.label;
  if (item?.sizeLabel) return item.sizeLabel;
  const found = id ? findItemSizeOption(item, id) : null;
  return found?.label || "";
}

const noodleOptions = [
  { id: "sen-lek", label: "เส้นเล็ก" },
  { id: "sen-mee", label: "เส้นหมี่" },
  { id: "bamee", label: "บะหมี่" },
  { id: "sen-yai", label: "เส้นใหญ่" },
  { id: "woonsen", label: "วุ้นเส้น" },
  { id: "gaolao", label: "เกาเหลา" }
];
const noodleMap = Object.fromEntries(noodleOptions.map(opt => [opt.id, opt]));

const meatOptions = [
  { id: "pork", label: "เนื้อหมู" },
  { id: "beef", label: "เนื้อ" }
];
const meatMap = Object.fromEntries(meatOptions.map(opt => [opt.id, opt]));

const paymentMethods = {
  cash: ["เงินสด", "banknote"],
  qr: ["สแกน QR", "qr"]
};

const sections = {
  counter: ["ภาพรวมเคาน์เตอร์", "grid"],
  order: ["สั่งอาหาร", "bag"],
  menus: ["จัดการเมนู", "menu"],
  sales: ["ประวัติการขาย", "receipt"]
};

function clampTableCount(n) {
  const num = Math.floor(Number(n));
  if (!Number.isFinite(num)) return DEFAULT_TABLE_COUNT;
  return Math.min(MAX_TABLE_COUNT, Math.max(MIN_TABLE_COUNT, num));
}
function buildTableIds(count = DEFAULT_TABLE_COUNT) {
  return Array.from({ length: clampTableCount(count) }, (_, i) => String(i + 1).padStart(2, "0"));
}
function getTableIds(state) {
  return buildTableIds(state?.settings?.tableCount ?? DEFAULT_TABLE_COUNT);
}
// Kept in sync with the loaded state by syncCustomerTableContext().
let tableIds = buildTableIds(DEFAULT_TABLE_COUNT);

const inferDefaultHasSize = item => item?.category === "จานหลัก";
const inferDefaultHasNoodle = item => /ก๋วยเตี๋ยว|เตี๋ยว|บะหมี่|เส้น|noodle|vermicelli|面|麵|粉/i.test(
  [item?.name, item?.i18n?.th?.name, item?.i18n?.en?.name, item?.i18n?.zh?.name].filter(Boolean).join(" ")
);
const inferDefaultHasMeat = item => item?.category === "จานหลัก";
const supportsSize = item => typeof item?.hasSize === "boolean" ? item.hasSize : inferDefaultHasSize(item);
const supportsNoodle = item => typeof item?.hasNoodle === "boolean" ? item.hasNoodle : inferDefaultHasNoodle(item);
const supportsMeat = item => typeof item?.hasMeat === "boolean" ? item.hasMeat : inferDefaultHasMeat(item);

function normalizeDisabledNoodles(raw, customNoodles = []) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set([
    ...Object.keys(noodleMap),
    ...(Array.isArray(customNoodles) ? customNoodles.map(c => c?.id).filter(Boolean) : [])
  ]);
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    const id = String(entry || "").trim();
    if (valid.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
function getDisabledNoodles(state) {
  return normalizeDisabledNoodles(state?.settings?.disabledNoodles);
}
function isNoodleAvailable(state, noodleId) {
  return Boolean(noodleMap[noodleId]) && !getDisabledNoodles(state).includes(noodleId);
}
function getAvailableNoodleOptions(state) {
  const disabled = new Set(getDisabledNoodles(state));
  return noodleOptions.filter(opt => !disabled.has(opt.id));
}
function getDefaultNoodle(state) {
  return getAvailableNoodleOptions(state)[0]?.id || null;
}

function getItemDisabledNoodles(item) {
  return normalizeDisabledNoodles(item?.disabledNoodles, getItemCustomNoodles(item));
}
function isNoodleAvailableForItem(item, noodleId) {
  return Boolean(findItemNoodleOption(item, noodleId)) && !getItemDisabledNoodles(item).includes(noodleId);
}
function getAvailableNoodlesForItem(item) {
  const disabled = new Set(getItemDisabledNoodles(item));
  return getItemNoodleOptions(item).filter(opt => !disabled.has(opt.id));
}
function getDefaultNoodleForItem(item) {
  return getAvailableNoodlesForItem(item)[0]?.id || null;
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
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  sync: '<path d="M21 12a9 9 0 0 0-15.36-6.36L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.36 6.36L21 16"/><path d="M16 16h5v5"/>',
  sheet: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M3 15h18M9 9v12"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4V5Zm4.54 3.46a5 5 0 0 1 0 7.08m2.83-9.91a9 9 0 0 1 0 12.74"/>',
  volumeOff: '<path d="M11 5 6 9H2v6h4l5 4V5Zm11 4-6 6m0-6 6 6"/>'
};

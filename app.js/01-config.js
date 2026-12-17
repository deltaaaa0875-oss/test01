// ============================================================================
// 1. CONFIGURATION & CONSTANTS
// ค่าคงที่, ตัวเลือกเมนู, ตารางสถานะ, ไอคอน SVG และค่า Cloudinary
// ============================================================================

const stateKey = "krua-na-soi-v1";
const cloudinaryConfigKey = "krua-na-soi-cloudinary";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif"
]);

// Optional: fill in your Cloudinary credentials below for pre-configured production deployment
const CLOUDINARY_DEFAULTS = {
  cloudName: "we9vphln",
  uploadPreset: "menu_unsigned",
  folder: "menu-items"
};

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

const sections = {
  counter: ["ภาพรวมเคาน์เตอร์", "grid"],
  order: ["สั่งอาหาร", "bag"],
  menus: ["จัดการเมนู", "menu"],
  sales: ["ประวัติการขาย", "receipt"]
};

const tableIds = Array.from({ length: 8 }, (_, index) => String(index + 1).padStart(2, "0"));

const supportsSize = item => item.category === "จานหลัก";
const supportsNoodle = item => /ก๋วยเตี๋ยว|เตี๋ยว|บะหมี่|เส้น|noodle|vermicelli|面|麵|粉/i.test(
  [item.name, item.i18n?.th?.name, item.i18n?.en?.name, item.i18n?.zh?.name].filter(Boolean).join(" ")
);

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

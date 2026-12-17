// ============================================================================
// 3. SEED DATA & PERSISTENCE
// ข้อมูลเริ่มต้น และระบบอ่าน/บันทึก localStorage
// ============================================================================

const seedMenu = [
  { id: "m1", name: "ก๋วยเตี๋ยวเรือหมู", category: "จานหลัก", price: 65, description: "น้ำซุปเข้มข้น หอมเครื่องเทศ เสิร์ฟพร้อมลูกชิ้นหมู", image: 0, available: true },
  { id: "m2", name: "ข้าวกะเพราหมูไข่ดาว", category: "จานหลัก", price: 85, description: "กะเพราหมูผัดพริกหอม ๆ กับไข่ดาวกรอบ", image: 1, available: true },
  { id: "m3", name: "เกี๊ยวหมูทอด", category: "ของทานเล่น", price: 55, description: "เกี๊ยวไส้หมูกรอบ เสิร์ฟคู่กับน้ำจิ้มหวาน", image: 2, available: true },
  { id: "m4", name: "ชาไทยเย็น", category: "เครื่องดื่ม", price: 45, description: "ชาไทยหอมเข้ม ชงกับนมสด", image: 3, available: true },
  { id: "m5", name: "ไอศกรีมกะทิ", category: "ของหวาน", price: 49, description: "ไอศกรีมกะทิกลิ่นหอม รสหวานกำลังดี", image: 4, available: true },
  { id: "m6", name: "ก๋วยเตี๋ยวต้มยำ", category: "จานหลัก", price: 75, description: "ต้มยำรสจัดจ้าน หอมมะนาวและถั่วคั่ว", image: 5, available: true }
];

function initialState() {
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
}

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

function isCloudinaryConfigured(cfg = readCloudinaryConfig()) {
  return Boolean(cfg.cloudName && cfg.uploadPreset);
}

function readCart() {
  if (!cartStorageKey) return { lines: [], nextCounter: 1 };
  try {
    const saved = localStorage.getItem(cartStorageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const maxId = parsed.reduce(
          (max, line) => Math.max(max, Number(String(line.lineId).replace(/\D/g, "")) || 0),
          0
        );
        const lines = parsed.map(line => ({
          lineId: line.lineId,
          itemId: line.itemId,
          qty: line.qty || 1,
          takeaway: Boolean(line.takeaway),
          size: line.size || null,
          noodle: line.noodle || null,
          options: Array.isArray(line.options) ? line.options : [],
          note: line.note || ""
        }));
        return { lines, nextCounter: maxId + 1 };
      }
    }
  } catch { /* Ignore storage errors. */ }
  return { lines: [], nextCounter: 1 };
}

function persistCart() {
  if (!cartStorageKey) return;
  try {
    if (ui.cart.length) localStorage.setItem(cartStorageKey, JSON.stringify(ui.cart));
    else localStorage.removeItem(cartStorageKey);
  } catch { /* Ignore storage errors. */ }
}

// ============================================================================
// 5. FORMATTING, DATE & DOMAIN HELPERS
// ฟังก์ชันช่วยจัดรูปแบบ วันที่ และคำนวณออเดอร์/ตะกร้า
// ============================================================================

// --- Basic UI formatters ---

const icon = name =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

const escape = value =>
  String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const money = value =>
  "฿" + value.toLocaleString(currentLocale(), { maximumFractionDigits: 2 });

const orderNo = id => "#" + String(id).padStart(3, "0");

const renderLogo = () =>
  `<span class="brand-mark">${icon("logo")}</span><span><strong>${t("brandName")}</strong><small>${t("brandBranch")}</small></span>`;

function tableLink(table) {
  const url = new URL(location.href);
  url.hash = "";
  url.search = "";
  url.searchParams.set("table", table);
  return url.href;
}

// --- Date & sales period helpers (Asia/Bangkok) ---

const time = epoch => {
  const formatted = new Intl.DateTimeFormat(currentLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Bangkok"
  }).format(epoch);
  return currentLang === "th" ? `${formatted} น.` : formatted;
};

const dateKey = epoch =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(epoch);

const dateTime = epoch => {
  const formatted = new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
    timeZone: "Asia/Bangkok"
  }).format(epoch);
  return currentLang === "th" ? `${formatted} น.` : formatted;
};

const todayKey = () => dateKey(Date.now());

function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
}

function formatKeyShort(key) {
  return new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: "medium",
    timeZone: "Asia/Bangkok"
  }).format(parseKey(key));
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(currentLocale(), {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok"
  }).format(new Date(Date.UTC(y, m - 1, 15, 5, 0, 0)));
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
  if (!ui.salesDateKey) ui.salesDateKey = todayKey();
  if (!ui.salesMonthKey) ui.salesMonthKey = todayKey().slice(0, 7);
}

// --- Order & cart calculations ---

const total = items =>
  items.reduce((sum, item) => sum + (item.voided ? 0 : item.price * item.qty), 0);

const activeItemCount = items =>
  items.reduce((sum, item) => sum + (item.voided ? 0 : item.qty), 0);

const active = state =>
  state.orders.filter(order => order.status !== "paid" && order.status !== "void");

const findActiveOrder = (state, orderId) =>
  state.orders.find(entry => entry.id === Number(orderId) && entry.status !== "paid" && entry.status !== "void");

const tableOrders = (state, table) =>
  active(state).filter(order => order.table === table);

const tableStatus = orders =>
  ["new", "cooking", "served"].find(status => orders.some(order => order.status === status)) || "free";

const matchesTableFilter = (status, choice) =>
  choice === "all" || (choice === "busy" ? status !== "free" : status === choice);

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

const getCart = state => resolveCart(state, ui.cart);
const getStaffCart = state => resolveCart(state, ui.staffCart);

function cartQtyForItem(itemId, list = ui.cart) {
  return list.filter(line => line.itemId === itemId).reduce((sum, line) => sum + line.qty, 0);
}

function buildOrderItems(chosen) {
  return chosen.map(({ id, name, i18n, price, image, imageUrl, qty, takeaway, size, noodle, options, note }) => ({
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
    options: [...(options || [])],
    note: (note || "").trim()
  }));
}

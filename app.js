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
  const item = (i, qty) => ({ name: seedMenu[i].name, price: seedMenu[i].price, qty });
  return {
    menu: structuredClone(seedMenu),
    orders: [
      { id: 1, table: "01", status: "new", items: [item(0, 2), item(2, 1), item(3, 2)], createdAt: Date.now() - 120000 },
      { id: 2, table: "02", status: "cooking", items: [item(1, 2)], createdAt: Date.now() - 480000 },
      { id: 3, table: "04", status: "served", items: [item(5, 2), item(3, 1)], createdAt: Date.now() - 1260000 },
      { id: 4, table: "07", status: "cooking", items: [item(0, 1), item(1, 1)], createdAt: Date.now() - 360000 }
    ],
    nextId: 5
  };
};

let memory = initialState();
function readState() {
  try {
    const saved = localStorage.getItem(stateKey);
    if (saved) memory = JSON.parse(saved);
  } catch { /* Keep the current session usable if storage is disabled. */ }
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
        return parsed;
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
let filter = "all";
let category = "ทั้งหมด";
let menuQuery = "";
let customerQuery = "";
let salesQuery = "";
let cart = readCart();
let toastTimer;
let pendingUndo;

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
  chevron: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  edit: '<path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15z"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>',
  bag: '<path d="M5 8h14l2 13H3zm4 1V6a3 3 0 0 1 6 0v3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>'
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const money = value => "฿" + value.toLocaleString("th-TH", { maximumFractionDigits: 2 });
const orderNo = id => "#" + String(id).padStart(3, "0");
const total = items => items.reduce((sum, item) => sum + item.price * item.qty, 0);
const active = state => state.orders.filter(order => order.status !== "paid");
const tableOrders = (state, table) => active(state).filter(order => order.table === table);
const tableStatus = orders => ["new", "cooking", "served"].find(status => orders.some(order => order.status === status)) || "free";
const matchesTableFilter = (status, choice) => choice === "all" || (choice === "busy" ? status !== "free" : status === choice);
const statusBadge = status => `<span class="status ${statuses[status][1]}"><i></i>${statuses[status][0]}</span>`;
const time = epoch => new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(epoch);
const dateTime = epoch => new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(epoch);
const tableLink = table => {
  const url = new URL(location.href);
  url.hash = "";
  url.search = "";
  url.searchParams.set("table", table);
  return url.href;
};
const logo = `<span class="brand-mark">${icon("logo")}</span><span><strong>ครัวหน้าซอย</strong><small>ระบบจัดการร้านอาหาร</small></span>`;
const photo = (item, cls = "") => {
  const image = Number.isInteger(item.image) && item.image >= 0 && item.image < 6 ? " photo-" + item.image : " photo-empty";
  return `<div class="food-photo${image} ${cls}" aria-hidden="true">${image === " photo-empty" ? icon("menu") : ""}</div>`;
};

function syncToastPosition() {
  const hasCartBar = Boolean(customerTable && getCart(readState()).length);
  toast.classList.toggle("above-cart", hasCartBar);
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
  if (message) showToast(storageAvailable ? message : message + " · บันทึกเฉพาะเซสชันนี้", undo);
}

const sections = {
  counter: ["ภาพรวมเคาน์เตอร์", "grid"],
  menus: ["จัดการเมนู", "menu"],
  sales: ["ประวัติการชำระ", "receipt"]
};

function staffLayout(content) {
  const nav = Object.entries(sections).map(([key, [label, glyph]]) =>
    `<button class="nav-button ${page === key ? "active" : ""}" data-action="page" data-value="${key}" ${page === key ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${label}</span></button>`).join("");
  return `<div class="staff-layout">
    <aside class="sidebar">
      <div class="brand">${logo}</div>
      <div class="sidebar-body"><p class="nav-label">จัดการร้าน</p><nav aria-label="จัดการร้าน">${nav}</nav></div>
      <div class="sidebar-bottom">
        <button class="nav-button preview-nav" data-action="customer">${icon("phone")}<span>ดูหน้าลูกค้า</span>${icon("chevron")}</button>
        <div class="profile"><span class="avatar">ค</span><span><strong>เคาน์เตอร์หน้าร้าน</strong><small>ต้นแบบสำหรับทดลอง</small></span></div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar"><div class="breadcrumb"><span>ระบบหน้าร้าน</span>${icon("chevron")}<strong>${sections[page][0]}</strong></div>
        <div class="top-actions">
          <span class="demo"><i></i> โหมดทดลอง</span>
          <button class="button secondary top-customer" data-action="customer" aria-label="ดูหน้าลูกค้า">${icon("phone")}<span>หน้าลูกค้า</span></button>
          <button class="button secondary top-qr" data-action="qr">${icon("qr")}<span>QR สั่งอาหาร</span></button>
        </div>
      </header>
      <main class="staff-main" id="main">${content}</main>
    </div>
  </div>`;
}

function counterView(state) {
  const orders = active(state);
  const tables = tableIds.map(id => {
    const list = tableOrders(state, id);
    return { id, status: tableStatus(list), amount: list.reduce((sum, order) => sum + total(order.items), 0) };
  });
  const occupied = tables.filter(table => table.status !== "free").length;
  const newOrders = orders.filter(order => order.status === "new").length;
  const openTotal = tables.reduce((sum, table) => sum + table.amount, 0);
  const stats = [
    ["table", "โต๊ะที่มีลูกค้า", occupied, " / " + tableIds.length, "olive"],
    ["receipt", "ออเดอร์ใหม่", newOrders, " รายการ", "orange"],
    ["wallet", "ยอดยังไม่ชำระ", money(openTotal), "", "plum"]
  ];
  const filterCounts = {
    all: tables.length,
    new: tables.filter(table => table.status === "new").length,
    busy: occupied,
    free: tables.length - occupied
  };
  const filters = [["all", "ทั้งหมด"], ["new", "ออเดอร์ใหม่"], ["busy", "มีลูกค้า"], ["free", "โต๊ะว่าง"]];
  const visible = tables.filter(table => matchesTableFilter(table.status, filter));
  if (!visible.some(table => table.id === selected)) selected = visible[0]?.id ?? null;
  return `<section class="hero">
      <div class="hero-copy"><span class="hero-label">${icon("logo")} ครัวหน้าซอย</span><h1>ภาพรวมเคาน์เตอร์</h1><p>ดูสถานะโต๊ะ รับออเดอร์ และเช็กบิลในที่เดียว</p></div>
      <div class="hero-art" aria-hidden="true"></div>
    </section>
    <section class="stats" aria-label="สรุปสถานะ">${stats.map(([glyph, label, amount, suffix, tone]) =>
      `<div class="stat"><span class="stat-icon ${tone}">${icon(glyph)}</span><div><p>${label}</p><strong>${amount}</strong><small>${suffix}</small></div></div>`).join("")}</section>
    <div class="counter-grid">
      <section class="floor">
        <div class="floor-head"><div><h2>โต๊ะอาหาร</h2><p>เลือกโต๊ะเพื่อดูออเดอร์และยอดชำระ</p></div></div>
        <div class="filters" aria-label="กรองโต๊ะ">${filters.map(([key, label]) => `<button data-action="filter" data-value="${key}" class="${filter === key ? "is-active" : ""}" aria-pressed="${filter === key}">${label} <span class="filter-count">${filterCounts[key]}</span></button>`).join("")}</div>
        <div class="table-grid">${visible.map(table => `<button class="table-card ${selected === table.id ? "selected" : ""}" data-status="${table.status}" data-action="table" data-value="${table.id}" aria-pressed="${selected === table.id}">
          <span class="table-top"><span class="table-icon">${icon("table")}</span>${statusBadge(table.status)}</span>
          <strong>โต๊ะ ${table.id}</strong><small>${table.status === "free" ? "พร้อมรับลูกค้า" : money(table.amount)}</small>
        </button>`).join("") || `<p class="empty filter-empty">${filter === "new" ? "ไม่มีออเดอร์ใหม่รอรับ" : "ไม่มีโต๊ะในสถานะนี้"}</p>`}</div>
      </section>
      ${selected ? orderPanel(state) : `<section class="order-panel" aria-label="รายละเอียดโต๊ะ"><div class="empty order-empty">${icon("table")}<strong>ไม่มีโต๊ะให้เลือกในตัวกรองนี้</strong><button class="button secondary" data-action="filter" data-value="all">ดูทุกโต๊ะ</button></div></section>`}
    </div>`;
}

function orderItems(items) {
  return `<ul class="order-items">${items.map(item => `<li><span class="qty">${item.qty}×</span><div><span>${escape(item.name)}</span>${item.note ? `<small class="order-note">หมายเหตุ: ${escape(item.note)}</small>` : ""}</div><strong>${money(item.qty * item.price)}</strong></li>`).join("")}</ul>`;
}

function orderPanel(state) {
  const orders = tableOrders(state, selected);
  const amount = orders.reduce((sum, order) => sum + total(order.items), 0);
  const unserved = orders.filter(order => order.status !== "served").length;
  return `<section class="order-panel" aria-label="รายละเอียดโต๊ะ">
    <div class="order-head"><div class="order-title"><span class="detail-icon">${icon("table")}</span><div><small>รายละเอียดโต๊ะ</small><h2>โต๊ะ ${selected}</h2></div></div>
      <button class="icon-button" data-action="qr" aria-label="QR สั่งอาหารโต๊ะ ${selected}" title="QR สั่งอาหาร">${icon("qr")}</button></div>
    <div class="order-content">${orders.length ? orders.map(order => {
      const next = order.status === "new" ? "รับออเดอร์" : order.status === "cooking" ? "เสิร์ฟแล้ว" : "";
      const stepTone = order.status === "new" ? "is-accept" : "is-serve";
      return `<div class="ticket"><div class="ticket-head"><div><strong>ออเดอร์ ${orderNo(order.id)}</strong><small>${time(order.createdAt)} น.</small></div>${statusBadge(order.status)}</div>
        ${orderItems(order.items)}
        ${next ? `<div class="ticket-actions"><button class="button order-step ${stepTone}" data-action="advance" data-value="${order.id}">${icon("check")}${next}</button><button class="button danger-ghost order-cancel" data-action="cancel-order" data-value="${order.id}" aria-label="ยกเลิกออเดอร์ ${orderNo(order.id)}" title="ยกเลิกออเดอร์">${icon("trash")}</button></div>` : ""}</div>`;
    }).join("") : `<div class="empty order-empty">${icon("menu")}<strong>ยังไม่มีออเดอร์</strong><button class="button secondary" data-action="qr">${icon("qr")} QR สั่งอาหารโต๊ะนี้</button></div>`}</div>
    ${orders.length ? `<div class="order-footer"><div class="total"><span>ยอดรวม</span><strong>${money(amount)}</strong></div>
      <button class="button primary full" data-action="payment" ${unserved ? 'disabled aria-describedby="payment-hint"' : ""}>${icon("qr")} QR ชำระเงิน</button>
      ${unserved ? `<p class="order-hint" id="payment-hint">เหลือ ${unserved} ออเดอร์ที่ยังไม่เสิร์ฟ</p>` : ""}</div>` : ""}
  </section>`;
}

function menuResults(state) {
  const items = state.menu.filter(item => (item.name + " " + item.category + " " + (item.description || "")).toLowerCase().includes(menuQuery.trim().toLowerCase()));
  return items.length ? `<div class="menu-table"><div class="menu-columns"><span>เมนูอาหาร</span><span>ราคา</span><span>สถานะ</span><span></span></div>
  ${items.map(item => `<div class="menu-row"><div class="menu-name">${photo(item, "thumb")}<div><strong>${escape(item.name)}</strong><small>${escape(item.category)}</small></div></div>
    <strong class="menu-price">${money(item.price)}</strong>
    <div class="menu-controls"><button class="availability-switch" type="button" role="switch" aria-checked="${item.available}" aria-label="เปิดขาย ${escape(item.name)}" data-action="availability" data-value="${item.id}"><span class="switch-track" aria-hidden="true"></span><span aria-hidden="true">${item.available ? "เปิดขาย" : "ปิดขาย"}</span></button>
    <button class="icon-button" data-action="edit" data-value="${item.id}" aria-label="แก้ไข ${escape(item.name)}">${icon("edit")}</button></div></div>`).join("")}</div>` : '<p class="empty">ไม่พบเมนูที่ตรงกับคำค้น</p>';
}
function menusView(state) {
  return `<div class="section-head"><div><h1>จัดการเมนู</h1><p>เพิ่ม แก้ไขราคา และกำหนดเมนูที่ลูกค้าสั่งได้</p></div>
    <button class="button primary nowrap" data-action="edit">${icon("plus")} เพิ่มเมนู</button></div>
    <section class="panel menu-panel"><label class="search-box">${icon("search")}<input type="search" id="menu-search" value="${escape(menuQuery)}" placeholder="ค้นหาชื่อเมนูหรือหมวดหมู่" aria-label="ค้นหาเมนู"></label><div id="menu-results">${menuResults(state)}</div></section>`;
}

function salesResults(state) {
  const query = salesQuery.trim().toLowerCase();
  const paid = state.orders.filter(order => order.status === "paid").slice().reverse().filter(order => {
    if (!query) return true;
    const text = `โต๊ะ ${order.table} ${orderNo(order.id)} ${order.items.map(item => item.name).join(" ")}`.toLowerCase();
    return text.includes(query);
  });
  return paid.length ? paid.map(order => {
    const itemCount = order.items.reduce((sum, item) => sum + item.qty, 0);
    return `<button type="button" class="sale-row" data-action="sale-detail" data-value="${order.id}">
      <div class="sale-info"><strong>โต๊ะ ${order.table} · ออเดอร์ ${orderNo(order.id)}</strong><small>${dateTime(order.paidAt)} น. · ${itemCount} รายการ</small></div>
      <div class="sale-right"><strong>${money(total(order.items))}</strong>${icon("chevron")}</div>
    </button>`;
  }).join("") : `<p class="empty">${query ? "ไม่พบประวัติที่ตรงกับคำค้น" : "ยังไม่มีรายการชำระเงิน"}</p>`;
}

function salesView(state) {
  const paid = state.orders.filter(order => order.status === "paid");
  return `<div class="section-head"><div><h1>ประวัติการชำระ</h1><p>ดูยอดและกดที่รายการเพื่อเปิดดูรายละเอียดบิล</p></div></div>
    <div class="panel sales-panel">
      <div class="sales-top">
        <div class="sales-total"><span class="stat-icon olive">${icon("wallet")}</span><div><small>ยอดชำระจำลองสะสม (${paid.length} บิล)</small><strong>${money(paid.reduce((sum, order) => sum + total(order.items), 0))}</strong></div></div>
        <label class="search-box sales-search">${icon("search")}<input type="search" id="sales-search" value="${escape(salesQuery)}" placeholder="ค้นหาโต๊ะ เลขออเดอร์ หรือเมนู" aria-label="ค้นหาประวัติการชำระ"></label>
      </div>
      <div id="sales-results">${salesResults(state)}</div>
    </div>`;
}

function getCart(state) {
  return cart
    .map(line => {
      const item = state.menu.find(entry => entry.id === line.itemId && entry.available);
      return item ? { ...item, lineId: line.lineId, qty: line.qty, note: line.note || "" } : null;
    })
    .filter(Boolean);
}
function cartQtyForItem(itemId) {
  return cart.filter(line => line.itemId === itemId).reduce((sum, line) => sum + line.qty, 0);
}
function quantityControl(item, qty, actionPrefix = "cart", targetValue = item.id) {
  return `<div class="stepper"><button data-action="${actionPrefix}-minus" data-value="${targetValue}" aria-label="ลด ${escape(item.name)}">${icon("minus")}</button><strong>${qty}</strong><button data-action="${actionPrefix}-plus" data-value="${targetValue}" aria-label="เพิ่ม ${escape(item.name)}">${icon("plus")}</button></div>`;
}

function invalidTableView() {
  return `<div class="customer">
    <header class="customer-head"><div class="brand"><span class="brand-mark">${icon("logo")}</span><strong>ครัวหน้าซอย</strong></div></header>
    <main class="customer-main">
      <section class="panel invalid-table">
        <span class="invalid-icon">${icon("alert")}</span>
        <h1>ไม่พบหมายเลขโต๊ะนี้</h1>
        <p>ลิงก์ที่เปิดระบุโต๊ะ <strong>${escape(rawTableParam || "(ไม่ระบุ)")}</strong> ซึ่งไม่มีในระบบ กรุณาสแกน QR โค้ดที่โต๊ะใหม่อีกครั้ง หรือแจ้งพนักงานหน้าร้าน</p>
      </section>
    </main>
  </div>`;
}

function customerMenuGrid(state) {
  const query = customerQuery.trim().toLowerCase();
  const visible = state.menu.filter(item =>
    item.available
    && (category === "ทั้งหมด" || item.category === category)
    && (!query || (item.name + " " + (item.description || "") + " " + item.category).toLowerCase().includes(query))
  );
  return visible.length ? visible.map(item => {
    const itemQty = cartQtyForItem(item.id);
    return `<article class="food-card">${photo(item)}<div class="food-info"><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p><div class="food-bottom"><strong>${money(item.price)}</strong>
      ${itemQty ? quantityControl(item, itemQty) : `<button class="icon-button add-food" data-action="cart-plus" data-value="${item.id}" aria-label="เพิ่ม ${escape(item.name)}">${icon("plus")}</button>`}</div></div></article>`;
  }).join("") : `<p class="empty">${query ? "ไม่พบเมนูที่ตรงกับคำค้น" : "ยังไม่มีเมนูพร้อมขายในหมวดนี้"}</p>`;
}

function customerView(state) {
  const chosen = getCart(state);
  const qty = chosen.reduce((sum, item) => sum + item.qty, 0);
  const orders = tableOrders(state, customerTable);
  return `<div class="customer${qty ? " has-cart" : ""}">
    <header class="customer-head"><div class="brand"><span class="brand-mark">${icon("logo")}</span><strong>ครัวหน้าซอย</strong></div><div class="customer-head-actions"><span class="customer-table">โต๊ะ ${customerTable}</span><button class="button customer-orders" data-action="my-orders" aria-label="ดูออเดอร์โต๊ะ ${customerTable}${orders.length ? ` (${orders.length} ออเดอร์)` : ""}">${icon("receipt")} ออเดอร์${orders.length ? `<span aria-hidden="true">${orders.length}</span>` : ""}</button></div></header>
    <main class="customer-main">
      <section class="customer-hero"><div><h1>เมนูครัวหน้าซอย</h1><p>เลือกอาหารที่ชอบ แล้วส่งออเดอร์ได้เลย</p></div></section>
      <div class="customer-menu-head">
        <div class="customer-menu-bar">
          <h2 id="customer-menu-title" tabindex="-1">เมนูอาหาร</h2>
          <label class="search-box customer-search">${icon("search")}<input type="search" id="customer-search" value="${escape(customerQuery)}" placeholder="ค้นหาเมนูอาหาร" aria-label="ค้นหาเมนูอาหาร"></label>
        </div>
        <div class="filters" aria-label="หมวดหมู่เมนู">${["ทั้งหมด", ...categories].map(label => `<button data-action="category" data-value="${label}" class="${category === label ? "is-active" : ""}" aria-pressed="${category === label}">${label}</button>`).join("")}</div>
      </div>
      <div class="food-grid" id="customer-food-grid">${customerMenuGrid(state)}</div>
    </main>
    ${qty ? `<div class="cart-bar"><button class="button primary full" data-action="cart">${icon("bag")} <span>ดูตะกร้า <small>· ${qty} รายการ</small></span><strong>${money(total(chosen))}</strong></button></div>` : ""}
  </div>`;
}

function render() {
  const state = readState();
  const focused = document.activeElement;
  const action = focused?.closest("#app") ? focused.dataset.action : null;
  const value = focused?.dataset.value;
  const orderScroll = app.querySelector(".order-content")?.scrollTop;
  app.innerHTML = invalidTable
    ? invalidTableView()
    : customerTable
      ? customerView(state)
      : staffLayout(({ counter: counterView, menus: menusView, sales: salesView })[page](state));
  syncToastPosition();
  if (orderScroll) {
    const content = app.querySelector(".order-content");
    if (content) content.scrollTop = orderScroll;
  }
  if (action) {
    const replacement = [...app.querySelectorAll("[data-action]")].find(button => button.dataset.action === action && button.dataset.value === value);
    replacement?.focus({ preventScroll: true });
  }
}

function modal(title, content, compact = false) {
  dialog.className = compact ? "dialog-compact" : "";
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close" aria-label="ปิด">${icon("close")}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}

function qrModal(table = selected ?? tableIds[0]) {
  const link = tableLink(table);
  modal("QR สั่งอาหาร", `<div class="qr-content"><label class="field qr-field">เลือกโต๊ะ <select id="qr-table">${tableIds.map(id => `<option value="${id}" ${id === table ? "selected" : ""}>โต๊ะ ${id}</option>`).join("")}</select></label>
    <canvas id="qr-canvas" role="img" aria-label="QR เปิดเมนูโต๊ะ ${table}"></canvas><p id="qr-message">สแกนเพื่อเปิดเมนูโต๊ะ ${table}</p>
    ${location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '<p class="qr-note">เปิดหน้าลูกค้าจากปุ่มด้านล่างเพื่อเดโมบนเครื่องนี้ หากจะสแกนจากมือถือ ให้เปิดต้นแบบผ่าน URL ที่มือถือเข้าถึงได้</p>' : ""}
    <div class="modal-actions"><a class="button secondary" href="${escape(link)}" target="_blank" rel="noopener">${icon("phone")} เปิดหน้าลูกค้า</a><button class="button primary" data-action="copy" data-value="${table}">${icon("copy")} คัดลอกลิงก์</button></div></div>`, true);
  const canvas = document.querySelector("#qr-canvas");
  if (!drawQR(canvas, link)) {
    canvas.hidden = true;
    document.querySelector("#qr-message").textContent = "ลิงก์นี้ยาวเกินขนาด QR กรุณาเปิดหรือคัดลอกลิงก์ด้านล่าง";
  }
}

function payModal(state) {
  const orders = tableOrders(state, selected);
  if (!orders.length || orders.some(order => order.status !== "served")) return;
  const amount = orders.reduce((sum, order) => sum + total(order.items), 0);
  modal("ชำระเงิน · โต๊ะ " + selected, `<div class="qr-content payment-content">
    <span class="demo"><i></i> การชำระเงินจำลอง</span><div class="payment-amount"><small>ยอดที่ต้องชำระ</small><strong>${money(amount)}</strong></div>
    <canvas id="pay-canvas" role="img" aria-label="QR การชำระเงินจำลอง"></canvas>
    <p class="qr-note">สแกนเพื่ออ่านข้อความตัวอย่าง แล้วกดยืนยันเพื่อปิดโต๊ะ ระบบนี้ไม่มีการโอนเงินจริง</p>
    <button class="button primary full" data-action="confirm-pay" data-value="${orders.map(order => order.id).join(",")}">${icon("check")} ยืนยันการชำระจำลอง</button>
  </div>`, true);
  drawQR(document.querySelector("#pay-canvas"), "DEMO ONLY | Krua Na Soi | Table " + selected + " | THB " + amount.toFixed(2));
}

function editModal(item) {
  const selectedImg = Number.isInteger(item?.image) ? String(item.image) : "";
  const imageChoices = [
    ...Array.from({ length: 6 }, (_, index) => `<label class="photo-choice"><input type="radio" name="image" value="${index}" ${selectedImg === String(index) ? "checked" : ""}><span class="food-photo photo-${index} choice-thumb" aria-label="ภาพตัวอย่าง ${index + 1}"></span></label>`),
    `<label class="photo-choice"><input type="radio" name="image" value="" ${selectedImg === "" ? "checked" : ""}><span class="food-photo photo-empty choice-thumb" aria-label="ไม่ใช้รูปภาพ">${icon("menu")}</span></label>`
  ].join("");
  modal(item ? "แก้ไขเมนู" : "เพิ่มเมนู", `<form id="menu-form" data-id="${item?.id || ""}" class="form">
    <label class="field">ชื่อเมนู<input name="name" required maxlength="80" value="${escape(item?.name || "")}" placeholder="เช่น ข้าวกะเพราหมู"></label>
    <div class="form-grid"><label class="field">หมวดหมู่<select name="category">${categories.map(label => `<option ${item?.category === label ? "selected" : ""}>${label}</option>`).join("")}</select></label>
    <label class="field">ราคา (บาท)<input name="price" type="number" inputmode="decimal" min="1" max="99999" step="0.01" required value="${item?.price ?? ""}"></label></div>
    <label class="field">รายละเอียด<textarea name="description" maxlength="240" rows="3" placeholder="ส่วนประกอบหรือจุดเด่นของเมนู">${escape(item?.description || "")}</textarea></label>
    <fieldset class="field photo-picker"><legend>รูปภาพเมนู</legend><div class="photo-grid">${imageChoices}</div></fieldset>
    <label class="checkbox"><input name="available" type="checkbox" ${item?.available === false ? "" : "checked"}> เปิดขายในหน้าลูกค้า</label>
    <div class="modal-actions modal-actions-split">${item ? `<button type="button" class="button danger-ghost" data-action="delete-menu" data-value="${item.id}">${icon("trash")} ลบเมนู</button>` : "<span></span>"}<div class="modal-actions"><button type="button" class="button secondary" data-action="close">ยกเลิก</button><button class="button primary" type="submit">${icon("check")} บันทึกเมนู</button></div></div></form>`);
}

function saleDetailModal(order) {
  modal(`บิลโต๊ะ ${order.table} · ${orderNo(order.id)}`, `<div class="dialog-body">
    <div class="sale-meta"><span>ชำระเมื่อ ${dateTime(order.paidAt)} น.</span><span class="status served"><i></i>ชำระแล้ว</span></div>
    ${orderItems(order.items)}
  </div>
  <div class="dialog-footer"><div class="total"><span>ยอดชำระรวม</span><strong>${money(total(order.items))}</strong></div></div>`, true);
}

function cartModal(state) {
  const chosen = getCart(state);
  modal("ตะกร้าของโต๊ะ " + customerTable, chosen.length ? `<div class="dialog-body"><div class="cart-list">${chosen.map(line => `<div class="cart-entry"><div class="cart-row"><div><strong>${escape(line.name)}</strong><small>${money(line.price * line.qty)}</small></div>${quantityControl(line, line.qty, "line", line.lineId)}</div>
    <label class="field cart-note">หมายเหตุ <span>(ถ้ามี)</span><textarea rows="2" maxlength="120" data-cart-note="${line.lineId}" aria-label="หมายเหตุสำหรับ ${escape(line.name)}" placeholder="เช่น ไม่เผ็ด หรือไม่ใส่ถั่วงอก">${escape(line.note)}</textarea></label>
    <button type="button" class="split-note-btn" data-action="split-line" data-value="${line.id}">${icon("plus")} เพิ่มจานนี้แบบแยกหมายเหตุ</button></div>`).join("")}</div></div>
    <div class="dialog-footer"><div class="total"><span>ยอดรวม</span><strong>${money(total(chosen))}</strong></div><button class="button primary full" data-action="submit-order">${icon("check")} ส่งออเดอร์โต๊ะ ${customerTable}</button></div>` : '<p class="empty">ตะกร้ายังว่าง</p>');
}

function orderConfirmation(id, amount, createdAt) {
  modal("ส่งออเดอร์แล้ว", `<div class="order-confirmation">
    <span class="confirmation-mark">${icon("check")}</span>
    <p>โต๊ะ ${customerTable} <span aria-hidden="true">·</span> ออเดอร์ <strong>${orderNo(id)}</strong></p>
    <p class="confirm-meta">ยอดรวม <strong>${money(amount)}</strong> · เวลา ${time(createdAt)} น.</p>
    <div class="confirmation-actions"><button class="button secondary" data-action="order-more">สั่งเพิ่ม</button><button class="button primary" data-action="my-orders">${icon("receipt")} ดูสถานะ</button></div>
  </div>`, true);
  const heading = dialog.querySelector("#dialog-title");
  heading.tabIndex = -1;
  heading.focus();
}

function myOrders(state) {
  const orders = tableOrders(state, customerTable);
  const grandTotal = orders.reduce((sum, order) => sum + total(order.items), 0);
  modal("ออเดอร์โต๊ะ " + customerTable, orders.length ? `<div class="dialog-body customer-order-list">${orders.map(order => `<div class="ticket"><div class="ticket-head"><div><strong>ออเดอร์ ${orderNo(order.id)}</strong><small>${time(order.createdAt)} น.</small></div>${statusBadge(order.status)}</div>${orderItems(order.items)}<div class="ticket-subtotal"><span>ยอดออเดอร์</span><strong>${money(total(order.items))}</strong></div></div>`).join("")}</div>
    <div class="dialog-footer"><div class="total"><span>ยอดรวมทั้งหมด (${orders.length} ออเดอร์)</span><strong>${money(grandTotal)}</strong></div></div>` : '<div class="customer-order-list"><p class="empty">ไม่มีออเดอร์ที่เปิดอยู่</p></div>');
}

function addCartLine(itemId) {
  const lineId = "l" + (cartLineCounter++);
  cart.push({ lineId, itemId, qty: 1, note: "" });
  persistCart();
  return lineId;
}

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
    case "page":
      page = value;
      render();
      window.scrollTo(0, 0);
      break;
    case "table":
      selected = value;
      render();
      if (window.matchMedia("(max-width: 850px)").matches && event.detail > 0) {
        app.querySelector(".order-panel").scrollIntoView({ block: "start" });
      }
      break;
    case "filter":
      filter = value;
      render();
      break;
    case "customer":
      if (selected) window.open(tableLink(selected), "_blank", "noopener");
      else qrModal();
      break;
    case "qr":
      qrModal();
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText(tableLink(value));
        showToast("คัดลอกลิงก์แล้ว");
      } catch {
        modal("ลิงก์เมนูโต๊ะ " + value, `<label class="field">เลือกและคัดลอกลิงก์<input readonly id="copy-link" value="${escape(tableLink(value))}"></label>`, true);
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
        button.innerHTML = `${icon("trash")} ยืนยันลบเมนูนี้?`;
        break;
      }
      const index = state.menu.findIndex(item => item.id === value);
      if (index === -1) break;
      const [removed] = state.menu.splice(index, 1);
      dialog.close();
      saveAndRender(state, `ลบเมนู "${removed.name}" แล้ว`);
      break;
    }
    case "availability": {
      const item = state.menu.find(entry => entry.id === value);
      if (!item) break;
      item.available = !item.available;
      saveAndRender(state, item.available ? "เปิดขายเมนูแล้ว" : "ปิดขายเมนูแล้ว");
      break;
    }
    case "sale-detail": {
      const order = state.orders.find(entry => entry.id === Number(value) && entry.status === "paid");
      if (order) saleDetailModal(order);
      break;
    }
    case "advance": {
      const order = state.orders.find(order => order.id === Number(value));
      if (!order || !["new", "cooking"].includes(order.status)) break;
      const previous = order.status;
      order.status = order.status === "new" ? "cooking" : "served";
      order.statusRevision = (order.statusRevision ?? 0) + 1;
      const message = order.status === "cooking" ? "รับออเดอร์แล้ว" : "อัปเดตว่าเสิร์ฟแล้ว";
      saveAndRender(state, `${orderNo(order.id)} ${message}`, { type: "status", id: order.id, previous, status: order.status, revision: order.statusRevision });
      break;
    }
    case "cancel-order": {
      const index = state.orders.findIndex(order => order.id === Number(value));
      if (index === -1) break;
      const order = state.orders[index];
      if (!["new", "cooking"].includes(order.status)) break;
      const [removed] = state.orders.splice(index, 1);
      saveAndRender(state, `ยกเลิกออเดอร์ ${orderNo(removed.id)} แล้ว`, { type: "cancel", order: removed, index });
      break;
    }
    case "undo-status": {
      if (!pendingUndo) break;
      if (pendingUndo.type === "cancel") {
        const { order, index } = pendingUndo;
        if (state.orders.some(entry => entry.id === order.id)) {
          showToast("ไม่สามารถคืนออเดอร์นี้ได้");
          break;
        }
        state.orders.splice(Math.min(index, state.orders.length), 0, order);
        selected = order.table;
        saveAndRender(state, `คืนออเดอร์ ${orderNo(order.id)} แล้ว`);
        break;
      }
      const { id, previous, status, revision } = pendingUndo;
      const order = state.orders.find(entry => entry.id === id);
      if (!order || order.status !== status || order.statusRevision !== revision) {
        showToast("สถานะออเดอร์เปลี่ยนแล้ว เลิกทำไม่ได้");
        break;
      }
      order.status = previous;
      order.statusRevision++;
      selected = order.table;
      saveAndRender(state, `คืนสถานะออเดอร์ ${orderNo(id)} แล้ว`);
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
    case "payment":
      payModal(state);
      break;
    case "confirm-pay": {
      const orders = tableOrders(state, selected);
      if (!orders.length || orders.some(order => order.status !== "served") || orders.map(order => order.id).join(",") !== value) {
        dialog.close();
        showToast("ออเดอร์มีการเปลี่ยนแปลง กรุณาเช็กยอดใหม่");
        break;
      }
      const paidAt = Date.now();
      orders.forEach(order => { order.status = "paid"; order.paidAt = paidAt; });
      dialog.close();
      saveAndRender(state, "บันทึกการชำระจำลองและปิดโต๊ะแล้ว");
      break;
    }
    case "category":
      category = value;
      render();
      break;
    case "cart-plus":
    case "cart-minus": {
      if (!state.menu.some(item => item.id === value && item.available)) break;
      const lines = cart.filter(line => line.itemId === value);
      if (action === "cart-plus") {
        const last = lines[lines.length - 1];
        if (last) last.qty = Math.min(99, last.qty + 1);
        else addCartLine(value);
      } else if (lines.length) {
        const last = lines[lines.length - 1];
        last.qty -= 1;
        if (last.qty <= 0) cart = cart.filter(line => line.lineId !== last.lineId);
      }
      persistCart();
      render();
      if (!cartQtyForItem(value)) {
        const add = [...app.querySelectorAll(".add-food")].find(control => control.dataset.value === value);
        add?.focus({ preventScroll: true });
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
    case "split-line": {
      if (!state.menu.some(item => item.id === value && item.available)) break;
      const newLineId = addCartLine(value);
      render();
      cartModal(state);
      const noteField = dialog.querySelector(`[data-cart-note="${newLineId}"]`);
      noteField?.focus();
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
        cart = chosen.map(({ lineId, id, qty, note }) => ({ lineId, itemId: id, qty, note }));
        persistCart();
        render();
        cartModal(state);
        showToast("บางเมนูปิดขายแล้ว กรุณาตรวจตะกร้าอีกครั้ง");
        break;
      }
      if (!chosen.length) { cartModal(state); break; }
      const items = chosen.map(({ name, price, qty, note }) => ({ name, price, qty, note: note.trim() }));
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
  const form = new FormData(event.target);
  const name = String(form.get("name")).trim();
  const input = event.target.elements.namedItem("name");
  if (!name) {
    input.setCustomValidity("กรุณาระบุชื่อเมนู");
    input.reportValidity();
    return;
  }
  const state = readState();
  const id = event.target.dataset.id;
  const existing = state.menu.find(item => item.id === id);
  const rawImage = form.get("image");
  const image = rawImage === "" || rawImage === null ? null : Number(rawImage);
  const changes = { name, category: form.get("category"), price: Number(form.get("price")), description: String(form.get("description")).trim(), image, available: form.has("available") };
  if (existing) Object.assign(existing, changes);
  else state.menu.push({ id: "m-" + Date.now(), ...changes });
  dialog.close();
  if (!existing) menuQuery = "";
  saveAndRender(state, "บันทึกเมนูแล้ว");
});

document.addEventListener("input", event => {
  const noteLine = event.target.dataset.cartNote;
  if (noteLine) {
    const line = cart.find(entry => entry.lineId === noteLine);
    if (line) {
      line.note = event.target.value;
      persistCart();
    }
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

document.addEventListener("change", event => {
  if (event.target.id === "qr-table") {
    qrModal(event.target.value);
    document.querySelector("#qr-table").focus();
  }
});

window.addEventListener("storage", event => {
  if (event.key !== stateKey) return;
  const nextState = readState();
  render();
  if (!dialog.open) return;
  if (dialog.querySelector("#pay-canvas")) {
    dialog.close();
    showToast("ข้อมูลโต๊ะอัปเดตแล้ว กรุณาเช็กยอดใหม่");
  } else if (dialog.querySelector(".cart-list") || dialog.querySelector('[data-action="submit-order"]')) {
    const chosen = getCart(nextState);
    if (chosen.length !== cart.length) {
      cart = chosen.map(({ lineId, id, qty, note }) => ({ lineId, itemId: id, qty, note }));
      persistCart();
      cartModal(nextState);
      showToast("บางเมนูในตะกร้าปิดขายแล้ว กรุณาตรวจตะกร้าอีกครั้ง");
    }
  } else if (customerTable && dialog.querySelector(".customer-order-list")) {
    myOrders(nextState);
  }
});
render();

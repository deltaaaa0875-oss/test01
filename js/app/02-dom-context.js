// ============================================================================
// 2. DOM REFERENCES & URL CONTEXT
// อ้างอิง DOM หลัก และการอ่าน ?table= จาก URL
// ============================================================================

const app = document.querySelector("#app");
const dialog = document.querySelector("#dialog");
const toast = document.querySelector("#toast");
const toastMessage = document.querySelector("#toast-message");
const undoButton = toast.querySelector("[data-action=undo-status]");
const dismissToastButton = toast.querySelector("[data-action=dismiss-toast]");

const params = new URLSearchParams(location.search);
const hasTableParam = params.has("table");
const rawTableParam = (params.get("table") ?? "").trim();
const normalizedTableParam = /^\d{1,2}$/.test(rawTableParam)
  ? rawTableParam.padStart(2, "0")
  : rawTableParam;

let customerTable = hasTableParam
  ? tableIds.find(id => id === normalizedTableParam)
  : undefined;
let invalidTable = hasTableParam && !customerTable;
let cartStorageKey = customerTable ? `krua-na-soi-cart-${customerTable}` : null;

function syncCustomerTableContext(state) {
  tableIds = getTableIds(state);
  customerTable = hasTableParam
    ? tableIds.find(id => id === normalizedTableParam)
    : undefined;
  invalidTable = hasTableParam && !customerTable;
  cartStorageKey = customerTable ? `krua-na-soi-cart-${customerTable}` : null;
  if (customerTable) {
    try { sessionStorage.setItem(lastCustomerTableKey, customerTable); } catch { /* Ignore storage errors. */ }
  }
}

function getLastCustomerTable(state = null) {
  try {
    const saved = sessionStorage.getItem(lastCustomerTableKey);
    if (!saved) return null;
    const validIds = state ? getTableIds(state) : tableIds;
    return validIds.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

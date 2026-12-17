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
const customerTable = hasTableParam
  ? tableIds.find(id => id === normalizedTableParam)
  : undefined;
const invalidTable = hasTableParam && !customerTable;
const cartStorageKey = customerTable ? `krua-na-soi-cart-${customerTable}` : null;

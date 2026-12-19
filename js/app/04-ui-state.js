// ============================================================================
// 4. UI RUNTIME STATE
// สถานะหน้าจอชั่วคราวทั้งหมดรวมไว้ที่จุดเดียว (ui)
// ============================================================================

const initialCartData = readCart();
const initialStaffCartData = readStaffCart();

const ui = {
  // Navigation & counter floor
  page: "counter",
  selected: tableIds[0] || "01",
  viewingTable: null,
  filter: "all",

  // Staff ordering screen
  staffOrderTable: initialStaffCartData.table || tableIds[0] || "01",
  staffOrderReturn: false,
  staffCategory: "all",
  staffMenuQuery: "",
  staffCart: initialStaffCartData.lines,

  // Menu management
  menuQuery: "",
  uploadInProgress: false,

  // Sales history
  salesQuery: "",
  salesFilter: "all",
  salesPeriod: "day",
  salesDateKey: "",
  salesMonthKey: "",
  salesPage: 1,

  // Customer view & carts
  category: "all",
  customerQuery: "",
  cart: initialCartData.lines,
  cartLineCounter: Math.max(initialCartData.nextCounter, initialStaffCartData.nextCounter),

  // Active modals & payment
  selectedPayMethod: "cash",
  draftItem: null,

  // Staff PIN gate
  staffUnlocked: readStaffSessionUnlocked(),
  pinBuffer: "",
  pinError: "",
  pinAttempts: 0,
  pinLockoutUntil: 0,

  // Settings & Google Sheets sync
  settingsTab: "general",
  sheetSyncing: false,
  sheetLastError: "",
  sheetLastSyncedAt: null,

  // Toast & undo
  toastTimer: undefined,
  pendingUndo: null
};

// ============================================================================
// 4. UI RUNTIME STATE
// สถานะหน้าจอชั่วคราวทั้งหมดรวมไว้ที่จุดเดียว (ui)
// ============================================================================

const initialCartData = readCart();

const ui = {
  // Navigation & counter floor
  page: "counter",
  selected: "01",
  viewingTable: null,
  filter: "all",

  // Staff ordering screen
  staffOrderTable: "01",
  staffOrderReturn: false,
  staffCategory: "all",
  staffMenuQuery: "",
  staffCart: [],

  // Menu management
  menuQuery: "",
  uploadInProgress: false,

  // Sales history
  salesQuery: "",
  salesFilter: "all",
  salesPeriod: "day",
  salesDateKey: "",
  salesMonthKey: "",

  // Customer view & carts
  category: "all",
  customerQuery: "",
  cart: initialCartData.lines,
  cartLineCounter: initialCartData.nextCounter,

  // Active modals & payment
  selectedPayMethod: "cash",
  draftItem: null,

  // Toast & undo
  toastTimer: undefined,
  pendingUndo: null
};

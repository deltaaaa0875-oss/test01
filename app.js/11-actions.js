// ============================================================================
// 11. ACTION HANDLERS (GROUPED BY DOMAIN)
// ตัวจัดการปุ่ม [data-action] แยกตามหมวดงาน
// ============================================================================

// --- Shared draft helpers for staff & customer item selection ---

function openItemDraft(state, itemId, mode) {
  const item = state.menu.find(entry => entry.id === itemId && entry.available);
  if (!item) return;
  ui.draftItem = {
    mode,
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
}

function editCartLineDraft(state, lineId, mode) {
  const targetCart = mode === "staff" ? ui.staffCart : ui.cart;
  const line = targetCart.find(entry => entry.lineId === lineId);
  if (!line) return;
  ui.draftItem = {
    mode,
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
}

function adjustStaffCartLine(state, lineId, delta) {
  const line = ui.staffCart.find(entry => entry.lineId === lineId);
  if (!line) return;
  const inDialog = dialog.open;
  const scrollTop = dialog.querySelector(".dialog-body")?.scrollTop || 0;
  if (delta > 0) {
    line.qty = Math.min(99, line.qty + 1);
  } else {
    line.qty -= 1;
    if (line.qty <= 0) ui.staffCart = ui.staffCart.filter(entry => entry.lineId !== lineId);
  }
  render();
  if (inDialog) {
    staffCartModal(state);
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = scrollTop;
  }
}

function adjustCustomerCartLine(state, lineId, action, delta) {
  const line = ui.cart.find(entry => entry.lineId === lineId);
  if (!line) return;
  preserveDialogScroll(() => {
    if (delta > 0) {
      line.qty = Math.min(99, line.qty + 1);
    } else {
      line.qty -= 1;
      if (line.qty <= 0) ui.cart = ui.cart.filter(entry => entry.lineId !== lineId);
    }
    persistCart();
    render();
    cartModal(state);
  });
  const controls = [...dialog.querySelectorAll("[data-value]")];
  const replacement = controls.find(control => control.dataset.value === lineId && control.dataset.action === action);
  (replacement || dialog.querySelector("[data-action=close]"))?.focus({ preventScroll: true });
}

function handleUndoAction(state) {
  const undo = ui.pendingUndo;
  if (!undo) return;

  if (undo.type === "remove-item") {
    const { orderId, itemIdx, itemRef, itemName: fallbackName, table } = undo;
    const order = findActiveOrder(state, orderId);
    if (!order || !order.items[itemIdx]) {
      showToast(t("toastCannotRestoreItem"));
      return;
    }
    delete order.items[itemIdx].voided;
    delete order.items[itemIdx].voidedAt;
    ui.selected = table;
    ui.viewingTable = table;
    saveAndRender(state, t("toastRestoredItem", { name: itemRef ? itemName(itemRef) : fallbackName, no: orderNo(orderId) }));
    return;
  }

  if (undo.type === "void-order") {
    const { orderId, previousStatus, newlyVoidedIdx, table } = undo;
    const order = state.orders.find(entry => entry.id === orderId && entry.status === "void");
    if (!order) {
      showToast(t("toastCannotRestoreOrder"));
      return;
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
    ui.selected = table;
    ui.viewingTable = table;
    saveAndRender(state, t("toastRestoredOrder", { no: orderNo(orderId) }));
    return;
  }

  const { id, previous, status, revision } = undo;
  const order = state.orders.find(entry => entry.id === id);
  if (!order || order.status !== status || order.statusRevision !== revision) {
    showToast(t("toastOrderStatusChangedNoUndo"));
    return;
  }
  order.status = previous;
  order.statusRevision++;
  ui.selected = order.table;
  ui.viewingTable = order.table;
  saveAndRender(state, t("toastRestoredStatus", { no: orderNo(id) }));
  app.querySelector(`[data-action="advance"][data-value="${id}"]`)?.focus({ preventScroll: true });
}

// --- Declarative action registry: [data-action] -> handler(ctx) ---

const actionHandlers = {
  // === Global, Language & Navigation ===
  "set-lang": ({ value }) => {
    if (setLang(value)) {
      render();
      app.querySelector(`[data-action="set-lang"][data-value="${value}"]`)?.focus({ preventScroll: true });
    }
  },
  "page": ({ value }) => {
    ui.page = value;
    if (value !== "counter") ui.viewingTable = null;
    if (value === "order") {
      ui.staffOrderReturn = false;
      ui.staffOrderTable = ui.viewingTable ?? ui.selected ?? "01";
    }
    render();
    window.scrollTo(0, 0);
  },
  "customer": () => {
    const targetTable = ui.viewingTable ?? ui.selected;
    if (targetTable) window.open(tableLink(targetTable), "_blank", "noopener");
    else qrModal();
  },
  "qr": () => qrModal(),
  "copy": async ({ value }) => {
    try {
      await navigator.clipboard.writeText(tableLink(value));
      showToast(t("toastLinkCopied"));
    } catch {
      modal(
        t("copyModalTitle", { table: value }),
        `<label class="field">${t("copyModalLabel")}<input readonly id="copy-link" value="${escape(tableLink(value))}"></label>`,
        true
      );
      document.querySelector("#copy-link").select();
    }
  },
  "close": () => dialog.close(),

  // === Counter Floor & Active Orders ===
  "open-table": ({ value }) => {
    ui.selected = value;
    ui.viewingTable = value;
    render();
    window.scrollTo(0, 0);
  },
  "close-table": () => {
    ui.viewingTable = null;
    render();
    window.scrollTo(0, 0);
  },
  "filter": ({ value }) => {
    ui.filter = value;
    render();
  },
  "advance": ({ state, value }) => {
    const order = state.orders.find(entry => entry.id === Number(value));
    if (!order || !["new", "cooking"].includes(order.status)) return;
    const previous = order.status;
    order.status = order.status === "new" ? "cooking" : "served";
    order.statusRevision = (order.statusRevision ?? 0) + 1;
    const msgKey = order.status === "cooking" ? "toastAcceptedCooking" : "toastMarkedServed";
    saveAndRender(state, t(msgKey, { no: orderNo(order.id) }), {
      type: "status",
      id: order.id,
      previous,
      status: order.status,
      revision: order.statusRevision
    });
  },
  "ask-cancel-order": ({ state, value }) => {
    const order = findActiveOrder(state, value);
    if (order) confirmCancelOrderModal(order);
  },
  "cancel-order": ({ state, value }) => {
    const order = findActiveOrder(state, value);
    if (!order) return;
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
    saveAndRender(state, t("toastCancelledOrder", { no: orderNo(order.id) }), {
      type: "void-order",
      orderId: order.id,
      previousStatus,
      newlyVoidedIdx,
      table: order.table
    });
  },
  "ask-remove-item": ({ state, value }) => {
    const [orderIdStr, itemIdxStr] = String(value).split(":");
    const order = findActiveOrder(state, orderIdStr);
    const itemIdx = Number(itemIdxStr);
    if (order && order.items[itemIdx] && !order.items[itemIdx].voided) {
      confirmRemoveItemModal(order, itemIdx);
    }
  },
  "remove-order-item": ({ state, value }) => {
    const [orderIdStr, itemIdxStr] = String(value).split(":");
    const order = findActiveOrder(state, orderIdStr);
    const itemIdx = Number(itemIdxStr);
    if (!order || !order.items[itemIdx] || order.items[itemIdx].voided) return;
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
      saveAndRender(state, t("toastCancelledOrder", { no: orderNo(order.id) }), {
        type: "void-order",
        orderId: order.id,
        previousStatus,
        newlyVoidedIdx: [itemIdx],
        table: order.table
      });
    } else {
      saveAndRender(state, t("toastRemovedItem", { name: itemName(targetItem), no: orderNo(order.id) }), {
        type: "remove-item",
        orderId: order.id,
        itemIdx,
        itemRef: structuredClone(targetItem),
        itemName: itemName(targetItem),
        table: order.table
      });
    }
  },

  // === Payment & Checkout ===
  "payment": ({ state }) => {
    ui.selectedPayMethod = "cash";
    payModal(state);
  },
  "pay-method": ({ state, value }) => {
    ui.selectedPayMethod = value === "qr" ? "qr" : "cash";
    payModal(state);
    dialog.querySelector(`[data-action="pay-method"][data-value="${ui.selectedPayMethod}"]`)?.focus({ preventScroll: true });
  },
  "confirm-pay": ({ state, value }) => {
    const table = ui.viewingTable ?? ui.selected;
    const orders = tableOrders(state, table);
    if (!orders.length || orders.some(order => order.status !== "served") || orders.map(order => order.id).join(",") !== value) {
      dialog.close();
      showToast(t("toastOrdersChangedRecheck"));
      return;
    }
    const paidAt = Date.now();
    orders.forEach(order => {
      order.status = "paid";
      order.paidAt = paidAt;
      order.paymentMethod = ui.selectedPayMethod;
    });
    dialog.close();
    ui.viewingTable = null;
    saveAndRender(state, t("toastPaidAndClosed", { method: tPayMethod(ui.selectedPayMethod).label, table }));
  },

  // === Menu Management & Photo Upload ===
  "edit": ({ state, value }) => {
    editModal(state.menu.find(item => item.id === value));
  },
  "delete-menu": ({ state, value, button }) => {
    if (button.dataset.confirm !== "yes") {
      button.dataset.confirm = "yes";
      button.classList.add("danger-solid");
      button.innerHTML = `${icon("trash")} ${t("confirmDeleteMenuBtn")}`;
      return;
    }
    const index = state.menu.findIndex(item => item.id === value);
    if (index === -1) return;
    const [removed] = state.menu.splice(index, 1);
    dialog.close();
    saveAndRender(state, t("toastDeletedMenu", { name: itemName(removed) }));
  },
  "availability": ({ state, value }) => {
    const item = state.menu.find(entry => entry.id === value);
    if (!item) return;
    item.available = !item.available;
    saveAndRender(state, item.available ? t("toastMenuAvailOn") : t("toastMenuAvailOff"));
  },
  "pick-upload-photo": () => {
    if (ui.uploadInProgress) return;
    if (!isCloudinaryConfigured()) {
      const statusEl = dialog.querySelector("#menu-upload-status");
      if (statusEl) {
        statusEl.textContent = t("uploadErrNotConfigured");
        statusEl.classList.remove("is-success");
        statusEl.classList.add("is-error");
      }
      return;
    }
    const fileInput = dialog.querySelector("#menu-image-file");
    if (fileInput) {
      fileInput.value = "";
      fileInput.click();
    }
  },
  "remove-uploaded-photo": () => {
    resetUploadPreviewUI({ clearPreviewSrc: true, selectEmptyRadio: true });
  },

  // === Sales History Filters & Period Navigation ===
  "sale-detail": ({ state, value }) => {
    const order = state.orders.find(entry => entry.id === Number(value) && (entry.status === "paid" || entry.status === "void"));
    if (order) saleDetailModal(order);
  },
  "sales-filter": ({ value }) => {
    ui.salesFilter = value;
    render();
  },
  "sales-period": ({ value }) => {
    ensureSalesDate();
    ui.salesPeriod = ["day", "week", "month", "all"].includes(value) ? value : "day";
    render();
  },
  "sales-step": ({ value }) => {
    ensureSalesDate();
    const delta = Number(value) || 0;
    const today = todayKey();
    if (ui.salesPeriod === "day") {
      const next = shiftDateKey(ui.salesDateKey, delta);
      if (next <= today) ui.salesDateKey = next;
    } else if (ui.salesPeriod === "week") {
      const next = shiftDateKey(ui.salesDateKey, delta * 7);
      if (weekRange(next).start <= weekRange(today).start) ui.salesDateKey = next;
    } else if (ui.salesPeriod === "month") {
      const next = shiftMonthKey(ui.salesMonthKey, delta);
      if (next <= today.slice(0, 7)) ui.salesMonthKey = next;
    }
    render();
  },
  "sales-quick-date": ({ value }) => {
    ui.salesDateKey = value;
    render();
  },
  "sales-quick-month": ({ value }) => {
    ui.salesMonthKey = value;
    render();
  },

  // === Staff Ordering ===
  "start-staff-order": ({ value }) => {
    ui.staffOrderTable = value || ui.viewingTable || ui.selected || "01";
    ui.selected = ui.staffOrderTable;
    ui.staffOrderReturn = true;
    ui.page = "order";
    render();
    window.scrollTo(0, 0);
  },
  "back-from-staff-order": () => {
    ui.page = "counter";
    ui.viewingTable = ui.staffOrderTable;
    ui.selected = ui.staffOrderTable;
    render();
    window.scrollTo(0, 0);
  },
  "staff-select-table": ({ value }) => {
    ui.staffOrderTable = value;
    ui.selected = value;
    render();
  },
  "staff-category": ({ value }) => {
    ui.staffCategory = value;
    render();
  },
  "staff-clear-cart": () => {
    ui.staffCart = [];
    render();
    showToast(t("toastClearedStaffCart"));
  },
  "staff-open-cart": ({ state }) => staffCartModal(state),
  "staff-open-item": ({ state, value }) => openItemDraft(state, value, "staff"),
  "staff-edit-line": ({ state, value }) => editCartLineDraft(state, value, "staff"),
  "staff-line-plus": ({ state, value }) => adjustStaffCartLine(state, value, +1),
  "staff-line-minus": ({ state, value }) => adjustStaffCartLine(state, value, -1),
  "staff-submit-order": ({ state }) => {
    const chosen = getStaffCart(state);
    if (!chosen.length) return;
    const items = buildOrderItems(chosen);
    const id = state.nextId++;
    state.orders.push({ id, table: ui.staffOrderTable, status: "new", items, createdAt: Date.now() });
    ui.staffCart = [];
    if (dialog.open) dialog.close();
    ui.selected = ui.staffOrderTable;
    ui.viewingTable = ui.staffOrderTable;
    ui.page = "counter";
    saveAndRender(state, t("toastStaffOrderSent", { no: orderNo(id), table: ui.staffOrderTable }));
    window.scrollTo(0, 0);
  },

  // === Customer Ordering & Item Draft Modal ===
  "category": ({ value }) => {
    ui.category = value;
    render();
  },
  "open-item": ({ state, value }) => openItemDraft(state, value, "customer"),
  "edit-cart-line": ({ state, value }) => editCartLineDraft(state, value, "customer"),
  "draft-serve": ({ state, value }) => {
    if (!ui.draftItem) return;
    preserveDialogScroll(() => {
      ui.draftItem.takeaway = value === "true";
      itemModal(state);
    });
  },
  "draft-size": ({ state, value }) => {
    if (!ui.draftItem || !sizeMap[value]) return;
    preserveDialogScroll(() => {
      ui.draftItem.size = value;
      itemModal(state);
    });
  },
  "draft-noodle": ({ state, value }) => {
    if (!ui.draftItem || !noodleMap[value]) return;
    preserveDialogScroll(() => {
      ui.draftItem.noodle = value;
      itemModal(state);
    });
  },
  "draft-plus": ({ state }) => {
    if (!ui.draftItem) return;
    preserveDialogScroll(() => {
      ui.draftItem.qty = Math.min(99, ui.draftItem.qty + 1);
      itemModal(state);
    });
  },
  "draft-minus": ({ state }) => {
    if (!ui.draftItem) return;
    preserveDialogScroll(() => {
      ui.draftItem.qty = Math.max(1, ui.draftItem.qty - 1);
      itemModal(state);
    });
  },
  "draft-confirm": ({ state }) => {
    const draft = ui.draftItem;
    if (!draft) return;
    const item = state.menu.find(entry => entry.id === draft.itemId && entry.available);
    if (!item) {
      dialog.close();
      return;
    }

    const normalized = {
      itemId: item.id,
      qty: draft.qty,
      takeaway: Boolean(draft.takeaway),
      size: supportsSize(item) ? (draft.size || "regular") : null,
      noodle: supportsNoodle(item) ? (draft.noodle || "sen-lek") : null,
      options: [...draft.options].sort(),
      note: draft.note.trim()
    };

    const wasEditing = Boolean(draft.lineId);
    const isStaffMode = draft.mode === "staff";
    const targetCart = isStaffMode ? ui.staffCart : ui.cart;

    if (wasEditing) {
      const existing = targetCart.find(entry => entry.lineId === draft.lineId);
      if (existing) Object.assign(existing, normalized);
    } else {
      const lineSignature = entry => JSON.stringify([
        entry.itemId,
        Boolean(entry.takeaway),
        entry.size || null,
        entry.noodle || null,
        [...(entry.options || [])].sort(),
        (entry.note || "").trim()
      ]);
      const signature = lineSignature(normalized);
      const same = targetCart.find(entry => lineSignature(entry) === signature);
      if (same) same.qty = Math.min(99, same.qty + normalized.qty);
      else targetCart.push({ lineId: "l" + (ui.cartLineCounter++), ...normalized });
    }

    if (!isStaffMode) persistCart();
    ui.draftItem = null;
    render();

    if (wasEditing) {
      if (isStaffMode && window.matchMedia("(max-width: 960px)").matches) staffCartModal(state);
      else if (!isStaffMode) cartModal(state);
      else dialog.close();
    } else {
      dialog.close();
      showToast(
        isStaffMode
          ? t("toastAddedForTable", { name: itemName(item), table: ui.staffOrderTable })
          : t("toastAddedToCart", { name: itemName(item) })
      );
    }
  },
  "line-plus": ({ state, value, action }) => adjustCustomerCartLine(state, value, action, +1),
  "line-minus": ({ state, value, action }) => adjustCustomerCartLine(state, value, action, -1),
  "cart": ({ state }) => cartModal(state),
  "my-orders": ({ state }) => {
    myOrders(state);
    dialog.querySelector("[data-action=close]").focus();
  },
  "order-more": () => {
    dialog.close();
    const heading = app.querySelector("#customer-menu-title");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  },
  "submit-order": ({ state }) => {
    const chosen = getCart(state);
    if (chosen.length !== ui.cart.length) {
      ui.cart = chosen.map(({ lineId, id, qty, takeaway, size, noodle, options, note }) => ({
        lineId, itemId: id, qty, takeaway, size, noodle, options, note
      }));
      persistCart();
      render();
      cartModal(state);
      showToast(t("toastSomeUnavailable"));
      return;
    }
    if (!chosen.length) {
      cartModal(state);
      return;
    }

    const items = buildOrderItems(chosen);
    const id = state.nextId++;
    const createdAt = Date.now();
    const orderAmount = total(items);
    state.orders.push({ id, table: customerTable, status: "new", items, createdAt });
    ui.cart = [];
    persistCart();
    dialog.close();
    saveAndRender(state);
    orderConfirmation(id, orderAmount, createdAt);
  },

  // === Toast & Undo ===
  "undo-status": ({ state }) => handleUndoAction(state),
  "dismiss-toast": () => dismissToast(true)
};

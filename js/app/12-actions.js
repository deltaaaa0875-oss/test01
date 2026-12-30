// ============================================================================
// 12. ACTION HANDLERS (GROUPED BY DOMAIN)
// ตัวจัดการปุ่ม [data-action] แยกตามหมวดงาน
// ============================================================================

const PUBLIC_LOCKED_ACTIONS = new Set([
  "set-lang",
  "pin-digit",
  "pin-back",
  "pin-clear",
  "pin-submit",
  "go-customer-table",
  "dismiss-toast"
]);

// --- Shared draft helpers for staff & customer item selection ---

function openItemDraft(state, itemId, mode) {
  const item = state.menu.find(entry => entry.id === itemId && entry.available);
  if (!item) return;
  const defaultNoodle = supportsNoodle(item) && getItemNoodleOptions(item).length > 0 ? getDefaultNoodleForItem(item) : null;
  ui.draftItem = {
    mode,
    lineId: null,
    itemId: item.id,
    qty: 1,
    takeaway: false,
    size: supportsSize(item) && getItemSizeOptions(item).length > 0 ? getDefaultSizeForItem(item) : null,
    noodle: defaultNoodle,
    noodles: defaultNoodle ? [defaultNoodle] : [],
    meat: supportsMeat(item) ? "pork" : null,
    options: [],
    note: ""
  };
  itemModal(state);
}

function editCartLineDraft(state, lineId, mode) {
  const targetCart = mode === "staff" ? ui.staffCart : ui.cart;
  const line = targetCart.find(entry => entry.lineId === lineId);
  if (!line) return;
  const item = state.menu.find(entry => entry.id === line.itemId);
  const size = item && supportsSize(item) && getItemSizeOptions(item).length > 0
    ? (line.size && isSizeAvailableForItem(item, line.size) ? line.size : getDefaultSizeForItem(item))
    : null;
  let noodles = [];
  if (item && supportsNoodle(item) && getItemNoodleOptions(item).length > 0) {
    const maxChoices = typeof getMaxNoodleChoicesForItem === "function"
      ? getMaxNoodleChoicesForItem(state, item)
      : MAX_NOODLE_CHOICES;
    const availSelected = getSelectedNoodles(line).filter(id => isNoodleAvailableForItem(item, id));
    if (availSelected.length > 0) {
      noodles = availSelected.slice(0, maxChoices);
    } else {
      const def = getDefaultNoodleForItem(item);
      noodles = def ? [def] : [];
    }
  }
  const noodle = noodles[0] || null;
  const meat = item && supportsMeat(item)
    ? (line.meat && meatMap[line.meat] ? line.meat : "pork")
    : null;
  ui.draftItem = {
    mode,
    lineId: line.lineId,
    itemId: line.itemId,
    qty: line.qty,
    takeaway: Boolean(line.takeaway),
    size,
    noodle,
    noodles,
    meat,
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
  persistStaffCart();
  render();
  if (inDialog) {
    staffCartModal(state);
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = scrollTop;
  }
  const stepperStrong = (inDialog ? dialog : app)
    .querySelector(`[data-action="staff-line-plus"][data-value="${lineId}"]`)
    ?.closest?.(".stepper")?.querySelector?.("strong");
  if (typeof bumpElement === "function" && stepperStrong) bumpElement(stepperStrong);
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
  const stepperStrong = replacement?.closest?.(".stepper")?.querySelector?.("strong");
  if (typeof bumpElement === "function" && stepperStrong) bumpElement(stepperStrong);
  (replacement || dialog.querySelector("[data-action=close]"))?.focus({ preventScroll: true });
}

function schedulePinLockoutTick() {
  clearTimeout(ui.pinLockTimer);
  if (customerTable || invalidTable || isStaffUnlocked()) return;
  const remaining = ui.pinLockoutUntil - Date.now();
  if (remaining <= 0) {
    if (ui.pinLockoutUntil > 0) {
      ui.pinLockoutUntil = 0;
      ui.pinError = "";
      savePinLockState(ui.pinAttempts, 0);
      render();
    }
    return;
  }
  ui.pinLockTimer = setTimeout(() => {
    if (ui.pinLockoutUntil <= Date.now()) {
      ui.pinLockoutUntil = 0;
      ui.pinError = "";
      savePinLockState(ui.pinAttempts, 0);
    }
    render();
    schedulePinLockoutTick();
  }, Math.min(1000, remaining + 20));
}

function handleUndoAction(state) {
  const undo = ui.pendingUndo;
  if (!undo) return;
  ui.pendingUndo = null;
  clearTimeout(ui.toastTimer);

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

  if (undo.type === "delete-menu") {
    if (!undo.item || state.menu.some(entry => entry.id === undo.item.id)) {
      showToast(t("toastCannotRestoreMenu"));
      return;
    }
    const insertAt = Math.max(0, Math.min(Number(undo.index) || 0, state.menu.length));
    state.menu.splice(insertAt, 0, undo.item);
    saveAndRender(state, t("toastRestoredMenu", { name: itemName(undo.item) }));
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

function readLiveCloudFormConfig(form) {
  const saved = typeof readBackendConfig === "function"
    ? readBackendConfig()
    : { provider: "local", supabaseUrl: "", supabaseAnonKey: "", storeId: "default", restBaseUrl: "", restPollMs: 5000 };
  if (!form) return saved;
  const fd = new FormData(form);
  const rawProvider = String(fd.get("provider") || saved.provider || "local").trim();
  const provider = ["local", "supabase", "rest"].includes(rawProvider) ? rawProvider : "local";
  const rawPoll = Number(fd.get("restPollMs"));
  const restPollMs = Number.isFinite(rawPoll)
    ? Math.min(60000, Math.max(2000, Math.round(rawPoll)))
    : (Number(saved.restPollMs) || 5000);
  return {
    provider,
    supabaseUrl: String(fd.get("supabaseUrl") ?? saved.supabaseUrl ?? "").trim(),
    supabaseAnonKey: String(fd.get("supabaseAnonKey") ?? saved.supabaseAnonKey ?? "").trim(),
    storeId: String(fd.get("storeId") ?? saved.storeId ?? "default").trim() || "default",
    restBaseUrl: String(fd.get("restBaseUrl") ?? saved.restBaseUrl ?? "").trim(),
    restPollMs
  };
}

function syncRestoreBar(menuForm, type, nextHiddenIds) {
  const barId = type === "size" ? "#menu-size-restore" : "#menu-noodle-restore";
  const bar = menuForm?.querySelector(barId) || dialog.querySelector(barId);
  if (!bar) return;
  const clean = type === "size" ? normalizeHiddenSizes(nextHiddenIds) : normalizeHiddenNoodles(nextHiddenIds);
  bar.hidden = clean.length === 0;
  bar.innerHTML = clean.length ? renderRestorePills(type, clean) : "";
}

function getHiddenIdsFromForm(menuForm, type) {
  const inputName = type === "size" ? "hiddenSize" : "hiddenNoodle";
  const raw = [...menuForm.querySelectorAll(`input[name="${inputName}"]`)].map(el => el.value);
  return type === "size" ? normalizeHiddenSizes(raw) : normalizeHiddenNoodles(raw);
}

function readNoodleConfigFromMenuForm(menuForm) {
  const form = new FormData(menuForm);
  const hiddenNoodles = normalizeHiddenNoodles(form.getAll("hiddenNoodle"));
  const hiddenNoodleSet = new Set(hiddenNoodles);
  const customNoodleRaw = form.getAll("customNoodleId").map(rawId => {
    const id = String(rawId || "").trim();
    const label = String(form.get("customNoodleLabel_" + id) || "").trim();
    return { id, label };
  });
  const customNoodles = normalizeCustomNoodles(customNoodleRaw);
  const enabledNoodleSet = new Set(form.getAll("enabledNoodle").map(v => String(v || "").trim()));
  const allNoodleIds = [...noodleOptions.filter(opt => !hiddenNoodleSet.has(opt.id)).map(opt => opt.id), ...customNoodles.map(c => c.id)];
  const disabledNoodles = normalizeDisabledNoodles(allNoodleIds.filter(id => !enabledNoodleSet.has(id)), customNoodles);
  return { hiddenNoodles, customNoodles, disabledNoodles };
}

function updateMenuOptionCounts(menuForm) {
  if (!menuForm) return;
  const sizeCountEl = menuForm.querySelector("#menu-size-sub-count") || dialog.querySelector("#menu-size-sub-count");
  if (sizeCountEl) {
    const allSizes = menuForm.querySelectorAll('input[name="enabledSize"]').length;
    const availSizes = menuForm.querySelectorAll('input[name="enabledSize"]:checked').length;
    sizeCountEl.textContent = t("sizeAvailCount", { available: availSizes, total: allSizes });
    sizeCountEl.classList.toggle("is-empty", availSizes === 0);
  }
  const noodleCountEl = menuForm.querySelector("#menu-noodle-sub-count") || dialog.querySelector("#menu-noodle-sub-count");
  if (noodleCountEl) {
    const allNoodles = menuForm.querySelectorAll('input[name="enabledNoodle"]').length;
    const availNoodles = menuForm.querySelectorAll('input[name="enabledNoodle"]:checked').length;
    noodleCountEl.textContent = t("noodleAvailCount", { available: availNoodles, total: allNoodles });
    noodleCountEl.classList.toggle("is-empty", availNoodles === 0);
  }
}

// --- Declarative action registry: [data-action] -> handler(ctx) ---

const actionHandlers = {
  // === Global, Language & Navigation ===
  "set-lang": ({ value }) => {
    if (setLang(value)) {
      render();
      if (dialog.open && dialog.querySelector(".settings-pane")) {
        systemSettingsModal(readState(), ui.settingsTab);
        dialog.querySelector(`[data-action="set-lang"][data-value="${value}"]`)?.focus({ preventScroll: true });
      } else {
        app.querySelector(`[data-action="set-lang"][data-value="${value}"]`)?.focus({ preventScroll: true });
      }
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
  "copy": async ({ value, button }) => {
    try {
      await navigator.clipboard.writeText(tableLink(value));
      if (typeof flashCopySuccess === "function" && button) flashCopySuccess(button);
      showToast(t("toastLinkCopied"));
    } catch {
      modal(
        t("copyModalTitle", { table: value }),
        `<label class="field">${t("copyModalLabel")}<input readonly id="copy-link" value="${escapeHtml(tableLink(value))}"></label>`,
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
    const voidedOrderId = order.id;
    saveAndRender(state, t("toastCancelledOrder", { no: orderNo(order.id) }), {
      type: "void-order",
      orderId: order.id,
      previousStatus,
      newlyVoidedIdx,
      table: order.table,
      onCommit: () => {
        const latest = readState().orders.find(entry => entry.id === voidedOrderId && entry.status === "void");
        if (latest) enqueueOrderForSheetSync(latest);
      }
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
      const voidedOrderId = order.id;
      saveAndRender(state, t("toastCancelledOrder", { no: orderNo(order.id) }), {
        type: "void-order",
        orderId: order.id,
        previousStatus,
        newlyVoidedIdx: [itemIdx],
        table: order.table,
        onCommit: () => {
          const latest = readState().orders.find(entry => entry.id === voidedOrderId && entry.status === "void");
          if (latest) enqueueOrderForSheetSync(latest);
        }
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
    const paidTotal = roundMoney(orders.reduce((sum, order) => sum + total(order.items), 0));
    const paidAt = Date.now();
    orders.forEach(order => {
      order.status = "paid";
      order.paidAt = paidAt;
      order.paymentMethod = ui.selectedPayMethod;
    });
    dialog.close();
    ui.viewingTable = null;
    saveAndRender(state, t("toastPaidAndClosed", { method: tPayMethod(ui.selectedPayMethod).label, table }));
    announcePaymentIfEnabled(table, paidTotal, ui.selectedPayMethod);
    orders.forEach(order => enqueueOrderForSheetSync(order, { flush: false }));
    Promise.resolve().then(() => flushSheetQueue());
  },

  // === Menu Management & Photo Upload ===
  "edit": ({ state, value }) => {
    editModal(state.menu.find(item => item.id === value));
  },
  "delete-menu": ({ state, value, button, confirmed = false }) => {
    if (!confirmed && button?.dataset?.confirm !== "yes") {
      if (button) {
        button.dataset.confirm = "yes";
        button.classList.add("danger-solid");
        button.innerHTML = `${icon("trash")} ${t("confirmDeleteMenuBtn")}`;
      }
      return;
    }
    const index = state.menu.findIndex(item => item.id === value);
    if (index === -1) return;
    const [removed] = state.menu.splice(index, 1);
    const undoPayload = { type: "delete-menu", item: structuredClone(removed), index };
    dialog.close();
    saveAndRender(state, t("toastDeletedMenu", { name: itemName(removed) }), undoPayload);
  },
  "availability": ({ state, value, button }) => {
    const item = state.menu.find(entry => entry.id === value);
    if (!item) return;
    const applySwitchUI = () => {
      if (!button) return;
      button.setAttribute("aria-checked", String(item.available));
      const label = button.querySelector("span:last-child");
      if (label) label.textContent = item.available ? t("availOn") : t("availOff");
      button.closest(".menu-card, .menu-row")?.classList.toggle("is-unavailable", !item.available);
    };
    item.available = !item.available;
    applySwitchUI();
    let saved = false;
    try {
      saved = saveState(state);
    } catch {
      saved = false;
    }
    storageAvailable = saved;
    if (!saved) {
      item.available = !item.available;
      applySwitchUI();
      showToast((item.available ? t("toastMenuAvailOn") : t("toastMenuAvailOff")) + t("sessionOnlySuffix"));
      return;
    }
    showToast(item.available ? t("toastMenuAvailOn") : t("toastMenuAvailOff"));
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
    resetUploadPreviewUI({ clearPreviewSrc: true });
  },
  "add-custom-size": () => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-size-sub-grid");
    const labelInput = menuForm?.querySelector("#new-custom-size-label");
    const priceInput = menuForm?.querySelector("#new-custom-size-price");
    if (!menuForm || !grid || !labelInput || !priceInput) return;
    const label = String(labelInput.value || "").trim().slice(0, 40);
    if (!label) {
      showToast(t("toastCustomOptNameRequired"));
      labelInput.focus?.();
      return;
    }
    const priceNum = Number(priceInput.value);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast(t("priceInvalidMsg"));
      priceInput.focus?.();
      return;
    }
    const hiddenSizes = getHiddenIdsFromForm(menuForm, "size");
    const matchedHiddenId = hiddenSizes.find(id => {
      const displayLabel = String(tSize(id) || "").trim().toLowerCase();
      const baseLabel = String(sizeMap[id]?.label || "").trim().toLowerCase();
      const q = label.toLowerCase();
      return q === displayLabel || q === baseLabel;
    });
    if (matchedHiddenId) {
      const nextHidden = hiddenSizes.filter(id => id !== matchedHiddenId);
      syncRestoreBar(menuForm, "size", nextHidden);
      const roundedPrice = roundMoney(priceNum);
      const allowTwChecked = Boolean(menuForm.elements?.namedItem("allowTakeaway")?.checked);
      grid.insertAdjacentHTML("beforeend", renderSizeSubCard({
        id: matchedHiddenId,
        label: tSize(matchedHiddenId),
        price: roundedPrice,
        allowTakeaway: allowTwChecked,
        isAvail: true,
        custom: false,
        touched: matchedHiddenId !== "regular"
      }));
      if (matchedHiddenId === "regular") {
        const mainPrice = menuForm.elements?.namedItem("price");
        if (mainPrice) mainPrice.value = String(roundedPrice);
      }
      labelInput.value = "";
      priceInput.value = "";
      updateMenuOptionCounts(menuForm);
      labelInput.focus?.();
      return;
    }
    const existingNames = new Set(
      [...grid.querySelectorAll(".noodle-stock-name")].map(el => String(el.textContent || "").trim().toLowerCase())
    );
    if (existingNames.has(label.toLowerCase())) {
      showToast(t("toastCustomOptDuplicate"));
      labelInput.focus?.();
      return;
    }
    const id = `csize-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const allowTwChecked = Boolean(menuForm.elements?.namedItem("allowTakeaway")?.checked);
    const html = renderSizeSubCard({ id, label, price: roundMoney(priceNum), allowTakeaway: allowTwChecked, isAvail: true, custom: true, touched: true });
    grid.insertAdjacentHTML("beforeend", html);
    labelInput.value = "";
    priceInput.value = "";
    updateMenuOptionCounts(menuForm);
    labelInput.focus?.();
  },
  "remove-size-opt": ({ value }) => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-size-sub-grid");
    if (!menuForm || !grid || !value) return;
    const card = [...grid.querySelectorAll(".size-sub-card")].find(el => el.dataset?.sizeId === value);
    card?.remove?.();
    if (sizeMap[value]) {
      const hiddenSizes = getHiddenIdsFromForm(menuForm, "size");
      if (!hiddenSizes.includes(value)) hiddenSizes.push(value);
      syncRestoreBar(menuForm, "size", hiddenSizes);
    }
    updateMenuOptionCounts(menuForm);
  },
  "restore-size-opt": ({ value }) => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-size-sub-grid");
    if (!menuForm || !grid || !value || !sizeMap[value]) return;
    const nextHidden = getHiddenIdsFromForm(menuForm, "size").filter(id => id !== value);
    syncRestoreBar(menuForm, "size", nextHidden);
    const baseNum = Number(menuForm.elements?.namedItem("price")?.value);
    const price = Number.isFinite(baseNum) && baseNum > 0 ? roundMoney(baseNum + sizeMap[value].extra) : "";
    const allowTwChecked = Boolean(menuForm.elements?.namedItem("allowTakeaway")?.checked);
    grid.insertAdjacentHTML("beforeend", renderSizeSubCard({
      id: value,
      label: tSize(value),
      price,
      allowTakeaway: allowTwChecked,
      isAvail: true,
      custom: false,
      touched: false
    }));
    updateMenuOptionCounts(menuForm);
  },
  "add-custom-noodle": () => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-noodle-sub-grid");
    const labelInput = menuForm?.querySelector("#new-custom-noodle-label");
    if (!menuForm || !grid || !labelInput) return;
    const label = String(labelInput.value || "").trim().slice(0, 40);
    if (!label) {
      showToast(t("toastCustomOptNameRequired"));
      labelInput.focus?.();
      return;
    }
    const hiddenNoodles = getHiddenIdsFromForm(menuForm, "noodle");
    const matchedHiddenId = hiddenNoodles.find(id => {
      const displayLabel = String(tNoodle(id) || "").trim().toLowerCase();
      const baseLabel = String(noodleMap[id]?.label || "").trim().toLowerCase();
      const q = label.toLowerCase();
      return q === displayLabel || q === baseLabel;
    });
    if (matchedHiddenId) {
      const nextHidden = hiddenNoodles.filter(id => id !== matchedHiddenId);
      syncRestoreBar(menuForm, "noodle", nextHidden);
      grid.insertAdjacentHTML("beforeend", renderNoodleSubItem({
        id: matchedHiddenId,
        label: tNoodle(matchedHiddenId),
        isAvail: true,
        custom: false
      }));
      labelInput.value = "";
      updateMenuOptionCounts(menuForm);
      labelInput.focus?.();
      return;
    }
    const existingNames = new Set(
      [...grid.querySelectorAll(".noodle-stock-name")].map(el => String(el.textContent || "").trim().toLowerCase())
    );
    if (existingNames.has(label.toLowerCase())) {
      showToast(t("toastCustomOptDuplicate"));
      labelInput.focus?.();
      return;
    }
    const id = `cnoodle-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const html = renderNoodleSubItem({ id, label, isAvail: true, custom: true });
    grid.insertAdjacentHTML("beforeend", html);
    labelInput.value = "";
    updateMenuOptionCounts(menuForm);
    labelInput.focus?.();
  },
  "remove-noodle-opt": ({ value }) => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-noodle-sub-grid");
    if (!menuForm || !grid || !value) return;
    const item = [...grid.querySelectorAll(".noodle-sub-item")].find(el => el.dataset?.noodleId === value);
    item?.remove?.();
    if (noodleMap[value]) {
      const hiddenNoodles = getHiddenIdsFromForm(menuForm, "noodle");
      if (!hiddenNoodles.includes(value)) hiddenNoodles.push(value);
      syncRestoreBar(menuForm, "noodle", hiddenNoodles);
    }
    updateMenuOptionCounts(menuForm);
  },
  "restore-noodle-opt": ({ value }) => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-noodle-sub-grid");
    if (!menuForm || !grid || !value || !noodleMap[value]) return;
    const nextHidden = getHiddenIdsFromForm(menuForm, "noodle").filter(id => id !== value);
    syncRestoreBar(menuForm, "noodle", nextHidden);
    grid.insertAdjacentHTML("beforeend", renderNoodleSubItem({
      id: value,
      label: tNoodle(value),
      isAvail: true,
      custom: false
    }));
    updateMenuOptionCounts(menuForm);
  },
  "save-default-noodle-preset": ({ state }) => {
    const menuForm = dialog.querySelector("#menu-form");
    if (!menuForm) return;
    const preset = readNoodleConfigFromMenuForm(menuForm);
    state.settings = {
      ...(state.settings || {}),
      defaultNoodlePreset: preset
    };
    const saved = saveState(state);
    storageAvailable = saved;
    const applyBtn = menuForm.querySelector("#apply-default-noodle-preset-btn");
    if (applyBtn) applyBtn.hidden = false;
    showToast(saved ? t("toastSavedDefaultNoodlePreset") : t("toastSavedDefaultNoodlePreset") + t("sessionOnlySuffix"));
  },
  "apply-default-noodle-preset": ({ state }) => {
    const menuForm = dialog.querySelector("#menu-form");
    const grid = menuForm?.querySelector("#menu-noodle-sub-grid");
    if (!menuForm || !grid) return;
    const preset = getDefaultNoodlePreset(state);
    if (!preset) return;
    const allOpts = getItemNoodleOptions(preset);
    const disabledSet = new Set(getItemDisabledNoodles(preset));
    grid.innerHTML = allOpts.map(opt => renderNoodleSubItem({
      id: opt.id,
      label: opt.custom ? opt.label : tNoodle(opt.id),
      isAvail: !disabledSet.has(opt.id),
      custom: opt.custom
    })).join("");
    syncRestoreBar(menuForm, "noodle", preset.hiddenNoodles);
    updateMenuOptionCounts(menuForm);
    showToast(t("toastAppliedDefaultNoodlePreset"));
  },

  // === Sales History Filters, Period Navigation & Pagination ===
  "sale-detail": ({ state, value }) => {
    const order = state.orders.find(entry => entry.id === Number(value) && (entry.status === "paid" || entry.status === "void"));
    if (order) saleDetailModal(order);
  },
  "sales-filter": ({ value }) => {
    ui.salesFilter = value;
    ui.salesPage = 1;
    render();
  },
  "sales-period": ({ value }) => {
    ensureSalesDate();
    ui.salesPeriod = ["day", "week", "month", "all"].includes(value) ? value : "day";
    ui.salesPage = 1;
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
    ui.salesPage = 1;
    render();
  },
  "sales-quick-date": ({ value }) => {
    ui.salesDateKey = value;
    ui.salesPage = 1;
    render();
  },
  "sales-quick-month": ({ value }) => {
    ui.salesMonthKey = value;
    ui.salesPage = 1;
    render();
  },
  "sales-page": ({ value }) => {
    ui.salesPage = Math.max(1, Math.floor(Number(value) || 1));
    render();
    app.querySelector(".sales-panel")?.scrollIntoView?.({ block: "start" });
  },

  // === Staff Ordering ===
  "start-staff-order": ({ value }) => {
    ui.staffOrderTable = value || ui.viewingTable || ui.selected || tableIds[0] || "01";
    ui.selected = ui.staffOrderTable;
    ui.staffOrderReturn = true;
    ui.page = "order";
    persistStaffCart();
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
    persistStaffCart();
    render();
  },
  "staff-category": ({ value }) => {
    ui.staffCategory = value;
    render();
  },
  "menu-category": ({ value }) => {
    ui.menuCategory = value || "all";
    render();
  },
  "modal-select-category": ({ value }) => {
    ui.staffCategory = value || "all";
    if (dialog.open) dialog.close();
    render();
  },
  "open-categories-modal": ({ state }) => {
    categoriesModal(state);
  },
  "add-category": ({ state, value }) => {
    const isModal = value === "modal";
    const input = document.querySelector(isModal ? "#modal-new-category-name" : "#new-category-name");
    if (!input) return;
    const clean = String(input.value || "").trim().slice(0, MAX_CATEGORY_NAME_LEN);
    if (!clean) {
      showToast(t("toastCategoryNameRequired"));
      input.focus?.();
      return;
    }
    if (RESERVED_CATEGORY_KEYS.has(clean.toLowerCase())) {
      showToast(t("toastCategoryReserved"));
      input.focus?.();
      return;
    }
    const activeCats = getCategories(state);
    if (activeCats.some(c => c.toLowerCase() === clean.toLowerCase())) {
      showToast(t("toastCategoryDuplicate"));
      input.focus?.();
      return;
    }
    if (activeCats.length >= MAX_CATEGORIES) {
      showToast(t("toastCategoryLimitReached", { max: MAX_CATEGORIES }));
      return;
    }
    state.settings = { ...(state.settings || {}), categories: [...activeCats, clean] };
    saveAndRender(state, t("toastCategoryAdded", { name: tCategory(clean) }));
    if (isModal) {
      categoriesModal(state);
      dialog.querySelector("#modal-new-category-name")?.focus?.();
    } else {
      document.querySelector("#new-category-name")?.focus?.();
    }
  },
  "restore-category": ({ state, value, button }) => {
    const clean = String(value || "").trim().slice(0, MAX_CATEGORY_NAME_LEN);
    if (!clean || RESERVED_CATEGORY_KEYS.has(clean.toLowerCase())) return;
    const activeCats = getCategories(state);
    if (activeCats.some(c => c.toLowerCase() === clean.toLowerCase())) return;
    if (activeCats.length >= MAX_CATEGORIES) {
      showToast(t("toastCategoryLimitReached", { max: MAX_CATEGORIES }));
      return;
    }
    state.settings = { ...(state.settings || {}), categories: [...activeCats, clean] };
    const fromModal = button?.dataset?.source === "modal";
    saveAndRender(state, t("toastCategoryAdded", { name: tCategory(clean) }));
    if (fromModal) categoriesModal(state);
  },
  "toggle-category-multi-noodle": ({ state, value, button }) => {
    const target = String(value || "").trim();
    const activeCats = getCategories(state);
    const canonical = activeCats.find(cat => cat.toLowerCase() === target.toLowerCase());
    if (!canonical) return;
    const current = getMultiNoodleCategories(state);
    const exists = current.some(cat => cat.toLowerCase() === canonical.toLowerCase());
    const nextMulti = exists
      ? current.filter(cat => cat.toLowerCase() !== canonical.toLowerCase())
      : [...current, canonical];
    state.settings = {
      ...(state.settings || {}),
      multiNoodleCategories: normalizeMultiNoodleCategories(nextMulti, activeCats)
    };
    const fromModal = button?.dataset?.source === "modal";
    const msg = exists
      ? t("toastCategoryMultiNoodleOff", { name: tCategory(canonical) })
      : t("toastCategoryMultiNoodleOn", { name: tCategory(canonical) });
    saveAndRender(state, msg);
    if (fromModal) {
      preserveDialogScroll(() => categoriesModal(state));
    }
  },
  "remove-category": ({ state, value, button }) => {
    const target = String(value || "");
    const activeCats = getCategories(state);
    if (!activeCats.includes(target)) return;
    if (activeCats.length <= 1) {
      showToast(t("toastCategoryMinOne"));
      return;
    }
    const affectedCount = state.menu.filter(item => item.category === target).length;
    const nextCats = activeCats.filter(c => c !== target);
    const fallbackCat = nextCats[0];
    const fromModal = button?.dataset?.source === "modal";
    if (affectedCount > 0) {
      confirmRemoveCategoryModal(target, affectedCount, fallbackCat, fromModal);
      return;
    }
    const nextMulti = normalizeMultiNoodleCategories(getMultiNoodleCategories(state), nextCats);
    state.settings = { ...(state.settings || {}), categories: nextCats, multiNoodleCategories: nextMulti };
    if (ui.category === target) ui.category = "all";
    if (ui.staffCategory === target) ui.staffCategory = "all";
    if (ui.menuCategory === target) ui.menuCategory = "all";
    saveAndRender(state, t("toastCategoryRemoved", { name: tCategory(target) }));
    if (fromModal) categoriesModal(state);
  },
  "confirm-remove-category": ({ state, value, button }) => {
    const target = String(value || "");
    const activeCats = getCategories(state);
    const returnToModal = button?.dataset?.returnModal === "1";
    if (!activeCats.includes(target)) {
      if (returnToModal) categoriesModal(state);
      else dialog.close();
      return;
    }
    if (activeCats.length <= 1) {
      showToast(t("toastCategoryMinOne"));
      if (returnToModal) categoriesModal(state);
      else dialog.close();
      return;
    }
    const nextCats = activeCats.filter(c => c !== target);
    const fallbackCat = nextCats[0];
    let moved = 0;
    for (const item of state.menu) {
      if (item.category === target) {
        item.category = fallbackCat;
        moved += 1;
      }
    }
    const nextMulti = normalizeMultiNoodleCategories(getMultiNoodleCategories(state), nextCats);
    state.settings = { ...(state.settings || {}), categories: nextCats, multiNoodleCategories: nextMulti };
    if (ui.category === target) ui.category = "all";
    if (ui.staffCategory === target) ui.staffCategory = "all";
    if (ui.menuCategory === target) ui.menuCategory = "all";
    const msg = moved > 0
      ? t("toastCategoryRemovedMoved", { name: tCategory(target), count: moved, fallback: tCategory(fallbackCat) })
      : t("toastCategoryRemoved", { name: tCategory(target) });
    if (returnToModal) {
      saveAndRender(state, msg);
      categoriesModal(state);
    } else {
      dialog.close();
      saveAndRender(state, msg);
    }
  },
  "staff-clear-cart": () => {
    ui.staffCart = [];
    persistStaffCart();
    render();
    showToast(t("toastClearedStaffCart"));
  },
  "staff-open-cart": ({ state }) => staffCartModal(state),
  "staff-open-item": ({ state, value }) => openItemDraft(state, value, "staff"),
  "staff-edit-line": ({ state, value }) => editCartLineDraft(state, value, "staff"),
  "staff-line-plus": ({ state, value }) => adjustStaffCartLine(state, value, +1),
  "staff-line-minus": ({ state, value }) => adjustStaffCartLine(state, value, -1),
  "staff-line-remove": ({ state, value }) => {
    const before = ui.staffCart.length;
    ui.staffCart = ui.staffCart.filter(entry => entry.lineId !== value);
    if (ui.staffCart.length === before) return;
    const inDialog = dialog.open && Boolean(dialog.querySelector(".cart-list"));
    const scrollTop = dialog.querySelector(".dialog-body")?.scrollTop || 0;
    persistStaffCart();
    render();
    if (inDialog) {
      staffCartModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = scrollTop;
    }
  },
  "staff-submit-order": async ({ state, button }) => {
    if (ui.orderSubmitting) return;
    const chosen = getStaffCart(state);
    if (chosen.length !== ui.staffCart.length) {
      ui.staffCart = chosen.map(({ lineId, id, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note }) => ({
        lineId, itemId: id, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note
      }));
      persistStaffCart();
      render();
      if (dialog.open) staffCartModal(state);
      showToast(t("toastSomeUnavailable"));
      return;
    }
    if (chosen.some(line => line.noodleUnavailable)) {
      if (dialog.open) staffCartModal(state);
      showToast(t("toastNoodleUnavailableInCart"));
      return;
    }
    if (chosen.some(line => line.sizeUnavailable)) {
      if (dialog.open) staffCartModal(state);
      showToast(t("toastSizeUnavailableInCart"));
      return;
    }
    if (!chosen.length) return;
    const targetTable = ui.staffOrderTable;
    const items = buildOrderItems(chosen);
    const createdAt = Date.now();
    const origHtml = button ? button.innerHTML : "";
    ui.orderSubmitting = true;
    if (button) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.classList.add("is-loading");
      button.innerHTML = `<span class="ux-spinner" aria-hidden="true"></span><span>${escapeHtml(t("submittingOrderBtn"))}</span>`;
    }
    try {
      const result = typeof DataStore?.commitOrderAsync === "function"
        ? await DataStore.commitOrderAsync({ table: targetTable, items, createdAt })
        : (() => {
            const id = state.nextId++;
            const order = { id, table: targetTable, status: "new", items, createdAt };
            state.orders.push(order);
            saveState(state);
            return { ok: true, order, synced: false, queued: false };
          })();
      if (!result?.ok || !result.order) {
        throw new Error(result?.error || t("toastOrderSubmitFailGeneric"));
      }
      const createdOrder = result.order;
      ui.staffCart = [];
      persistStaffCart();
      if (dialog.open) dialog.close();
      ui.selected = targetTable;
      ui.viewingTable = targetTable;
      ui.page = "counter";
      const latestState = readState();
      syncKnownOrderIds(latestState);
      render();
      showToast(
        result.queued
          ? t("toastStaffOrderQueued", { no: orderNo(createdOrder.id), table: targetTable })
          : t("toastStaffOrderSent", { no: orderNo(createdOrder.id), table: targetTable })
      );
      announceOrderIfEnabled(createdOrder, "staff");
      window.scrollTo(0, 0);
    } catch (err) {
      showToast(t("toastOrderSubmitFail", { error: err?.message || t("toastOrderSubmitFailGeneric") }));
    } finally {
      ui.orderSubmitting = false;
      if (button && button.isConnected !== false) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
        button.classList.remove("is-loading");
        button.innerHTML = origHtml;
      }
    }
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
    const item = state.menu.find(entry => entry.id === ui.draftItem.itemId);
    const nextTakeaway = value === "true";
    const hasSizeOpts = item && supportsSize(item) && getItemSizeOptions(item).length > 0;
    if (nextTakeaway && item && (!supportsTakeaway(item) || (hasSizeOpts && getAvailableSizesForServing(item, true).length === 0))) {
      showToast(t("takeawayNotAllowedToast"));
      return;
    }
    preserveDialogScroll(() => {
      ui.draftItem.takeaway = nextTakeaway;
      if (hasSizeOpts && (!ui.draftItem.size || !isSizeAvailableForServing(item, ui.draftItem.size, nextTakeaway))) {
        ui.draftItem.size = getDefaultSizeForServing(item, nextTakeaway);
      }
      itemModal(state);
    });
  },
  "draft-size": ({ state, value }) => {
    if (!ui.draftItem || !value) return;
    const item = state.menu.find(entry => entry.id === ui.draftItem.itemId);
    if (!item || !isSizeAvailableForServing(item, value, Boolean(ui.draftItem.takeaway))) return;
    preserveDialogScroll(() => {
      ui.draftItem.size = value;
      itemModal(state);
    });
  },
  "draft-noodle": ({ state, value }) => {
    if (!ui.draftItem || !value) return;
    const item = state.menu.find(entry => entry.id === ui.draftItem.itemId);
    if (!item || !isNoodleAvailableForItem(item, value)) return;
    const maxChoices = typeof getMaxNoodleChoicesForItem === "function"
      ? getMaxNoodleChoicesForItem(state, item)
      : MAX_NOODLE_CHOICES;
    let next;
    if (maxChoices <= 1) {
      next = [value];
    } else {
      const current = Array.isArray(ui.draftItem.noodles)
        ? ui.draftItem.noodles.filter(id => isNoodleAvailableForItem(item, id))
        : (ui.draftItem.noodle && isNoodleAvailableForItem(item, ui.draftItem.noodle) ? [ui.draftItem.noodle] : []);
      const idx = current.indexOf(value);
      if (idx !== -1) {
        next = current.filter(id => id !== value);
      } else if (value === "gaolao") {
        next = ["gaolao"];
      } else {
        const withoutGaolao = current.filter(id => id !== "gaolao");
        if (withoutGaolao.length >= maxChoices) {
          showToast(t("toastMaxNoodlesReached", { max: maxChoices }));
          return;
        }
        next = [...withoutGaolao, value];
      }
    }
    preserveDialogScroll(() => {
      ui.draftItem.noodles = next;
      ui.draftItem.noodle = next[0] || null;
      itemModal(state);
    });
  },
  "draft-meat": ({ state, value }) => {
    if (!ui.draftItem || !meatMap[value]) return;
    preserveDialogScroll(() => {
      ui.draftItem.meat = value;
      itemModal(state);
    });
  },
  "draft-plus": ({ state }) => {
    if (!ui.draftItem) return;
    preserveDialogScroll(() => {
      ui.draftItem.qty = Math.min(99, ui.draftItem.qty + 1);
      itemModal(state);
    });
    const stepperStrong = dialog.querySelector(".item-modal-footer .stepper strong");
    if (typeof bumpElement === "function" && stepperStrong) bumpElement(stepperStrong);
  },
  "draft-minus": ({ state }) => {
    if (!ui.draftItem) return;
    preserveDialogScroll(() => {
      ui.draftItem.qty = Math.max(1, ui.draftItem.qty - 1);
      itemModal(state);
    });
    const stepperStrong = dialog.querySelector(".item-modal-footer .stepper strong");
    if (typeof bumpElement === "function" && stepperStrong) bumpElement(stepperStrong);
  },
  "draft-confirm": ({ state }) => {
    const draft = ui.draftItem;
    if (!draft) return;
    const item = state.menu.find(entry => entry.id === draft.itemId && entry.available);
    if (!item) {
      dialog.close();
      return;
    }

    const hasSizeOpts = supportsSize(item) && getItemSizeOptions(item).length > 0;
    const hasNoodleOpts = supportsNoodle(item) && getItemNoodleOptions(item).length > 0;
    const maxNoodleChoices = typeof getMaxNoodleChoicesForItem === "function"
      ? getMaxNoodleChoicesForItem(state, item)
      : MAX_NOODLE_CHOICES;
    const selectedNoodles = hasNoodleOpts
      ? normalizeSelectedNoodles(
          (Array.isArray(draft.noodles) ? draft.noodles : (draft.noodle ? [draft.noodle] : []))
            .filter(id => isNoodleAvailableForItem(item, id)),
          null,
          maxNoodleChoices
        )
      : [];
    if (hasNoodleOpts && getAvailableNoodlesForItem(item).length === 0) {
      showToast(t("allNoodlesSoldOutWarn"));
      return;
    }
    if (hasNoodleOpts && selectedNoodles.length === 0) {
      showToast(t("toastSelectAtLeastOneNoodle"));
      return;
    }
    const finalTakeaway = supportsTakeaway(item) ? Boolean(draft.takeaway) : false;
    if (hasSizeOpts && (!draft.size || !isSizeAvailableForServing(item, draft.size, finalTakeaway))) {
      showToast(finalTakeaway && draft.size && isSizeAvailableForItem(item, draft.size) ? t("takeawayNotAllowedToast") : t("allSizesSoldOutWarn"));
      return;
    }

    const sizeOpt = hasSizeOpts && draft.size ? findItemSizeOption(item, draft.size) : null;
    const noodleLabels = {};
    for (const nId of selectedNoodles) {
      const opt = findItemNoodleOption(item, nId);
      if (opt?.custom && opt.label) noodleLabels[nId] = opt.label;
    }
    const primaryNoodle = selectedNoodles[0] || null;
    const normalized = {
      itemId: item.id,
      qty: draft.qty,
      takeaway: supportsTakeaway(item) ? Boolean(draft.takeaway) : false,
      size: sizeOpt ? sizeOpt.id : null,
      sizeLabel: sizeOpt?.custom ? sizeOpt.label : null,
      noodle: primaryNoodle,
      noodles: selectedNoodles,
      noodleLabel: (primaryNoodle && noodleLabels[primaryNoodle]) || null,
      noodleLabels: Object.keys(noodleLabels).length ? noodleLabels : null,
      meat: supportsMeat(item) ? (draft.meat && meatMap[draft.meat] ? draft.meat : "pork") : null,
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
        [...getSelectedNoodles(entry)].sort(),
        entry.meat || null,
        [...(entry.options || [])].sort(),
        (entry.note || "").trim()
      ]);
      const signature = lineSignature(normalized);
      const same = targetCart.find(entry => lineSignature(entry) === signature);
      if (same) same.qty = Math.min(99, same.qty + normalized.qty);
      else targetCart.push({ lineId: "l" + (ui.cartLineCounter++), ...normalized });
    }

    if (isStaffMode) persistStaffCart();
    else persistCart();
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
  "line-remove": ({ state, value }) => {
    const before = ui.cart.length;
    ui.cart = ui.cart.filter(entry => entry.lineId !== value);
    if (ui.cart.length === before) return;
    const inDialog = dialog.open && Boolean(dialog.querySelector(".cart-list"));
    const scrollTop = dialog.querySelector(".dialog-body")?.scrollTop || 0;
    persistCart();
    render();
    if (inDialog) {
      cartModal(state);
      const body = dialog.querySelector(".dialog-body");
      if (body) body.scrollTop = scrollTop;
    }
  },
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
  "submit-order": async ({ state, button }) => {
    if (ui.orderSubmitting) return;
    const chosen = getCart(state);
    if (chosen.length !== ui.cart.length) {
      ui.cart = chosen.map(({ lineId, id, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note }) => ({
        lineId, itemId: id, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note
      }));
      persistCart();
      render();
      cartModal(state);
      showToast(t("toastSomeUnavailable"));
      return;
    }
    if (chosen.some(line => line.noodleUnavailable)) {
      cartModal(state);
      showToast(t("toastNoodleUnavailableInCart"));
      return;
    }
    if (chosen.some(line => line.sizeUnavailable)) {
      cartModal(state);
      showToast(t("toastSizeUnavailableInCart"));
      return;
    }
    if (!chosen.length) {
      cartModal(state);
      return;
    }

    const items = buildOrderItems(chosen);
    const createdAt = Date.now();
    const origHtml = button ? button.innerHTML : "";
    ui.orderSubmitting = true;
    if (button) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.classList.add("is-loading");
      button.innerHTML = `<span class="ux-spinner" aria-hidden="true"></span><span>${escapeHtml(t("submittingOrderBtn"))}</span>`;
    }
    try {
      const result = typeof DataStore?.commitOrderAsync === "function"
        ? await DataStore.commitOrderAsync({ table: customerTable, items, createdAt })
        : (() => {
            const id = state.nextId++;
            const order = { id, table: customerTable, status: "new", items, createdAt };
            state.orders.push(order);
            saveState(state);
            return { ok: true, order, synced: false, queued: false };
          })();
      if (!result?.ok || !result.order) {
        throw new Error(result?.error || t("toastOrderSubmitFailGeneric"));
      }
      const createdOrder = result.order;
      const finalAmount = total(createdOrder.items || items);
      ui.cart = [];
      persistCart();
      if (dialog.open) dialog.close();
      render();
      orderConfirmation(createdOrder.id, finalAmount, createdOrder.createdAt || createdAt);
      if (result.queued) showToast(t("toastOrderQueuedOffline"));
    } catch (err) {
      showToast(t("toastOrderSubmitFail", { error: err?.message || t("toastOrderSubmitFailGeneric") }));
    } finally {
      ui.orderSubmitting = false;
      if (button && button.isConnected !== false) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
        button.classList.remove("is-loading");
        button.innerHTML = origHtml;
      }
    }
  },

  // === Staff PIN Gate ===
  "pin-digit": ({ value }) => {
    if (ui.pinLockoutUntil > Date.now()) {
      render();
      return;
    }
    if (ui.pinBuffer.length >= 8 || !/^\d$/.test(String(value))) return;
    ui.pinBuffer += String(value);
    ui.pinError = "";
    render();
  },
  "pin-back": () => {
    if (!ui.pinBuffer.length) return;
    ui.pinBuffer = ui.pinBuffer.slice(0, -1);
    ui.pinError = "";
    render();
  },
  "pin-clear": () => {
    ui.pinBuffer = "";
    ui.pinError = "";
    render();
  },
  "pin-submit": async ({ button }) => {
    if (ui.pinSubmitting) return;
    const now = Date.now();
    if (ui.pinLockoutUntil > now) {
      render();
      return;
    }
    if (ui.pinBuffer.length < 4) return;
    const enteredPin = ui.pinBuffer;
    if (typeof refreshRemotePinHash === "function") {
      ui.pinSubmitting = true;
      if (button) button.disabled = true;
      try {
        await refreshRemotePinHash({ timeoutMs: 4000 });
      } finally {
        ui.pinSubmitting = false;
        if (button && button.isConnected !== false) button.disabled = false;
      }
    }
    const matched = verifyStaffPin(enteredPin);
    if (matched) {
      clearTimeout(ui.pinLockTimer);
      setStaffUnlocked(true, { remember: ui.pinRemember });
      ui.pinBuffer = "";
      ui.pinError = "";
      ui.pinAttempts = 0;
      ui.pinLockoutUntil = 0;
      savePinLockState(0, 0);
      unlockVoiceAudio();
      syncKnownOrderIds(readState());
      render();
      showToast(t("toastPinUnlocked"));
      Promise.resolve().then(() => flushSheetQueue());
    } else {
      ui.pinAttempts += 1;
      ui.pinBuffer = "";
      if (ui.pinAttempts >= PIN_MAX_ATTEMPTS) {
        ui.pinLockoutUntil = now + PIN_LOCKOUT_MS;
        ui.pinAttempts = 0;
        ui.pinError = t("pinLockoutMsg", { seconds: Math.ceil(PIN_LOCKOUT_MS / 1000) });
        savePinLockState(0, ui.pinLockoutUntil);
        schedulePinLockoutTick();
      } else {
        ui.pinError = t("pinWrongMsg", { remaining: PIN_MAX_ATTEMPTS - ui.pinAttempts });
        savePinLockState(ui.pinAttempts, 0);
      }
      render();
    }
  },
  "lock-staff": () => {
    stopVoiceAnnouncement();
    if (dialog.open) dialog.close();
    setStaffUnlocked(false);
    ui.pinRemember = false;
    ui.pinBuffer = "";
    ui.pinError = "";
    render();
    showToast(t("toastPosLocked"));
  },
  "go-customer-table": ({ value }) => {
    if (value) location.href = tableLink(value);
  },

  // === System Settings, Google Sheets & Data Management ===
  "open-settings": ({ state, value }) => {
    systemSettingsModal(state, value || ui.settingsTab);
  },
  "settings-tab": ({ state, value }) => {
    systemSettingsModal(state, value);
  },
  "toggle-remember-pin": ({ state }) => {
    const next = !(typeof isStaffPinRemembered === "function" && isStaffPinRemembered());
    setStaffUnlocked(true, { remember: next });
    ui.pinRemember = next;
    systemSettingsModal(state, "security");
    showToast(t(next ? "toastPinRememberOn" : "toastPinRememberOff"));
  },
  "copy-pin-hash": async ({ button }) => {
    const snippet = `const STAFF_DEFAULT_PIN_HASH = "${getActivePinHash()}";`;
    try {
      await navigator.clipboard.writeText(snippet);
      if (typeof flashCopySuccess === "function" && button) flashCopySuccess(button);
      showToast(t("toastPinHashCopied"));
    } catch {
      modal(
        t("settingsCopyHashTitle"),
        `<label class="field">${t("copyModalLabel")}<input readonly id="copy-link" value="${escapeHtml(snippet)}"></label>`,
        true
      );
      document.querySelector("#copy-link")?.select?.();
    }
  },
  "test-sheets": async ({ button }) => {
    const form = dialog.querySelector("#settings-sheets-form");
    const cfg = form ? {
      webAppUrl: String(new FormData(form).get("webAppUrl") || "").trim(),
      secretToken: String(new FormData(form).get("secretToken") || "").trim(),
      autoSync: new FormData(form).has("autoSync")
    } : readSheetConfig();
    const run = async () => {
      const statusEl = dialog.querySelector("#sheets-status-text");
      if (statusEl) statusEl.textContent = t("sheetsTestingStatus");
      try {
        const res = await testSheetWebhookConnection(cfg);
        saveSheetConfig(cfg);
        showToast(t("toastSheetsTestOk", { name: res.spreadsheet || "Google Sheets" }));
        systemSettingsModal(readState(), "sheets");
      } catch (err) {
        const msg = err?.message || t("sheetsErrFailed");
        ui.sheetLastError = msg;
        showToast(t("toastSheetsTestFail", { error: msg }));
        systemSettingsModal(readState(), "sheets");
        throw err;
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "flush-sheets": async ({ button }) => {
    const run = async () => {
      try {
        const result = await flushSheetQueue({ silent: false });
        showToast(t("toastSheetsFlushed", { count: result.synced }));
      } catch (err) {
        showToast(t("toastSheetsTestFail", { error: err?.message || t("sheetsErrFailed") }));
        throw err;
      } finally {
        if (dialog.open && dialog.querySelector("#settings-sheets-form")) {
          systemSettingsModal(readState(), "sheets");
        }
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "sync-all-sheets": async ({ state, button }) => {
    if (!isSheetSyncConfigured()) {
      showToast(t("sheetsErrNoUrl"));
      return;
    }
    const run = async () => {
      enqueueAllClosedOrdersForSheetSync(state);
      try {
        const result = await flushSheetQueue({ silent: false });
        showToast(t("toastSheetsBatchDone", { synced: result.synced, skipped: result.skipped || 0 }));
      } catch (err) {
        showToast(t("toastSheetsTestFail", { error: err?.message || t("sheetsErrFailed") }));
        throw err;
      } finally {
        if (dialog.open && dialog.querySelector("#settings-sheets-form")) {
          systemSettingsModal(readState(), "sheets");
        }
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "copy-apps-script": async ({ button }) => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      if (typeof flashCopySuccess === "function" && button) flashCopySuccess(button);
      showToast(t("toastScriptCopied"));
    } catch {
      modal(
        t("sheetsScriptTitle"),
        `<label class="field">${t("sheetsScriptDesc")}<textarea readonly rows="10" id="copy-script">${escapeHtml(GOOGLE_APPS_SCRIPT_TEMPLATE)}</textarea></label>`,
        false
      );
      document.querySelector("#copy-script")?.select?.();
    }
  },
  "test-backend": async ({ button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof testBackendConnection !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const form = dialog.querySelector("#settings-cloud-form");
    const cfg = readLiveCloudFormConfig(form);
    const run = async () => {
      const statusEl = dialog.querySelector("#backend-status-text");
      if (statusEl) statusEl.textContent = t("cloudTestingStatus");
      try {
        const res = await testBackendConnection(cfg);
        if (res && res.ok === false) {
          throw new Error(res.error || res.message || t("cloudErrFailed"));
        }
        const providerLabel = res?.provider || cfg.provider;
        if (statusEl) statusEl.textContent = t("toastCloudTestOk", { provider: providerLabel });
        showToast(t("toastCloudTestOk", { provider: providerLabel }));
      } catch (err) {
        const msg = err?.message || t("cloudErrFailed");
        if (statusEl) statusEl.textContent = msg;
        showToast(t("toastCloudTestFail", { error: msg }));
        throw err;
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "copy-supabase-sql": async ({ button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof getSupabaseSchemaSql !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const sql = await getSupabaseSchemaSql();
    try {
      await navigator.clipboard.writeText(sql);
      if (typeof flashCopySuccess === "function" && button) flashCopySuccess(button);
      showToast(t("toastCloudSchemaCopied"));
    } catch {
      modal(
        t("cloudSchemaTitle"),
        `<label class="field">${t("cloudSchemaDesc")}<textarea readonly rows="12" id="copy-supabase-sql-text">${escapeHtml(sql)}</textarea></label>`,
        false
      );
      document.querySelector("#copy-supabase-sql-text")?.select?.();
    }
  },
  "seed-backend": async ({ state, button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof pushInitialSeedToBackend !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const form = dialog.querySelector("#settings-cloud-form");
    const cfg = readLiveCloudFormConfig(form);
    const run = async () => {
      try {
        const res = await pushInitialSeedToBackend(readState(), cfg);
        if (res && res.ok === false) {
          throw new Error(res.error || res.message || t("cloudErrFailed"));
        }
        const count = Number(res?.menuCount ?? res?.count ?? state.menu.length);
        showToast(t("toastCloudSeedOk", { count }));
        if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
        if (dialog.open && dialog.querySelector("#settings-cloud-form")) {
          systemSettingsModal(readState(), "cloud");
        }
      } catch (err) {
        showToast(t("toastCloudSeedFail", { error: err?.message || t("cloudErrFailed") }));
        throw err;
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "flush-backend-queue": async ({ button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof flushBackendWriteQueue !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const run = async () => {
      try {
        const res = await flushBackendWriteQueue({ silent: false });
        if (res && res.ok === false && res.error) {
          throw new Error(res.error);
        }
        const count = Number(res?.flushed ?? res?.synced ?? 0);
        showToast(t("toastCloudQueueFlushed", { count }));
        if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
      } catch (err) {
        showToast(t("toastCloudTestFail", { error: err?.message || t("cloudErrFailed") }));
        throw err;
      } finally {
        if (dialog.open && dialog.querySelector("#settings-cloud-form")) {
          systemSettingsModal(readState(), "cloud");
        }
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "backend-sign-in": async ({ button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof signInStaffBackend !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const form = dialog.querySelector("#settings-cloud-form");
    const emailInput = dialog.querySelector("#backend-auth-email");
    const passInput = dialog.querySelector("#backend-auth-password");
    const email = String(emailInput?.value || "").trim();
    const password = String(passInput?.value || "");
    if (!email || !password) {
      showToast(t("toastCloudAuthMissing"));
      (!email ? emailInput : passInput)?.focus?.();
      return;
    }
    const cfg = readLiveCloudFormConfig(form);
    if (cfg.provider === "supabase" && cfg.supabaseUrl && cfg.supabaseAnonKey && typeof saveBackendConfig === "function") {
      saveBackendConfig(cfg);
      if (typeof initConfiguredBackendAdapter === "function") {
        await Promise.resolve(initConfiguredBackendAdapter());
      }
    }
    const run = async () => {
      try {
        const res = await signInStaffBackend(email, password);
        if (res && res.ok === false) {
          throw new Error(res.error || res.message || t("cloudErrAuthFailed"));
        }
        if (passInput) passInput.value = "";
        showToast(res?.staffConfigSynced
          ? t("toastCloudSignInSynced", { email: res?.email || email })
          : t("toastCloudSignInOk", { email: res?.email || email }));
        if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
        if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
        if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
        render();
        if (dialog.open && dialog.querySelector("#settings-cloud-form")) {
          systemSettingsModal(readState(), "cloud");
        }
      } catch (err) {
        showToast(t("toastCloudSignInFail", { error: err?.message || t("cloudErrAuthFailed") }));
        throw err;
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "backend-sign-out": async ({ button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof signOutStaffBackend !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const run = async () => {
      try {
        const res = await signOutStaffBackend();
        if (res && res.ok === false) {
          throw new Error(res.error || res.message || t("cloudErrFailed"));
        }
        showToast(t("toastCloudSignOutOk"));
        if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
        if (dialog.open && dialog.querySelector("#settings-cloud-form")) {
          systemSettingsModal(readState(), "cloud");
        }
      } catch (err) {
        showToast(t("toastCloudTestFail", { error: err?.message || t("cloudErrFailed") }));
        throw err;
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "pull-staff-cloud-config": async ({ value, button }) => {
    if (!isStaffUnlocked()) return;
    if (typeof pullStaffCloudConfig !== "function") {
      showToast(t("toastBackendUnavailable"));
      return;
    }
    const tab = value === "upload" ? "upload" : "sheets";
    const run = async () => {
      const res = await pullStaffCloudConfig(readBackendConfig(), { silent: true, refreshModal: false });
      if (!res?.ok) {
        if (res?.missingTable) {
          showToast(t("toastStaffConfigMissingTable"));
        } else {
          showToast(t("toastStaffConfigPullFail", { error: res?.error || t("cloudErrFailed") }));
        }
      } else if (!res.found) {
        showToast(t("toastStaffConfigPulledEmpty"));
      } else {
        showToast(t("toastStaffConfigPulledOk"));
      }
      if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
      if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
      render();
      if (dialog.open) systemSettingsModal(readState(), tab);
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "export-site-config": ({ state }) => {
    const includeMenuEl = dialog.querySelector("#site-config-include-menu");
    const includeSecretsEl = dialog.querySelector("#site-config-include-secrets");
    const includeMenu = includeMenuEl ? includeMenuEl.checked : true;
    const includeSecrets = includeSecretsEl ? includeSecretsEl.checked : false;
    const content = buildSiteConfigJs(state, { includeSecrets, includeMenu, productionMode: true });
    downloadTextFile("site-config.js", content, "text/javascript;charset=utf-8");
    showToast(t("toastSiteConfigDownloaded"));
  },
  "copy-site-config": async ({ state, button }) => {
    const includeMenuEl = dialog.querySelector("#site-config-include-menu");
    const includeSecretsEl = dialog.querySelector("#site-config-include-secrets");
    const includeMenu = includeMenuEl ? includeMenuEl.checked : true;
    const includeSecrets = includeSecretsEl ? includeSecretsEl.checked : false;
    const content = buildSiteConfigJs(state, { includeSecrets, includeMenu, productionMode: true });
    try {
      await navigator.clipboard.writeText(content);
      if (typeof flashCopySuccess === "function" && button) flashCopySuccess(button);
      showToast(t("toastSiteConfigCopied"));
    } catch {
      modal(
        t("siteConfigCardTitle"),
        `<label class="field">${t("siteConfigCardDesc")}<textarea readonly rows="12" id="copy-site-config-text">${escapeHtml(content)}</textarea></label>`,
        false
      );
      document.querySelector("#copy-site-config-text")?.select?.();
    }
  },
  "export-settings-json": ({ state }) => {
    const filename = `pos-settings-${todayKey()}.json`;
    downloadTextFile(filename, serializeSettingsJson(state, { includeSecrets: true, includeMenu: false }), "application/json;charset=utf-8");
    showToast(t("toastSettingsExported"));
  },
  "trigger-import-settings": () => {
    const input = dialog.querySelector("#import-settings-file");
    if (input) {
      input.value = "";
      input.click();
    }
  },
  "reset-local-settings": ({ state, button, confirmed = false }) => {
    if (!confirmed && button?.dataset?.confirm !== "yes") return;
    resetLocalSettingOverrides(state);
    const nextState = readState();
    const ids = getTableIds(nextState);
    if (!ids.includes(ui.selected)) ui.selected = ids[0];
    if (!ids.includes(ui.staffOrderTable)) ui.staffOrderTable = ids[0];
    if (ui.viewingTable && !ids.includes(ui.viewingTable)) ui.viewingTable = null;
    render();
    if (typeof refreshVoiceIndicators === "function") refreshVoiceIndicators();
    if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
    if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
    if (typeof initConfiguredBackendAdapter === "function") initConfiguredBackendAdapter();
    if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
    systemSettingsModal(nextState, "data");
    showToast(t("toastLocalSettingsReset"));
  },
  "export-json": ({ state }) => {
    const filename = `pos-backup-${todayKey()}.json`;
    downloadTextFile(filename, serializeBackupJson(state), "application/json;charset=utf-8");
    showToast(t("toastExportedJson"));
  },
  "export-csv": ({ state }) => {
    const filename = `pos-sales-${todayKey()}.csv`;
    downloadTextFile(filename, buildSalesCsv(state.orders), "text/csv;charset=utf-8");
    showToast(t("toastExportedCsv"));
  },
  "trigger-import-json": () => {
    const input = dialog.querySelector("#import-json-file");
    if (input) {
      input.value = "";
      input.click();
    }
  },
  "archive-orders": ({ state, value, button, confirmed = false }) => {
    const days = Math.max(1, Number(value) || 30);
    if (!confirmed && button?.dataset?.confirm !== "yes") {
      if (button) {
        button.dataset.confirm = "yes";
        button.classList.add("danger-solid");
        button.innerHTML = `${icon("archive")} ${t("confirmArchiveBtn", { days })}`;
      }
      return;
    }
    const { archivedOrders, count } = archiveOldOrders(state, days);
    if (!count) {
      showToast(t("toastArchiveNone", { days }));
      systemSettingsModal(state, "data");
      return;
    }
    downloadTextFile(
      `pos-archive-${days}d-${todayKey()}.json`,
      JSON.stringify({ archivedAt: new Date().toISOString(), olderThanDays: days, orders: archivedOrders }, null, 2),
      "application/json;charset=utf-8"
    );
    saveAndRender(state, t("toastArchivedOrders", { count }));
    systemSettingsModal(state, "data");
  },
  "reset-sales-orders": async ({ state, button, confirmed = false }) => {
    if (typeof isStaffLocked === "function" && isStaffLocked()) return;
    if (!confirmed) return;

    const archived = state.archivedSummary || defaultArchivedSummary();
    const archivedCount = (Number(archived.orderCount) || 0) + (Number(archived.voidOrderCount) || 0);
    const hasCloudBackend = typeof readBackendConfig === "function"
      && typeof isBackendConfigured === "function"
      && isBackendConfigured(readBackendConfig());

    if (!hasCloudBackend && state.orders.length === 0 && archivedCount === 0 && (Number(state.nextId) || 1) <= 1) {
      showToast(t("toastResetOrdersAlreadyEmpty"));
      return;
    }

    const origHtml = button ? button.innerHTML : "";
    if (button) {
      button.disabled = true;
      button.innerHTML = `${icon("sync")}<span>${escapeHtml(t("resetOrdersWorking"))}</span>`;
    }

    try {
      const nextState = structuredClone(state);
      resetOrdersAndSalesData(nextState);
      const res = typeof DataStore === "object" && typeof DataStore.resetOrdersAndSales === "function"
        ? await DataStore.resetOrdersAndSales(nextState)
        : (saveState(nextState), { ok: true, synced: false, sequenceReset: true });

      if (!res?.ok) {
        if (button && button.isConnected !== false) {
          button.disabled = false;
          button.innerHTML = origHtml;
        }
        if (res?.authRequired) {
          showToast(t("toastResetOrdersAuthRequired"));
        } else {
          showToast(t("toastResetOrdersFail", { error: res?.error || "Unknown error" }));
        }
        return;
      }

      if (typeof saveSheetQueue === "function") saveSheetQueue([]);
      if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
      if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
      if (typeof knownOrderIds !== "undefined" && knownOrderIds && typeof knownOrderIds.clear === "function") {
        knownOrderIds.clear();
      }
      ui.pendingUndo = null;
      ui.salesPage = 1;

      const freshState = readState();
      render();
      systemSettingsModal(freshState, "data");
      showToast(res.sequenceReset ? t("toastResetOrdersSuccessWithSeq") : t("toastResetOrdersSuccess"));
    } catch (err) {
      if (button && button.isConnected !== false) {
        button.disabled = false;
        button.innerHTML = origHtml;
      }
      showToast(t("toastResetOrdersFail", { error: err?.message ? String(err.message) : String(err) }));
    }
  },

  // === Counter Voice Announcer ===
  "toggle-voice": () => {
    if (!isVoiceSupported()) {
      showToast(t("toastVoiceUnsupported"));
      return;
    }
    unlockVoiceAudio();
    if (ui.voiceSpeaking) {
      stopVoiceAnnouncement();
      showToast(t("toastVoiceStopped"));
      return;
    }
    const cfg = readVoiceConfig();
    const candidate = { ...cfg, enabled: !cfg.enabled };
    const next = saveVoiceConfig(candidate) || candidate;
    if (next.enabled && next.chime) playVoiceChime(next.volume);
    refreshVoiceIndicators();
    showToast(next.enabled ? t("toastVoiceOn") : t("toastVoiceOff"));
  },
  "speak-order": ({ state, value }) => {
    if (!isVoiceSupported()) {
      showToast(t("toastVoiceUnsupported"));
      return;
    }
    unlockVoiceAudio();
    const order = findActiveOrder(state, value);
    if (order) announceOrderIfEnabled(order, "manual");
  },
  "test-neural-server": async ({ button }) => {
    const form = dialog.querySelector("#settings-voice-form");
    const endpoint = form
      ? String(new FormData(form).get("neuralEndpoint") || "").trim()
      : readVoiceConfig().neuralEndpoint;
    const run = async () => {
      try {
        await testNeuralVoiceServer(endpoint);
        showToast(t("toastVoiceNeuralOk"));
      } catch (err) {
        showToast(t("toastVoiceNeuralFail", { error: err?.message || "offline" }));
        throw err;
      }
    };
    try {
      if (typeof withButtonLoading === "function" && button) {
        await withButtonLoading(button, run);
      } else {
        await run();
      }
    } catch { /* Error already surfaced via toast. */ }
  },
  "test-voice": () => {
    const form = dialog.querySelector("#settings-voice-form");
    const saved = readVoiceConfig();
    let cfg;
    if (form) {
      const fd = new FormData(form);
      const rawEngine = String(fd.get("engine") || "");
      const engine = ["neural", "browser", "gemini"].includes(rawEngine) ? rawEngine : "neural";
      const rawRate = Number(fd.get("rate"));
      const rawPitch = Number(fd.get("pitch"));
      const rawVolume = Number(fd.get("volume"));
      cfg = {
        ...saved,
        engine,
        neuralEndpoint: String(fd.get("neuralEndpoint") ?? "").trim(),
        neuralVoice: String(fd.get("neuralVoice") || saved.neuralVoice),
        enabled: true,
        chime: fd.has("chime"),
        autoNewOrder: fd.has("autoNewOrder"),
        autoStaffOrder: fd.has("autoStaffOrder"),
        autoPayment: fd.has("autoPayment"),
        detailLevel: String(fd.get("detailLevel") || saved.detailLevel),
        langMode: String(fd.get("langMode") || saved.langMode),
        voiceURI: String(fd.get("voiceURI") || ""),
        repeat: Number(fd.get("repeat")) || 1,
        rate: Number.isFinite(rawRate) ? rawRate : saved.rate,
        pitch: Number.isFinite(rawPitch) ? rawPitch : saved.pitch,
        volume: Number.isFinite(rawVolume) ? rawVolume : saved.volume,
        geminiApiKey: String(fd.get("geminiApiKey") || "").trim(),
        geminiModel: fd.get("geminiModel") === "gemini-3.8-flash-tts" ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts",
        geminiVoice: String(fd.get("geminiVoice") || saved.geminiVoice)
      };
    } else {
      cfg = { ...saved, enabled: true };
    }
    if (!isVoiceEngineAvailable(cfg)) {
      showToast(t("toastVoiceUnsupported"));
      return;
    }
    unlockVoiceAudio();
    previewVoiceSample(cfg);
    showToast(t("toastVoiceTesting"));
  },

  // === Toast & Undo ===
  "undo-status": ({ state }) => handleUndoAction(state),
  "dismiss-toast": () => dismissToast(true)
};

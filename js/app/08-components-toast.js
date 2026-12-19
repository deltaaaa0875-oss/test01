// ============================================================================
// 8. SHARED UI COMPONENTS & TOAST NOTIFICATIONS
// คอมโพเนนต์ที่ใช้ซ้ำร่วมกัน, แบดจ์สถานะซิงก์ และการแจ้งเตือน Toast
// ============================================================================

const statusBadge = status =>
  `<span class="status ${statuses[status][1]}"><i></i>${tStatus(status)}</span>`;

function renderServingBadge(takeaway, large = false) {
  const cls = large ? "serve-badge is-large" : "serve-badge";
  return takeaway
    ? `<span class="${cls} is-takeaway">${icon("bag")} ${t("takeaway")}</span>`
    : `<span class="${cls} is-dinein">${icon("logo")} ${t("dineIn")}</span>`;
}

function renderItemBadges(item, large = false) {
  const cls = large ? "opt-badge is-large" : "opt-badge";
  const parts = [];
  if (item.noodle && noodleMap[item.noodle]) {
    parts.push(`<span class="${cls} opt-noodle">${tNoodle(item.noodle)}</span>`);
  }
  if (item.size && sizeMap[item.size]) {
    const tone = item.size === "regular" ? "opt-size" : "opt-special";
    parts.push(`<span class="${cls} ${tone}">${tSize(item.size)}</span>`);
  }
  return parts.join("");
}

function renderPaymentBadge(method) {
  const key = method === "qr" ? "qr" : "cash";
  const [, glyph] = paymentMethods[key];
  return `<span class="pay-badge is-${key}">${icon(glyph)} ${tPayMethod(key).label}</span>`;
}

function quantityControl(item, qty, actionPrefix = "cart", targetValue = item.id) {
  const displayName = itemName(item);
  return `<div class="stepper">
    <button data-action="${actionPrefix}-minus" data-value="${targetValue}" aria-label="${escapeHtml(t("decreaseItemAria", { name: displayName }))}">${icon("minus")}</button>
    <strong>${qty}</strong>
    <button data-action="${actionPrefix}-plus" data-value="${targetValue}" aria-label="${escapeHtml(t("increaseItemAria", { name: displayName }))}">${icon("plus")}</button>
  </div>`;
}

function orderItems(items) {
  return `<ul class="order-items">${items.map(item => `
    <li class="${item.voided ? "is-voided-item" : ""}">
      <span class="qty">${item.qty}×</span>
      <div>
        <span class="order-item-name">${escapeHtml(itemName(item))}${item.voided ? ` <span class="void-inline-tag">${t("voidedShort")}</span>` : ""}</span>
        ${item.voided ? "" : `<div class="inline-badges">${renderServingBadge(Boolean(item.takeaway))}${renderItemBadges(item)}</div>`}
        ${item.note && !item.voided ? `<small class="order-note">${t("notePrefix")} ${escapeHtml(itemNoteText(item.note))}</small>` : ""}
      </div>
      <strong>${item.voided ? `<s>${money(item.qty * item.price)}</s>` : money(item.qty * item.price)}</strong>
    </li>`).join("")}</ul>`;
}

function renderMenuCard(item, { action, qty, cardAriaKey, badgeKey }) {
  const displayName = itemName(item);
  const displayDesc = itemDesc(item);
  return `<article class="food-card is-clickable" data-action="${action}" data-value="${item.id}" role="button" tabindex="0" aria-label="${escapeHtml(t(cardAriaKey, { name: displayName, price: money(item.price) }))}">
    <div class="food-card-media">
      ${photo(item)}
      ${qty ? `<span class="card-cart-badge">${t(badgeKey, { qty })}</span>` : ""}
    </div>
    <div class="food-info">
      <h3>${escapeHtml(displayName)}</h3>
      <p>${escapeHtml(displayDesc)}</p>
      <div class="food-bottom">
        <strong>${money(item.price)}</strong>
        <span class="add-pill">${icon("plus")}<span>${qty ? t("addMoreBtn") : t("selectBtn")}</span></span>
      </div>
    </div>
  </article>`;
}

function renderCartEntry(line, { qtyPrefix, editAction }) {
  return `<div class="cart-entry">
    <div class="cart-row">
      <div class="cart-dish-head">
        ${photo(line, "cart-thumb")}
        <div>
          <strong>${escapeHtml(itemName(line))}</strong>
          <small>${money(line.price * line.qty)}</small>
        </div>
      </div>
      ${quantityControl(line, line.qty, qtyPrefix, line.lineId)}
    </div>
    <div class="inline-badges">${renderServingBadge(Boolean(line.takeaway))}${renderItemBadges(line)}</div>
    ${line.note ? `<small class="order-note">${t("notePrefix")} ${escapeHtml(itemNoteText(line.note))}</small>` : ""}
    <div class="cart-entry-actions">
      <button type="button" class="split-note-btn" data-action="${editAction}" data-value="${line.lineId}">${icon("edit")} ${t("editOptionsBtn")}</button>
    </div>
  </div>`;
}

function renderSheetSyncBadge() {
  if (!isSheetSyncConfigured()) return "";
  const pending = getSheetQueueCount();
  if (ui.sheetSyncing) {
    return `<button type="button" id="sheet-sync-pill" class="sync-pill is-syncing" data-action="open-settings" data-value="sheets" title="${escapeHtml(t("sheetsTitle"))}">${icon("sync")}<span>${t("sheetsSyncingBadge")}</span></button>`;
  }
  if (pending > 0) {
    return `<button type="button" id="sheet-sync-pill" class="sync-pill is-pending" data-action="open-settings" data-value="sheets" title="${escapeHtml(t("sheetsPendingTitle"))}">${icon("sync")}<span>${t("sheetsPendingBadge", { count: pending })}</span></button>`;
  }
  return `<button type="button" id="sheet-sync-pill" class="sync-pill is-ok" data-action="open-settings" data-value="sheets" title="${escapeHtml(t("sheetsSyncedTitle"))}">${icon("sync")}<span>${t("sheetsSyncedBadge")}</span></button>`;
}

function syncToastPosition(state = readState()) {
  const hasCustomerBar = Boolean(customerTable && getCart(state).length);
  const hasStaffMobileBar = Boolean(
    !customerTable
    && ui.page === "order"
    && ui.staffCart.length
    && window.matchMedia("(max-width: 960px)").matches
  );
  toast.classList.toggle("above-cart", hasCustomerBar || hasStaffMobileBar);
}

function commitPendingUndoSideEffect() {
  const fn = ui.pendingUndo?.onCommit;
  if (typeof fn === "function") {
    ui.pendingUndo.onCommit = null;
    try { fn(); } catch { /* Isolate side-effect errors. */ }
  }
}

function dismissToast(clearText = false, { commitPending = true } = {}) {
  if (commitPending) commitPendingUndoSideEffect();
  ui.pendingUndo = null;
  clearTimeout(ui.toastTimer);
  undoButton.hidden = dismissToastButton.hidden = true;
  toast.classList.remove("visible");
  if (clearText) toastMessage.textContent = "";
}

function showToast(message, undo) {
  commitPendingUndoSideEffect();
  ui.pendingUndo = undo;
  undoButton.hidden = !undo;
  dismissToastButton.hidden = !undo;
  toastMessage.textContent = message;
  syncToastPosition();
  toast.classList.add("visible");
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => dismissToast(false), undo ? 8000 : 3200);
}

function saveAndRender(next, message, undo) {
  storageAvailable = saveState(next);
  render();
  if (message) {
    showToast(storageAvailable ? message : message + t("sessionOnlySuffix"), undo);
  }
}

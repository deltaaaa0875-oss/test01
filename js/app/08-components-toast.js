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
  const noodleEntries = typeof resolveNoodleEntries === "function"
    ? resolveNoodleEntries(item)
    : (() => {
        const text = typeof resolveNoodleLabel === "function"
          ? resolveNoodleLabel(item)
          : (item.noodle && noodleMap[item.noodle] ? tNoodle(item.noodle) : (item.noodleLabel || ""));
        return text ? [{ id: item.noodle || "", label: text, unavailable: Boolean(item.noodleUnavailable) }] : [];
      })();
  for (const entry of noodleEntries) {
    const soldOutSuffix = entry.unavailable ? ` · ${t("noodleSoldOutBadge")}` : "";
    const noodleCls = entry.unavailable ? "opt-noodle is-unavailable" : "opt-noodle";
    parts.push(`<span class="${cls} ${noodleCls}">${escapeHtml(entry.label)}${soldOutSuffix}</span>`);
  }
  if (item.meat && meatMap[item.meat]) {
    const meatTone = item.meat === "beef" ? "opt-meat is-beef" : "opt-meat is-pork";
    parts.push(`<span class="${cls} ${meatTone}">${tMeat(item.meat)}</span>`);
  }
  const sizeText = typeof resolveSizeLabel === "function"
    ? resolveSizeLabel(item)
    : (item.size && sizeMap[item.size] ? tSize(item.size) : (item.sizeLabel || ""));
  if (sizeText) {
    const tone = item.size === "regular" ? "opt-size" : "opt-special";
    const soldOutSuffix = item.sizeUnavailable ? ` · ${t("noodleSoldOutBadge")}` : "";
    const sizeCls = item.sizeUnavailable ? `${tone} is-unavailable` : tone;
    parts.push(`<span class="${cls} ${sizeCls}">${escapeHtml(sizeText)}${soldOutSuffix}</span>`);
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
  return `<div class="swipe-wrap">
    <div class="swipe-surface">
      <div class="cart-entry">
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
        ${line.noodleUnavailable ? `<small class="cart-noodle-warn">${icon("alert")} ${t("cartNoodleSoldOutHint")}</small>` : ""}
        ${line.sizeUnavailable ? `<small class="cart-noodle-warn">${icon("alert")} ${t("cartSizeSoldOutHint")}</small>` : ""}
        ${line.note ? `<small class="order-note">${t("notePrefix")} ${escapeHtml(itemNoteText(line.note))}</small>` : ""}
        <div class="cart-entry-actions">
          <button type="button" class="split-note-btn" data-action="${editAction}" data-value="${line.lineId}">${icon("edit")} ${t("editOptionsBtn")}</button>
        </div>
      </div>
    </div>
    <div class="swipe-tray">
      <button type="button" class="swipe-action-btn is-edit" data-action="${editAction}" data-value="${line.lineId}" aria-label="${escapeHtml(t("editOptionsBtn"))}">${icon("edit")}<span>${t("swipeEditBtn")}</span></button>
      <button type="button" class="swipe-action-btn is-delete" data-action="${qtyPrefix}-remove" data-value="${line.lineId}" aria-label="${escapeHtml(t("removeItemAria", { name: itemName(line) }))}">${icon("trash")}<span>${t("swipeDeleteBtn")}</span></button>
    </div>
  </div>`;
}

function renderSheetSyncBadge() {
  if (!isSheetSyncConfigured()) return "";
  const pending = getSheetQueueCount();
  if (ui.sheetSyncing) {
    const tip = `${t("sheetsTitle")} · ${t("sheetsSyncingBadge")}`;
    return `<button type="button" data-sheet-sync-pill="1" class="status-icon-btn sync-pill is-syncing" data-action="open-settings" data-value="sheets" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("sheet")}<i class="pill-dot" aria-hidden="true"></i></button>`;
  }
  if (pending > 0) {
    const tip = `${t("sheetsPendingTitle")} · ${t("sheetsPendingBadge", { count: pending })}`;
    const countLabel = pending > 99 ? "99+" : String(pending);
    return `<button type="button" data-sheet-sync-pill="1" class="status-icon-btn sync-pill is-pending has-count" data-action="open-settings" data-value="sheets" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("sheet")}<em class="pill-count">${countLabel}</em></button>`;
  }
  const tip = `${t("sheetsSyncedBadge")} · ${t("sheetsSyncedTitle")}`;
  return `<button type="button" data-sheet-sync-pill="1" class="status-icon-btn sync-pill is-ok" data-action="open-settings" data-value="sheets" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("sheet")}<i class="pill-dot" aria-hidden="true"></i></button>`;
}

function renderVoiceTogglePill() {
  if (!isVoiceSupported()) {
    const tip = `${t("voicePillUnsupported")} · ${t("voiceUnsupportedWarn")}`;
    return `<button type="button" data-voice-toggle-pill="1" class="status-icon-btn voice-pill is-off" disabled aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("volumeOff")}</button>`;
  }
  const cfg = readVoiceConfig();
  const speaking = Boolean(ui.voiceSpeaking);
  const cls = speaking ? "is-speaking" : (cfg.enabled ? "is-on" : "is-off");
  const glyph = speaking || cfg.enabled ? "volume" : "volumeOff";
  const label = speaking ? t("voicePillSpeaking") : (cfg.enabled ? t("voicePillOn") : t("voicePillOff"));
  const tip = `${label} · ${t("voicePillToggleTitle")}`;
  const ariaPressed = speaking || cfg.enabled;
  const dot = speaking || cfg.enabled ? '<i class="pill-dot" aria-hidden="true"></i>' : "";
  return `<button type="button" data-voice-toggle-pill="1" class="status-icon-btn voice-pill ${cls}" data-action="toggle-voice" aria-pressed="${ariaPressed}" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon(glyph)}${dot}</button>`;
}

function renderUploadStatusBadge() {
  const cfg = typeof readCloudinaryConfig === "function" ? readCloudinaryConfig() : {};
  const ready = typeof isCloudinaryConfigured === "function" && isCloudinaryConfigured(cfg);
  const uploading = Boolean(ui.uploadInProgress);
  if (uploading) {
    const tip = t("uploadPillUploading");
    return `<button type="button" data-upload-status-pill="1" class="status-icon-btn upload-pill is-syncing" data-action="open-settings" data-value="upload" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("image")}<i class="pill-dot" aria-hidden="true"></i></button>`;
  }
  if (ready) {
    const mode = cfg.signedEndpoint ? "Signed API" : "Cloudinary";
    const tip = t("uploadPillReady", { mode });
    return `<button type="button" data-upload-status-pill="1" class="status-icon-btn upload-pill is-ok" data-action="open-settings" data-value="upload" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("image")}<i class="pill-dot" aria-hidden="true"></i></button>`;
  }
  const tip = t("uploadPillNotReady");
  return `<button type="button" data-upload-status-pill="1" class="status-icon-btn upload-pill is-off" data-action="open-settings" data-value="upload" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">${icon("image")}</button>`;
}

function refreshUploadStatusIndicators() {
  if (typeof document === "undefined" || typeof renderUploadStatusBadge !== "function") return;
  const markup = renderUploadStatusBadge();
  document.querySelectorAll("[data-upload-status-pill]").forEach(pillEl => {
    if (typeof document.createElement === "function" && typeof pillEl.replaceWith === "function") {
      const temp = document.createElement("div");
      temp.innerHTML = markup;
      const nextPill = temp.firstElementChild;
      if (nextPill) {
        pillEl.replaceWith(nextPill);
        return;
      }
    }
    pillEl.outerHTML = markup;
  });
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

let toastPopoverHideTimer;

function hideToastPopoverNow() {
  clearTimeout(toastPopoverHideTimer);
  toastPopoverHideTimer = undefined;
  try {
    if (
      typeof toast.hidePopover === "function"
      && (typeof toast.matches !== "function" || toast.matches(":popover-open"))
    ) {
      toast.hidePopover();
    }
  } catch { /* Ignore unsupported popover environments. */ }
}

function dismissToast(clearText = false, { commitPending = true } = {}) {
  if (commitPending) commitPendingUndoSideEffect();
  ui.pendingUndo = null;
  clearTimeout(ui.toastTimer);
  clearTimeout(toastPopoverHideTimer);
  toastPopoverHideTimer = undefined;
  undoButton.hidden = dismissToastButton.hidden = true;
  toast.classList.remove("visible", "has-undo");
  if (clearText) {
    toastMessage.textContent = "";
    hideToastPopoverNow();
  } else {
    toastPopoverHideTimer = setTimeout(() => {
      toastPopoverHideTimer = undefined;
      if (!toast.classList.contains("visible")) {
        hideToastPopoverNow();
      }
    }, 220);
  }
}

function showToast(message, undo) {
  commitPendingUndoSideEffect();
  ui.pendingUndo = undo;
  clearTimeout(toastPopoverHideTimer);
  toastPopoverHideTimer = undefined;
  undoButton.hidden = !undo;
  dismissToastButton.hidden = !undo;
  toastMessage.textContent = message;
  syncToastPosition();
  toast.classList.toggle("has-undo", Boolean(undo));
  if (undo) {
    toast.style.setProperty("--toast-duration", "8000ms");
    toast.classList.remove("visible");
    void toast.offsetWidth;
  }
  try {
    if (typeof toast.showPopover === "function") {
      if (typeof toast.matches === "function" && toast.matches(":popover-open")) {
        toast.hidePopover();
      }
      toast.showPopover();
    }
  } catch { /* Ignore unsupported popover environments. */ }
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

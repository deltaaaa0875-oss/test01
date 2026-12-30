// ============================================================================
// 11. MODALS (DIALOGS)
// หน้าต่างป๊อปอัปทั้งหมด และหน้าตั้งค่าระบบ
// ============================================================================

function modal(title, content, compact = false) {
  dialog.className = compact ? "dialog-compact" : "";
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close" aria-label="${escapeHtml(t("close"))}">${icon("close")}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
  if (typeof syncLoadedPhotos === "function") syncLoadedPhotos(dialog);
}

function preserveDialogScroll(fn) {
  const scrollTop = dialog.querySelector(".dialog-body")?.scrollTop || 0;
  fn();
  const body = dialog.querySelector(".dialog-body");
  if (body) body.scrollTop = scrollTop;
}

function qrModal(table) {
  const ids = getTableIds(readState());
  const targetTable = ids.includes(table) ? table : (ids.includes(ui.viewingTable) ? ui.viewingTable : (ids.includes(ui.selected) ? ui.selected : ids[0]));
  const link = tableLink(targetTable);
  const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

  modal(t("orderQr"), `<div class="qr-content">
    <label class="field qr-field">${t("selectTableLabel")}
      <select id="qr-table">${ids.map(id => `<option value="${id}" ${id === targetTable ? "selected" : ""}>${t("tableName", { table: id })}</option>`).join("")}</select>
    </label>
    <canvas id="qr-canvas" role="img" aria-label="${escapeHtml(t("qrCanvasAria", { table: targetTable }))}"></canvas>
    <p id="qr-message">${t("qrScanMsg", { table: targetTable })}</p>
    ${isLocal ? `<p class="qr-note">${t("qrLocalhostNote")}</p>` : ""}
    <div class="modal-actions">
      <a class="button secondary" href="${escapeHtml(link)}" target="_blank" rel="noopener">${icon("phone")} ${t("openCustomerPageBtn")}</a>
      <button class="button primary" data-action="copy" data-value="${targetTable}">${icon("copy")} ${t("copyLinkBtn")}</button>
    </div>
  </div>`, true);

  const canvas = document.querySelector("#qr-canvas");
  if (!drawQR(canvas, link)) {
    canvas.hidden = true;
    document.querySelector("#qr-message").textContent = t("qrTooLongMsg");
  }
}

function payModal(state) {
  const table = ui.viewingTable ?? ui.selected;
  const orders = tableOrders(state, table);
  if (!orders.length || orders.some(order => order.status !== "served")) return;

  const amount = roundMoney(orders.reduce((sum, order) => sum + total(order.items), 0));
  const cashInfo = tPayMethod("cash");
  const qrInfo = tPayMethod("qr");
  const selectedInfo = tPayMethod(ui.selectedPayMethod);

  modal(t("payModalTitle", { table }), `<div class="payment-content" id="payment-modal-body">
    <div class="payment-amount"><small>${t("amountDueLabel")}</small><strong>${money(amount)}</strong></div>
    <div class="payment-methods" role="radiogroup" aria-label="${escapeHtml(t("selectPayMethodAria"))}">
      <button type="button" class="pay-method-btn ${ui.selectedPayMethod === "cash" ? "is-selected is-cash" : ""}" data-action="pay-method" data-value="cash" role="radio" aria-checked="${ui.selectedPayMethod === "cash"}">
        <span class="pay-method-icon">${icon("banknote")}</span>
        <strong>${cashInfo.label}</strong>
        <small>${cashInfo.desc}</small>
      </button>
      <button type="button" class="pay-method-btn ${ui.selectedPayMethod === "qr" ? "is-selected is-qr" : ""}" data-action="pay-method" data-value="qr" role="radio" aria-checked="${ui.selectedPayMethod === "qr"}">
        <span class="pay-method-icon">${icon("qr")}</span>
        <strong>${qrInfo.label}</strong>
        <small>${qrInfo.desc}</small>
      </button>
    </div>
    <button class="button primary full checkout-confirm-btn" data-action="confirm-pay" data-value="${orders.map(order => order.id).join(",")}">${icon("check")} ${t("confirmPayBtn", { method: selectedInfo.label })}</button>
  </div>`, true);
}

function confirmCancelOrderModal(order) {
  const itemCount = activeItemCount(order.items);
  const no = orderNo(order.id);
  modal(t("confirmCancelOrderTitle", { no }), `<div class="confirm-void">
    <p>${t("confirmCancelOrderBody", { no, table: order.table, count: itemCount, amount: money(total(order.items)) })}</p>
    <div class="modal-actions">
      <button type="button" class="button secondary" data-action="close">${t("keepOrderBtn")}</button>
      <button type="button" class="button danger-solid" data-action="cancel-order" data-value="${order.id}">${icon("trash")} ${t("confirmCancelOrderBtn")}</button>
    </div>
  </div>`, true);
}

function confirmRemoveItemModal(order, itemIdx) {
  const item = order.items[itemIdx];
  if (!item || item.voided) return;
  const remainingActive = order.items.filter((entry, idx) => !entry.voided && idx !== itemIdx).length;
  const willRemoveOrder = remainingActive === 0;

  modal(t("confirmRemoveItemTitle"), `<div class="confirm-void">
    <p>${t("confirmRemoveItemBody", { name: escapeHtml(itemName(item)), qty: item.qty, amount: money(item.price * item.qty), no: orderNo(order.id) })}${willRemoveOrder ? `<br><small>${t("lastItemCancelWarning")}</small>` : ""}</p>
    <div class="modal-actions">
      <button type="button" class="button secondary" data-action="close">${t("keepItemBtn")}</button>
      <button type="button" class="button danger-solid" data-action="remove-order-item" data-value="${order.id}:${itemIdx}">${icon("trash")} ${t("confirmRemoveItemBtn")}</button>
    </div>
  </div>`, true);
}

function renderSizeSubCard({ id, label, price, takeawayPrice = "", allowTakeaway = true, isTakeawayAvail = true, isAvail, custom, touched = false }) {
  const safeId = escapeHtml(id);
  const safeLabel = escapeHtml(label);
  const hiddenInputs = custom
    ? `<input type="hidden" name="customSizeId" value="${safeId}"><input type="hidden" name="customSizeLabel_${safeId}" value="${safeLabel}">`
    : "";
  const removeBtn = `<button type="button" class="custom-opt-remove" data-action="remove-size-opt" data-value="${safeId}" aria-label="${escapeHtml(t("removeCustomOptAria", { name: label }))}">${icon("close")}</button>`;
  return `<div class="size-sub-card ${isAvail ? "is-available" : "is-unavailable"}${custom ? " is-custom-opt" : ""}" data-size-id="${safeId}">
    ${hiddenInputs}
    <div class="size-sub-card-top">
      <label class="size-sub-toggle">
        <input type="checkbox" name="enabledSize" value="${safeId}" ${isAvail ? "checked" : ""}>
        <span class="noodle-stock-name">${safeLabel}</span>
        <span class="noodle-stock-state">
          <span class="switch-track" aria-hidden="true"></span>
          <span class="noodle-stock-label" aria-hidden="true">${isAvail ? t("noodleAvailOn") : t("noodleAvailOff")}</span>
        </span>
      </label>
      ${removeBtn}
    </div>
    <div class="size-sub-prices">
      <label class="size-sub-price">
        <span class="size-price-tag">${t("fieldDineInPriceShort")}</span>
        <input name="sizePrice_${safeId}" type="number" inputmode="decimal" min="1" max="99999" step="0.01" value="${price === "" ? "" : price}" aria-label="${safeLabel} (${escapeHtml(t("fieldDineInPriceShort"))})" ${touched ? 'data-touched="1"' : ""}>
      </label>
      <div class="size-sub-price size-sub-takeaway${isTakeawayAvail ? "" : " is-tw-off"}" ${allowTakeaway ? "" : "hidden"}>
        <label class="size-tw-check">
          <input type="checkbox" name="takeawayEnabledSize" value="${safeId}" ${isTakeawayAvail ? "checked" : ""}>
          <span class="size-price-tag is-takeaway">${t("fieldTakeawayPriceShort")}</span>
        </label>
        <input name="sizeTakeawayPrice_${safeId}" type="number" inputmode="decimal" min="1" max="99999" step="0.01" value="${isTakeawayAvail && takeawayPrice !== "" && takeawayPrice != null ? takeawayPrice : ""}" placeholder="${escapeHtml(isTakeawayAvail ? t("takeawaySamePlaceholder") : t("dineInOnlyShort"))}" aria-label="${safeLabel} (${escapeHtml(t("fieldTakeawayPriceShort"))})" ${isTakeawayAvail ? "" : "disabled"}>
      </div>
    </div>
  </div>`;
}

function renderNoodleSubItem({ id, label, isAvail, custom }) {
  const safeId = escapeHtml(id);
  const safeLabel = escapeHtml(label);
  const hiddenInputs = custom
    ? `<input type="hidden" name="customNoodleId" value="${safeId}"><input type="hidden" name="customNoodleLabel_${safeId}" value="${safeLabel}">`
    : "";
  const removeBtn = `<button type="button" class="custom-opt-remove" data-action="remove-noodle-opt" data-value="${safeId}" aria-label="${escapeHtml(t("removeCustomOptAria", { name: label }))}">${icon("close")}</button>`;
  return `<div class="noodle-sub-item ${isAvail ? "is-available" : "is-unavailable"}${custom ? " is-custom-opt" : ""}" data-noodle-id="${safeId}">
    ${hiddenInputs}
    <label class="noodle-sub-toggle">
      <input type="checkbox" name="enabledNoodle" value="${safeId}" ${isAvail ? "checked" : ""}>
      <span class="noodle-stock-name">${safeLabel}</span>
      <span class="noodle-stock-state">
        <span class="switch-track" aria-hidden="true"></span>
        <span class="noodle-stock-label" aria-hidden="true">${isAvail ? t("noodleAvailOn") : t("noodleAvailOff")}</span>
      </span>
    </label>
    ${removeBtn}
  </div>`;
}

function renderRestorePills(type, hiddenIds) {
  const list = type === "size" ? normalizeHiddenSizes(hiddenIds) : normalizeHiddenNoodles(hiddenIds);
  if (!list.length) return "";
  const inputName = type === "size" ? "hiddenSize" : "hiddenNoodle";
  const action = type === "size" ? "restore-size-opt" : "restore-noodle-opt";
  return `<span class="restore-opts-label">${t("restoreHiddenOptsLabel")}</span>${list.map(id => {
    const safeId = escapeHtml(id);
    const label = escapeHtml(type === "size" ? tSize(id) : tNoodle(id));
    return `<input type="hidden" name="${inputName}" value="${safeId}"><button type="button" class="restore-opt-pill" data-action="${action}" data-value="${safeId}">${icon("plus")}<span>${label}</span></button>`;
  }).join("")}`;
}

function categoriesModal(state) {
  const activeCats = getCategories(state);
  modal(t("manageCategoriesTitle"), `<div class="dialog-body category-modal-body">
    <div class="category-modal-meta">
      <p>${t("manageCategoriesDesc")}</p>
      <span class="category-count-pill">${t("categoryCountBadge", { count: activeCats.length })}</span>
    </div>
    ${renderCategoryManagerContent(state, { inModal: true })}
  </div>
  <div class="dialog-footer">
    <button type="button" class="button secondary full" data-action="close">${t("close")}</button>
  </div>`);
}

function confirmRemoveCategoryModal(catName, itemCount, fallbackCat, returnToModal = false) {
  modal(t("confirmRemoveCategoryTitle"), `<div class="confirm-void">
    <p>${t("confirmRemoveCategoryBody", {
      name: escapeHtml(tCategory(catName)),
      count: itemCount,
      fallback: escapeHtml(tCategory(fallbackCat))
    })}</p>
    <div class="modal-actions">
      <button type="button" class="button secondary" data-action="${returnToModal ? "open-categories-modal" : "close"}">${t("cancelBtn")}</button>
      <button type="button" class="button danger-solid" data-action="confirm-remove-category" data-value="${escapeHtml(catName)}" data-return-modal="${returnToModal ? "1" : "0"}">${icon("trash")} ${t("confirmRemoveCategoryBtn")}</button>
    </div>
  </div>`, true);
}

function editModal(item) {
  ui.uploadInProgress = false;
  const currentImageUrl = isValidImageUrl(item?.imageUrl) ? item.imageUrl.trim() : "";

  const currentNameVal = item ? (itemRawLangField(item, currentLang, "name") || item.name || "") : "";
  const currentDescVal = item ? (itemRawLangField(item, currentLang, "description") || item.description || "") : "";
  const otherLangFields = LANGS
    .filter(entry => entry.code !== currentLang)
    .map(entry => `<div class="i18n-lang-group">
      <label class="field">${t("fieldLangName", { lang: entry.label })}<input name="name_${entry.code}" maxlength="80" value="${escapeHtml(item ? itemRawLangField(item, entry.code, "name") : "")}"></label>
      <label class="field">${t("fieldLangDesc", { lang: entry.label })}<textarea name="desc_${entry.code}" maxlength="240" rows="2">${escapeHtml(item ? itemRawLangField(item, entry.code, "description") : "")}</textarea></label>
    </div>`)
    .join("");

  const showSizeFlag = item ? supportsSize(item) : true;
  const allowTakeawayFlag = item ? supportsTakeaway(item) : true;
  const currentTakeawayPrice = item && Number.isFinite(Number(item.takeawayPrice)) && Number(item.takeawayPrice) > 0 ? item.takeawayPrice : "";
  const currentTakeawaySizes = item?.takeawaySizePrices && typeof item.takeawaySizePrices === "object" ? item.takeawaySizePrices : {};
  const hasCustomSizePrices = Boolean(item && normalizeSizePrices(item.sizePrices, item.price));
  const hiddenSizes = item ? getItemHiddenSizes(item) : [];
  const allSizeOpts = item
    ? getItemSizeOptions(item)
    : sizeOptions.map(opt => ({ id: opt.id, label: opt.label, extra: opt.extra, price: "", custom: false }));
  const disabledSizeSet = new Set(getItemDisabledSizes(item));
  const takeawayDisabledSizeSet = new Set(getItemTakeawayDisabledSizes(item));
  const availSizeCount = allSizeOpts.filter(opt => !disabledSizeSet.has(opt.id)).length;
  const sizeSubHtml = `<div class="size-sub-options" id="menu-size-sub" ${showSizeFlag ? "" : "hidden"}>
    <div class="noodle-sub-head">
      <span>${t("fieldSizePricesSubLabel")}</span>
      <small id="menu-size-sub-count" class="noodle-stock-count ${availSizeCount === 0 ? "is-empty" : ""}">${t("sizeAvailCount", { available: availSizeCount, total: allSizeOpts.length })}</small>
    </div>
    <div class="size-sub-grid" id="menu-size-sub-grid">
      ${allSizeOpts.map(opt => renderSizeSubCard({
        id: opt.id,
        label: opt.custom ? opt.label : tSize(opt.id),
        price: opt.price,
        takeawayPrice: currentTakeawaySizes[opt.id] ?? "",
        allowTakeaway: allowTakeawayFlag,
        isTakeawayAvail: !takeawayDisabledSizeSet.has(opt.id),
        isAvail: !disabledSizeSet.has(opt.id),
        custom: opt.custom,
        touched: opt.custom || (hasCustomSizePrices && opt.id !== "regular")
      })).join("")}
    </div>
    <div class="restore-opts-bar" id="menu-size-restore" ${hiddenSizes.length ? "" : "hidden"}>${hiddenSizes.length ? renderRestorePills("size", hiddenSizes) : ""}</div>
    <div class="custom-opt-add-row custom-size-add-row">
      <input type="text" id="new-custom-size-label" maxlength="40" placeholder="${escapeHtml(t("customSizeNamePlaceholder"))}" aria-label="${escapeHtml(t("customSizeNamePlaceholder"))}">
      <input type="number" id="new-custom-size-price" inputmode="decimal" min="1" max="99999" step="0.01" placeholder="${escapeHtml(t("customSizePricePlaceholder"))}" aria-label="${escapeHtml(t("customSizePricePlaceholder"))}">
      <button type="button" class="button secondary custom-opt-add-btn" data-action="add-custom-size">${icon("plus")}<span>${t("addCustomSizeBtn")}</span></button>
    </div>
  </div>`;

  const currentState = readState();
  const savedNoodlePreset = getDefaultNoodlePreset(currentState);
  const showNoodleFlag = Boolean(item && supportsNoodle(item));
  const noodleSource = item || savedNoodlePreset;
  const hiddenNoodles = noodleSource ? getItemHiddenNoodles(noodleSource) : [];
  const allNoodleOpts = noodleSource
    ? getItemNoodleOptions(noodleSource)
    : noodleOptions.map(opt => ({ id: opt.id, label: opt.label, custom: false }));
  const disabledNoodleSet = new Set(noodleSource ? getItemDisabledNoodles(noodleSource) : []);
  const availNoodleCount = allNoodleOpts.filter(opt => !disabledNoodleSet.has(opt.id)).length;
  const noodleSubHtml = `<div class="noodle-sub-options" id="menu-noodle-sub" ${showNoodleFlag ? "" : "hidden"}>
    <div class="noodle-sub-head">
      <span>${t("fieldNoodleAvailSubLabel")}</span>
      <small id="menu-noodle-sub-count" class="noodle-stock-count ${availNoodleCount === 0 ? "is-empty" : ""}">${t("noodleAvailCount", { available: availNoodleCount, total: allNoodleOpts.length })}</small>
    </div>
    <div class="noodle-sub-grid" id="menu-noodle-sub-grid">
      ${allNoodleOpts.map(opt => renderNoodleSubItem({
        id: opt.id,
        label: opt.custom ? opt.label : tNoodle(opt.id),
        isAvail: !disabledNoodleSet.has(opt.id),
        custom: opt.custom
      })).join("")}
    </div>
    <div class="restore-opts-bar" id="menu-noodle-restore" ${hiddenNoodles.length ? "" : "hidden"}>${hiddenNoodles.length ? renderRestorePills("noodle", hiddenNoodles) : ""}</div>
    <div class="custom-opt-add-row">
      <input type="text" id="new-custom-noodle-label" maxlength="40" placeholder="${escapeHtml(t("customNoodleNamePlaceholder"))}" aria-label="${escapeHtml(t("customNoodleNamePlaceholder"))}">
      <button type="button" class="button secondary custom-opt-add-btn" data-action="add-custom-noodle">${icon("plus")}<span>${t("addCustomNoodleBtn")}</span></button>
    </div>
    <div class="noodle-preset-bar">
      <button type="button" class="button secondary noodle-preset-btn" data-action="save-default-noodle-preset">${icon("check")}<span>${t("saveDefaultNoodlePresetBtn")}</span></button>
      <button type="button" class="button secondary noodle-preset-apply-btn" id="apply-default-noodle-preset-btn" data-action="apply-default-noodle-preset" ${savedNoodlePreset ? "" : "hidden"}>${icon("sync")}<span>${t("applyDefaultNoodlePresetBtn")}</span></button>
    </div>
  </div>`;

  const activeCats = getCategories(currentState);
  const defaultSelectedCat = item?.category
    || (ui.menuCategory && ui.menuCategory !== "all" && activeCats.includes(ui.menuCategory) ? ui.menuCategory : activeCats[0]);
  modal(item ? t("editMenuModalTitle") : t("addMenuModalTitle"), `<form id="menu-form" data-id="${item?.id || ""}" class="form" novalidate>
    <label class="field">${t("fieldDishName")}<input name="name" required maxlength="80" value="${escapeHtml(currentNameVal)}" placeholder="${escapeHtml(t("fieldDishNamePlaceholder"))}"></label>
    <div class="form-grid">
      <label class="field">${t("fieldCategory")}<select name="category">${activeCats.map(catKey => `<option value="${escapeHtml(catKey)}" ${defaultSelectedCat === catKey ? "selected" : ""}>${escapeHtml(tCategory(catKey))}</option>`).join("")}</select></label>
      <label class="field">${t("fieldPrice")}<input name="price" type="number" inputmode="decimal" min="1" max="99999" step="0.01" required value="${item?.price ?? ""}"></label>
    </div>
    <label class="field">${t("fieldDescription")}<textarea name="description" maxlength="240" rows="3" placeholder="${escapeHtml(t("fieldDescriptionPlaceholder"))}">${escapeHtml(currentDescVal)}</textarea></label>
    <details class="i18n-details">
      <summary>${t("i18nSectionToggle")}</summary>
      <div class="i18n-details-body">${otherLangFields}</div>
    </details>
    <fieldset class="field photo-picker">
      <legend>${t("fieldPhotoLegend")}</legend>
      <input type="hidden" name="imageUrl" id="menu-image-url" value="${escapeHtml(currentImageUrl)}">
      <input type="file" id="menu-image-file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden>
      <div class="photo-upload-box">
        <div class="upload-preview-card" id="menu-upload-preview" ${currentImageUrl ? "" : "hidden"}>
          <div class="food-photo photo-custom upload-preview-thumb"><img id="menu-upload-img" src="${escapeHtml(currentImageUrl)}" alt="" referrerpolicy="no-referrer"><span class="photo-fallback-icon">${icon("menu")}</span></div>
          <div class="upload-preview-info">
            <span class="upload-badge">${t("uploadCustomBadge")}</span>
            <small id="menu-upload-meta">${currentImageUrl ? escapeHtml(formatImageUrlLabel(currentImageUrl)) : ""}</small>
          </div>
          <button type="button" class="button danger-ghost upload-remove-btn" data-action="remove-uploaded-photo">${icon("trash")}<span>${t("removeUploadedPhotoBtn")}</span></button>
        </div>
        <div class="upload-controls">
          <button type="button" class="button secondary upload-trigger-btn" id="menu-upload-btn" data-action="pick-upload-photo">${icon("upload")}<span>${currentImageUrl ? t("changePhotoBtn") : t("uploadPhotoBtn")}</span></button>
          <small class="upload-hint" id="menu-upload-status" role="status" aria-live="polite">${t("uploadPhotoHint")}</small>
        </div>
      </div>
    </fieldset>
    <fieldset class="field option-flags-box">
      <legend>${t("fieldMenuOptionsLegend")}</legend>
      <label class="toggle-field"><span>${t("fieldAllowTakeawayCheckbox")}</span><input name="allowTakeaway" type="checkbox" ${allowTakeawayFlag ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
      <label class="field takeaway-base-field" id="menu-takeaway-base-price" ${allowTakeawayFlag && !showSizeFlag ? "" : "hidden"}>${t("fieldTakeawayPriceLabel")}<input name="takeawayPrice" type="number" inputmode="decimal" min="1" max="99999" step="0.01" value="${currentTakeawayPrice}" placeholder="${escapeHtml(t("takeawaySamePlaceholder"))}"></label>
      <label class="toggle-field"><span>${t("fieldHasSizeCheckbox")}</span><input name="hasSize" type="checkbox" ${showSizeFlag ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
      ${sizeSubHtml}
      <label class="toggle-field"><span>${t("fieldHasNoodleCheckbox")}</span><input name="hasNoodle" type="checkbox" ${showNoodleFlag ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
      ${noodleSubHtml}
      <label class="toggle-field"><span>${t("fieldHasMeatCheckbox")}</span><input name="hasMeat" type="checkbox" ${item ? (supportsMeat(item) ? "checked" : "") : "checked"}><span class="toggle-track" aria-hidden="true"></span></label>
    </fieldset>
    <label class="toggle-field"><span>${t("fieldAvailableCheckbox")}</span><input name="available" type="checkbox" ${item?.available === false ? "" : "checked"}><span class="toggle-track" aria-hidden="true"></span></label>
    <div class="modal-actions modal-actions-split">
      ${item ? `<button type="button" class="button danger-ghost hold-btn" data-hold-action="delete-menu" data-value="${item.id}">${icon("trash")}<span>${t("holdToDeleteMenu")}</span></button>` : "<span></span>"}
      <div class="modal-actions">
        <button type="button" class="button secondary" data-action="close">${t("cancelBtn")}</button>
        <button class="button primary" id="menu-save-btn" type="submit">${icon("check")} ${t("saveMenuBtn")}</button>
      </div>
    </div>
  </form>`);
}

function saleDetailModal(order) {
  const isVoidedOrder = order.status === "void";
  const statusLabel = order.voidedStage ? tStatus(order.voidedStage) : "";

  modal(t("saleModalTitle", { table: order.table, no: orderNo(order.id) }), `
    <div class="dialog-body">
      <div class="sale-meta">
        <span>${isVoidedOrder ? t("voidedAtLabel", { dt: dateTime(order.voidedAt || order.createdAt) }) : t("paidAtLabel", { dt: dateTime(order.paidAt) })}</span>
        <div class="sale-meta-badges">
          ${isVoidedOrder
            ? `<span class="void-inline-tag">${t("voidWholeOrderTag")}</span>${statusLabel ? `<span class="void-stage-badge">${t("voidStageLabel", { stage: statusLabel })}</span>` : ""}`
            : `${renderPaymentBadge(order.paymentMethod)}<span class="status served"><i></i>${tStatus("paid")}</span>`}
        </div>
      </div>
      ${orderItems(order.items)}
    </div>
    <div class="dialog-footer">
      <div class="total"><span>${isVoidedOrder ? t("totalPaidVoided") : t("totalPaid")}</span><strong>${money(total(order.items))}</strong></div>
    </div>`, true);
}

function itemModal(state) {
  const draft = ui.draftItem;
  if (!draft) return;
  const item = state.menu.find(entry => entry.id === draft.itemId && entry.available);
  if (!item) {
    dialog.close();
    return;
  }

  const showSize = supportsSize(item) && getItemSizeOptions(item).length > 0;
  const showNoodle = supportsNoodle(item) && getItemNoodleOptions(item).length > 0;
  const showMeat = supportsMeat(item);
  const maxNoodleChoices = typeof getMaxNoodleChoicesForItem === "function"
    ? getMaxNoodleChoicesForItem(state, item)
    : MAX_NOODLE_CHOICES;
  const allowMultiNoodle = showNoodle
    && maxNoodleChoices > 1
    && getItemNoodleOptions(item).filter(opt => opt.id !== "gaolao").length >= 2;
  if (showNoodle) {
    const limit = allowMultiNoodle ? maxNoodleChoices : 1;
    if (!Array.isArray(draft.noodles)) {
      const initial = draft.noodle && isNoodleAvailableForItem(item, draft.noodle)
        ? [draft.noodle]
        : [getDefaultNoodleForItem(item)].filter(Boolean);
      draft.noodles = normalizeSelectedNoodles(initial, null, limit);
    } else {
      draft.noodles = normalizeSelectedNoodles(
        draft.noodles.filter(id => isNoodleAvailableForItem(item, id)),
        null,
        limit
      );
      if (!allowMultiNoodle && draft.noodles.length === 0) {
        const def = getDefaultNoodleForItem(item);
        if (def) draft.noodles = [def];
      }
    }
    draft.noodle = draft.noodles[0] || null;
  } else {
    draft.noodles = [];
    draft.noodle = null;
  }
  if (showSize && (!draft.size || !isSizeAvailableForItem(item, draft.size))) {
    draft.size = getDefaultSizeForItem(item);
  }
  if (showMeat && (!draft.meat || !meatMap[draft.meat])) {
    draft.meat = "pork";
  }
  const allowTakeaway = supportsTakeaway(item) && (!showSize || getAvailableSizesForServing(item, true).length > 0);
  if (!allowTakeaway && draft.takeaway) draft.takeaway = false;
  if (showSize && (!draft.size || !isSizeAvailableForServing(item, draft.size, Boolean(draft.takeaway)))) {
    draft.size = getDefaultSizeForServing(item, Boolean(draft.takeaway));
  }
  const allNoodlesSoldOut = showNoodle && getAvailableNoodlesForItem(item).length === 0;
  const allSizesSoldOut = showSize && getAvailableSizesForServing(item, Boolean(draft.takeaway)).length === 0;
  const selectedNoodles = showNoodle ? draft.noodles : [];
  const noNoodleSelected = showNoodle && !allNoodlesSoldOut && selectedNoodles.length === 0;
  const canConfirm = !allNoodlesSoldOut && !allSizesSoldOut && !noNoodleSelected;
  const defaultAvailSize = showSize ? getDefaultSizeForServing(item, Boolean(draft.takeaway)) : null;
  const activeSizeId = showSize && draft.size ? draft.size : null;
  const dineInPrice = lineUnitPrice(item, activeSizeId, false);
  const takeawaySizeForBtn = showSize && activeSizeId && !isSizeAllowedForTakeaway(item, activeSizeId)
    ? getDefaultSizeForServing(item, true)
    : activeSizeId;
  const takeawayPrice = lineUnitPrice(item, takeawaySizeForBtn, true);
  const hasDiffTakeawayPrice = allowTakeaway && takeawayPrice !== dineInPrice;
  const startPrice = defaultAvailSize ? lineUnitPrice(item, defaultAvailSize, Boolean(draft.takeaway)) : lineUnitPrice(item, null, Boolean(draft.takeaway));
  const unitPrice = lineUnitPrice(item, activeSizeId, Boolean(draft.takeaway));
  const totalPrice = roundMoney(unitPrice * draft.qty);

  modal(escapeHtml(itemName(item)), `
    <div class="dialog-body item-modal-body">
      <div class="item-modal-hero">
        ${photo(item, "item-modal-photo")}
        <div class="item-modal-meta">
          <p>${escapeHtml(itemDesc(item))}</p>
          <strong>${t("startingFrom", { price: money(startPrice) })}</strong>
        </div>
      </div>

      <div class="opt-section">
        <div class="opt-section-head"><strong>${t("servingTypeTitle")}</strong>${allowTakeaway ? `<span class="opt-req">${t("pickOneReq")}</span>` : ""}</div>
        ${allowTakeaway ? `<div class="serve-toggle" role="group" aria-label="${escapeHtml(t("servingTypeTitle"))}">
          <button type="button" class="serve-toggle-btn ${!draft.takeaway ? "is-active is-dinein" : ""}" data-action="draft-serve" data-value="false" aria-pressed="${!draft.takeaway}">
            <span class="serve-btn-main">${icon("logo")} ${t("dineIn")}</span>
            ${hasDiffTakeawayPrice ? `<span class="serve-btn-price">${money(dineInPrice)}</span>` : ""}
          </button>
          <button type="button" class="serve-toggle-btn ${draft.takeaway ? "is-active is-takeaway" : ""}" data-action="draft-serve" data-value="true" aria-pressed="${draft.takeaway}">
            <span class="serve-btn-main">${icon("bag")} ${t("takeaway")}</span>
            ${hasDiffTakeawayPrice ? `<span class="serve-btn-price">${money(takeawayPrice)}</span>` : ""}
          </button>
        </div>` : `<div class="dinein-only-banner" role="status">${icon("logo")}<span>${t("dineInOnlyBadge")}</span></div>`}
      </div>

      ${showNoodle ? `<div class="opt-section">
        <div class="opt-section-head">
          <strong>${t("chooseNoodleTitle")}</strong>
          <span class="opt-req${noNoodleSelected ? " is-warn" : ""}">${allowMultiNoodle ? t("pickUpToTwoNoodlesReq", { count: selectedNoodles.length, max: MAX_NOODLE_CHOICES }) : t("pickOneReq")}</span>
        </div>
        <div class="option-chips" role="${allowMultiNoodle ? "group" : "radiogroup"}" aria-label="${escapeHtml(t("chooseNoodleTitle"))}">
          ${getItemNoodleOptions(item).map(opt => {
            const avail = isNoodleAvailableForItem(item, opt.id);
            const selected = avail && selectedNoodles.includes(opt.id);
            const labelText = escapeHtml(resolveNoodleLabel(item, opt));
            const checkMark = selected && allowMultiNoodle ? `<span class="opt-chip-check" aria-hidden="true">${icon("check")}</span>` : "";
            return avail
              ? `<button type="button" class="opt-chip opt-noodle ${selected ? "is-selected" : ""}" data-action="draft-noodle" data-value="${escapeHtml(opt.id)}" ${allowMultiNoodle ? `aria-pressed="${selected}"` : `role="radio" aria-checked="${selected}"`}>${checkMark}<span>${labelText}</span></button>`
              : `<button type="button" class="opt-chip opt-noodle is-unavailable" disabled aria-disabled="true" ${allowMultiNoodle ? 'aria-pressed="false"' : 'role="radio" aria-checked="false"'}><span>${labelText}</span><em class="opt-soldout-tag">${t("noodleSoldOutBadge")}</em></button>`;
          }).join("")}
        </div>
        ${allNoodlesSoldOut ? `<div class="opt-soldout-alert" role="alert">${icon("alert")}<span>${t("allNoodlesSoldOutWarn")}</span></div>` : ""}
        ${noNoodleSelected ? `<small class="opt-noodle-hint" role="status">${t("selectAtLeastOneNoodleHint")}</small>` : ""}
      </div>` : ""}

      ${showMeat ? `<div class="opt-section">
        <div class="opt-section-head"><strong>${t("chooseMeatTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
        <div class="option-chips" role="radiogroup" aria-label="${escapeHtml(t("chooseMeatTitle"))}">
          ${meatOptions.map(opt => `<button type="button" class="opt-chip opt-meat ${opt.id === "beef" ? "is-beef" : "is-pork"} ${draft.meat === opt.id ? "is-selected" : ""}" data-action="draft-meat" data-value="${opt.id}" role="radio" aria-checked="${draft.meat === opt.id}">${tMeat(opt.id)}</button>`).join("")}
        </div>
      </div>` : ""}

      ${showSize ? `<div class="opt-section">
        <div class="opt-section-head"><strong>${t("chooseSizeTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
        <div class="size-grid" role="radiogroup" aria-label="${escapeHtml(t("chooseSizeAria"))}">
          ${getItemSizeOptions(item).map(opt => {
            const baseAvail = isSizeAvailableForItem(item, opt.id);
            const twBlocked = baseAvail && Boolean(draft.takeaway) && !isSizeAllowedForTakeaway(item, opt.id);
            const avail = baseAvail && !twBlocked;
            const selected = avail && draft.size === opt.id;
            const sPrice = lineUnitPrice(item, opt.id, Boolean(draft.takeaway));
            const labelText = escapeHtml(resolveSizeLabel(item, opt));
            return avail
              ? `<button type="button" class="size-card ${selected ? "is-selected" : ""}" data-action="draft-size" data-value="${escapeHtml(opt.id)}" role="radio" aria-checked="${selected}">
                  <strong>${labelText}</strong>
                  <span>${money(sPrice)}</span>
                </button>`
              : `<button type="button" class="size-card is-unavailable" disabled aria-disabled="true" role="radio" aria-checked="false">
                  <strong>${labelText}</strong>
                  <em class="opt-soldout-tag">${twBlocked ? t("dineInOnlyShort") : t("noodleSoldOutBadge")}</em>
                </button>`;
          }).join("")}
        </div>
        ${allSizesSoldOut ? `<div class="opt-soldout-alert" role="alert">${icon("alert")}<span>${t("allSizesSoldOutWarn")}</span></div>` : ""}
      </div>` : ""}

      <label class="field cart-note">${t("noteFieldLabel")} <span>${t("optionalLabel")}</span><textarea rows="2" maxlength="120" id="draft-note" placeholder="${escapeHtml(t("notePlaceholder"))}">${escapeHtml(draft.note)}</textarea></label>
    </div>
    <div class="dialog-footer item-modal-footer">
      <div class="stepper">
        <button type="button" data-action="draft-minus" aria-label="${escapeHtml(t("decreaseQtyAria"))}" ${draft.qty <= 1 ? "disabled" : ""}>${icon("minus")}</button>
        <strong>${draft.qty}</strong>
        <button type="button" data-action="draft-plus" aria-label="${escapeHtml(t("increaseQtyAria"))}">${icon("plus")}</button>
      </div>
      <button type="button" class="button primary item-add-btn" data-action="draft-confirm" ${canConfirm ? "" : "disabled"}>
        <span>${draft.lineId ? t("updateCartBtn") : t("addToCartBtn")}</span>
        <strong>${money(totalPrice)}</strong>
      </button>
    </div>`);
}

function staffCartModal(state) {
  const chosen = getStaffCart(state);
  modal(
    t("cartModalTitle", { table: ui.staffOrderTable }),
    chosen.length
      ? `<div class="dialog-body"><div class="cart-list">${chosen.map(line => renderCartEntry(line, { qtyPrefix: "staff-line", editAction: "staff-edit-line" })).join("")}</div></div>
         <div class="dialog-footer">
           <div class="total"><span>${t("totalLabel")}</span><strong>${money(total(chosen))}</strong></div>
           <button class="button primary full" data-action="staff-submit-order">${icon("check")} ${t("submitTableOrderBtn", { table: ui.staffOrderTable })}</button>
         </div>`
      : `<p class="empty">${t("emptyCart")}</p>`
  );
}

function cartModal(state) {
  const chosen = getCart(state);
  modal(
    t("cartModalTitle", { table: customerTable }),
    chosen.length
      ? `<div class="dialog-body"><div class="cart-list">${chosen.map(line => renderCartEntry(line, { qtyPrefix: "line", editAction: "edit-cart-line" })).join("")}</div></div>
         <div class="dialog-footer">
           <div class="total"><span>${t("totalLabel")}</span><strong>${money(total(chosen))}</strong></div>
           <button class="button primary full" data-action="submit-order">${icon("check")} ${t("submitTableOrderBtn", { table: customerTable })}</button>
         </div>`
      : `<p class="empty">${t("emptyCart")}</p>`
  );
}

function orderConfirmation(id, amount, createdAt) {
  modal(t("orderSentTitle"), `<div class="order-confirmation">
    <span class="confirmation-mark">${icon("check")}</span>
    <p>${t("tableName", { table: customerTable })} <span aria-hidden="true">·</span> ${t("orderLabel", { no: `<strong>${orderNo(id)}</strong>` })}</p>
    <p class="confirm-meta">${t("orderSentMeta", { amount: money(amount), time: time(createdAt) })}</p>
    <div class="confirmation-actions">
      <button class="button secondary" data-action="order-more">${t("orderMoreBtn")}</button>
      <button class="button primary" data-action="my-orders">${icon("receipt")} ${t("trackStatusBtn")}</button>
    </div>
  </div>`, true);

  const heading = dialog.querySelector("#dialog-title");
  heading.tabIndex = -1;
  heading.focus();
}

function myOrders(state) {
  const orders = tableOrders(state, customerTable);
  const grandTotal = roundMoney(orders.reduce((sum, order) => sum + total(order.items), 0));

  modal(
    t("myOrdersTitle", { table: customerTable }),
    orders.length
      ? `<div class="dialog-body customer-order-list">${orders.map(order => `
          <div class="ticket">
            <div class="ticket-head">
              <div><strong>${t("orderLabel", { no: orderNo(order.id) })}</strong><small>${time(order.createdAt)}</small></div>
              ${statusBadge(order.status)}
            </div>
            ${orderItems(order.items)}
            <div class="ticket-subtotal"><span>${t("orderSubtotal")}</span><strong>${money(total(order.items))}</strong></div>
          </div>`).join("")}</div>
        <div class="dialog-footer">
          <div class="total"><span>${t("grandTotalOrders", { count: orders.length })}</span><strong>${money(grandTotal)}</strong></div>
        </div>`
      : `<div class="customer-order-list"><p class="empty">${t("noOpenOrders")}</p></div>`
  );
}

function renderStaffCloudSyncBanner(tab) {
  if (typeof readBackendConfig !== "function" || typeof isBackendConfigured !== "function") return "";
  const bCfg = readBackendConfig();
  if (bCfg.provider !== "supabase" || !isBackendConfigured(bCfg)) return "";
  const status = typeof DataStore?.getSyncStatus === "function" ? DataStore.getSyncStatus() : {};
  const authEmail = String(status.authEmail || "").trim();
  const meta = typeof getStaffCloudConfigMeta === "function" ? getStaffCloudConfigMeta() : {};

  if (!authEmail) {
    return `<div class="settings-alert is-info has-action">
      <div class="settings-alert-body">${icon("cloud")}<span>${t("staffCloudConfigSignedOutBanner")}</span></div>
      <button type="button" class="button secondary" data-action="settings-tab" data-value="cloud">${icon("lock")} ${t("staffCloudConfigOpenCloudBtn")}</button>
    </div>`;
  }
  if (meta.status === "missing_table") {
    return `<div class="settings-alert is-warn has-action">
      <div class="settings-alert-body">${icon("alert")}<span>${t("staffCloudConfigMissingTableBanner")}</span></div>
      <button type="button" class="button secondary" data-action="settings-tab" data-value="cloud">${icon("copy")} ${t("staffCloudConfigOpenCloudBtn")}</button>
    </div>`;
  }
  return `<div class="settings-alert is-ok has-action">
    <div class="settings-alert-body">${icon("check")}<span>${t("staffCloudConfigSignedInBanner", { email: escapeHtml(authEmail) })}</span></div>
    <button type="button" class="button secondary" data-action="pull-staff-cloud-config" data-value="${escapeHtml(tab)}">${icon("sync")} ${t("staffCloudConfigPullBtn")}</button>
  </div>`;
}

function systemSettingsModal(state, tab = ui.settingsTab) {
  const validTabs = ["general", "security", "voice", "sheets", "cloud", "upload", "data"];
  const activeTab = validTabs.includes(tab) ? tab : "general";
  ui.settingsTab = activeTab;

  const tabs = [
    ["general", t("settingsTabGeneral")],
    ["security", t("settingsTabSecurity")],
    ["voice", t("settingsTabVoice")],
    ["sheets", t("settingsTabSheets")],
    ["cloud", t("settingsTabCloud")],
    ["upload", t("settingsTabUpload")],
    ["data", t("settingsTabData")]
  ];

  let pane = "";

  if (activeTab === "general") {
    const currentTables = state.settings?.tableCount ?? DEFAULT_TABLE_COUNT;
    pane = `<form id="settings-general-form" class="form settings-pane">
      <label class="field">${t("settingsTableCountLabel")}
        <input type="number" name="tableCount" min="${MIN_TABLE_COUNT}" max="${MAX_TABLE_COUNT}" step="1" required value="${currentTables}">
        <small class="field-help">${t("settingsTableCountHelp", { min: MIN_TABLE_COUNT, max: MAX_TABLE_COUNT })}</small>
      </label>
      <div class="settings-inline-card">
        <div>
          <strong>${t("selectLanguage")}</strong>
        </div>
        ${langSwitcher("settings-lang")}
      </div>
      <div class="modal-actions">
        <button type="button" class="button secondary" data-action="close">${t("close")}</button>
        <button type="submit" class="button primary">${icon("check")} ${t("saveSettingsBtn")}</button>
      </div>
    </form>`;
  } else if (activeTab === "security") {
    const isDefault = isUsingDefaultPin();
    const isRemembered = typeof isStaffPinRemembered === "function" && isStaffPinRemembered();
    const bCfg = typeof readBackendConfig === "function" ? readBackendConfig() : { provider: "local" };
    const isSupabase = bCfg.provider === "supabase" && typeof isBackendConfigured === "function" && isBackendConfigured(bCfg);
    const authEmail = String((typeof DataStore?.getSyncStatus === "function" ? DataStore.getSyncStatus().authEmail : "") || "").trim();
    const pinCloudBanner = isSupabase
      ? (authEmail
          ? `<div class="settings-alert is-ok">${icon("cloud")}<span>${t("pinCloudSignedInBanner", { email: escapeHtml(authEmail) })}</span></div>`
          : `<div class="settings-alert is-info has-action"><div class="settings-alert-body">${icon("cloud")}<span>${t("pinCloudSignedOutBanner")}</span></div><button type="button" class="button secondary" data-action="settings-tab" data-value="cloud">${icon("lock")} ${t("staffCloudConfigOpenCloudBtn")}</button></div>`)
      : "";
    pane = `<form id="settings-pin-form" class="form settings-pane" novalidate>
      ${isDefault ? `<div class="settings-alert is-warn">${icon("alert")}<span>${t("settingsDefaultPinWarn")}</span></div>` : ""}
      ${pinCloudBanner}
      <label class="field">${t("settingsCurrentPinLabel")}
        <input type="password" name="currentPin" inputmode="numeric" pattern="\\d{4,8}" minlength="4" maxlength="8" autocomplete="current-password" required placeholder="••••">
      </label>
      <div class="form-grid">
        <label class="field">${t("settingsNewPinLabel")}
          <input type="password" name="newPin" inputmode="numeric" pattern="\\d{4,8}" minlength="4" maxlength="8" autocomplete="new-password" required placeholder="4–8 digits">
        </label>
        <label class="field">${t("settingsConfirmPinLabel")}
          <input type="password" name="confirmPin" inputmode="numeric" pattern="\\d{4,8}" minlength="4" maxlength="8" autocomplete="new-password" required placeholder="••••">
        </label>
      </div>
      <div id="pin-strength-meter" class="pin-strength-meter is-empty">${typeof renderPinStrengthMarkup === "function" ? renderPinStrengthMarkup("") : ""}</div>
      <div class="settings-divider"></div>
      <div class="settings-inline-card">
        <div>
          <strong>${t("settingsRememberPinTitle")}</strong>
          <small>${t("settingsRememberPinDesc")}</small>
        </div>
        <button type="button" class="button secondary pin-remember-btn${isRemembered ? " is-active" : ""}" data-action="toggle-remember-pin" aria-pressed="${isRemembered ? "true" : "false"}">${icon(isRemembered ? "check" : "lock")} ${t(isRemembered ? "rememberPinActiveBtn" : "rememberPinBtn")}</button>
      </div>
      <div class="modal-actions modal-actions-split">
        <button type="button" class="button danger-ghost" data-action="lock-staff">${icon("lock")} ${t("lockNowBtn")}</button>
        <button type="submit" class="button primary">${icon("check")} ${t("updatePinBtn")}</button>
      </div>
    </form>`;
  } else if (activeTab === "voice") {
    const cfg = readVoiceConfig();
    const supported = isVoiceSupported();
    const engineAvailable = isVoiceEngineAvailable(cfg);
    const speechLang = resolveSpeechLang(cfg);
    const voices = supported ? getAvailableVoices(speechLang) : [];
    const hasThaiVoice = voices.some(v => /^th\b/i.test(String(v.lang || "")));
    const qInfo = describeActiveVoice(cfg);
    const qCardClass = qInfo.tier === "neural" ? "is-natural" : `is-${qInfo.tier}`;
    const qTipKey = qInfo.tier === "ai"
      ? "voiceQualityAi"
      : (qInfo.tier === "neural" || qInfo.tier === "natural")
        ? "voiceQualityNatural"
        : qInfo.tier === "basic"
          ? "voiceQualityBasic"
          : "voiceQualityMissing";
    const qualityBoxHtml = typeof renderVoiceQualityBoxContent === "function"
      ? renderVoiceQualityBoxContent(qInfo)
      : `<div><strong>${t("voiceQualityLabel")}: ${escapeHtml(qInfo.voiceName || t("voiceQualityMissing"))}</strong><small>${t(qTipKey)}</small></div>`;
    const neuralOptions = NEURAL_VOICE_OPTIONS.map(v =>
      `<option value="${escapeHtml(v.id)}" ${cfg.neuralVoice === v.id ? "selected" : ""}>${t(v.toneKey)}</option>`
    ).join("");
    const geminiOptions = GEMINI_VOICE_OPTIONS.map(v =>
      `<option value="${escapeHtml(v.id)}" ${cfg.geminiVoice === v.id ? "selected" : ""}>${t(v.toneKey)}</option>`
    ).join("");
    const voiceOptions = voices.map(v =>
      `<option value="${escapeHtml(v.voiceURI)}" ${cfg.voiceURI === v.voiceURI ? "selected" : ""}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`
    ).join("");
    pane = `<form id="settings-voice-form" class="form settings-pane">
      <p class="settings-lead">${t("voiceSettingsDesc")}</p>
      <div id="voice-quality-box" class="voice-quality-card ${qCardClass}">${qualityBoxHtml}</div>
      ${!supported ? `<div class="settings-alert is-warn">${icon("alert")}<span>${t("voiceUnsupportedWarn")}</span></div>` : ""}
      <div id="voice-no-thai-warn" class="settings-alert is-warn"${!supported || (cfg.engine === "neural" && cfg.neuralEndpoint) || (cfg.engine === "gemini" && cfg.geminiApiKey) || speechLang !== "th" || hasThaiVoice ? " hidden" : ""}>${icon("alert")}<span>${t("voiceNoThaiVoiceWarn")}</span></div>
      <label class="field">${t("voiceEngineLabel")}
        <select id="voice-engine-select" name="engine">
          <option value="neural" ${cfg.engine === "neural" ? "selected" : ""}>${t("voiceEngineNeural")}</option>
          <option value="browser" ${cfg.engine === "browser" ? "selected" : ""}>${t("voiceEngineBrowser")}</option>
          <option value="gemini" ${cfg.engine === "gemini" ? "selected" : ""}>${t("voiceEngineGemini")}</option>
        </select>
      </label>
      <div id="voice-neural-panel" class="voice-gemini-panel"${cfg.engine === "neural" ? "" : " hidden"}>
        <label class="field">${t("voiceNeuralUrlLabel")}
          <input type="url" id="voice-neural-url" name="neuralEndpoint" value="${escapeHtml(cfg.neuralEndpoint ?? NEURAL_TTS_DEFAULT_ENDPOINT)}" placeholder="http://127.0.0.1:5050/tts">
          <small class="field-help">${t("voiceNeuralUrlHelp")}</small>
        </label>
        <div class="form-grid">
          <label class="field">${t("voiceNeuralVoiceLabel")}
            <select id="voice-neural-voice" name="neuralVoice">
              ${neuralOptions}
            </select>
          </label>
          <div class="field">
            <span class="field-help" aria-hidden="true">&nbsp;</span>
            <button type="button" class="button secondary" data-action="test-neural-server">${icon("sync")} ${t("voiceNeuralTestBtn")}</button>
          </div>
        </div>
      </div>
      <div id="voice-gemini-panel" class="voice-gemini-panel"${cfg.engine === "gemini" ? "" : " hidden"}>
        <label class="field">${t("voiceGeminiKeyLabel")}
          <input type="password" id="voice-gemini-key" name="geminiApiKey" autocomplete="off" value="${escapeHtml(cfg.geminiApiKey || "")}" placeholder="${escapeHtml(t("voiceGeminiKeyPlaceholder"))}">
          <small class="field-help">${t("voiceGeminiKeyHelp")}</small>
        </label>
        <div class="form-grid">
          <label class="field">${t("voiceGeminiVoiceLabel")}
            <select id="voice-gemini-voice" name="geminiVoice">
              ${geminiOptions}
            </select>
          </label>
          <label class="field">${t("voiceGeminiModelLabel")}
            <select id="voice-gemini-model" name="geminiModel">
              <option value="gemini-3.8-flash-lite-tts" ${cfg.geminiModel !== "gemini-3.8-flash-tts" ? "selected" : ""}>${t("voiceGeminiModelLite")}</option>
              <option value="gemini-3.8-flash-tts" ${cfg.geminiModel === "gemini-3.8-flash-tts" ? "selected" : ""}>${t("voiceGeminiModelFlash")}</option>
            </select>
          </label>
        </div>
      </div>
      <div class="voice-check-group">
        <label class="toggle-field"><span>${t("voiceEnableLabel")}</span><input type="checkbox" name="enabled" ${cfg.enabled ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
        <label class="toggle-field"><span>${t("voiceChimeLabel")}</span><input type="checkbox" name="chime" ${cfg.chime ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
        <strong>${t("voiceTriggersTitle")}</strong>
        <label class="toggle-field"><span>${t("voiceAutoNewOrderLabel")}</span><input type="checkbox" name="autoNewOrder" ${cfg.autoNewOrder ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
        <label class="toggle-field"><span>${t("voiceAutoStaffOrderLabel")}</span><input type="checkbox" name="autoStaffOrder" ${cfg.autoStaffOrder ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
        <label class="toggle-field"><span>${t("voiceAutoPaymentLabel")}</span><input type="checkbox" name="autoPayment" ${cfg.autoPayment ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
      </div>
      <div class="form-grid">
        <label class="field">${t("voiceDetailLabel")}
          <select name="detailLevel">
            <option value="detailed" ${cfg.detailLevel === "detailed" ? "selected" : ""}>${t("voiceDetailDetailed")}</option>
            <option value="summary" ${cfg.detailLevel === "summary" ? "selected" : ""}>${t("voiceDetailSummary")}</option>
          </select>
        </label>
        <label class="field">${t("voiceLangModeLabel")}
          <select name="langMode">
            <option value="th" ${cfg.langMode === "th" ? "selected" : ""}>${t("voiceLangTh")}</option>
            <option value="ui" ${cfg.langMode === "ui" ? "selected" : ""}>${t("voiceLangUi")}</option>
          </select>
        </label>
      </div>
      <div class="form-grid">
        <label class="field">${t("voiceSelectLabel")}
          <select id="voice-select" name="voiceURI">
            <option value="">${t("voiceAutoOption")}</option>
            ${voiceOptions}
          </select>
        </label>
        <label class="field">${t("voiceRepeatLabel")}
          <select name="repeat">
            <option value="1" ${Number(cfg.repeat) === 1 ? "selected" : ""}>${t("voiceRepeatOnce")}</option>
            <option value="2" ${Number(cfg.repeat) === 2 ? "selected" : ""}>${t("voiceRepeatTwice")}</option>
          </select>
        </label>
      </div>
      <div class="voice-range-row">
        <div class="voice-range-head">
          <label for="voice-rate-input">${t("voiceRateLabel")}</label>
          <span id="voice-rate-value" class="voice-range-value">${Number(cfg.rate).toFixed(2)}x</span>
        </div>
        <input type="range" id="voice-rate-input" name="rate" min="0.7" max="1.4" step="0.05" value="${Number(cfg.rate)}">
      </div>
      <div class="voice-range-row">
        <div class="voice-range-head">
          <label for="voice-pitch-input">${t("voicePitchLabel")}</label>
          <span id="voice-pitch-value" class="voice-range-value">${Number(cfg.pitch).toFixed(2)}x</span>
        </div>
        <input type="range" id="voice-pitch-input" name="pitch" min="0.8" max="1.2" step="0.02" value="${Number(cfg.pitch)}">
      </div>
      <div class="voice-range-row">
        <div class="voice-range-head">
          <label for="voice-volume-input">${t("voiceVolumeLabel")}</label>
          <span id="voice-volume-value" class="voice-range-value">${Math.round(cfg.volume * 100)}%</span>
        </div>
        <input type="range" id="voice-volume-input" name="volume" min="0.2" max="1" step="0.05" value="${Number(cfg.volume)}">
      </div>
      <div class="modal-actions modal-actions-split">
        <button type="button" class="button secondary" data-action="test-voice" ${!engineAvailable ? "disabled" : ""}>${icon("volume")} ${t("voiceTestBtn")}</button>
        <div class="modal-actions">
          <button type="button" class="button secondary" data-action="close">${t("close")}</button>
          <button type="submit" class="button primary">${icon("check")} ${t("saveSettingsBtn")}</button>
        </div>
      </div>
    </form>`;
  } else if (activeTab === "sheets") {
    const cfg = readSheetConfig();
    const pendingCount = getSheetQueueCount();
    const closedCount = state.orders.filter(o => o.status === "paid" || o.status === "void").length;
    const staffCloudBanner = renderStaffCloudSyncBanner("sheets");
    pane = `<form id="settings-sheets-form" class="form settings-pane">
      <p class="settings-lead">${t("sheetsDesc")}</p>
      ${staffCloudBanner}
      <label class="field">${t("sheetsUrlLabel")}
        <input type="url" name="webAppUrl" value="${escapeHtml(cfg.webAppUrl)}" placeholder="https://script.google.com/macros/s/.../exec">
      </label>
      <label class="field">${t("sheetsTokenLabel")}
        <input type="password" name="secretToken" value="${escapeHtml(cfg.secretToken)}" placeholder="${escapeHtml(t("sheetsTokenPlaceholder"))}" autocomplete="off">
      </label>
      <label class="toggle-field"><span>${t("sheetsAutoSyncLabel")}</span><input type="checkbox" name="autoSync" ${cfg.autoSync ? "checked" : ""}><span class="toggle-track" aria-hidden="true"></span></label>
      <div class="settings-status-card">
        <div>
          <strong>${t("sheetsQueueStatusTitle")}</strong>
          <small id="sheets-status-text">${ui.sheetSyncing
            ? t("sheetsSyncingBadge")
            : pendingCount > 0
              ? t("sheetsQueuePendingDesc", { count: pendingCount })
              : ui.sheetLastSyncedAt
                ? t("sheetsLastSyncedDesc", { dt: dateTime(ui.sheetLastSyncedAt) })
                : t("sheetsQueueEmptyDesc")}</small>
          ${ui.sheetLastError ? `<small class="status-err-text">${escapeHtml(ui.sheetLastError)}</small>` : ""}
        </div>
        <div class="settings-btn-row">
          <button type="button" class="button secondary" data-action="test-sheets">${t("sheetsTestBtn")}</button>
          <button type="button" class="button secondary" data-action="flush-sheets" ${pendingCount ? "" : "disabled"}>${icon("sync")} ${t("sheetsFlushBtn")}</button>
        </div>
      </div>
      <div class="settings-inline-card">
        <div>
          <strong>${t("sheetsBatchTitle")}</strong>
          <small>${t("sheetsBatchDesc", { count: closedCount })}</small>
        </div>
        <button type="button" class="button secondary" data-action="sync-all-sheets" ${closedCount ? "" : "disabled"}>${t("sheetsBatchBtn")}</button>
      </div>
      <div class="settings-inline-card">
        <div>
          <strong>${t("sheetsScriptTitle")}</strong>
          <small>${t("sheetsScriptDesc")}</small>
        </div>
        <button type="button" class="button secondary" data-action="copy-apps-script">${icon("copy")} ${t("sheetsCopyScriptBtn")}</button>
      </div>
      <div class="modal-actions">
        <button type="button" class="button secondary" data-action="close">${t("close")}</button>
        <button type="submit" class="button primary">${icon("check")} ${t("saveSettingsBtn")}</button>
      </div>
    </form>`;
  } else if (activeTab === "cloud") {
    const cfg = typeof readBackendConfig === "function"
      ? readBackendConfig()
      : { provider: "local", supabaseUrl: "", supabaseAnonKey: "", storeId: "default", restBaseUrl: "", restPollMs: 5000 };
    const syncStatus = typeof DataStore?.getSyncStatus === "function"
      ? DataStore.getSyncStatus()
      : { provider: cfg.provider || "local", state: "local", pendingCount: 0, lastSyncedAt: null, lastError: "", authEmail: "" };
    const pendingCount = Number(syncStatus.pendingCount) || 0;
    const authEmail = String(syncStatus.authEmail || "").trim();
    const isIdleRemote = cfg.provider !== "local" && syncStatus.state === "idle";
    const stateLabelKey = {
      realtime: "backendSyncRealtime",
      polling: "backendSyncPolling",
      syncing: "backendSyncSyncing",
      connecting: "backendSyncConnecting",
      offline: "backendSyncOffline",
      error: "backendSyncError"
    }[syncStatus.state] || (isIdleRemote ? (cfg.provider === "rest" ? "backendSyncPolling" : "backendSyncRealtime") : "backendStatusLocal");
    const statusToneClass = syncStatus.state === "realtime" || syncStatus.state === "polling" || isIdleRemote
      ? "is-ok"
      : syncStatus.state === "error"
        ? "is-error"
        : syncStatus.state === "offline" || syncStatus.state === "syncing" || syncStatus.state === "connecting"
          ? "is-warn"
          : "";
    const statusDetailText = pendingCount > 0
      ? t("cloudQueuePendingDesc", { count: pendingCount })
      : syncStatus.lastSyncedAt
        ? t("cloudLastSyncedDesc", { dt: dateTime(syncStatus.lastSyncedAt) })
        : cfg.provider === "local"
          ? t("cloudLocalModeDesc")
          : t("cloudReadyIdleDesc");
    pane = `<form id="settings-cloud-form" class="form settings-pane">
      <p class="settings-lead">${t("cloudSettingsDesc")}</p>
      <div class="settings-status-card backend-status-card">
        <div>
          <div class="backend-status-head">
            <strong>${t("cloudStatusTitle")}</strong>
            <span id="backend-status-badge" class="backend-state-badge ${statusToneClass}">${t(stateLabelKey)}</span>
          </div>
          <small id="backend-status-text">${statusDetailText}</small>
          ${syncStatus.lastError ? `<small class="status-err-text">${escapeHtml(syncStatus.lastError)}</small>` : ""}
        </div>
        ${pendingCount > 0 ? `<div class="settings-btn-row">
          <button type="button" class="button secondary" data-action="flush-backend-queue">${icon("sync")} ${t("cloudFlushQueueBtn", { count: pendingCount })}</button>
        </div>` : ""}
      </div>
      <label class="field">${t("cloudProviderLabel")}
        <select id="backend-provider-select" name="provider">
          <option value="local" ${cfg.provider === "local" ? "selected" : ""}>${t("cloudProviderLocal")}</option>
          <option value="supabase" ${cfg.provider === "supabase" ? "selected" : ""}>${t("cloudProviderSupabase")}</option>
          <option value="rest" ${cfg.provider === "rest" ? "selected" : ""}>${t("cloudProviderRest")}</option>
        </select>
      </label>
      <div id="backend-supabase-panel" class="cloud-provider-panel"${cfg.provider === "supabase" ? "" : " hidden"}>
        <label class="field">${t("cloudSupabaseUrlLabel")}
          <input type="url" id="backend-supabase-url" name="supabaseUrl" value="${escapeHtml(cfg.supabaseUrl || "")}" placeholder="https://xxxxxxxxxxxx.supabase.co" autocomplete="off">
        </label>
        <label class="field">${t("cloudSupabaseAnonLabel")}
          <input type="text" id="backend-supabase-key" name="supabaseAnonKey" value="${escapeHtml(cfg.supabaseAnonKey || "")}" placeholder="eyJhbGciOi... / sb_publishable_..." autocomplete="off">
          <small class="field-help">${t("cloudSupabaseAnonHelp")}</small>
        </label>
        <label class="field">${t("cloudStoreIdLabel")}
          <input type="text" id="backend-store-id" name="storeId" maxlength="64" value="${escapeHtml(cfg.storeId || "default")}" placeholder="default">
          <small class="field-help">${t("cloudStoreIdHelp")}</small>
        </label>
        <div class="backend-auth-box">
          <div class="backend-auth-head">
            <strong>${t("cloudAuthTitle")}</strong>
            <small>${t("cloudAuthDesc")}</small>
          </div>
          ${authEmail ? `<div class="backend-auth-signed">
            <span class="backend-auth-user">${icon("check")}<span>${t("cloudAuthSignedInAs")} <strong>${escapeHtml(authEmail)}</strong></span></span>
            <button type="button" class="button secondary" data-action="backend-sign-out">${icon("lock")} ${t("cloudSignOutBtn")}</button>
          </div>` : `<div class="form-grid">
            <label class="field">${t("cloudAuthEmailLabel")}
              <input type="email" id="backend-auth-email" autocomplete="username" placeholder="counter@yourshop.local">
            </label>
            <label class="field">${t("cloudAuthPasswordLabel")}
              <input type="password" id="backend-auth-password" autocomplete="current-password" placeholder="••••••••">
            </label>
          </div>
          <div class="settings-btn-row">
            <button type="button" class="button secondary" data-action="backend-sign-in">${icon("lock")} ${t("cloudSignInBtn")}</button>
          </div>`}
        </div>
      </div>
      <div id="backend-rest-panel" class="cloud-provider-panel"${cfg.provider === "rest" ? "" : " hidden"}>
        <label class="field">${t("cloudRestUrlLabel")}
          <input type="url" id="backend-rest-url" name="restBaseUrl" value="${escapeHtml(cfg.restBaseUrl || "")}" placeholder="https://api.example.com/pos" autocomplete="off">
          <small class="field-help">${t("cloudRestUrlHelp")}</small>
        </label>
        <label class="field">${t("cloudRestPollLabel")}
          <input type="number" id="backend-rest-poll" name="restPollMs" min="2000" max="60000" step="500" value="${Number(cfg.restPollMs) || 5000}">
          <small class="field-help">${t("cloudRestPollHelp")}</small>
        </label>
      </div>
      <div class="settings-inline-card">
        <div>
          <strong>${t("cloudTestTitle")}</strong>
          <small>${t("cloudTestDesc")}</small>
        </div>
        <button type="button" class="button secondary" data-action="test-backend">${icon("sync")} ${t("cloudTestBtn")}</button>
      </div>
      <div class="settings-inline-card">
        <div>
          <strong>${t("cloudSchemaTitle")}</strong>
          <small>${t("cloudSchemaDesc")}</small>
        </div>
        <button type="button" class="button secondary" data-action="copy-supabase-sql">${icon("copy")} ${t("cloudCopySchemaBtn")}</button>
      </div>
      <div class="settings-inline-card">
        <div>
          <strong>${t("cloudSeedTitle")}</strong>
          <small>${t("cloudSeedDesc", { count: state.menu.length })}</small>
        </div>
        <button type="button" class="button secondary" data-action="seed-backend">${icon("upload")} ${t("cloudSeedBtn")}</button>
      </div>
      <div class="modal-actions">
        <button type="button" class="button secondary" data-action="close">${t("close")}</button>
        <button type="submit" class="button primary">${icon("check")} ${t("saveSettingsBtn")}</button>
      </div>
    </form>`;
  } else if (activeTab === "upload") {
    const cfg = readCloudinaryConfig();
    const staffCloudBanner = renderStaffCloudSyncBanner("upload");
    pane = `<form id="settings-upload-form" class="form settings-pane">
      <p class="settings-lead">${t("uploadSettingsDesc")}</p>
      ${staffCloudBanner}
      <div class="form-grid">
        <label class="field">${t("uploadCloudNameLabel")}
          <input type="text" name="cloudName" value="${escapeHtml(cfg.cloudName)}" placeholder="e.g. demo-cloud">
        </label>
        <label class="field">${t("uploadPresetLabel")}
          <input type="text" name="uploadPreset" value="${escapeHtml(cfg.uploadPreset)}" placeholder="e.g. menu_unsigned">
        </label>
      </div>
      <label class="field">${t("uploadFolderLabel")}
        <input type="text" name="folder" value="${escapeHtml(cfg.folder)}" placeholder="menu-items">
      </label>
      <div class="settings-divider"></div>
      <label class="field">${t("uploadSignedEndpointLabel")}
        <input type="url" name="signedEndpoint" value="${escapeHtml(cfg.signedEndpoint)}" placeholder="https://api.example.com/upload">
        <small class="field-help">${t("uploadSignedEndpointHelp")}</small>
      </label>
      <div class="modal-actions">
        <button type="button" class="button secondary" data-action="close">${t("close")}</button>
        <button type="submit" class="button primary">${icon("check")} ${t("saveSettingsBtn")}</button>
      </div>
    </form>`;
  } else {
    const usage = getStorageUsageInfo();
    const archived = state.archivedSummary || defaultArchivedSummary();
    const pendingSheets = getSheetQueueCount();
    const activeUnpaidCount = state.orders.filter(o => o.status === "new" || o.status === "cooking" || o.status === "served").length;
    pane = `<div class="form settings-pane">
      <div class="storage-card">
        <div class="storage-card-head">
          <strong>${t("storageUsageTitle")}</strong>
          <span>${usage.usedKb} KB / ${usage.limitKb} KB (${usage.percent}%)</span>
        </div>
        <div class="storage-meter" aria-hidden="true"><span class="${usage.isWarning ? "is-warn" : ""}" style="width:${Math.max(2, usage.percent)}%"></span></div>
        <small>${t("storageSummaryMeta", { orders: state.orders.length, archived: archived.orderCount + archived.voidOrderCount })}</small>
      </div>

      ${pendingSheets > 0 ? `<div class="settings-alert is-warn">${icon("alert")}<span>${t("archivePendingSheetsWarn", { count: pendingSheets })}</span></div>` : ""}

      <div class="site-config-card">
        <div class="site-config-head">
          <div class="site-config-head-row">
            <strong>${t("siteConfigCardTitle")}</strong>
            ${typeof hasConfiguredSiteConfig === "function" && hasConfiguredSiteConfig() ? `<span class="site-config-badge">${icon("check")} ${t("siteConfigActiveBadge")}</span>` : ""}
          </div>
          <small>${t("siteConfigCardDesc")}</small>
        </div>
        <label class="toggle-field"><span>${t("siteConfigIncludeMenuLabel")}</span><input type="checkbox" id="site-config-include-menu" checked><span class="toggle-track" aria-hidden="true"></span></label>
        <label class="toggle-field"><span>${t("siteConfigIncludeSecretsLabel")}</span><input type="checkbox" id="site-config-include-secrets"><span class="toggle-track" aria-hidden="true"></span></label>
        <div id="site-config-secrets-warn" class="settings-alert is-warn" hidden>${icon("alert")}<span>${t("siteConfigSecretsWarn")}</span></div>
        <div class="settings-btn-row">
          <button type="button" class="button primary" data-action="export-site-config">${icon("download")} ${t("downloadSiteConfigBtn")}</button>
          <button type="button" class="button secondary" data-action="copy-site-config">${icon("copy")} ${t("copySiteConfigBtn")}</button>
          <button type="button" class="button danger-ghost hold-btn" data-hold-action="reset-local-settings">${icon("sync")}<span>${t("resetLocalSettingsBtn")}</span></button>
        </div>
      </div>

      <div class="settings-inline-card">
        <div>
          <strong>${t("settingsPortableTitle")}</strong>
          <small>${t("settingsPortableDesc")}</small>
        </div>
        <div class="settings-btn-row">
          <button type="button" class="button secondary" data-action="export-settings-json">${icon("download")} ${t("exportSettingsJsonBtn")}</button>
          <button type="button" class="button secondary" data-action="trigger-import-settings">${icon("upload")} ${t("importSettingsJsonBtn")}</button>
          <input type="file" id="import-settings-file" accept="application/json,.json" hidden>
        </div>
      </div>

      <div class="settings-inline-card">
        <div>
          <strong>${t("backupTitle")}</strong>
          <small>${t("backupDesc")}</small>
        </div>
        <div class="settings-btn-row">
          <button type="button" class="button secondary" data-action="export-json">${icon("download")} JSON</button>
          <button type="button" class="button secondary" data-action="export-csv">${icon("download")} CSV</button>
          <button type="button" class="button secondary" data-action="trigger-import-json">${icon("upload")} ${t("importJsonBtn")}</button>
          <input type="file" id="import-json-file" accept="application/json,.json" hidden>
        </div>
      </div>

      <div class="settings-inline-card">
        <div>
          <strong>${t("archiveOldTitle")}</strong>
          <small>${t("archiveOldDesc")}</small>
        </div>
        <div class="settings-btn-row">
          <button type="button" class="button danger-ghost hold-btn" data-hold-action="archive-orders" data-value="30">${icon("archive")}<span>${t("holdToArchive", { days: 30 })}</span></button>
          <button type="button" class="button danger-ghost hold-btn" data-hold-action="archive-orders" data-value="90">${icon("archive")}<span>${t("holdToArchive", { days: 90 })}</span></button>
        </div>
      </div>

      <div class="settings-inline-card settings-danger-card">
        <div>
          <strong>${t("resetOrdersTitle")}</strong>
          <small>${t("resetOrdersDesc")}</small>
          ${activeUnpaidCount > 0 ? `<small class="settings-danger-note">${t("resetOrdersActiveWarn", { count: activeUnpaidCount })}</small>` : ""}
        </div>
        <div class="settings-btn-row">
          <button type="button" class="button danger-ghost hold-btn" data-hold-action="reset-sales-orders">${icon("trash")}<span>${t("resetOrdersBtn")}</span></button>
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="button secondary" data-action="close">${t("close")}</button>
      </div>
    </div>`;
  }

  modal(t("settingsModalTitle"), `
    <div class="settings-tabs" role="tablist" aria-label="${escapeHtml(t("settingsModalTitle"))}">
      ${tabs.map(([key, label]) => `<button type="button" role="tab" class="settings-tab-btn ${activeTab === key ? "is-active" : ""}" data-action="settings-tab" data-value="${key}" aria-selected="${activeTab === key}">${label}</button>`).join("")}
    </div>
    <div class="dialog-body settings-body">${pane}</div>`);
}

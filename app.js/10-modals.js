// ============================================================================
// 10. MODALS (DIALOGS)
// หน้าต่างป๊อปอัปทั้งหมด
// ============================================================================

function modal(title, content, compact = false) {
  dialog.className = compact ? "dialog-compact" : "";
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close" aria-label="${escape(t("close"))}">${icon("close")}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}

function preserveDialogScroll(fn) {
  const scrollTop = dialog.querySelector(".dialog-body")?.scrollTop || 0;
  fn();
  const body = dialog.querySelector(".dialog-body");
  if (body) body.scrollTop = scrollTop;
}

function qrModal(table = ui.viewingTable ?? ui.selected ?? tableIds[0]) {
  const link = tableLink(table);
  const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

  modal(t("orderQr"), `<div class="qr-content">
    <label class="field qr-field">${t("selectTableLabel")}
      <select id="qr-table">${tableIds.map(id => `<option value="${id}" ${id === table ? "selected" : ""}>${t("tableName", { table: id })}</option>`).join("")}</select>
    </label>
    <canvas id="qr-canvas" role="img" aria-label="${escape(t("qrCanvasAria", { table }))}"></canvas>
    <p id="qr-message">${t("qrScanMsg", { table })}</p>
    ${isLocal ? `<p class="qr-note">${t("qrLocalhostNote")}</p>` : ""}
    <div class="modal-actions">
      <a class="button secondary" href="${escape(link)}" target="_blank" rel="noopener">${icon("phone")} ${t("openCustomerPageBtn")}</a>
      <button class="button primary" data-action="copy" data-value="${table}">${icon("copy")} ${t("copyLinkBtn")}</button>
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

  const amount = orders.reduce((sum, order) => sum + total(order.items), 0);
  const cashInfo = tPayMethod("cash");
  const qrInfo = tPayMethod("qr");
  const selectedInfo = tPayMethod(ui.selectedPayMethod);

  modal(t("payModalTitle", { table }), `<div class="payment-content" id="payment-modal-body">
    <div class="payment-amount"><small>${t("amountDueLabel")}</small><strong>${money(amount)}</strong></div>
    <div class="payment-methods" role="radiogroup" aria-label="${escape(t("selectPayMethodAria"))}">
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
    <p>${t("confirmRemoveItemBody", { name: escape(itemName(item)), qty: item.qty, amount: money(item.price * item.qty), no: orderNo(order.id) })}${willRemoveOrder ? `<br><small>${t("lastItemCancelWarning")}</small>` : ""}</p>
    <div class="modal-actions">
      <button type="button" class="button secondary" data-action="close">${t("keepItemBtn")}</button>
      <button type="button" class="button danger-solid" data-action="remove-order-item" data-value="${order.id}:${itemIdx}">${icon("trash")} ${t("confirmRemoveItemBtn")}</button>
    </div>
  </div>`, true);
}

function editModal(item) {
  ui.uploadInProgress = false;
  const currentImageUrl = isValidImageUrl(item?.imageUrl) ? item.imageUrl.trim() : "";
  const selectedImg = currentImageUrl ? null : (Number.isInteger(item?.image) ? String(item.image) : "");

  const imageChoices = [
    ...Array.from({ length: 6 }, (_, index) => `
      <label class="photo-choice">
        <input type="radio" name="image" value="${index}" ${selectedImg === String(index) ? "checked" : ""}>
        <span class="food-photo photo-${index} choice-thumb" aria-label="${escape(t("samplePhotoAria", { index: index + 1 }))}"></span>
      </label>`),
    `<label class="photo-choice">
      <input type="radio" name="image" value="" ${selectedImg === "" ? "checked" : ""}>
      <span class="food-photo photo-empty choice-thumb" aria-label="${escape(t("noPhotoAria"))}">${icon("menu")}</span>
    </label>`
  ].join("");

  const currentNameVal = item ? (itemRawLangField(item, currentLang, "name") || item.name || "") : "";
  const currentDescVal = item ? (itemRawLangField(item, currentLang, "description") || item.description || "") : "";
  const otherLangFields = LANGS
    .filter(entry => entry.code !== currentLang)
    .map(entry => `<div class="i18n-lang-group">
      <label class="field">${t("fieldLangName", { lang: entry.label })}<input name="name_${entry.code}" maxlength="80" value="${escape(item ? itemRawLangField(item, entry.code, "name") : "")}"></label>
      <label class="field">${t("fieldLangDesc", { lang: entry.label })}<textarea name="desc_${entry.code}" maxlength="240" rows="2">${escape(item ? itemRawLangField(item, entry.code, "description") : "")}</textarea></label>
    </div>`)
    .join("");

  modal(item ? t("editMenuModalTitle") : t("addMenuModalTitle"), `<form id="menu-form" data-id="${item?.id || ""}" class="form">
    <label class="field">${t("fieldDishName")}<input name="name" required maxlength="80" value="${escape(currentNameVal)}" placeholder="${escape(t("fieldDishNamePlaceholder"))}"></label>
    <div class="form-grid">
      <label class="field">${t("fieldCategory")}<select name="category">${categories.map(catKey => `<option value="${escape(catKey)}" ${item?.category === catKey ? "selected" : ""}>${escape(tCategory(catKey))}</option>`).join("")}</select></label>
      <label class="field">${t("fieldPrice")}<input name="price" type="number" inputmode="decimal" min="1" max="99999" step="0.01" required value="${item?.price ?? ""}"></label>
    </div>
    <label class="field">${t("fieldDescription")}<textarea name="description" maxlength="240" rows="3" placeholder="${escape(t("fieldDescriptionPlaceholder"))}">${escape(currentDescVal)}</textarea></label>
    <details class="i18n-details">
      <summary>${t("i18nSectionToggle")}</summary>
      <div class="i18n-details-body">${otherLangFields}</div>
    </details>
    <fieldset class="field photo-picker">
      <legend>${t("fieldPhotoLegend")}</legend>
      <input type="hidden" name="imageUrl" id="menu-image-url" value="${escape(currentImageUrl)}">
      <input type="file" id="menu-image-file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden>
      <div class="photo-upload-box">
        <div class="upload-preview-card" id="menu-upload-preview" ${currentImageUrl ? "" : "hidden"}>
          <div class="food-photo photo-custom upload-preview-thumb"><img id="menu-upload-img" src="${escape(currentImageUrl)}" alt="" referrerpolicy="no-referrer"><span class="photo-fallback-icon">${icon("menu")}</span></div>
          <div class="upload-preview-info">
            <span class="upload-badge">${t("uploadCustomBadge")}</span>
            <small id="menu-upload-meta">${currentImageUrl ? escape(formatImageUrlLabel(currentImageUrl)) : ""}</small>
          </div>
          <button type="button" class="button danger-ghost upload-remove-btn" data-action="remove-uploaded-photo">${icon("trash")}<span>${t("removeUploadedPhotoBtn")}</span></button>
        </div>
        <div class="upload-controls">
          <button type="button" class="button secondary upload-trigger-btn" id="menu-upload-btn" data-action="pick-upload-photo">${icon("upload")}<span>${currentImageUrl ? t("changePhotoBtn") : t("uploadPhotoBtn")}</span></button>
          <small class="upload-hint" id="menu-upload-status" role="status" aria-live="polite">${t("uploadPhotoHint")}</small>
        </div>
      </div>
      <span class="photo-sub-label">${t("uploadSampleHeading")}</span>
      <div class="photo-grid">${imageChoices}</div>
    </fieldset>
    <label class="checkbox"><input name="available" type="checkbox" ${item?.available === false ? "" : "checked"}> ${t("fieldAvailableCheckbox")}</label>
    <div class="modal-actions modal-actions-split">
      ${item ? `<button type="button" class="button danger-ghost" data-action="delete-menu" data-value="${item.id}">${icon("trash")} ${t("deleteMenuBtn")}</button>` : "<span></span>"}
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

  const showSize = supportsSize(item);
  const showNoodle = supportsNoodle(item);
  const unitPrice = lineUnitPrice(item, showSize ? draft.size : null);
  const totalPrice = unitPrice * draft.qty;

  modal(escape(itemName(item)), `
    <div class="dialog-body item-modal-body">
      <div class="item-modal-hero">
        ${photo(item, "item-modal-photo")}
        <div class="item-modal-meta">
          <p>${escape(itemDesc(item))}</p>
          <strong>${t("startingFrom", { price: money(item.price) })}</strong>
        </div>
      </div>

      <div class="opt-section">
        <div class="opt-section-head"><strong>${t("servingTypeTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
        <div class="serve-toggle" role="group" aria-label="${escape(t("servingTypeTitle"))}">
          <button type="button" class="serve-toggle-btn ${!draft.takeaway ? "is-active is-dinein" : ""}" data-action="draft-serve" data-value="false" aria-pressed="${!draft.takeaway}">${icon("logo")} ${t("dineIn")}</button>
          <button type="button" class="serve-toggle-btn ${draft.takeaway ? "is-active is-takeaway" : ""}" data-action="draft-serve" data-value="true" aria-pressed="${draft.takeaway}">${icon("bag")} ${t("takeaway")}</button>
        </div>
      </div>

      ${showNoodle ? `<div class="opt-section">
        <div class="opt-section-head"><strong>${t("chooseNoodleTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
        <div class="option-chips" role="radiogroup" aria-label="${escape(t("chooseNoodleTitle"))}">
          ${noodleOptions.map(opt => `<button type="button" class="opt-chip opt-noodle ${draft.noodle === opt.id ? "is-selected" : ""}" data-action="draft-noodle" data-value="${opt.id}" role="radio" aria-checked="${draft.noodle === opt.id}">${tNoodle(opt.id)}</button>`).join("")}
        </div>
      </div>` : ""}

      ${showSize ? `<div class="opt-section">
        <div class="opt-section-head"><strong>${t("chooseSizeTitle")}</strong><span class="opt-req">${t("pickOneReq")}</span></div>
        <div class="size-grid" role="radiogroup" aria-label="${escape(t("chooseSizeAria"))}">
          ${sizeOptions.map(opt => `<button type="button" class="size-card ${draft.size === opt.id ? "is-selected" : ""}" data-action="draft-size" data-value="${opt.id}" role="radio" aria-checked="${draft.size === opt.id}">
            <strong>${tSize(opt.id)}</strong>
            <span>${opt.extra ? "+" + money(opt.extra) : t("basePriceLabel")}</span>
          </button>`).join("")}
        </div>
      </div>` : ""}

      <label class="field cart-note">${t("noteFieldLabel")} <span>${t("optionalLabel")}</span><textarea rows="2" maxlength="120" id="draft-note" placeholder="${escape(t("notePlaceholder"))}">${escape(draft.note)}</textarea></label>
    </div>
    <div class="dialog-footer item-modal-footer">
      <div class="stepper">
        <button type="button" data-action="draft-minus" aria-label="${escape(t("decreaseQtyAria"))}" ${draft.qty <= 1 ? "disabled" : ""}>${icon("minus")}</button>
        <strong>${draft.qty}</strong>
        <button type="button" data-action="draft-plus" aria-label="${escape(t("increaseQtyAria"))}">${icon("plus")}</button>
      </div>
      <button type="button" class="button primary item-add-btn" data-action="draft-confirm">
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
  const grandTotal = orders.reduce((sum, order) => sum + total(order.items), 0);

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

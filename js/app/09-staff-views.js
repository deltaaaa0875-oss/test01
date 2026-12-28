// ============================================================================
// 9. STAFF VIEWS
// หน้าล็อก PIN, เคาน์เตอร์, รายละเอียดโต๊ะ, สั่งอาหาร, จัดการเมนู และประวัติการขาย
// ============================================================================

// --- 9.0 Staff PIN Lock Screen ---

function staffPinLockView(state) {
  const now = Date.now();
  const lockedSec = ui.pinLockoutUntil > now ? Math.ceil((ui.pinLockoutUntil - now) / 1000) : 0;
  const dotCount = Math.max(4, Math.min(8, ui.pinBuffer.length));
  const dots = Array.from({ length: dotCount }, (_, idx) =>
    `<span class="pin-dot${idx < ui.pinBuffer.length ? " is-filled" : ""}" aria-hidden="true"></span>`
  ).join("");
  const lastTable = getLastCustomerTable(state);
  const errorText = lockedSec > 0
    ? t("pinLockoutMsg", { seconds: lockedSec })
    : ui.pinError;

  return `<div class="pin-screen">
    <header class="pin-topbar">
      <div class="brand">${renderLogo()}</div>
      ${langSwitcher("staff-lang")}
    </header>
    <main class="pin-main">
      <section class="panel pin-card" aria-labelledby="pin-title">
        <span class="pin-icon">${icon("lock")}</span>
        <h1 id="pin-title">${t("pinLockTitle")}</h1>
        <p class="pin-desc">${t("pinLockDesc")}</p>
        <div class="pin-dots" aria-label="${escapeHtml(t("pinDotsAria", { count: ui.pinBuffer.length }))}">${dots}</div>
        <p class="pin-error" role="alert" aria-live="polite">${errorText ? escapeHtml(errorText) : ""}</p>
        <div class="pin-pad" role="group" aria-label="${escapeHtml(t("pinKeypadAria"))}">
          ${["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(d =>
            `<button type="button" class="pin-key" data-action="pin-digit" data-value="${d}" ${lockedSec > 0 ? "disabled" : ""}>${d}</button>`
          ).join("")}
          <button type="button" class="pin-key pin-key-util" data-action="pin-clear" ${lockedSec > 0 ? "disabled" : ""}>${t("clearBtn")}</button>
          <button type="button" class="pin-key" data-action="pin-digit" data-value="0" ${lockedSec > 0 ? "disabled" : ""}>0</button>
          <button type="button" class="pin-key pin-key-util" data-action="pin-back" aria-label="${escapeHtml(t("pinBackspaceAria"))}" ${lockedSec > 0 ? "disabled" : ""}>${icon("back")}</button>
        </div>
        <label class="pin-remember" for="pin-remember-checkbox">
          <input type="checkbox" id="pin-remember-checkbox" ${ui.pinRemember ? "checked" : ""} ${lockedSec > 0 ? "disabled" : ""} />
          <span>${t("pinRememberLabel")}</span>
        </label>
        <button type="button" class="button primary full pin-submit-btn" data-action="pin-submit" ${lockedSec > 0 || ui.pinBuffer.length < 4 ? "disabled" : ""}>
          ${icon("check")} <span>${t("pinUnlockBtn")}</span>
        </button>
        ${lastTable ? `<button type="button" class="button secondary full pin-back-customer" data-action="go-customer-table" data-value="${escapeHtml(lastTable)}">${icon("phone")} <span>${t("pinReturnCustomerBtn", { table: lastTable })}</span></button>` : ""}
      </section>
    </main>
  </div>`;
}

// --- 9.1 Staff Layout Shell ---

function staffLayout(content, state = readState()) {
  const nav = Object.entries(sections)
    .map(([key, [, glyph]]) => `
      <button class="nav-button ${ui.page === key ? "active" : ""}" data-action="page" data-value="${key}" ${ui.page === key ? 'aria-current="page"' : ""}>
        ${icon(glyph)}<span>${tSection(key)}</span>
      </button>`)
    .join("");

  const breadcrumbEnd = ui.page === "counter" && ui.viewingTable
    ? `<button type="button" class="breadcrumb-link" data-action="close-table">${tSection("counter")}</button>${icon("chevron")}<strong>${t("tableName", { table: ui.viewingTable })}</strong>`
    : `<strong>${tSection(ui.page)}</strong>`;

  const notices = [];
  if (isUsingDefaultPin()) {
    notices.push(`<button type="button" class="notice-banner is-warn" data-action="open-settings" data-value="security">${icon("lock")}<span>${t("defaultPinBanner")}</span>${icon("chevron")}</button>`);
  }
  const usage = getStorageUsageInfo();
  if (usage.isWarning) {
    notices.push(`<button type="button" class="notice-banner is-danger" data-action="open-settings" data-value="data">${icon("alert")}<span>${t("storageWarningBanner", { percent: usage.percent })}</span>${icon("chevron")}</button>`);
  }

  return `<div class="staff-layout">
    <aside class="sidebar">
      <div class="sidebar-top-row">
        <div class="brand">${renderLogo()}</div>
        <div class="mobile-header-actions">
          <div class="status-dock" role="group">
            ${renderVoiceTogglePill()}
            ${renderUploadStatusBadge()}
            ${renderSheetSyncBadge()}
            ${typeof renderBackendSyncBadge === "function" ? renderBackendSyncBadge() : ""}
          </div>
          <button type="button" class="icon-button mobile-hdr-btn" data-action="qr" aria-label="${escapeHtml(t("orderQr"))}" title="${escapeHtml(t("orderQr"))}">${icon("qr")}</button>
          <button type="button" class="icon-button mobile-hdr-btn" data-action="open-settings" data-value="general" aria-label="${escapeHtml(t("settingsBtn"))}" title="${escapeHtml(t("settingsBtn"))}">${icon("settings")}</button>
          <button type="button" class="icon-button mobile-hdr-btn" data-action="lock-staff" aria-label="${escapeHtml(t("lockPosAria"))}" title="${escapeHtml(t("lockPosAria"))}">${icon("lock")}</button>
        </div>
      </div>
      <div class="sidebar-body">
        <p class="nav-label">${t("storeManage")}</p>
        <nav aria-label="${t("storeManage")}">${nav}</nav>
      </div>
      <div class="sidebar-bottom">
        <button class="nav-button preview-nav" data-action="open-settings" data-value="general">${icon("settings")}<span>${t("settingsBtn")}</span>${icon("chevron")}</button>
        <button class="nav-button preview-nav" data-action="customer">${icon("phone")}<span>${t("viewCustomerPage")}</span>${icon("chevron")}</button>
        <div class="profile">
          <span class="avatar">${t("avatarInitial")}</span>
          <span><strong>${t("frontCounter")}</strong><small>${t("brandBranch")}</small></span>
          <button type="button" class="icon-button profile-lock-btn" data-action="lock-staff" aria-label="${escapeHtml(t("lockPosAria"))}" title="${escapeHtml(t("lockPosAria"))}">${icon("lock")}</button>
        </div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <div class="breadcrumb"><span>${t("posBreadcrumb")}</span>${icon("chevron")}${breadcrumbEnd}</div>
        <div class="top-actions">
          <div class="status-dock" role="group">
            ${renderVoiceTogglePill()}
            ${renderUploadStatusBadge()}
            ${renderSheetSyncBadge()}
            ${typeof renderBackendSyncBadge === "function" ? renderBackendSyncBadge() : ""}
          </div>
          ${langSwitcher("staff-lang")}
          <button class="button secondary top-settings" data-action="open-settings" data-value="general" aria-label="${escapeHtml(t("settingsBtn"))}">${icon("settings")}<span>${t("settingsShort")}</span></button>
          <button class="button secondary top-customer" data-action="customer" aria-label="${t("viewCustomerPage")}">${icon("phone")}<span>${t("customerPageShort")}</span></button>
          <button class="button secondary top-qr" data-action="qr" aria-label="${escapeHtml(t("orderQr"))}" title="${escapeHtml(t("orderQr"))}">${icon("qr")}<span>${t("orderQr")}</span></button>
          <button class="icon-button top-lock" data-action="lock-staff" aria-label="${escapeHtml(t("lockPosAria"))}" title="${escapeHtml(t("lockPosAria"))}">${icon("lock")}</button>
        </div>
      </header>
      <main class="staff-main" id="main">${notices.length ? `<div class="notice-stack">${notices.join("")}</div>` : ""}${content}</main>
    </div>
  </div>`;
}

// --- 9.2 Counter Overview & Table Detail ---

function counterView(state) {
  const ids = getTableIds(state);
  if (ui.viewingTable && !ids.includes(ui.viewingTable)) ui.viewingTable = null;
  if (ui.viewingTable) return tableDetailView(state, ui.viewingTable);
  const orders = active(state);
  const tables = ids.map(id => {
    const list = tableOrders(state, id);
    const dishCount = list.reduce((sum, order) => sum + activeItemCount(order.items), 0);
    const hasTakeaway = list.some(order => order.items.some(item => !item.voided && item.takeaway));
    const amount = list.reduce((sum, order) => sum + total(order.items), 0);
    return { id, status: tableStatus(list), amount, dishCount, hasTakeaway };
  });

  const occupied = tables.filter(table => table.status !== "free").length;
  const newOrders = orders.filter(order => order.status === "new").length;
  const openTotal = roundMoney(tables.reduce((sum, table) => sum + table.amount, 0));

  const stats = [
    ["table", t("statOccupied"), occupied, " / " + ids.length, "olive"],
    ["receipt", t("statNewOrders"), newOrders, t("statNewOrdersSuffix", { count: newOrders }), "orange"],
    ["wallet", t("statUnpaid"), money(openTotal), "", "plum"]
  ];

  const filterCounts = {
    all: tables.length,
    new: tables.filter(table => table.status === "new").length,
    busy: occupied,
    free: tables.length - occupied
  };

  const filters = [
    ["all", t("filterAll")],
    ["new", t("filterNew")],
    ["busy", t("filterBusy")],
    ["free", t("filterFree")]
  ];

  const visible = tables.filter(table => matchesTableFilter(table.status, ui.filter));

  return `
    <section class="stats stats-top" aria-label="${t("statusSummaryAria")}">
      ${stats.map(([glyph, label, amount, suffix, tone]) => `
        <div class="stat">
          <span class="stat-icon ${tone}">${icon(glyph)}</span>
          <div><p>${label}</p><strong${glyph === "receipt" ? ' data-badge-key="newOrders"' : ""}>${amount}</strong><small>${suffix}</small></div>
        </div>`).join("")}
    </section>
    <section class="floor">
      <div class="floor-head">
        <div><h2>${t("diningTablesTitle")}</h2><p>${t("diningTablesDesc")}</p></div>
      </div>
      <div class="filters" aria-label="${t("filterTablesAria")}">
        ${filters.map(([key, label]) => `
          <button data-action="filter" data-value="${key}" class="${ui.filter === key ? "is-active" : ""}" aria-pressed="${ui.filter === key}">
            ${label} <span class="filter-count">${filterCounts[key]}</span>
          </button>`).join("")}
      </div>
      <div class="table-grid table-grid-wide">
        ${visible.map(table => `
          <button class="table-card" data-status="${table.status}" data-action="open-table" data-value="${table.id}">
            <span class="table-top"><span class="table-icon">${icon("table")}</span>${statusBadge(table.status)}</span>
            <strong class="table-number">${t("tableName", { table: table.id })}</strong>
            <span class="table-meta-row">
              <small>${table.status === "free" ? t("readyForGuests") : t("tableCardSummary", { count: table.dishCount, amount: money(table.amount) })}</small>
              ${table.hasTakeaway ? `<span class="mini-takeaway" title="${t("hasTakeawayTitle")}">${icon("bag")}</span>` : ""}
            </span>
          </button>`).join("") || `<p class="empty filter-empty">${ui.filter === "new" ? t("emptyNoNewOrders") : t("emptyNoTablesInStatus")}</p>`}
      </div>
    </section>`;
}

function tableDetailView(state, tableId) {
  const orders = tableOrders(state, tableId);
  const status = tableStatus(orders);
  const amount = roundMoney(orders.reduce((sum, order) => sum + total(order.items), 0));
  const totalDishes = orders.reduce((sum, order) => sum + activeItemCount(order.items), 0);
  const unserved = orders.filter(order => order.status !== "served").length;

  const orderTickets = orders.map(order => {
    const next = order.status === "new"
      ? t("acceptOrderBtn")
      : order.status === "cooking"
        ? t("markServedBtn")
        : "";
    const stepTone = order.status === "new" ? "is-accept" : "is-serve";
    const orderTotal = total(order.items);
    const no = orderNo(order.id);

    const dishCards = order.items.map((item, itemIdx) => {
      const displayName = itemName(item);
      const cardHtml = `<div class="visual-dish-card${item.takeaway && !item.voided ? " is-takeaway-card" : ""}${item.voided ? " is-voided-card" : ""}">
        <div class="visual-dish-media">
          ${photo(item, "visual-dish-photo", state)}
          <span class="dish-qty-pill" aria-label="${escapeHtml(t("qtyAria", { qty: item.qty }))}">×${item.qty}</span>
        </div>
        <div class="visual-dish-body">
          <div class="visual-dish-top">
            <h3>${escapeHtml(displayName)}</h3>
            <div class="visual-dish-top-right">
              <strong class="visual-dish-price">${item.voided ? `<s>${money(item.qty * item.price)}</s>` : money(item.qty * item.price)}</strong>
              ${item.voided ? "" : `<button type="button" class="icon-button dish-remove-btn" data-action="ask-remove-item" data-value="${order.id}:${itemIdx}" aria-label="${escapeHtml(t("removeItemAria", { name: displayName }))}" title="${escapeHtml(t("removeItemTitle"))}">${icon("trash")}</button>`}
            </div>
          </div>
          <div class="visual-badges">
            ${item.voided
              ? `<span class="void-inline-pill">${t("voidedNoCharge")}</span>`
              : `${renderServingBadge(Boolean(item.takeaway), true)}${renderItemBadges(item, true)}`}
          </div>
          ${item.note && !item.voided ? `<div class="visual-note-box">${icon("note")}<span><strong>${t("notePrefix")}</strong> ${escapeHtml(itemNoteText(item.note))}</span></div>` : ""}
        </div>
      </div>`;
      if (item.voided) return cardHtml;
      return `<div class="swipe-wrap"><div class="swipe-surface">${cardHtml}</div><div class="swipe-tray"><button type="button" class="swipe-action-btn is-delete" data-action="ask-remove-item" data-value="${order.id}:${itemIdx}" aria-label="${escapeHtml(t("removeItemAria", { name: displayName }))}">${icon("trash")}<span>${t("swipeDeleteBtn")}</span></button></div></div>`;
    }).join("");

    const isSpeakingThis = Boolean(ui.voiceSpeaking && ui.voiceSpeakingOrderId === order.id);

    const ticketActions = next
      ? `<button class="button order-step order-step-lg ${stepTone}" data-action="advance" data-value="${order.id}">${icon("check")}<span>${next}</span></button>`
      : `<div class="served-banner">${icon("check")} ${t("servedReadyBanner")}</div>`;

    return `<article class="panel visual-ticket" data-order-status="${order.status}">
      <div class="visual-ticket-head">
        <div class="visual-ticket-title">
          <strong>${t("orderLabel", { no })}</strong>
          <span class="ticket-time">${icon("clock")} ${time(order.createdAt)}</span>
        </div>
        <div class="visual-ticket-right">
          ${statusBadge(order.status)}
          <strong class="ticket-sum">${money(orderTotal)}</strong>
        </div>
      </div>
      <div class="visual-dish-list">${dishCards}</div>
      <div class="visual-ticket-actions">
        ${ticketActions}
        <button type="button" class="button secondary order-speak-lg${isSpeakingThis ? " is-speaking" : ""}" data-action="speak-order" data-value="${order.id}" aria-pressed="${isSpeakingThis}" aria-label="${escapeHtml(t("speakOrderAria", { no }))}" title="${escapeHtml(isSpeakingThis ? t("stopSpeakOrderBtn") : t("speakOrderBtn"))}" ${!isVoiceSupported() ? "disabled" : ""}>${icon("volume")}<span>${isSpeakingThis ? t("stopSpeakOrderBtn") : t("speakOrderBtn")}</span></button>
        <button class="button danger-ghost order-cancel-lg" data-action="ask-cancel-order" data-value="${order.id}" aria-label="${escapeHtml(t("cancelOrderAria", { no }))}" title="${escapeHtml(t("cancelEntireOrderTitle"))}">${icon("trash")}</button>
      </div>
    </article>`;
  }).join("");

  return `<div class="table-detail-page">
    <div class="detail-topbar">
      <button type="button" class="button secondary back-btn" data-action="close-table">${icon("back")}<span>${t("backToTables")}</span></button>
      <div class="detail-table-id">
        <span class="detail-icon">${icon("table")}</span>
        <div>
          <h1>${t("tableName", { table: tableId })}</h1>
          <div class="detail-sub">
            ${statusBadge(status)}
            ${orders.length ? `<span class="detail-count">${t("tableOrderDishCount", { orders: orders.length, dishes: totalDishes })}</span>` : ""}
          </div>
        </div>
      </div>
      <div class="detail-top-actions">
        <button type="button" class="button primary detail-order-btn" data-action="start-staff-order" data-value="${tableId}">${icon("plus")}<span>${t("orderFoodBtn")}</span></button>
        <button type="button" class="button secondary detail-qr-btn" data-action="qr">${icon("qr")}<span>${t("qrTableBtn", { table: tableId })}</span></button>
      </div>
    </div>

    ${orders.length ? `
      <div class="visual-order-list">${orderTickets}</div>
      <div class="detail-checkout-bar">
        <div class="checkout-summary">
          <span>${t("tableCheckoutSummary", { table: tableId, dishes: totalDishes })}</span>
          <strong>${money(amount)}</strong>
        </div>
        <div class="checkout-cta">
          <button class="button primary checkout-pay-btn" data-action="payment" ${unserved ? 'disabled aria-describedby="payment-hint"' : ""}>${icon("wallet")} <span>${t("payBtn")}</span></button>
          ${unserved ? `<p class="order-hint" id="payment-hint">${t("unservedHint", { count: unserved })}</p>` : ""}
        </div>
      </div>` : `
      <div class="panel detail-empty-state">
        <span class="detail-empty-icon">${icon("menu")}</span>
        <h2>${t("tableEmptyTitle", { table: tableId })}</h2>
        <p>${t("tableEmptyDesc")}</p>
        <div class="detail-empty-actions">
          <button class="button primary" data-action="start-staff-order" data-value="${tableId}">${icon("plus")} ${t("orderForTableBtn", { table: tableId })}</button>
          <button class="button secondary" data-action="qr">${icon("qr")} ${t("openQrTableBtn", { table: tableId })}</button>
          <button class="button secondary" data-action="close-table">${icon("back")} ${t("backToTables")}</button>
        </div>
      </div>`}
  </div>`;
}

// --- 8.3 Staff Ordering Screen ---

function staffMenuGrid(state) {
  const activeCats = getCategories(state);
  if (ui.staffCategory !== "all" && !activeCats.includes(ui.staffCategory)) {
    ui.staffCategory = "all";
  }
  const query = ui.staffMenuQuery.trim().toLowerCase();
  const visible = state.menu.filter(item =>
    item.available
    && (ui.staffCategory === "all" || item.category === ui.staffCategory)
    && (!query || itemSearchText(item).includes(query))
  );

  if (!visible.length) {
    return `<p class="empty">${query ? t("emptyMenuSearch") : t("emptyCategoryMenu")}</p>`;
  }
  return visible.map(item => renderMenuCard(item, {
    action: "staff-open-item",
    qty: cartQtyForItem(item.id, ui.staffCart),
    cardAriaKey: "staffCardAria",
    badgeKey: "selectedBadge"
  })).join("");
}

function staffOrderView(state) {
  const ids = getTableIds(state);
  if (!ids.includes(ui.staffOrderTable)) ui.staffOrderTable = ids[0];
  const chosen = getStaffCart(state);
  const qty = chosen.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = total(chosen);

  const tablePills = ids.map(id => {
    const status = tableStatus(tableOrders(state, id));
    const isCurrent = ui.staffOrderTable === id;
    return `<button type="button" class="table-pill ${isCurrent ? "is-selected" : ""}" data-status="${status}" data-action="staff-select-table" data-value="${id}" role="radio" aria-checked="${isCurrent}">
      <i class="dot ${status}" aria-hidden="true"></i><span>${t("tableName", { table: id })}</span>
    </button>`;
  }).join("");

  const activeCats = getCategories(state);
  if (ui.staffCategory !== "all" && !activeCats.includes(ui.staffCategory)) {
    ui.staffCategory = "all";
  }
  const categoryButtons = ["all", ...activeCats]
    .map(catKey => `<button data-action="staff-category" data-value="${escapeHtml(catKey)}" class="${ui.staffCategory === catKey ? "is-active" : ""}" aria-pressed="${ui.staffCategory === catKey}">${escapeHtml(tCategory(catKey))}</button>`)
    .join("")
    + `<button type="button" class="cat-manage-trigger" data-action="open-categories-modal" aria-label="${escapeHtml(t("manageCategoriesBtn"))}" title="${escapeHtml(t("manageCategoriesBtn"))}">${icon("plus")}<span>${t("manageCategoriesShort")}</span></button>`;

  return `<div class="staff-order-page${qty ? " has-staff-cart" : ""}">
    <div class="staff-order-header">
      <div class="staff-order-title-row">
        ${ui.staffOrderReturn ? `<button type="button" class="button secondary back-btn" data-action="back-from-staff-order">${icon("back")}<span>${t("backToTableBtn", { table: ui.staffOrderTable })}</span></button>` : ""}
        <div>
          <h1>${t("staffOrderTitle")}</h1>
          <p>${t("staffOrderDesc")}</p>
        </div>
      </div>
      <div class="staff-table-picker" role="radiogroup" aria-label="${escapeHtml(t("pickTableToOrderAria"))}">${tablePills}</div>
    </div>

    <div class="staff-order-grid">
      <section class="staff-order-menu">
        <div class="customer-menu-bar">
          <div class="filters staff-cat-filters" aria-label="${escapeHtml(t("menuCategoriesAria"))}">${categoryButtons}</div>
          <label class="search-box staff-menu-search">${icon("search")}<input type="search" id="staff-menu-search" value="${escapeHtml(ui.staffMenuQuery)}" placeholder="${escapeHtml(t("foodSearchPlaceholder"))}" aria-label="${escapeHtml(t("foodSearchAria"))}"></label>
        </div>
        <div class="food-grid staff-food-grid" id="staff-food-grid">${staffMenuGrid(state)}</div>
      </section>

      <aside class="panel staff-cart-panel" aria-label="${escapeHtml(t("staffCartAria", { table: ui.staffOrderTable }))}">
        <div class="order-head">
          <div class="order-title">
            <span class="detail-icon">${icon("bag")}</span>
            <div><small>${t("orderingForLabel")}</small><h2>${t("tableName", { table: ui.staffOrderTable })}</h2></div>
          </div>
          ${qty ? `<button type="button" class="button danger-ghost clear-cart-btn" data-action="staff-clear-cart">${t("clearBtn")}</button>` : ""}
        </div>
        <div class="staff-cart-body">
          ${chosen.length
            ? chosen.map(line => renderCartEntry(line, { qtyPrefix: "staff-line", editAction: "staff-edit-line" })).join("")
            : `<div class="empty order-empty">${icon("menu")}<strong>${t("emptyStaffCartTitle")}</strong><small>${t("emptyStaffCartDesc")}</small></div>`}
        </div>
        <div class="order-footer">
          <div class="total"><span>${t("totalWithCount", { qty })}</span><strong>${money(cartTotal)}</strong></div>
          <button type="button" class="button primary full staff-submit-btn" data-action="staff-submit-order" ${qty && !ui.orderSubmitting ? "" : "disabled"}>${icon("check")} ${t("submitTableOrderBtn", { table: ui.staffOrderTable })}</button>
        </div>
      </aside>
    </div>

    ${qty ? `<div class="staff-mobile-cart-bar"><button type="button" class="button primary full" data-action="staff-open-cart">${icon("bag")} <span>${t("mobileTableCart", { table: ui.staffOrderTable })} <small>${t("dotItemsCount", { qty })}</small></span><strong>${money(cartTotal)}</strong></button></div>` : ""}
  </div>`;
}

// --- 8.4 Menu Management ---

function menuResults(state) {
  const activeCats = getCategories(state);
  if (ui.menuCategory !== "all" && !activeCats.includes(ui.menuCategory)) {
    ui.menuCategory = "all";
  }
  const q = ui.menuQuery.trim().toLowerCase();
  const items = state.menu.filter(item =>
    (ui.menuCategory === "all" || item.category === ui.menuCategory)
    && (!q || itemSearchText(item).includes(q))
  );
  if (!items.length) return `<p class="empty">${q ? t("emptyMenuSearch") : t("emptyCategoryMenu")}</p>`;

  const rows = items.map(item => {
    const displayName = itemName(item);
    const disabledNoodleCount = supportsNoodle(item) ? getItemDisabledNoodles(item).length : 0;
    const disabledSizeCount = supportsSize(item) ? getItemDisabledSizes(item).length : 0;
    const notes = [];
    if (disabledNoodleCount > 0) notes.push(t("menuSoldOutNoodlesTag", { count: disabledNoodleCount }));
    if (disabledSizeCount > 0) notes.push(t("menuSoldOutSizesTag", { count: disabledSizeCount }));
    const noodleNote = notes.length > 0
      ? ` <span class="menu-soldout-note">· ${notes.join(" · ")}</span>`
      : "";
    return `<div class="menu-row">
      <div class="menu-name">
        ${photo(item, "thumb")}
        <div><strong>${escapeHtml(displayName)}</strong><small>${escapeHtml(tCategory(item.category))}${noodleNote}</small></div>
      </div>
      <strong class="menu-price">${money(item.price)}</strong>
      <div class="menu-controls">
        <button class="availability-switch" type="button" role="switch" aria-checked="${item.available}" aria-label="${escapeHtml(t("toggleAvailAria", { name: displayName }))}" data-action="availability" data-value="${item.id}">
          <span class="switch-track" aria-hidden="true"></span>
          <span aria-hidden="true">${item.available ? t("availOn") : t("availOff")}</span>
        </button>
        <button class="icon-button" data-action="edit" data-value="${item.id}" aria-label="${escapeHtml(t("editItemAria", { name: displayName }))}">${icon("edit")}</button>
      </div>
    </div>`;
  }).join("");

  return `<div class="menu-table">
    <div class="menu-columns"><span>${t("colDish")}</span><span>${t("colPrice")}</span><span>${t("colStatus")}</span><span></span></div>
    ${rows}
  </div>`;
}

function renderCategoryManagerContent(state, { inModal = false } = {}) {
  const activeCats = getCategories(state);
  const removedDefaults = getRemovedDefaultCategories(state);
  const counts = new Map();
  for (const item of state.menu) {
    counts.set(item.category, (counts.get(item.category) || 0) + 1);
  }
  const source = inModal ? "modal" : "inline";
  const inputId = inModal ? "modal-new-category-name" : "new-category-name";
  const selectAction = inModal ? "modal-select-category" : "menu-category";
  const currentSelected = inModal
    ? (ui.staffCategory !== "all" && activeCats.includes(ui.staffCategory) ? ui.staffCategory : "all")
    : (ui.menuCategory !== "all" && activeCats.includes(ui.menuCategory) ? ui.menuCategory : "all");

  const allChipHtml = `<div class="category-chip category-chip-all ${currentSelected === "all" ? "is-active" : ""}">
    <button type="button" class="category-chip-select" data-action="${selectAction}" data-value="all" aria-pressed="${currentSelected === "all"}">
      <span class="category-chip-name">${escapeHtml(tCategory("all"))}</span>
      <span class="category-chip-count" aria-label="${escapeHtml(t("categoryDishCountAria", { count: state.menu.length }))}">${state.menu.length}</span>
    </button>
  </div>`;

  const chipsHtml = activeCats.map(cat => {
    const count = counts.get(cat) || 0;
    const label = tCategory(cat);
    const canRemove = activeCats.length > 1;
    const isActive = currentSelected === cat;
    return `<div class="category-chip ${isActive ? "is-active" : ""}">
      <button type="button" class="category-chip-select" data-action="${selectAction}" data-value="${escapeHtml(cat)}" aria-pressed="${isActive}">
        <span class="category-chip-name">${escapeHtml(label)}</span>
        <span class="category-chip-count" aria-label="${escapeHtml(t("categoryDishCountAria", { count }))}">${count}</span>
      </button>
      <button type="button" class="custom-opt-remove category-chip-remove" data-action="remove-category" data-value="${escapeHtml(cat)}" data-source="${source}" aria-label="${escapeHtml(t("removeCategoryAria", { name: label }))}" title="${escapeHtml(canRemove ? t("removeCategoryAria", { name: label }) : t("toastCategoryMinOne"))}" ${canRemove ? "" : "disabled"}>${icon("close")}</button>
    </div>`;
  }).join("");

  const restoreHtml = removedDefaults.length
    ? `<div class="restore-opts-bar">
        <span class="restore-opts-label">${t("restoreHiddenOptsLabel")}</span>
        ${removedDefaults.map(cat => `<button type="button" class="restore-opt-pill" data-action="restore-category" data-value="${escapeHtml(cat)}" data-source="${source}">${icon("plus")}<span>${escapeHtml(tCategory(cat))}</span></button>`).join("")}
      </div>`
    : "";

  const multiCats = new Set(getMultiNoodleCategories(state).map(c => c.toLowerCase()));
  const enabledMultiCount = activeCats.filter(cat => multiCats.has(cat.toLowerCase())).length;
  const multiNoodleHtml = `<div class="category-multi-noodle-box">
    <div class="category-multi-noodle-head">
      <div>
        <strong>${t("multiNoodleByCatTitle")}</strong>
        <small>${t("multiNoodleByCatDesc")}</small>
      </div>
      <span class="category-count-pill">${t("multiNoodleCatCount", { enabled: enabledMultiCount, total: activeCats.length })}</span>
    </div>
    <div class="category-multi-noodle-grid">
      ${activeCats.map(cat => {
        const enabled = multiCats.has(cat.toLowerCase());
        const label = tCategory(cat);
        return `<button type="button" class="category-multi-noodle-btn ${enabled ? "is-enabled" : "is-disabled"}" role="switch" aria-checked="${enabled}" aria-label="${escapeHtml(t("toggleCategoryMultiNoodleAria", { name: label }))}" data-action="toggle-category-multi-noodle" data-value="${escapeHtml(cat)}" data-source="${source}">
          <span class="noodle-stock-name">${escapeHtml(label)}</span>
          <span class="noodle-stock-state">
            <span class="switch-track" aria-hidden="true"></span>
            <span class="noodle-stock-label" aria-hidden="true">${enabled ? t("multiNoodleOn") : t("multiNoodleOff")}</span>
          </span>
        </button>`;
      }).join("")}
    </div>
  </div>`;

  return `
    <div class="category-chip-list" role="group" aria-label="${escapeHtml(t("menuCategoriesAria"))}">${allChipHtml}${chipsHtml}</div>
    ${restoreHtml}
    <div class="custom-opt-add-row category-add-row">
      <input type="text" id="${inputId}" maxlength="${MAX_CATEGORY_NAME_LEN}" placeholder="${escapeHtml(t("newCategoryPlaceholder"))}" aria-label="${escapeHtml(t("newCategoryPlaceholder"))}">
      <button type="button" class="button secondary custom-opt-add-btn" data-action="add-category" data-value="${source}">${icon("plus")}<span>${t("addCategoryBtn")}</span></button>
    </div>
    ${multiNoodleHtml}`;
}

function menusView(state) {
  const activeCats = getCategories(state);
  return `
    <div class="section-head">
      <div><h1>${t("manageMenuTitle")}</h1><p>${t("manageMenuDesc")}</p></div>
      <button class="button primary nowrap" data-action="edit">${icon("plus")} ${t("addMenuBtn")}</button>
    </div>
    <section class="panel category-manager-panel" aria-label="${escapeHtml(t("manageCategoriesTitle"))}">
      <div class="category-manager-head">
        <div>
          <h2>${t("manageCategoriesTitle")}</h2>
          <p>${t("manageCategoriesDesc")}</p>
        </div>
        <span class="category-count-pill">${t("categoryCountBadge", { count: activeCats.length })}</span>
      </div>
      ${renderCategoryManagerContent(state, { inModal: false })}
    </section>
    <section class="panel menu-panel">
      <label class="search-box">${icon("search")}<input type="search" id="menu-search" value="${escapeHtml(ui.menuQuery)}" placeholder="${escapeHtml(t("menuSearchPlaceholder"))}" aria-label="${escapeHtml(t("menuSearchAria"))}"></label>
      <div id="menu-results">${menuResults(state)}</div>
    </section>`;
}

// --- 8.5 Sales History & Reports ---

function salesPeriodInfo() {
  ensureSalesDate();
  const today = todayKey();
  const yesterday = shiftDateKey(today, -1);

  if (ui.salesPeriod === "day") {
    const prefix = ui.salesDateKey === today ? t("today") : ui.salesDateKey === yesterday ? t("yesterday") : "";
    const dateText = formatKeyShort(ui.salesDateKey);
    return {
      title: prefix ? `${prefix} (${dateText})` : dateText,
      shortLabel: prefix || dateText,
      matches: epoch => dateKey(epoch) === ui.salesDateKey,
      isAtPresent: ui.salesDateKey >= today
    };
  }

  if (ui.salesPeriod === "week") {
    const { start, end } = weekRange(ui.salesDateKey);
    const cur = weekRange(today);
    const isCurrent = start === cur.start;
    const rangeText = `${formatKeyShort(start)} – ${formatKeyShort(end)}`;
    return {
      title: isCurrent ? `${t("thisWeek")} (${rangeText})` : rangeText,
      shortLabel: isCurrent ? t("thisWeek") : rangeText,
      matches: epoch => {
        const k = dateKey(epoch);
        return k >= start && k <= end;
      },
      isAtPresent: start >= cur.start
    };
  }

  if (ui.salesPeriod === "month") {
    const curMonth = today.slice(0, 7);
    const isCurrent = ui.salesMonthKey === curMonth;
    const label = formatMonthLabel(ui.salesMonthKey);
    return {
      title: isCurrent ? `${t("thisMonth")} (${label})` : label,
      shortLabel: isCurrent ? t("thisMonth") : label,
      matches: epoch => dateKey(epoch).slice(0, 7) === ui.salesMonthKey,
      isAtPresent: ui.salesMonthKey >= curMonth
    };
  }

  return {
    title: t("periodAll"),
    shortLabel: t("periodAll"),
    matches: () => true,
    isAtPresent: true
  };
}

function paidOrdersForPeriod(state) {
  const info = salesPeriodInfo();
  return state.orders.filter(order => order.status === "paid" && info.matches(order.paidAt));
}

function voidedOrdersForPeriod(state) {
  const info = salesPeriodInfo();
  return state.orders.filter(order => order.status === "void" && info.matches(order.voidedAt || order.createdAt));
}

function menuSalesBreakdown(state, paid) {
  const map = new Map();
  for (const order of paid) {
    for (const item of order.items) {
      if (item.voided) continue;
      const canonicalKey = item.itemId || SEED_BY_TH_NAME[item.name]?.id || item.name;
      const menuMatch = state.menu.find(entry => entry.id === canonicalKey || entry.name === item.name);
      const displayName = itemName(menuMatch || item);
      const resolvedPhoto = resolveItemPhoto(item, state);
      const existing = map.get(canonicalKey) || {
        name: displayName,
        image: null,
        imageUrl: resolvedPhoto.url || null,
        qty: 0,
        revenue: 0
      };
      existing.name = displayName;
      existing.qty += item.qty;
      existing.revenue += item.price * item.qty;
      map.set(canonicalKey, existing);
    }
  }

  const rows = [...map.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty);
  if (!rows.length) return `<p class="empty">${t("emptyDishSales")}</p>`;

  const maxRevenue = Math.max(...rows.map(row => row.revenue), 1);
  return `<div class="menu-sales-list">${rows.map(row => {
    const pct = Math.max(4, Math.round((row.revenue / maxRevenue) * 100));
    return `<div class="menu-sale-item">
      ${photo({ image: row.image, imageUrl: row.imageUrl, name: row.name }, "thumb")}
      <div class="menu-sale-body">
        <div class="menu-sale-top">
          <strong>${escapeHtml(row.name)}</strong>
          <div class="menu-sale-nums">
            <span class="menu-sale-qty">${t("soldPortions", { qty: row.qty })}</span>
            <strong>${money(row.revenue)}</strong>
          </div>
        </div>
        <div class="menu-sale-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
      </div>
    </div>`;
  }).join("")}</div>`;
}

function paginateList(list) {
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / SALES_PAGE_SIZE));
  const currentPage = Math.min(totalPages, Math.max(1, Math.floor(Number(ui.salesPage) || 1)));
  ui.salesPage = currentPage;
  const start = (currentPage - 1) * SALES_PAGE_SIZE;
  return {
    items: list.slice(start, start + SALES_PAGE_SIZE),
    currentPage,
    totalPages,
    totalItems
  };
}

function renderSalesPagination({ currentPage, totalPages, totalItems }) {
  if (totalPages <= 1) return "";
  return `<div class="pagination-bar" role="navigation" aria-label="${escapeHtml(t("paginationAria"))}">
    <button type="button" class="button secondary pagination-btn" data-action="sales-page" data-value="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>${icon("back")}<span>${t("prevPageBtn")}</span></button>
    <span class="pagination-meta">${t("paginationMeta", { page: currentPage, pages: totalPages, total: totalItems })}</span>
    <button type="button" class="button secondary pagination-btn" data-action="sales-page" data-value="${currentPage + 1}" ${currentPage >= totalPages ? "disabled" : ""}><span>${t("nextPageBtn")}</span>${icon("chevron")}</button>
  </div>`;
}

function salesResults(state) {
  const query = ui.salesQuery.trim().toLowerCase();
  const periodVoids = voidedOrdersForPeriod(state);
  if (ui.salesFilter === "void" && !periodVoids.length) {
    ui.salesFilter = "all";
  }

  if (ui.salesFilter === "void") {
    const voidedOrders = periodVoids.slice().reverse().filter(order => {
      if (!query) return true;
      const text = `${t("tableName", { table: order.table })} โต๊ะ ${order.table} table ${order.table} ${orderNo(order.id)} ${t("voidWholeOrderTag")} ยกเลิก void cancelled ${order.items.map(item => itemSearchText(item)).join(" ")}`.toLowerCase();
      return text.includes(query);
    });

    if (!voidedOrders.length) {
      return `<p class="empty">${query ? t("emptyVoidSearch") : t("emptyVoidPeriod")}</p>`;
    }
    const paged = paginateList(voidedOrders);
    const rows = paged.items.map(order => {
      const count = order.items.reduce((sum, item) => sum + item.qty, 0);
      const statusLabel = order.voidedStage ? tStatus(order.voidedStage) : "";
      return `<button type="button" class="sale-row is-void-row" data-action="sale-detail" data-value="${order.id}">
        <div class="sale-info">
          <div class="sale-title-row">
            <strong>${t("saleRowTitle", { table: order.table, no: orderNo(order.id) })}</strong>
            <span class="void-inline-tag">${t("voidWholeOrderTag")}</span>
            ${statusLabel ? `<span class="void-stage-badge">${t("voidStageLabel", { stage: statusLabel })}</span>` : ""}
          </div>
          <small>${t("saleRowMeta", { dt: dateTime(order.voidedAt || order.createdAt), count })}</small>
        </div>
        <div class="sale-right"><strong class="muted-zero">฿0</strong>${icon("chevron")}</div>
      </button>`;
    }).join("");
    return rows + renderSalesPagination(paged);
  }

  const paid = paidOrdersForPeriod(state).slice().reverse().filter(order => {
    const method = order.paymentMethod === "qr" ? "qr" : "cash";
    if (ui.salesFilter !== "all" && method !== ui.salesFilter) return false;
    if (!query) return true;
    const text = `${t("tableName", { table: order.table })} โต๊ะ ${order.table} table ${order.table} ${orderNo(order.id)} ${tPayMethod(method).label} ${paymentMethods[method][0]} ${method} ${order.items.map(item => itemSearchText(item)).join(" ")}`.toLowerCase();
    return text.includes(query);
  });

  if (!paid.length) {
    return `<p class="empty">${query || ui.salesFilter !== "all" ? t("emptySalesFilter") : t("emptySalesPeriod")}</p>`;
  }
  const paged = paginateList(paid);
  const rows = paged.items.map(order => {
    const itemCount = activeItemCount(order.items);
    const voidCount = order.items.filter(item => item.voided).length;
    return `<button type="button" class="sale-row" data-action="sale-detail" data-value="${order.id}">
      <div class="sale-info">
        <div class="sale-title-row">
          <strong>${t("saleRowTitle", { table: order.table, no: orderNo(order.id) })}</strong>
          ${renderPaymentBadge(order.paymentMethod)}
          ${voidCount ? `<span class="void-inline-tag">${t("hasVoidItemsTag", { count: voidCount })}</span>` : ""}
        </div>
        <small>${t("saleRowMeta", { dt: dateTime(order.paidAt), count: itemCount })}</small>
      </div>
      <div class="sale-right"><strong>${money(total(order.items))}</strong>${icon("chevron")}</div>
    </button>`;
  }).join("");
  return rows + renderSalesPagination(paged);
}

function salesView(state) {
  const info = salesPeriodInfo();
  const today = todayKey();
  const yesterday = shiftDateKey(today, -1);
  const paid = paidOrdersForPeriod(state);
  const voidedOrders = voidedOrdersForPeriod(state);

  // Fix stuck "void" tab when switching to a period with zero voided orders.
  if (ui.salesFilter === "void" && !voidedOrders.length) {
    ui.salesFilter = "all";
    ui.salesPage = 1;
  }

  const cashOrders = paid.filter(order => order.paymentMethod !== "qr");
  const qrOrders = paid.filter(order => order.paymentMethod === "qr");

  const totalAmount = roundMoney(paid.reduce((sum, order) => sum + total(order.items), 0));
  const totalDishes = paid.reduce((sum, order) => sum + activeItemCount(order.items), 0);
  const cashAmount = roundMoney(cashOrders.reduce((sum, order) => sum + total(order.items), 0));
  const qrAmount = roundMoney(qrOrders.reduce((sum, order) => sum + total(order.items), 0));

  const archived = state.archivedSummary;
  const archivedBanner = ui.salesPeriod === "all" && archived && (archived.orderCount > 0 || archived.voidOrderCount > 0)
    ? `<div class="panel archived-summary-banner">
        ${icon("archive")}
        <div>
          <strong>${t("archivedBannerTitle", { bills: archived.orderCount, amount: money(archived.totalRevenue) })}</strong>
          <small>${t("archivedBannerMeta", { dishes: archived.dishCount, cash: money(archived.cashRevenue), qr: money(archived.qrRevenue) })}</small>
        </div>
      </div>`
    : "";

  const periodTabs = [
    ["day", t("periodDay")],
    ["week", t("periodWeek")],
    ["month", t("periodMonth")],
    ["all", t("periodAll")]
  ];

  const filters = [
    ["all", t("filterAll"), paid.length],
    ["cash", tPayMethod("cash").label, cashOrders.length],
    ["qr", tPayMethod("qr").label, qrOrders.length],
    ...(voidedOrders.length ? [["void", t("voidWholeOrderTag"), voidedOrders.length]] : [])
  ];

  const dateNavigator = ui.salesPeriod === "all" ? "" : `<div class="panel period-nav-bar">
    <div class="period-nav-main">
      <button type="button" class="icon-button period-step-btn" data-action="sales-step" data-value="-1" aria-label="${escapeHtml(t("prevPeriodAria"))}">${icon("back")}</button>
      <strong class="period-nav-label">${info.title}</strong>
      <button type="button" class="icon-button period-step-btn" data-action="sales-step" data-value="1" aria-label="${escapeHtml(t("nextPeriodAria"))}" ${info.isAtPresent ? "disabled" : ""}>${icon("chevron")}</button>
    </div>
    <div class="period-nav-tools">
      ${ui.salesPeriod === "day" ? `
        <button type="button" class="quick-date-btn ${ui.salesDateKey === today ? "is-active" : ""}" data-action="sales-quick-date" data-value="${today}">${t("today")}</button>
        <button type="button" class="quick-date-btn ${ui.salesDateKey === yesterday ? "is-active" : ""}" data-action="sales-quick-date" data-value="${yesterday}">${t("yesterday")}</button>
        <input type="date" id="sales-date-input" class="period-input" value="${ui.salesDateKey}" max="${today}" aria-label="${escapeHtml(t("pickDateAria"))}">` : ""}
      ${ui.salesPeriod === "week" ? `
        <button type="button" class="quick-date-btn ${info.isAtPresent ? "is-active" : ""}" data-action="sales-quick-date" data-value="${today}">${t("thisWeek")}</button>` : ""}
      ${ui.salesPeriod === "month" ? `
        <button type="button" class="quick-date-btn ${info.isAtPresent ? "is-active" : ""}" data-action="sales-quick-month" data-value="${today.slice(0, 7)}">${t("thisMonth")}</button>
        <input type="month" id="sales-month-input" class="period-input" value="${ui.salesMonthKey}" max="${today.slice(0, 7)}" aria-label="${escapeHtml(t("pickMonthAria"))}">` : ""}
    </div>
  </div>`;

  return `
    <div class="section-head">
      <div><h1>${t("salesTitle")}</h1><p>${t("salesDesc")}</p></div>
      <div class="period-toggle" role="group" aria-label="${escapeHtml(t("selectPeriodAria"))}">
        ${periodTabs.map(([key, label]) => `<button type="button" class="period-btn ${ui.salesPeriod === key ? "is-active" : ""}" data-action="sales-period" data-value="${key}" aria-pressed="${ui.salesPeriod === key}">${label}</button>`).join("")}
      </div>
    </div>
    ${dateNavigator}
    ${archivedBanner}
    <section class="stats stats-top" aria-label="${escapeHtml(t("salesStatsAria"))}">
      <div class="stat"><span class="stat-icon olive">${icon("wallet")}</span><div><p>${t("salesTotalStat", { bills: paid.length, dishes: totalDishes })}</p><strong>${money(totalAmount)}</strong></div></div>
      <div class="stat"><span class="stat-icon cash-tone">${icon("banknote")}</span><div><p>${t("salesCashStat", { bills: cashOrders.length })}</p><strong>${money(cashAmount)}</strong></div></div>
      <div class="stat"><span class="stat-icon qr-tone">${icon("qr")}</span><div><p>${t("salesQrStat", { bills: qrOrders.length })}</p><strong>${money(qrAmount)}</strong></div></div>
    </section>
    <section class="panel sales-breakdown-panel" aria-label="${escapeHtml(t("salesByDishAria"))}">
      <div class="breakdown-head">
        <h2>${t("salesByDishHead", { period: info.shortLabel })}</h2>
        <span>${t("itemsCount", { count: totalDishes })}</span>
      </div>
      ${menuSalesBreakdown(state, paid)}
    </section>
    <div class="panel sales-panel">
      <div class="sales-top">
        <div class="filters sales-filters" aria-label="${escapeHtml(t("filterPayMethodAria"))}">
          ${filters.map(([key, label, count]) => `<button data-action="sales-filter" data-value="${key}" class="${ui.salesFilter === key ? "is-active" : ""}" aria-pressed="${ui.salesFilter === key}">${label} <span class="filter-count">${count}</span></button>`).join("")}
        </div>
        <label class="search-box sales-search">${icon("search")}<input type="search" id="sales-search" value="${escapeHtml(ui.salesQuery)}" placeholder="${escapeHtml(t("salesSearchPlaceholder"))}" aria-label="${escapeHtml(t("salesSearchAria"))}"></label>
      </div>
      <div id="sales-results">${salesResults(state)}</div>
    </div>`;
}

// ============================================================================
// 8. STAFF VIEWS
// หน้าจอเคาน์เตอร์, รายละเอียดโต๊ะ, สั่งอาหาร, จัดการเมนู และประวัติการขาย
// ============================================================================

// --- 8.1 Staff Layout Shell ---

function staffLayout(content) {
  const nav = Object.entries(sections)
    .map(([key, [, glyph]]) => `
      <button class="nav-button ${ui.page === key ? "active" : ""}" data-action="page" data-value="${key}" ${ui.page === key ? 'aria-current="page"' : ""}>
        ${icon(glyph)}<span>${tSection(key)}</span>
      </button>`)
    .join("");

  const breadcrumbEnd = ui.page === "counter" && ui.viewingTable
    ? `<button type="button" class="breadcrumb-link" data-action="close-table">${tSection("counter")}</button>${icon("chevron")}<strong>${t("tableName", { table: ui.viewingTable })}</strong>`
    : `<strong>${tSection(ui.page)}</strong>`;

  return `<div class="staff-layout">
    <aside class="sidebar">
      <div class="brand">${renderLogo()}</div>
      <div class="sidebar-body">
        <p class="nav-label">${t("storeManage")}</p>
        <nav aria-label="${t("storeManage")}">${nav}</nav>
      </div>
      <div class="sidebar-bottom">
        <button class="nav-button preview-nav" data-action="customer">${icon("phone")}<span>${t("viewCustomerPage")}</span>${icon("chevron")}</button>
        <div class="profile">
          <span class="avatar">${t("avatarInitial")}</span>
          <span><strong>${t("frontCounter")}</strong><small>${t("brandBranch")}</small></span>
        </div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <div class="breadcrumb"><span>${t("posBreadcrumb")}</span>${icon("chevron")}${breadcrumbEnd}</div>
        <div class="top-actions">
          ${langSwitcher("staff-lang")}
          <button class="button secondary top-customer" data-action="customer" aria-label="${t("viewCustomerPage")}">${icon("phone")}<span>${t("customerPageShort")}</span></button>
          <button class="button secondary top-qr" data-action="qr">${icon("qr")}<span>${t("orderQr")}</span></button>
        </div>
      </header>
      <main class="staff-main" id="main">${content}</main>
    </div>
  </div>`;
}

// --- 8.2 Counter Overview & Table Detail ---

function counterView(state) {
  if (ui.viewingTable) return tableDetailView(state, ui.viewingTable);

  const orders = active(state);
  const tables = tableIds.map(id => {
    const list = tableOrders(state, id);
    const dishCount = list.reduce((sum, order) => sum + activeItemCount(order.items), 0);
    const hasTakeaway = list.some(order => order.items.some(item => !item.voided && item.takeaway));
    const amount = list.reduce((sum, order) => sum + total(order.items), 0);
    return { id, status: tableStatus(list), amount, dishCount, hasTakeaway };
  });

  const occupied = tables.filter(table => table.status !== "free").length;
  const newOrders = orders.filter(order => order.status === "new").length;
  const openTotal = tables.reduce((sum, table) => sum + table.amount, 0);

  const stats = [
    ["table", t("statOccupied"), occupied, " / " + tableIds.length, "olive"],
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
          <div><p>${label}</p><strong>${amount}</strong><small>${suffix}</small></div>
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
  const amount = orders.reduce((sum, order) => sum + total(order.items), 0);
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
      return `<div class="visual-dish-card${item.takeaway && !item.voided ? " is-takeaway-card" : ""}${item.voided ? " is-voided-card" : ""}">
        <div class="visual-dish-media">
          ${photo(item, "visual-dish-photo", state)}
          <span class="dish-qty-pill" aria-label="${escape(t("qtyAria", { qty: item.qty }))}">×${item.qty}</span>
        </div>
        <div class="visual-dish-body">
          <div class="visual-dish-top">
            <h3>${escape(displayName)}</h3>
            <div class="visual-dish-top-right">
              <strong class="visual-dish-price">${item.voided ? `<s>${money(item.qty * item.price)}</s>` : money(item.qty * item.price)}</strong>
              ${item.voided ? "" : `<button type="button" class="icon-button dish-remove-btn" data-action="ask-remove-item" data-value="${order.id}:${itemIdx}" aria-label="${escape(t("removeItemAria", { name: displayName }))}" title="${escape(t("removeItemTitle"))}">${icon("trash")}</button>`}
            </div>
          </div>
          <div class="visual-badges">
            ${item.voided
              ? `<span class="void-inline-pill">${t("voidedNoCharge")}</span>`
              : `${renderServingBadge(Boolean(item.takeaway), true)}${renderItemBadges(item, true)}`}
          </div>
          ${item.note && !item.voided ? `<div class="visual-note-box">${icon("note")}<span><strong>${t("notePrefix")}</strong> ${escape(itemNoteText(item.note))}</span></div>` : ""}
        </div>
      </div>`;
    }).join("");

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
        <button class="button danger-ghost order-cancel-lg" data-action="ask-cancel-order" data-value="${order.id}" aria-label="${escape(t("cancelOrderAria", { no }))}" title="${escape(t("cancelEntireOrderTitle"))}">${icon("trash")}</button>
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
  const chosen = getStaffCart(state);
  const qty = chosen.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = total(chosen);

  const tablePills = tableIds.map(id => {
    const status = tableStatus(tableOrders(state, id));
    const isCurrent = ui.staffOrderTable === id;
    return `<button type="button" class="table-pill ${isCurrent ? "is-selected" : ""}" data-status="${status}" data-action="staff-select-table" data-value="${id}" role="radio" aria-checked="${isCurrent}">
      <i class="dot ${status}" aria-hidden="true"></i><span>${t("tableName", { table: id })}</span>
    </button>`;
  }).join("");

  const categoryButtons = ["all", ...categories]
    .map(catKey => `<button data-action="staff-category" data-value="${catKey}" class="${ui.staffCategory === catKey ? "is-active" : ""}" aria-pressed="${ui.staffCategory === catKey}">${tCategory(catKey)}</button>`)
    .join("");

  return `<div class="staff-order-page${qty ? " has-staff-cart" : ""}">
    <div class="staff-order-header">
      <div class="staff-order-title-row">
        ${ui.staffOrderReturn ? `<button type="button" class="button secondary back-btn" data-action="back-from-staff-order">${icon("back")}<span>${t("backToTableBtn", { table: ui.staffOrderTable })}</span></button>` : ""}
        <div>
          <h1>${t("staffOrderTitle")}</h1>
          <p>${t("staffOrderDesc")}</p>
        </div>
      </div>
      <div class="staff-table-picker" role="radiogroup" aria-label="${escape(t("pickTableToOrderAria"))}">${tablePills}</div>
    </div>

    <div class="staff-order-grid">
      <section class="staff-order-menu">
        <div class="customer-menu-bar">
          <div class="filters staff-cat-filters" aria-label="${escape(t("menuCategoriesAria"))}">${categoryButtons}</div>
          <label class="search-box staff-menu-search">${icon("search")}<input type="search" id="staff-menu-search" value="${escape(ui.staffMenuQuery)}" placeholder="${escape(t("foodSearchPlaceholder"))}" aria-label="${escape(t("foodSearchAria"))}"></label>
        </div>
        <div class="food-grid staff-food-grid" id="staff-food-grid">${staffMenuGrid(state)}</div>
      </section>

      <aside class="panel staff-cart-panel" aria-label="${escape(t("staffCartAria", { table: ui.staffOrderTable }))}">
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
          <button type="button" class="button primary full staff-submit-btn" data-action="staff-submit-order" ${qty ? "" : "disabled"}>${icon("check")} ${t("submitTableOrderBtn", { table: ui.staffOrderTable })}</button>
        </div>
      </aside>
    </div>

    ${qty ? `<div class="staff-mobile-cart-bar"><button type="button" class="button primary full" data-action="staff-open-cart">${icon("bag")} <span>${t("mobileTableCart", { table: ui.staffOrderTable })} <small>${t("dotItemsCount", { qty })}</small></span><strong>${money(cartTotal)}</strong></button></div>` : ""}
  </div>`;
}

// --- 8.4 Menu Management ---

function menuResults(state) {
  const q = ui.menuQuery.trim().toLowerCase();
  const items = state.menu.filter(item => !q || itemSearchText(item).includes(q));
  if (!items.length) return `<p class="empty">${t("emptyMenuSearch")}</p>`;

  const rows = items.map(item => {
    const displayName = itemName(item);
    return `<div class="menu-row">
      <div class="menu-name">
        ${photo(item, "thumb")}
        <div><strong>${escape(displayName)}</strong><small>${escape(tCategory(item.category))}</small></div>
      </div>
      <strong class="menu-price">${money(item.price)}</strong>
      <div class="menu-controls">
        <button class="availability-switch" type="button" role="switch" aria-checked="${item.available}" aria-label="${escape(t("toggleAvailAria", { name: displayName }))}" data-action="availability" data-value="${item.id}">
          <span class="switch-track" aria-hidden="true"></span>
          <span aria-hidden="true">${item.available ? t("availOn") : t("availOff")}</span>
        </button>
        <button class="icon-button" data-action="edit" data-value="${item.id}" aria-label="${escape(t("editItemAria", { name: displayName }))}">${icon("edit")}</button>
      </div>
    </div>`;
  }).join("");

  return `<div class="menu-table">
    <div class="menu-columns"><span>${t("colDish")}</span><span>${t("colPrice")}</span><span>${t("colStatus")}</span><span></span></div>
    ${rows}
  </div>`;
}

function menusView(state) {
  return `
    <div class="section-head">
      <div><h1>${t("manageMenuTitle")}</h1><p>${t("manageMenuDesc")}</p></div>
      <button class="button primary nowrap" data-action="edit">${icon("plus")} ${t("addMenuBtn")}</button>
    </div>
    <section class="panel menu-panel">
      <label class="search-box">${icon("search")}<input type="search" id="menu-search" value="${escape(ui.menuQuery)}" placeholder="${escape(t("menuSearchPlaceholder"))}" aria-label="${escape(t("menuSearchAria"))}"></label>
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
        image: Number.isInteger(resolvedPhoto.sprite) ? resolvedPhoto.sprite : null,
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
          <strong>${escape(row.name)}</strong>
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

function salesResults(state) {
  const query = ui.salesQuery.trim().toLowerCase();

  if (ui.salesFilter === "void") {
    const voidedOrders = voidedOrdersForPeriod(state).slice().reverse().filter(order => {
      if (!query) return true;
      const text = `${t("tableName", { table: order.table })} โต๊ะ ${order.table} table ${order.table} ${orderNo(order.id)} ${t("voidWholeOrderTag")} ยกเลิก void cancelled ${order.items.map(item => itemSearchText(item)).join(" ")}`.toLowerCase();
      return text.includes(query);
    });

    return voidedOrders.length ? voidedOrders.map(order => {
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
    }).join("") : `<p class="empty">${query ? t("emptyVoidSearch") : t("emptyVoidPeriod")}</p>`;
  }

  const paid = paidOrdersForPeriod(state).slice().reverse().filter(order => {
    const method = order.paymentMethod === "qr" ? "qr" : "cash";
    if (ui.salesFilter !== "all" && method !== ui.salesFilter) return false;
    if (!query) return true;
    const text = `${t("tableName", { table: order.table })} โต๊ะ ${order.table} table ${order.table} ${orderNo(order.id)} ${tPayMethod(method).label} ${paymentMethods[method][0]} ${method} ${order.items.map(item => itemSearchText(item)).join(" ")}`.toLowerCase();
    return text.includes(query);
  });

  return paid.length ? paid.map(order => {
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
  }).join("") : `<p class="empty">${query || ui.salesFilter !== "all" ? t("emptySalesFilter") : t("emptySalesPeriod")}</p>`;
}

function salesView(state) {
  const info = salesPeriodInfo();
  const today = todayKey();
  const yesterday = shiftDateKey(today, -1);
  const paid = paidOrdersForPeriod(state);
  const voidedOrders = voidedOrdersForPeriod(state);
  const cashOrders = paid.filter(order => order.paymentMethod !== "qr");
  const qrOrders = paid.filter(order => order.paymentMethod === "qr");

  const totalAmount = paid.reduce((sum, order) => sum + total(order.items), 0);
  const totalDishes = paid.reduce((sum, order) => sum + activeItemCount(order.items), 0);
  const cashAmount = cashOrders.reduce((sum, order) => sum + total(order.items), 0);
  const qrAmount = qrOrders.reduce((sum, order) => sum + total(order.items), 0);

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
      <button type="button" class="icon-button period-step-btn" data-action="sales-step" data-value="-1" aria-label="${escape(t("prevPeriodAria"))}">${icon("back")}</button>
      <strong class="period-nav-label">${info.title}</strong>
      <button type="button" class="icon-button period-step-btn" data-action="sales-step" data-value="1" aria-label="${escape(t("nextPeriodAria"))}" ${info.isAtPresent ? "disabled" : ""}>${icon("chevron")}</button>
    </div>
    <div class="period-nav-tools">
      ${ui.salesPeriod === "day" ? `
        <button type="button" class="quick-date-btn ${ui.salesDateKey === today ? "is-active" : ""}" data-action="sales-quick-date" data-value="${today}">${t("today")}</button>
        <button type="button" class="quick-date-btn ${ui.salesDateKey === yesterday ? "is-active" : ""}" data-action="sales-quick-date" data-value="${yesterday}">${t("yesterday")}</button>
        <input type="date" id="sales-date-input" class="period-input" value="${ui.salesDateKey}" max="${today}" aria-label="${escape(t("pickDateAria"))}">` : ""}
      ${ui.salesPeriod === "week" ? `
        <button type="button" class="quick-date-btn ${info.isAtPresent ? "is-active" : ""}" data-action="sales-quick-date" data-value="${today}">${t("thisWeek")}</button>` : ""}
      ${ui.salesPeriod === "month" ? `
        <button type="button" class="quick-date-btn ${info.isAtPresent ? "is-active" : ""}" data-action="sales-quick-month" data-value="${today.slice(0, 7)}">${t("thisMonth")}</button>
        <input type="month" id="sales-month-input" class="period-input" value="${ui.salesMonthKey}" max="${today.slice(0, 7)}" aria-label="${escape(t("pickMonthAria"))}">` : ""}
    </div>
  </div>`;

  return `
    <div class="section-head">
      <div><h1>${t("salesTitle")}</h1><p>${t("salesDesc")}</p></div>
      <div class="period-toggle" role="group" aria-label="${escape(t("selectPeriodAria"))}">
        ${periodTabs.map(([key, label]) => `<button type="button" class="period-btn ${ui.salesPeriod === key ? "is-active" : ""}" data-action="sales-period" data-value="${key}" aria-pressed="${ui.salesPeriod === key}">${label}</button>`).join("")}
      </div>
    </div>
    ${dateNavigator}
    <section class="stats stats-top" aria-label="${escape(t("salesStatsAria"))}">
      <div class="stat"><span class="stat-icon olive">${icon("wallet")}</span><div><p>${t("salesTotalStat", { bills: paid.length, dishes: totalDishes })}</p><strong>${money(totalAmount)}</strong></div></div>
      <div class="stat"><span class="stat-icon cash-tone">${icon("banknote")}</span><div><p>${t("salesCashStat", { bills: cashOrders.length })}</p><strong>${money(cashAmount)}</strong></div></div>
      <div class="stat"><span class="stat-icon qr-tone">${icon("qr")}</span><div><p>${t("salesQrStat", { bills: qrOrders.length })}</p><strong>${money(qrAmount)}</strong></div></div>
    </section>
    <section class="panel sales-breakdown-panel" aria-label="${escape(t("salesByDishAria"))}">
      <div class="breakdown-head">
        <h2>${t("salesByDishHead", { period: info.shortLabel })}</h2>
        <span>${t("itemsCount", { count: totalDishes })}</span>
      </div>
      ${menuSalesBreakdown(state, paid)}
    </section>
    <div class="panel sales-panel">
      <div class="sales-top">
        <div class="filters sales-filters" aria-label="${escape(t("filterPayMethodAria"))}">
          ${filters.map(([key, label, count]) => `<button data-action="sales-filter" data-value="${key}" class="${ui.salesFilter === key ? "is-active" : ""}" aria-pressed="${ui.salesFilter === key}">${label} <span class="filter-count">${count}</span></button>`).join("")}
        </div>
        <label class="search-box sales-search">${icon("search")}<input type="search" id="sales-search" value="${escape(ui.salesQuery)}" placeholder="${escape(t("salesSearchPlaceholder"))}" aria-label="${escape(t("salesSearchAria"))}"></label>
      </div>
      <div id="sales-results">${salesResults(state)}</div>
    </div>`;
}

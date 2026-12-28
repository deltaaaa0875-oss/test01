// ============================================================================
// 9. CUSTOMER VIEWS
// หน้าจอฝั่งลูกค้า (สแกน QR สั่งอาหาร)
// ============================================================================

function invalidTableView() {
  return `<div class="customer">
    <header class="customer-head">
      <div class="brand"><span class="brand-mark">${icon("logo")}</span><strong>${t("brandName")}</strong></div>
      <div class="customer-head-actions">${langSwitcher("customer-lang")}</div>
    </header>
    <main class="customer-main">
      <section class="panel invalid-table">
        <span class="invalid-icon">${icon("alert")}</span>
        <h1>${t("invalidTableTitle")}</h1>
        <p>${t("invalidTableBody", { table: escapeHtml(rawTableParam || t("unspecifiedTable")) })}</p>
      </section>
    </main>
  </div>`;
}

function customerMenuGrid(state) {
  const activeCats = getCategories(state);
  if (ui.category !== "all" && !activeCats.includes(ui.category)) {
    ui.category = "all";
  }
  const query = ui.customerQuery.trim().toLowerCase();
  const visible = state.menu.filter(item =>
    item.available
    && (ui.category === "all" || item.category === ui.category)
    && (!query || itemSearchText(item).includes(query))
  );

  if (!visible.length) {
    return `<p class="empty">${query ? t("emptyMenuSearch") : t("emptyCategoryMenu")}</p>`;
  }
  return visible.map(item => renderMenuCard(item, {
    action: "open-item",
    qty: cartQtyForItem(item.id, ui.cart),
    cardAriaKey: "customerCardAria",
    badgeKey: "inCartBadge"
  })).join("");
}

function customerView(state) {
  const chosen = getCart(state);
  const qty = chosen.reduce((sum, item) => sum + item.qty, 0);
  const orders = tableOrders(state, customerTable);

  const activeCats = getCategories(state);
  if (ui.category !== "all" && !activeCats.includes(ui.category)) {
    ui.category = "all";
  }
  const categoryButtons = ["all", ...activeCats]
    .map(catKey => `<button data-action="category" data-value="${escapeHtml(catKey)}" class="${ui.category === catKey ? "is-active" : ""}" aria-pressed="${ui.category === catKey}">${escapeHtml(tCategory(catKey))}</button>`)
    .join("");

  return `<div class="customer${qty ? " has-cart" : ""}">
    <header class="customer-head">
      <div class="brand"><span class="brand-mark">${icon("logo")}</span><strong>${t("brandName")}</strong></div>
      <div class="customer-head-actions">
        <span class="customer-table">${t("tableName", { table: customerTable })}</span>
        <button class="button customer-orders" data-action="my-orders" aria-label="${escapeHtml(t("customerOrdersAria", { table: customerTable, count: orders.length }))}">
          ${icon("receipt")} ${t("customerOrdersBtn")}${orders.length ? `<span data-badge-key="customerOrders" aria-hidden="true">${orders.length}</span>` : ""}
        </button>
      </div>
    </header>
    <main class="customer-main">
      <section class="customer-hero">
        <div class="hero-lang-wrap">${langSwitcher("customer-lang")}</div>
        <div><h1>${t("customerHeroTitle")}</h1><p>${t("customerHeroDesc")}</p></div>
      </section>
      <div class="customer-menu-head">
        <div class="customer-menu-bar">
          <h2 id="customer-menu-title" tabindex="-1">${t("customerMenuHeading")}</h2>
          <label class="search-box customer-search">${icon("search")}<input type="search" id="customer-search" value="${escapeHtml(ui.customerQuery)}" placeholder="${escapeHtml(t("foodSearchPlaceholder"))}" aria-label="${escapeHtml(t("foodSearchAria"))}"></label>
        </div>
        <div class="filters" aria-label="${escapeHtml(t("menuCategoriesAria"))}">${categoryButtons}</div>
      </div>
      <div class="food-grid" id="customer-food-grid">${customerMenuGrid(state)}</div>
    </main>
    ${qty ? `<div class="cart-bar"><button class="button primary full" data-action="cart">${icon("bag")} <span>${t("viewCartBtn")} <small data-badge-key="customerCart">${t("dotItemsCount", { qty })}</small></span><strong>${money(total(chosen))}</strong></button></div>` : ""}
  </div>`;
}

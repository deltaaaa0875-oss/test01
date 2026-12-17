// ============================================================================
// 12. RENDER & EVENT BOOTSTRAP
// ฟังก์ชัน render หลัก และการผูก Event Listeners
// ============================================================================

const staffPageViews = {
  counter: counterView,
  order: staffOrderView,
  menus: menusView,
  sales: salesView
};

function render() {
  const state = readState();
  const focused = document.activeElement;
  const action = focused?.closest("#app") ? focused.dataset.action : null;
  const value = focused?.dataset.value;

  app.innerHTML = invalidTable
    ? invalidTableView()
    : customerTable
      ? customerView(state)
      : staffLayout(staffPageViews[ui.page](state));

  syncToastPosition();

  if (action) {
    const replacement = [...app.querySelectorAll("[data-action]")]
      .find(button => button.dataset.action === action && button.dataset.value === value);
    replacement?.focus({ preventScroll: true });
  }
}

// --- Named DOM Event Handlers ---

function handleDialogBackdropClick(event) {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  const clickedInside = event.clientX >= rect.left
    && event.clientX <= rect.right
    && event.clientY >= rect.top
    && event.clientY <= rect.bottom;
  if (!clickedInside) dialog.close();
}

async function handleClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, value } = button.dataset;
  const handler = actionHandlers[action];
  if (!handler) return;
  await handler({ state: readState(), action, value, button, event });
}

function handleMenuFormSubmit(event) {
  if (event.target.id !== "menu-form") return;
  event.preventDefault();

  if (ui.uploadInProgress) {
    showToast(t("uploadInProgressNotice"));
    return;
  }

  const form = new FormData(event.target);
  const primaryName = String(form.get("name")).trim();
  const input = event.target.elements.namedItem("name");
  if (!primaryName) {
    input.setCustomValidity(t("dishNameRequiredMsg"));
    input.reportValidity();
    return;
  }

  const primaryDesc = String(form.get("description") || "").trim();
  const state = readState();
  const id = event.target.dataset.id;
  const existing = state.menu.find(item => item.id === id);

  const i18n = {};
  for (const entry of LANGS) {
    if (entry.code === currentLang) {
      i18n[entry.code] = { name: primaryName, description: primaryDesc };
    } else {
      i18n[entry.code] = {
        name: String(form.get("name_" + entry.code) || "").trim(),
        description: String(form.get("desc_" + entry.code) || "").trim()
      };
    }
  }

  const canonicalName = i18n.th.name || primaryName;
  const canonicalDesc = i18n.th.description || primaryDesc;
  const rawImageUrl = String(form.get("imageUrl") || "").trim();
  const imageUrl = isValidImageUrl(rawImageUrl) ? rawImageUrl : null;
  const rawImage = form.get("image");
  const image = imageUrl ? null : (rawImage === "" || rawImage === null ? null : Number(rawImage));

  const changes = {
    name: canonicalName,
    category: form.get("category"),
    price: Number(form.get("price")),
    description: canonicalDesc,
    i18n,
    image,
    imageUrl,
    available: form.has("available")
  };

  if (existing) Object.assign(existing, changes);
  else state.menu.push({ id: "m-" + Date.now(), ...changes });

  dialog.close();
  if (!existing) ui.menuQuery = "";
  saveAndRender(state, t("toastMenuSaved"));
}

function handleKeydown(event) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest('.food-card[data-action="open-item"], .food-card[data-action="staff-open-item"]');
  if (!card) return;
  event.preventDefault();
  card.click();
}

function handleInput(event) {
  const { id, value, name } = event.target;
  if (id === "draft-note" && ui.draftItem) {
    ui.draftItem.note = value;
  } else if (id === "staff-menu-search") {
    ui.staffMenuQuery = value;
    document.querySelector("#staff-food-grid").innerHTML = staffMenuGrid(readState());
  } else if (id === "menu-search") {
    ui.menuQuery = value;
    document.querySelector("#menu-results").innerHTML = menuResults(readState());
  } else if (id === "sales-search") {
    ui.salesQuery = value;
    document.querySelector("#sales-results").innerHTML = salesResults(readState());
  } else if (id === "customer-search") {
    ui.customerQuery = value;
    document.querySelector("#customer-food-grid").innerHTML = customerMenuGrid(readState());
  }
  if (name === "name" && event.target.closest("#menu-form")) {
    event.target.setCustomValidity("");
  }
}

async function handleImageFileChange(fileInput) {
  const file = fileInput.files?.[0];
  if (!file) return;

  const statusEl = dialog.querySelector("#menu-upload-status");
  const uploadBtn = dialog.querySelector("#menu-upload-btn");
  const saveBtn = dialog.querySelector("#menu-save-btn");
  const urlInput = dialog.querySelector("#menu-image-url");
  const preview = dialog.querySelector("#menu-upload-preview");
  const previewImg = dialog.querySelector("#menu-upload-img");
  const previewMeta = dialog.querySelector("#menu-upload-meta");

  ui.uploadInProgress = true;
  if (uploadBtn) uploadBtn.disabled = true;
  if (saveBtn) saveBtn.disabled = true;
  if (statusEl) {
    statusEl.textContent = t("uploadingPhotoStatus");
    statusEl.classList.remove("is-error", "is-success");
  }

  try {
    const result = await uploadMenuImageFile(file);
    if (!dialog.open || !dialog.querySelector("#menu-form")) return;
    if (urlInput) urlInput.value = result.url;
    if (previewImg) {
      previewImg.closest(".photo-custom")?.classList.remove("is-broken");
      previewImg.src = result.url;
    }
    if (preview) preview.hidden = false;
    const kb = Math.max(1, Math.round((result.bytes || 0) / 1024));
    if (previewMeta) previewMeta.textContent = formatImageUrlLabel(result.url);
    if (uploadBtn) {
      const labelSpan = uploadBtn.querySelector("span");
      if (labelSpan) labelSpan.textContent = t("changePhotoBtn");
    }
    if (statusEl) {
      statusEl.textContent = t("uploadSuccessMeta", { kb });
      statusEl.classList.add("is-success");
    }
    dialog.querySelectorAll('#menu-form input[name="image"]').forEach(radio => {
      radio.checked = false;
    });
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = err?.message || t("uploadErrFailed");
      statusEl.classList.add("is-error");
    }
  } finally {
    ui.uploadInProgress = false;
    if (uploadBtn) uploadBtn.disabled = false;
    if (saveBtn) saveBtn.disabled = false;
    fileInput.value = "";
  }
}

async function handleChange(event) {
  const target = event.target;
  if (target.id === "menu-image-file") {
    await handleImageFileChange(target);
    return;
  }
  if (target.name === "image" && target.closest("#menu-form")) {
    resetUploadPreviewUI();
    return;
  }
  if (target.id === "qr-table") {
    qrModal(target.value);
    document.querySelector("#qr-table").focus();
  } else if (target.id === "sales-date-input" && target.value) {
    ui.salesDateKey = target.value;
    render();
  } else if (target.id === "sales-month-input" && target.value) {
    ui.salesMonthKey = target.value;
    render();
  }
}

function handleImageError(event) {
  const img = event.target;
  if (img && img.tagName === "IMG" && img.closest(".photo-custom")) {
    img.closest(".photo-custom").classList.add("is-broken");
  }
}

function handleStorageSync(event) {
  if (event.key !== stateKey) return;
  const nextState = readState();
  render();
  if (!dialog.open) return;

  if (dialog.querySelector("#payment-modal-body")) {
    dialog.close();
    showToast(t("toastStorageTableUpdated"));
  } else if (dialog.querySelector(".cart-list") || dialog.querySelector('[data-action="submit-order"]')) {
    const chosen = getCart(nextState);
    if (chosen.length !== ui.cart.length) {
      ui.cart = chosen.map(({ lineId, id, qty, takeaway, size, noodle, options, note }) => ({
        lineId, itemId: id, qty, takeaway, size, noodle, options, note
      }));
      persistCart();
      cartModal(nextState);
      showToast(t("toastStorageCartUnavailable"));
    }
  } else if (customerTable && dialog.querySelector(".customer-order-list")) {
    myOrders(nextState);
  }
}

// --- Bind listeners & start application ---

dialog.addEventListener("close", () => { ui.uploadInProgress = false; });
dialog.addEventListener("click", handleDialogBackdropClick);
document.addEventListener("click", handleClick);
document.addEventListener("submit", handleMenuFormSubmit);
document.addEventListener("keydown", handleKeydown);
document.addEventListener("input", handleInput);
document.addEventListener("change", handleChange);
document.addEventListener("error", handleImageError, true);
window.addEventListener("storage", handleStorageSync);

syncDocumentLang();
render();

// ============================================================================
// 13. RENDER & EVENT BOOTSTRAP
// ฟังก์ชัน render หลัก, การจัดการฟอร์ม/คีย์บอร์ด และการผูก Event Listeners
// ============================================================================

const staffPageViews = {
  counter: counterView,
  order: staffOrderView,
  menus: menusView,
  sales: salesView
};

function render() {
  const state = readState();
  if (document.body?.dataset) {
    document.body.dataset.view = (customerTable || invalidTable) ? "customer" : "staff";
  }
  const focused = document.activeElement;
  const inApp = Boolean(focused && focused.closest?.("#app"));
  const focusedAction = inApp ? focused.dataset?.action : null;
  const focusedValue = inApp ? focused.dataset?.value : null;
  const focusedInputId = inApp && (focused.tagName === "INPUT" || focused.tagName === "TEXTAREA") && focused.id
    ? focused.id
    : null;
  const selectionStart = focusedInputId ? focused.selectionStart : null;
  const selectionEnd = focusedInputId ? focused.selectionEnd : null;

  app.innerHTML = invalidTable
    ? invalidTableView()
    : customerTable
      ? customerView(state)
      : !isStaffUnlocked()
        ? staffPinLockView(state)
        : staffLayout(staffPageViews[ui.page](state), state);

  if (typeof syncLoadedPhotos === "function") syncLoadedPhotos(app);
  if (typeof trackBadgeChanges === "function") trackBadgeChanges(state);

  syncToastPosition(state);

  if (focusedInputId) {
    const replacementInput = app.querySelector(`#${focusedInputId}`);
    if (replacementInput) {
      replacementInput.focus({ preventScroll: true });
      if (typeof selectionStart === "number" && typeof replacementInput.setSelectionRange === "function") {
        try { replacementInput.setSelectionRange(selectionStart, selectionEnd ?? selectionStart); } catch { /* Non-selectable input type */ }
      }
    }
  } else if (focusedAction) {
    const replacement = [...app.querySelectorAll("[data-action]")]
      .find(button => button.dataset.action === focusedAction && button.dataset.value === focusedValue);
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
  if (!customerTable && !invalidTable && !isStaffUnlocked() && !PUBLIC_LOCKED_ACTIONS.has(action)) {
    return;
  }
  const handler = actionHandlers[action];
  if (!handler) return;
  await handler({ state: readState(), action, value, button, event });
}

function handleMenuFormSubmit(event) {
  if (ui.uploadInProgress) {
    showToast(t("uploadInProgressNotice"));
    return;
  }

  const form = new FormData(event.target);
  const primaryName = String(form.get("name")).trim();
  const input = event.target.elements.namedItem("name");
  const priceInput = event.target.elements.namedItem("price");
  const rawPrice = Number(form.get("price"));

  if (typeof validateFormField === "function") {
    const nameValid = input ? validateFormField(input) : Boolean(primaryName);
    const priceValid = priceInput ? validateFormField(priceInput) : (Number.isFinite(rawPrice) && rawPrice > 0);
    if (!nameValid || !priceValid) {
      const firstInvalid = !nameValid ? input : priceInput;
      firstInvalid?.focus?.();
      return;
    }
  } else {
    if (!primaryName) {
      input.setCustomValidity(t("dishNameRequiredMsg"));
      input.reportValidity();
      return;
    }
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      if (priceInput?.setCustomValidity) {
        priceInput.setCustomValidity(t("priceInvalidMsg"));
        priceInput.reportValidity();
      } else {
        showToast(t("priceInvalidMsg"));
      }
      return;
    }
  }
  const price = roundMoney(rawPrice);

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
  const image = null;

  const { hiddenNoodles, customNoodles, disabledNoodles } = readNoodleConfigFromMenuForm(event.target);

  const hiddenSizes = normalizeHiddenSizes(form.getAll("hiddenSize"));
  const hiddenSizeSet = new Set(hiddenSizes);
  const customSizeRaw = [];
  for (const rawId of form.getAll("customSizeId")) {
    const id = String(rawId || "").trim();
    const label = String(form.get("customSizeLabel_" + id) || "").trim();
    const rawVal = String(form.get("sizePrice_" + id) ?? "").trim();
    const fieldEl = event.target.elements.namedItem("sizePrice_" + id);
    const num = Number(rawVal);
    if (form.has("hasSize") && (!rawVal || !Number.isFinite(num) || num <= 0)) {
      if (fieldEl?.setCustomValidity) {
        fieldEl.setCustomValidity(t("priceInvalidMsg"));
        fieldEl.reportValidity();
      } else {
        showToast(t("priceInvalidMsg"));
      }
      fieldEl?.focus?.();
      return;
    }
    if (Number.isFinite(num) && num > 0) {
      customSizeRaw.push({ id, label, price: roundMoney(num) });
    }
  }
  const customSizes = normalizeCustomSizes(customSizeRaw);

  const enabledSizeSet = new Set(form.getAll("enabledSize").map(v => String(v || "").trim()));
  const allSizeIds = [...sizeOptions.filter(opt => !hiddenSizeSet.has(opt.id)).map(opt => opt.id), ...customSizes.map(c => c.id)];
  const disabledSizes = normalizeDisabledSizes(allSizeIds.filter(id => !enabledSizeSet.has(id)), customSizes);

  let finalPrice = price;
  let sizePrices = null;
  if (form.has("hasSize")) {
    sizePrices = {};
    for (const opt of sizeOptions) {
      if (hiddenSizeSet.has(opt.id)) {
        sizePrices[opt.id] = roundMoney(price + opt.extra);
        continue;
      }
      const rawVal = String(form.get("sizePrice_" + opt.id) ?? "").trim();
      const fieldEl = event.target.elements.namedItem("sizePrice_" + opt.id);
      if (rawVal === "") {
        sizePrices[opt.id] = roundMoney(price + opt.extra);
      } else {
        const num = Number(rawVal);
        if (!Number.isFinite(num) || num <= 0) {
          if (fieldEl?.setCustomValidity) {
            fieldEl.setCustomValidity(t("priceInvalidMsg"));
            fieldEl.reportValidity();
          } else {
            showToast(t("priceInvalidMsg"));
          }
          fieldEl?.focus?.();
          return;
        }
        sizePrices[opt.id] = roundMoney(num);
      }
    }
    finalPrice = !hiddenSizeSet.has("regular") && sizePrices.regular ? sizePrices.regular : price;
  }

  const allowTakeaway = form.has("allowTakeaway");
  let takeawayPrice = null;
  if (allowTakeaway && !form.has("hasSize")) {
    const rawTw = String(form.get("takeawayPrice") ?? "").trim();
    const twEl = event.target.elements.namedItem("takeawayPrice");
    if (rawTw !== "") {
      const num = Number(rawTw);
      if (!Number.isFinite(num) || num <= 0) {
        if (twEl?.setCustomValidity) {
          twEl.setCustomValidity(t("priceInvalidMsg"));
          twEl.reportValidity();
        } else {
          showToast(t("priceInvalidMsg"));
        }
        twEl?.focus?.();
        return;
      }
      takeawayPrice = roundMoney(num);
    }
  }

  let takeawaySizePrices = null;
  let takeawayDisabledSizes = [];
  if (allowTakeaway && form.has("hasSize")) {
    const rawTwMap = {};
    const twEnabledSet = new Set(form.getAll("takeawayEnabledSize").map(v => String(v || "").trim()));
    const sizeIdsToCheck = [
      ...sizeOptions.filter(opt => !hiddenSizeSet.has(opt.id)).map(opt => opt.id),
      ...customSizes.map(c => c.id)
    ];
    takeawayDisabledSizes = normalizeTakeawayDisabledSizes(
      sizeIdsToCheck.filter(id => !twEnabledSet.has(id)),
      customSizes
    );
    for (const sId of sizeIdsToCheck) {
      if (!twEnabledSet.has(sId)) continue;
      const rawVal = String(form.get("sizeTakeawayPrice_" + sId) ?? "").trim();
      const fieldEl = event.target.elements.namedItem("sizeTakeawayPrice_" + sId);
      if (rawVal !== "") {
        const num = Number(rawVal);
        if (!Number.isFinite(num) || num <= 0) {
          if (fieldEl?.setCustomValidity) {
            fieldEl.setCustomValidity(t("priceInvalidMsg"));
            fieldEl.reportValidity();
          } else {
            showToast(t("priceInvalidMsg"));
          }
          fieldEl?.focus?.();
          return;
        }
        rawTwMap[sId] = roundMoney(num);
      }
    }
    takeawaySizePrices = normalizeTakeawaySizePrices(rawTwMap, customSizes);
  }

  const activeCats = getCategories(state);
  const rawCategory = String(form.get("category") || "").trim();
  const resolvedCategory = activeCats.includes(rawCategory) ? rawCategory : activeCats[0];
  const changes = {
    name: canonicalName,
    category: resolvedCategory,
    price: finalPrice,
    description: canonicalDesc,
    i18n,
    image,
    imageUrl,
    allowTakeaway,
    hasSize: form.has("hasSize"),
    hasNoodle: form.has("hasNoodle"),
    hasMeat: form.has("hasMeat"),
    hiddenSizes,
    hiddenNoodles,
    customSizes,
    customNoodles,
    disabledNoodles,
    disabledSizes,
    takeawayDisabledSizes,
    available: form.has("available")
  };
  if (sizePrices) {
    changes.sizePrices = sizePrices;
  } else if (existing) {
    delete existing.sizePrices;
  }
  if (takeawayPrice) {
    changes.takeawayPrice = takeawayPrice;
  } else if (existing) {
    delete existing.takeawayPrice;
  }
  if (takeawaySizePrices) {
    changes.takeawaySizePrices = takeawaySizePrices;
  } else if (existing) {
    delete existing.takeawaySizePrices;
  }

  if (existing) Object.assign(existing, changes);
  else state.menu.push({ id: "m-" + Date.now(), ...changes });

  dialog.close();
  if (!existing) {
    ui.menuQuery = "";
    if (ui.menuCategory !== "all" && ui.menuCategory !== resolvedCategory) {
      ui.menuCategory = resolvedCategory;
    }
  }
  saveAndRender(state, t("toastMenuSaved"));
}

function readLiveVoiceFormConfig(form) {
  const saved = readVoiceConfig();
  if (!form) return saved;
  const fd = new FormData(form);
  const rawEngine = String(fd.get("engine") || "");
  const engine = ["neural", "browser", "gemini"].includes(rawEngine) ? rawEngine : "neural";
  const rawRate = Number(fd.get("rate"));
  const rawPitch = Number(fd.get("pitch"));
  const rawVolume = Number(fd.get("volume"));
  return {
    ...saved,
    engine,
    neuralEndpoint: String(fd.get("neuralEndpoint") ?? "").trim(),
    neuralVoice: String(fd.get("neuralVoice") || saved.neuralVoice),
    enabled: fd.has("enabled"),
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
}

function handleSettingsFormSubmit(event) {
  const formId = event.target.id;
  const form = new FormData(event.target);
  const state = readState();

  if (formId === "settings-general-form") {
    const count = clampTableCount(form.get("tableCount"));
    state.settings = { ...(state.settings || {}), tableCount: count };
    const ids = buildTableIds(count);
    if (!ids.includes(ui.selected)) ui.selected = ids[0];
    if (!ids.includes(ui.staffOrderTable)) ui.staffOrderTable = ids[0];
    if (ui.viewingTable && !ids.includes(ui.viewingTable)) ui.viewingTable = null;
    saveAndRender(state, t("toastSettingsSaved"));
    systemSettingsModal(state, "general");
    return;
  }

  if (formId === "settings-pin-form") {
    const currentPinEl = event.target.elements.namedItem("currentPin");
    const newPinEl = event.target.elements.namedItem("newPin");
    const confirmPinEl = event.target.elements.namedItem("confirmPin");
    const currentPin = String(form.get("currentPin") || "").trim();
    const newPin = String(form.get("newPin") || "").trim();
    const confirmPin = String(form.get("confirmPin") || "").trim();

    if (typeof validateFormField === "function") {
      const curOk = currentPinEl ? validateFormField(currentPinEl) : /^\d{4,8}$/.test(currentPin);
      const newOk = newPinEl ? validateFormField(newPinEl) : /^\d{4,8}$/.test(newPin);
      const confOk = confirmPinEl ? validateFormField(confirmPinEl) : (confirmPin.length > 0 && confirmPin === newPin);
      if (!curOk || !newOk || !confOk) {
        if (!curOk) currentPinEl?.focus?.();
        else if (!newOk) {
          newPinEl?.focus?.();
          showToast(t("toastPinFormatInvalid"));
        } else {
          confirmPinEl?.focus?.();
          showToast(t("toastPinMismatch"));
        }
        return;
      }
    }

    if (!verifyStaffPin(currentPin)) {
      if (typeof setFieldValidation === "function" && currentPinEl) {
        setFieldValidation(currentPinEl, { valid: false, message: t("toastPinCurrentWrong") });
      }
      currentPinEl?.focus?.();
      showToast(t("toastPinCurrentWrong"));
      return;
    }
    if (!/^\d{4,8}$/.test(newPin)) {
      showToast(t("toastPinFormatInvalid"));
      newPinEl?.focus?.();
      return;
    }
    if (newPin !== confirmPin) {
      showToast(t("toastPinMismatch"));
      confirmPinEl?.focus?.();
      return;
    }
    updateStaffPin(newPin, state);
    render();
    systemSettingsModal(state, "security");
    const bCfg = typeof readBackendConfig === "function" ? readBackendConfig() : { provider: "local" };
    const isSupabase = bCfg.provider === "supabase" && typeof isBackendConfigured === "function" && isBackendConfigured(bCfg);
    const isRest = bCfg.provider === "rest" && typeof isBackendConfigured === "function" && isBackendConfigured(bCfg);
    if (isSupabase && typeof isStaffBackendSignedIn === "function" && !isStaffBackendSignedIn()) {
      showToast(t("toastPinUpdatedLocalOnly"));
    } else if ((isSupabase || isRest) && typeof flushBackendWriteQueue === "function") {
      showToast(t("toastPinUpdated"));
      flushBackendWriteQueue({ silent: true }).then(res => {
        if (res?.ok && res.remaining === 0) {
          showToast(t("toastPinSyncedCloud"));
        } else if (res?.error) {
          showToast(t("toastPinSyncFail", { error: res.error }));
        }
      }).catch(() => {});
    } else {
      showToast(t("toastPinUpdated"));
    }
    return;
  }

  if (formId === "settings-voice-form") {
    const neuralUrlEl = event.target.elements.namedItem("neuralEndpoint");
    if (typeof validateFormField === "function" && neuralUrlEl && !validateFormField(neuralUrlEl)) {
      neuralUrlEl.focus?.();
      return;
    }
    saveVoiceConfig({
      engine: form.get("engine"),
      neuralEndpoint: form.get("neuralEndpoint"),
      neuralVoice: form.get("neuralVoice"),
      enabled: form.has("enabled"),
      chime: form.has("chime"),
      autoNewOrder: form.has("autoNewOrder"),
      autoStaffOrder: form.has("autoStaffOrder"),
      autoPayment: form.has("autoPayment"),
      detailLevel: form.get("detailLevel"),
      langMode: form.get("langMode"),
      voiceURI: form.get("voiceURI"),
      repeat: Number(form.get("repeat")),
      rate: Number(form.get("rate")),
      pitch: Number(form.get("pitch")),
      volume: Number(form.get("volume")),
      geminiApiKey: form.get("geminiApiKey"),
      geminiModel: form.get("geminiModel"),
      geminiVoice: form.get("geminiVoice")
    });
    refreshVoiceIndicators();
    systemSettingsModal(state, "voice");
    showToast(t("toastSettingsSaved"));
    return;
  }

  if (formId === "settings-sheets-form") {
    const webAppUrlEl = event.target.elements.namedItem("webAppUrl");
    if (typeof validateFormField === "function" && webAppUrlEl && !validateFormField(webAppUrlEl)) {
      webAppUrlEl.focus?.();
      return;
    }
    const savedSheets = saveSheetConfig({
      webAppUrl: form.get("webAppUrl"),
      secretToken: form.get("secretToken"),
      autoSync: form.has("autoSync")
    });
    render();
    systemSettingsModal(state, "sheets");
    if (typeof isStaffBackendSignedIn === "function" && isStaffBackendSignedIn() && typeof pushStaffCloudConfig === "function") {
      pushStaffCloudConfig({ section: "sheets", sheets: savedSheets }).then(res => {
        if (res?.ok) {
          showToast(t("toastStaffConfigSyncedCloud"));
        } else if (res?.missingTable) {
          showToast(t("toastStaffConfigMissingTable"));
        } else if (res && !res.skipped) {
          showToast(t("toastStaffConfigSyncFail", { error: res.error || t("cloudErrFailed") }));
        } else {
          showToast(t("toastSettingsSaved"));
        }
        if (dialog.open && dialog.querySelector("#settings-sheets-form")) {
          systemSettingsModal(readState(), "sheets");
        }
      });
    } else {
      showToast(t("toastSettingsSaved"));
    }
    return;
  }

  if (formId === "settings-cloud-form") {
    const cfg = typeof readLiveCloudFormConfig === "function"
      ? readLiveCloudFormConfig(event.target)
      : {
          provider: String(form.get("provider") || "local").trim(),
          supabaseUrl: String(form.get("supabaseUrl") || "").trim(),
          supabaseAnonKey: String(form.get("supabaseAnonKey") || "").trim(),
          storeId: String(form.get("storeId") || "default").trim() || "default",
          restBaseUrl: String(form.get("restBaseUrl") || "").trim(),
          restPollMs: Number(form.get("restPollMs")) || 5000
        };
    const supabaseUrlEl = event.target.elements.namedItem("supabaseUrl");
    const restUrlEl = event.target.elements.namedItem("restBaseUrl");
    if (cfg.provider === "supabase" && cfg.supabaseUrl && !/^https?:\/\/\S+$/i.test(cfg.supabaseUrl)) {
      if (typeof setFieldValidation === "function" && supabaseUrlEl) {
        setFieldValidation(supabaseUrlEl, { valid: false, message: t("valUrlInvalid") });
      }
      supabaseUrlEl?.focus?.();
      showToast(t("valUrlInvalid"));
      return;
    }
    if (cfg.provider === "rest" && cfg.restBaseUrl && !/^https?:\/\/\S+$/i.test(cfg.restBaseUrl)) {
      if (typeof setFieldValidation === "function" && restUrlEl) {
        setFieldValidation(restUrlEl, { valid: false, message: t("valUrlInvalid") });
      }
      restUrlEl?.focus?.();
      showToast(t("valUrlInvalid"));
      return;
    }
    if (typeof saveBackendConfig === "function") saveBackendConfig(cfg);
    if (typeof initConfiguredBackendAdapter === "function") {
      Promise.resolve(initConfiguredBackendAdapter()).finally(() => {
        if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
        render();
        if (dialog.open && dialog.querySelector("#settings-cloud-form")) {
          systemSettingsModal(readState(), "cloud");
        }
      });
    }
    if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
    render();
    systemSettingsModal(readState(), "cloud");
    showToast(t("toastSettingsSaved"));
    return;
  }

  if (formId === "settings-upload-form") {
    const signedEndpointEl = event.target.elements.namedItem("signedEndpoint");
    if (typeof validateFormField === "function" && signedEndpointEl && !validateFormField(signedEndpointEl)) {
      signedEndpointEl.focus?.();
      return;
    }
    const savedCloud = saveCloudinaryConfig({
      cloudName: form.get("cloudName"),
      uploadPreset: form.get("uploadPreset"),
      folder: form.get("folder"),
      signedEndpoint: form.get("signedEndpoint")
    });
    if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
    systemSettingsModal(state, "upload");
    if (typeof isStaffBackendSignedIn === "function" && isStaffBackendSignedIn() && typeof pushStaffCloudConfig === "function") {
      pushStaffCloudConfig({ section: "cloudinary", cloudinary: savedCloud }).then(res => {
        if (res?.ok) {
          showToast(t("toastStaffConfigSyncedCloud"));
        } else if (res?.missingTable) {
          showToast(t("toastStaffConfigMissingTable"));
        } else if (res && !res.skipped) {
          showToast(t("toastStaffConfigSyncFail", { error: res.error || t("cloudErrFailed") }));
        } else {
          showToast(t("toastSettingsSaved"));
        }
        if (dialog.open && dialog.querySelector("#settings-upload-form")) {
          systemSettingsModal(readState(), "upload");
        }
      });
    } else {
      showToast(t("toastSettingsSaved"));
    }
  }
}

function handleFormSubmit(event) {
  const id = event.target?.id;
  if (id === "menu-form") {
    event.preventDefault();
    handleMenuFormSubmit(event);
    return;
  }
  if (id && id.startsWith("settings-")) {
    event.preventDefault();
    if (!isStaffUnlocked()) return;
    handleSettingsFormSubmit(event);
  }
}

function handleKeydown(event) {
  if (event.key === "Enter" && event.target?.id === "new-category-name") {
    event.preventDefault();
    actionHandlers["add-category"]?.({ state: readState(), value: "inline", event });
    return;
  }
  if (event.key === "Enter" && dialog.open && event.target?.id === "modal-new-category-name") {
    event.preventDefault();
    actionHandlers["add-category"]?.({ state: readState(), value: "modal", event });
    return;
  }
  if (event.key === "Enter" && dialog.open && event.target?.closest?.("#menu-form")) {
    const tid = event.target.id;
    if (tid === "new-custom-size-label" || tid === "new-custom-size-price") {
      event.preventDefault();
      actionHandlers["add-custom-size"]?.({ state: readState(), event });
      return;
    }
    if (tid === "new-custom-noodle-label") {
      event.preventDefault();
      actionHandlers["add-custom-noodle"]?.({ state: readState(), event });
      return;
    }
  }
  // Keyboard PIN entry on staff lock screen
  if (!customerTable && !invalidTable && !isStaffUnlocked() && !dialog.open) {
    const tag = event.target?.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        actionHandlers["pin-digit"]({ value: event.key });
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        actionHandlers["pin-back"]({});
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        actionHandlers["pin-clear"]({});
        return;
      }
      if (event.key === "Enter" && ui.pinBuffer.length >= 4) {
        event.preventDefault();
        actionHandlers["pin-submit"]({});
        return;
      }
    }
  }

  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest?.('.food-card[data-action="open-item"], .food-card[data-action="staff-open-item"]');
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
    const grid = document.querySelector("#staff-food-grid");
    if (grid) {
      grid.innerHTML = staffMenuGrid(readState());
      if (typeof syncLoadedPhotos === "function") syncLoadedPhotos(grid);
    }
  } else if (id === "menu-search") {
    ui.menuQuery = value;
    const results = document.querySelector("#menu-results");
    if (results) {
      results.innerHTML = menuResults(readState());
      if (typeof syncLoadedPhotos === "function") syncLoadedPhotos(results);
    }
  } else if (id === "sales-search") {
    ui.salesQuery = value;
    ui.salesPage = 1;
    const results = document.querySelector("#sales-results");
    if (results) results.innerHTML = salesResults(readState());
  } else if (id === "customer-search") {
    ui.customerQuery = value;
    const grid = document.querySelector("#customer-food-grid");
    if (grid) {
      grid.innerHTML = customerMenuGrid(readState());
      if (typeof syncLoadedPhotos === "function") syncLoadedPhotos(grid);
    }
  } else if (id === "voice-rate-input") {
    const out = document.querySelector("#voice-rate-value");
    if (out) out.textContent = `${Number(value).toFixed(2)}x`;
  } else if (id === "voice-pitch-input") {
    const out = document.querySelector("#voice-pitch-value");
    if (out) out.textContent = `${Number(value).toFixed(2)}x`;
  } else if (id === "voice-volume-input") {
    const out = document.querySelector("#voice-volume-value");
    if (out) out.textContent = `${Math.round(Number(value) * 100)}%`;
  }
  if ((name === "name" || name === "price") && event.target.closest?.("#menu-form")) {
    event.target.setCustomValidity?.("");
    if (typeof validateFormField === "function") validateFormField(event.target);
    if (name === "price") {
      const menuForm = event.target.closest("#menu-form");
      const baseNum = Number(value);
      const regInput = menuForm.elements.namedItem("sizePrice_regular");
      if (regInput) regInput.value = value;
      if (Number.isFinite(baseNum) && baseNum > 0) {
        for (const opt of sizeOptions) {
          if (opt.id === "regular") continue;
          const inp = menuForm.elements.namedItem("sizePrice_" + opt.id);
          if (inp && !inp.dataset.touched) {
            inp.value = String(roundMoney(baseNum + opt.extra));
          }
        }
      }
    }
  }
  if (name === "sizePrice_regular" && event.target.closest?.("#menu-form")) {
    event.target.setCustomValidity?.("");
    const menuForm = event.target.closest("#menu-form");
    const mainPrice = menuForm.elements.namedItem("price");
    if (mainPrice) {
      mainPrice.value = value;
      mainPrice.setCustomValidity?.("");
      if (typeof validateFormField === "function") validateFormField(mainPrice);
    }
  }
  if ((name === "sizePrice_special" || name === "sizePrice_jumbo") && event.target.closest?.("#menu-form")) {
    event.target.dataset.touched = "1";
    event.target.setCustomValidity?.("");
  }
  const pinForm = event.target.closest?.("#settings-pin-form");
  if (pinForm) {
    if (name === "newPin") {
      if (typeof updatePinStrengthUI === "function") updatePinStrengthUI(event.target);
      const confirmInput = pinForm.elements.namedItem("confirmPin");
      if (confirmInput && confirmInput.value && typeof validateFormField === "function") {
        validateFormField(confirmInput);
      }
    }
    if ((name === "currentPin" || name === "newPin" || name === "confirmPin") && typeof validateFormField === "function") {
      validateFormField(event.target);
    }
  }
  if ((name === "webAppUrl" || name === "signedEndpoint" || name === "neuralEndpoint") && typeof validateFormField === "function") {
    validateFormField(event.target);
  }
  if ((name === "supabaseUrl" || name === "restBaseUrl") && typeof setFieldValidation === "function") {
    const trimmed = String(value || "").trim();
    if (!trimmed) {
      setFieldValidation(event.target, { valid: true, message: "", neutral: true });
    } else {
      const ok = /^https?:\/\/\S+$/i.test(trimmed);
      setFieldValidation(event.target, { valid: ok, message: ok ? "" : t("valUrlInvalid") });
    }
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
  const uploadBox = dialog.querySelector(".photo-upload-box");
  const previewImg = dialog.querySelector("#menu-upload-img");
  const previewMeta = dialog.querySelector("#menu-upload-meta");

  ui.uploadInProgress = true;
  if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
  if (uploadBtn) {
    uploadBtn.disabled = true;
    uploadBtn.classList.add("is-loading");
  }
  if (preview) preview.classList.add("is-uploading");
  if (uploadBox) uploadBox.classList.add("is-uploading");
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
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = err?.message || t("uploadErrFailed");
      statusEl.classList.add("is-error");
    }
  } finally {
    ui.uploadInProgress = false;
    if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
    if (uploadBtn) {
      uploadBtn.disabled = false;
      uploadBtn.classList.remove("is-loading");
    }
    if (preview) preview.classList.remove("is-uploading");
    if (uploadBox) uploadBox.classList.remove("is-uploading");
    if (saveBtn) saveBtn.disabled = false;
    fileInput.value = "";
  }
}

async function handleImportSettingsFile(fileInput) {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const result = parseAndApplySettingsJson(text, readState());
    const ids = getTableIds(result.state);
    if (!ids.includes(ui.selected)) ui.selected = ids[0];
    if (!ids.includes(ui.staffOrderTable)) ui.staffOrderTable = ids[0];
    if (ui.viewingTable && !ids.includes(ui.viewingTable)) ui.viewingTable = null;
    saveAndRender(result.state, t("toastSettingsImported"));
    if (typeof refreshVoiceIndicators === "function") refreshVoiceIndicators();
    if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
    if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
    if (typeof initConfiguredBackendAdapter === "function") initConfiguredBackendAdapter();
    if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
    systemSettingsModal(result.state, "data");
  } catch (err) {
    showToast(err?.message || t("toastSettingsImportErr"));
  } finally {
    fileInput.value = "";
  }
}

async function handleImportJsonFile(fileInput) {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const restored = parseAndValidateBackupJson(text);
    let appliedBackupConfig = false;
    if (typeof extractBackupConfig === "function" && typeof applyImportedSettings === "function") {
      try {
        const cfg = extractBackupConfig(text);
        if (cfg) {
          applyImportedSettings(cfg, restored, { preserveExistingSecrets: true });
          appliedBackupConfig = true;
        }
      } catch { /* Ignore partial or legacy backup config errors. */ }
    }
    const ids = getTableIds(restored);
    if (!ids.includes(ui.selected)) ui.selected = ids[0];
    if (!ids.includes(ui.staffOrderTable)) ui.staffOrderTable = ids[0];
    if (ui.viewingTable && !ids.includes(ui.viewingTable)) ui.viewingTable = null;
    saveAndRender(restored, t("toastImportedJson"));
    if (appliedBackupConfig) {
      if (typeof refreshVoiceIndicators === "function") refreshVoiceIndicators();
      if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
      if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
      if (typeof initConfiguredBackendAdapter === "function") initConfiguredBackendAdapter();
      if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
    }
    if (dialog.open) systemSettingsModal(restored, "data");
  } catch (err) {
    showToast(err?.message || t("importErrInvalidJson"));
  } finally {
    fileInput.value = "";
  }
}

async function handleChange(event) {
  const target = event.target;
  if (target.id === "pin-remember-checkbox") {
    ui.pinRemember = Boolean(target.checked);
    return;
  }
  if (target.id === "menu-image-file") {
    await handleImageFileChange(target);
    return;
  }
  if (target.id === "import-settings-file") {
    await handleImportSettingsFile(target);
    return;
  }
  if (target.id === "site-config-include-secrets") {
    const warnEl = dialog.querySelector("#site-config-secrets-warn");
    if (warnEl) warnEl.hidden = !target.checked;
    return;
  }
  if (target.id === "import-json-file") {
    await handleImportJsonFile(target);
    return;
  }
  if (target.name === "allowTakeaway" && target.closest?.("#menu-form")) {
    const menuForm = target.closest("#menu-form");
    const hasSizeChecked = Boolean(menuForm?.elements?.namedItem("hasSize")?.checked);
    const baseTwField = dialog.querySelector("#menu-takeaway-base-price");
    if (baseTwField) baseTwField.hidden = !target.checked || hasSizeChecked;
    dialog.querySelectorAll("#menu-size-sub .size-sub-takeaway").forEach(el => {
      el.hidden = !target.checked;
    });
    return;
  }
  if (target.name === "hasSize" && target.closest?.("#menu-form")) {
    const menuForm = target.closest("#menu-form");
    const sub = dialog.querySelector("#menu-size-sub");
    if (sub) sub.hidden = !target.checked;
    const allowTwChecked = Boolean(menuForm?.elements?.namedItem("allowTakeaway")?.checked);
    const baseTwField = dialog.querySelector("#menu-takeaway-base-price");
    if (baseTwField) baseTwField.hidden = !allowTwChecked || target.checked;
    if (target.checked) {
      const regInput = menuForm?.elements?.namedItem("sizePrice_regular");
      const mainNum = Number(menuForm?.elements?.namedItem("price")?.value);
      if (regInput && !regInput.value && Number.isFinite(mainNum) && mainNum > 0) {
        for (const opt of sizeOptions) {
          const inp = menuForm.elements.namedItem("sizePrice_" + opt.id);
          if (inp) inp.value = String(roundMoney(mainNum + opt.extra));
        }
      }
    }
    return;
  }
  if (target.name === "hasNoodle" && target.closest?.("#menu-form")) {
    const sub = dialog.querySelector("#menu-noodle-sub");
    if (sub) sub.hidden = !target.checked;
    return;
  }
  if (target.name === "takeawayEnabledSize" && target.closest?.("#menu-form")) {
    const wrap = target.closest(".size-sub-takeaway");
    const priceInput = wrap?.querySelector('input[type="number"]');
    if (wrap) wrap.classList.toggle("is-tw-off", !target.checked);
    if (priceInput) {
      priceInput.disabled = !target.checked;
      priceInput.placeholder = target.checked ? t("takeawaySamePlaceholder") : t("dineInOnlyShort");
      if (!target.checked) priceInput.value = "";
    }
    return;
  }
  if (target.name === "enabledSize" && target.closest?.("#menu-form")) {
    const card = target.closest(".size-sub-card");
    if (card) {
      card.classList.toggle("is-available", target.checked);
      card.classList.toggle("is-unavailable", !target.checked);
      const label = card.querySelector(".noodle-stock-label");
      if (label) label.textContent = target.checked ? t("noodleAvailOn") : t("noodleAvailOff");
    }
    const menuForm = target.closest("#menu-form");
    const countEl = dialog.querySelector("#menu-size-sub-count");
    if (menuForm && countEl) {
      const total = menuForm.querySelectorAll('input[name="enabledSize"]').length;
      const avail = menuForm.querySelectorAll('input[name="enabledSize"]:checked').length;
      countEl.textContent = t("sizeAvailCount", { available: avail, total });
      countEl.classList.toggle("is-empty", avail === 0);
    }
    return;
  }
  if (target.name === "enabledNoodle" && target.closest?.("#menu-form")) {
    const chip = target.closest(".noodle-sub-item");
    if (chip) {
      chip.classList.toggle("is-available", target.checked);
      chip.classList.toggle("is-unavailable", !target.checked);
      const label = chip.querySelector(".noodle-stock-label");
      if (label) label.textContent = target.checked ? t("noodleAvailOn") : t("noodleAvailOff");
    }
    const menuForm = target.closest("#menu-form");
    const countEl = dialog.querySelector("#menu-noodle-sub-count");
    if (menuForm && countEl) {
      const total = menuForm.querySelectorAll('input[name="enabledNoodle"]').length;
      const avail = menuForm.querySelectorAll('input[name="enabledNoodle"]:checked').length;
      countEl.textContent = t("noodleAvailCount", { available: avail, total });
      countEl.classList.toggle("is-empty", avail === 0);
    }
    return;
  }
  if (target.id === "backend-provider-select") {
    const cloudForm = target.closest?.("#settings-cloud-form");
    if (cloudForm) {
      const provider = target.value;
      const supaPanel = cloudForm.querySelector("#backend-supabase-panel");
      const restPanel = cloudForm.querySelector("#backend-rest-panel");
      if (supaPanel) supaPanel.hidden = provider !== "supabase";
      if (restPanel) restPanel.hidden = provider !== "rest";
    }
    return;
  }
  const voiceForm = target.closest?.("#settings-voice-form");
  if (voiceForm && (
    target.id === "voice-engine-select"
    || target.id === "voice-neural-url"
    || target.id === "voice-neural-voice"
    || target.id === "voice-select"
    || target.name === "langMode"
    || target.id === "voice-gemini-key"
    || target.id === "voice-gemini-voice"
    || target.id === "voice-gemini-model"
  )) {
    const liveCfg = readLiveVoiceFormConfig(voiceForm);
    const neuralPanel = voiceForm.querySelector("#voice-neural-panel");
    if (neuralPanel) neuralPanel.hidden = liveCfg.engine !== "neural";
    const geminiPanel = voiceForm.querySelector("#voice-gemini-panel");
    if (geminiPanel) geminiPanel.hidden = liveCfg.engine !== "gemini";
    if (typeof refreshVoiceQualityBox === "function") refreshVoiceQualityBox(liveCfg);
    const qBox = voiceForm.querySelector("#voice-quality-box");
    if (qBox && qBox.classList.contains("is-neural")) {
      qBox.classList.remove("is-neural");
      qBox.classList.add("is-natural");
    }
    const testBtn = voiceForm.querySelector('[data-action="test-voice"]');
    if (testBtn) testBtn.disabled = !isVoiceEngineAvailable(liveCfg);
    const noThaiWarn = voiceForm.querySelector("#voice-no-thai-warn");
    if (noThaiWarn) {
      const info = describeActiveVoice(liveCfg);
      noThaiWarn.hidden = !isVoiceSupported()
        || (liveCfg.engine === "neural" && Boolean(liveCfg.neuralEndpoint))
        || (liveCfg.engine === "gemini" && Boolean(liveCfg.geminiApiKey))
        || info.lang !== "th"
        || info.hasThaiVoice;
    }
    return;
  }
  if (target.id === "qr-table") {
    qrModal(target.value);
    document.querySelector("#qr-table")?.focus();
  } else if (target.id === "sales-date-input" && target.value) {
    ui.salesDateKey = target.value;
    ui.salesPage = 1;
    render();
  } else if (target.id === "sales-month-input" && target.value) {
    ui.salesMonthKey = target.value;
    ui.salesPage = 1;
    render();
  }
}

function handleImageLoad(event) {
  const img = event.target;
  if (img && img.tagName === "IMG") {
    const wrap = img.closest?.(".photo-custom");
    if (wrap) {
      wrap.classList.remove("is-loading", "is-broken");
      wrap.classList.add("is-loaded");
    }
  }
}

function handleImageError(event) {
  const img = event.target;
  if (img && img.tagName === "IMG" && img.closest?.(".photo-custom")) {
    const wrap = img.closest(".photo-custom");
    const currentSrc = img.currentSrc || img.src || "";
    const fallbackUrl = typeof stripCloudinaryTransform === "function"
      ? stripCloudinaryTransform(currentSrc)
      : "";
    if (fallbackUrl && fallbackUrl !== currentSrc && img.dataset?.cloudinaryFallbackTried !== "1") {
      if (img.dataset) img.dataset.cloudinaryFallbackTried = "1";
      wrap.classList.remove("is-broken", "is-loaded");
      wrap.classList.add("is-loading");
      img.src = fallbackUrl;
      return;
    }
    wrap.classList.remove("is-loading", "is-loaded");
    wrap.classList.add("is-broken");
  }
}

function handleExternalStateSync(nextState) {
  const state = nextState || reloadStateFromStorage();
  const ids = getTableIds(state);
  if (!ids.includes(ui.selected)) ui.selected = ids[0];
  if (!ids.includes(ui.staffOrderTable)) ui.staffOrderTable = ids[0];
  if (ui.viewingTable && !ids.includes(ui.viewingTable)) ui.viewingTable = null;
  const activeCats = getCategories(state);
  if (ui.category !== "all" && !activeCats.includes(ui.category)) ui.category = "all";
  if (ui.staffCategory !== "all" && !activeCats.includes(ui.staffCategory)) ui.staffCategory = "all";
  if (ui.menuCategory !== "all" && !activeCats.includes(ui.menuCategory)) ui.menuCategory = "all";
  render();
  announceNewOrders(state);
  if (!dialog.open) return;

  if (dialog.querySelector(".category-modal-body")) {
    categoriesModal(state);
  } else if (dialog.querySelector("#payment-modal-body")) {
    dialog.close();
    showToast(t("toastStorageTableUpdated"));
  } else if (dialog.querySelector(".item-modal-body") && ui.draftItem) {
    preserveDialogScroll(() => itemModal(state));
  } else if (dialog.querySelector(".cart-list") || dialog.querySelector('[data-action="submit-order"]')) {
    const chosen = getCart(state);
    if (chosen.length !== ui.cart.length) {
      ui.cart = chosen.map(({ lineId, id, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note }) => ({
        lineId, itemId: id, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note
      }));
      persistCart();
      cartModal(state);
      showToast(t("toastStorageCartUnavailable"));
    } else if (chosen.some(line => line.noodleUnavailable)) {
      cartModal(state);
      showToast(t("toastNoodleUnavailableInCart"));
    } else if (chosen.some(line => line.sizeUnavailable)) {
      cartModal(state);
      showToast(t("toastSizeUnavailableInCart"));
    }
  } else if (customerTable && dialog.querySelector(".customer-order-list")) {
    myOrders(state);
  }
}

// --- Bind listeners & start application ---

dialog.addEventListener("close", () => {
  ui.uploadInProgress = false;
  if (typeof refreshUploadStatusIndicators === "function") refreshUploadStatusIndicators();
});
dialog.addEventListener("click", handleDialogBackdropClick);
document.addEventListener("click", handleClick);
document.addEventListener("submit", handleFormSubmit);
document.addEventListener("keydown", handleKeydown);
document.addEventListener("input", handleInput);
document.addEventListener("change", handleChange);
document.addEventListener("load", handleImageLoad, true);
document.addEventListener("error", handleImageError, true);
DataStore.subscribe(handleExternalStateSync);
if (typeof DataStore.subscribeSyncStatus === "function") {
  DataStore.subscribeSyncStatus(() => {
    if (typeof refreshBackendSyncIndicators === "function") refreshBackendSyncIndicators();
  });
}
window.addEventListener("online", () => {
  if (!customerTable && !invalidTable) flushSheetQueue();
  if (typeof flushBackendWriteQueue === "function") flushBackendWriteQueue();
});
window.addEventListener("beforeunload", () => {
  commitPendingUndoSideEffect();
});

syncDocumentLang();
if (typeof initConfiguredBackendAdapter === "function") {
  initConfiguredBackendAdapter();
}
syncKnownOrderIds(readState());
render();
if (typeof UXInteractions === "object" && UXInteractions?.init) UXInteractions.init();
if (!customerTable && !invalidTable) {
  const unlockOnce = () => {
    unlockVoiceAudio();
    document.removeEventListener("pointerdown", unlockOnce);
    document.removeEventListener("keydown", unlockOnce);
  };
  document.addEventListener("pointerdown", unlockOnce, { once: true });
  document.addEventListener("keydown", unlockOnce, { once: true });
}
if (!customerTable && !invalidTable && !isStaffUnlocked() && ui.pinLockoutUntil > Date.now()) {
  schedulePinLockoutTick();
}
if (!customerTable && !invalidTable && isStaffUnlocked()) {
  Promise.resolve().then(() => flushSheetQueue());
}

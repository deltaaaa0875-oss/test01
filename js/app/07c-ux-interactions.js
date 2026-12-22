// ============================================================================
// 7C. UX MICRO-INTERACTIONS ENGINE
// เครื่องยนต์จัดการ Micro-interactions ทั้ง 15 รูปแบบ (Ripple, Bump, Validation,
// PIN Strength, Button Loading, Copy Flash, Hold-to-Confirm, Swipe, Pull-to-Refresh)
// ============================================================================

const COMMON_WEAK_PINS = new Set([
  "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999",
  "1234", "4321", "12345", "54321", "123456", "654321", "1234567", "12345678",
  "87654321", "2580", "0852", "1212", "1122", "0123", "3210", "9876", "6789"
]);

const RIPPLE_TARGET_SELECTOR =
  ".button, .table-card, .food-card.is-clickable, .nav-button, .stepper button, .pay-method-btn";

const URL_FIELD_NAMES = new Set(["webAppUrl", "signedEndpoint", "neuralEndpoint"]);

const HOLD_CONFIRM_MS = 1150;
const HOLD_SHORT_TAP_MS = 400;

const SWIPE_MAX_OFFSET = 124;
const SWIPE_SNAP_OPEN_OFFSET = 56;
const SWIPE_ACTIVATE_DX = 14;

const PTR_MAX_PULL = 76;
const PTR_TRIGGER_PULL = 58;

const bumpTimers = new WeakMap();
const btnLoadingTimers = new WeakMap();
const copyFlashState = new WeakMap();

let prevBadgeCounts = null;

function _uxText(key) {
  return typeof t === "function" ? t(key) : key;
}

function _uxEscape(value) {
  if (typeof escapeHtml === "function") return escapeHtml(value);
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function _uxIcon(name) {
  return typeof icon === "function" ? icon(name) : "";
}

// --- 1. Motion Preference & Press Ripple ---

function prefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  );
}

function spawnPressRipple(target, clientX, clientY) {
  if (prefersReducedMotion() || !target || target.disabled || typeof document === "undefined") {
    return;
  }
  const rect = target.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) return;

  const size = Math.max(rect.width, rect.height) * 2;
  const x = typeof clientX === "number" ? clientX - rect.left : rect.width / 2;
  const y = typeof clientY === "number" ? clientY - rect.top : rect.height / 2;

  const ripple = document.createElement("span");
  ripple.className = "ux-ripple";
  ripple.setAttribute("aria-hidden", "true");
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x - size / 2}px`;
  ripple.style.top = `${y - size / 2}px`;

  target.appendChild(ripple);
  setTimeout(() => ripple.remove(), 480);
}

// --- 2. Bump Feedback & Badge Change Tracking ---

function bumpElement(el) {
  if (!el || prefersReducedMotion()) return;
  const prevTimer = bumpTimers.get(el);
  if (prevTimer) clearTimeout(prevTimer);

  el.classList.remove("is-bumping");
  void el.offsetWidth;
  el.classList.add("is-bumping");

  const timer = setTimeout(() => {
    el.classList.remove("is-bumping");
    bumpTimers.delete(el);
  }, 360);
  bumpTimers.set(el, timer);
}

function bumpSelectors(selectors) {
  if (typeof document === "undefined") return;
  const list = Array.isArray(selectors) ? selectors : [selectors];
  for (const selector of list) {
    if (!selector) continue;
    document.querySelectorAll(selector).forEach(el => bumpElement(el));
  }
}

function trackBadgeChanges(state) {
  if (typeof document === "undefined") return;
  const orders = Array.isArray(state?.orders) ? state.orders : [];
  const nextCounts = {
    newOrders: orders.filter(o => o.status === "new").length,
    customerCartQty: (typeof ui !== "undefined" && Array.isArray(ui?.cart))
      ? ui.cart.reduce((sum, line) => sum + (Number(line.qty) || 0), 0)
      : 0,
    customerOrdersCount: (typeof customerTable === "string" && customerTable)
      ? orders.filter(o => o.table === customerTable && o.status !== "paid" && o.status !== "void").length
      : 0,
    staffCartQty: (typeof ui !== "undefined" && Array.isArray(ui?.staffCart))
      ? ui.staffCart.reduce((sum, line) => sum + (Number(line.qty) || 0), 0)
      : 0
  };

  if (prevBadgeCounts === null) {
    prevBadgeCounts = nextCounts;
    return;
  }

  const bindings = [
    ["newOrders", "newOrders"],
    ["customerCartQty", "customerCart"],
    ["customerOrdersCount", "customerOrders"],
    ["staffCartQty", "staffCart"]
  ];

  for (const [countKey, attrKey] of bindings) {
    if (nextCounts[countKey] !== prevBadgeCounts[countKey] && nextCounts[countKey] > 0) {
      bumpSelectors(`[data-badge-key="${attrKey}"]`);
    }
  }

  prevBadgeCounts = nextCounts;
}

// --- 3. PIN Strength Evaluator & UI ---

function evaluatePinStrength(pin) {
  const clean = String(pin ?? "").trim();
  if (!clean) {
    return {
      score: 0,
      level: "empty",
      labelKey: "pinStrengthLabel",
      hintKey: "pinStrengthHintLength",
      percent: 0
    };
  }
  if (!/^\d{4,8}$/.test(clean)) {
    return {
      score: 1,
      level: "very-weak",
      labelKey: "pinStrengthVeryWeak",
      hintKey: "pinStrengthHintLength",
      percent: 20
    };
  }

  const isAllSame = /^(\d)\1+$/.test(clean);
  const isSequential =
    "0123456789".includes(clean) || "9876543210".includes(clean);
  const isRepeatingPair = /^(\d{2})\1+$/.test(clean);

  if (COMMON_WEAK_PINS.has(clean) || isAllSame || isSequential || isRepeatingPair) {
    return {
      score: 1,
      level: "very-weak",
      labelKey: "pinStrengthVeryWeak",
      hintKey: "pinStrengthHintCommon",
      percent: 25
    };
  }

  const uniqueCount = new Set(clean).size;
  const len = clean.length;

  if (uniqueCount <= 2) {
    return {
      score: 1,
      level: "very-weak",
      labelKey: "pinStrengthVeryWeak",
      hintKey: "pinStrengthHintCommon",
      percent: 25
    };
  }

  if (
    (len >= 7 && uniqueCount >= 4) ||
    (len >= 6 && uniqueCount >= 5 && !/(\d)\1\1/.test(clean))
  ) {
    return {
      score: 4,
      level: "strong",
      labelKey: "pinStrengthStrong",
      hintKey: "pinStrengthHintStrong",
      percent: 100
    };
  }

  if ((len >= 6 && uniqueCount >= 4) || (len === 5 && uniqueCount === 5)) {
    return {
      score: 3,
      level: "medium",
      labelKey: "pinStrengthMedium",
      hintKey: "pinStrengthHintGood",
      percent: 75
    };
  }

  return {
    score: 2,
    level: "weak",
    labelKey: "pinStrengthWeak",
    hintKey: "pinStrengthHintLonger",
    percent: 50
  };
}

function renderPinStrengthMarkup(pin = "") {
  const info = evaluatePinStrength(pin);
  let bars = "";
  for (let i = 0; i < 4; i++) {
    bars += `<span class="pin-strength-bar${i < info.score ? " is-filled" : ""}"></span>`;
  }
  const badgeText = info.score > 0 ? _uxEscape(_uxText(info.labelKey)) : "";
  return (
    `<div class="pin-strength-head">` +
    `<span class="pin-strength-label">${_uxEscape(_uxText("pinStrengthLabel"))}</span>` +
    `<strong class="pin-strength-level">${badgeText}</strong>` +
    `</div>` +
    `<div class="pin-strength-bars" aria-hidden="true">${bars}</div>` +
    `<small class="pin-strength-hint">${_uxEscape(_uxText(info.hintKey))}</small>`
  );
}

function updatePinStrengthUI(inputEl) {
  if (typeof document === "undefined") return;
  const meter =
    (typeof dialog !== "undefined" && dialog?.querySelector?.("#pin-strength-meter")) ||
    document.querySelector("#pin-strength-meter");
  if (!meter) return;
  const val = inputEl?.value || "";
  const info = evaluatePinStrength(val);
  meter.className = `pin-strength-meter is-${info.level}`;
  meter.innerHTML = renderPinStrengthMarkup(val);
}

// --- 4. Inline Form Validation ---

function setFieldValidation(inputEl, { valid, message = "", neutral = false } = {}) {
  if (!inputEl) return;
  const isValid = Boolean(valid);
  const field = inputEl.closest?.(".field");
  inputEl.setAttribute?.("aria-invalid", isValid ? "false" : "true");

  if (!field) return;
  field.classList.toggle("is-invalid", !isValid);
  field.classList.toggle("is-valid", isValid && !neutral);

  let errorEl = field.querySelector?.(".field-error");
  if (!isValid && message) {
    if (!errorEl && typeof document !== "undefined") {
      errorEl = document.createElement("small");
      errorEl.className = "field-error";
      errorEl.setAttribute("role", "alert");
      field.appendChild(errorEl);
    }
    if (errorEl) errorEl.textContent = message;
  } else if (errorEl) {
    errorEl.remove();
  }
}

function validateFormField(inputEl) {
  if (!inputEl) return true;
  const form = inputEl.form || inputEl.closest?.("form");
  const formId = form?.id || "";
  const name = inputEl.name || "";
  const val = String(inputEl.value ?? "").trim();

  inputEl.setCustomValidity?.("");

  if (formId === "menu-form") {
    if (name === "name") {
      const valid = val.length > 0;
      setFieldValidation(inputEl, { valid, message: valid ? "" : _uxText("dishNameRequiredMsg") });
      return valid;
    }
    if (name === "price") {
      const num = Number(val);
      const valid = val !== "" && Number.isFinite(num) && num >= 1 && num <= 99999;
      setFieldValidation(inputEl, { valid, message: valid ? "" : _uxText("priceInvalidMsg") });
      return valid;
    }
  }

  if (formId === "settings-pin-form") {
    if (name === "currentPin" || name === "newPin") {
      const valid = /^\d{4,8}$/.test(val);
      setFieldValidation(inputEl, { valid, message: valid ? "" : _uxText("toastPinFormatInvalid") });
      return valid;
    }
    if (name === "confirmPin") {
      const newPinInput =
        form?.elements?.namedItem?.("newPin") ||
        form?.querySelector?.('[name="newPin"]');
      const newPinVal = String(newPinInput?.value ?? "").trim();
      const valid = val.length > 0 && val === newPinVal;
      const msg = !val ? _uxText("toastPinFormatInvalid") : _uxText("toastPinMismatch");
      setFieldValidation(inputEl, { valid, message: valid ? "" : msg });
      return valid;
    }
  }

  if (URL_FIELD_NAMES.has(name)) {
    if (val === "") {
      setFieldValidation(inputEl, { valid: true, message: "", neutral: true });
      return true;
    }
    const valid = /^https?:\/\/\S+$/i.test(val);
    setFieldValidation(inputEl, { valid, message: valid ? "" : _uxText("valUrlInvalid") });
    return valid;
  }

  return true;
}

// --- 5. Async Button Loading & Copy Flash Feedback ---

async function withButtonLoading(button, asyncFn, { successMs = 1200 } = {}) {
  if (!button || typeof asyncFn !== "function") {
    return typeof asyncFn === "function" ? asyncFn() : undefined;
  }
  if (button.dataset.loading === "1") return undefined;

  const priorTimer = btnLoadingTimers.get(button);
  if (priorTimer) {
    clearTimeout(priorTimer);
    btnLoadingTimers.delete(button);
  }

  const origHtml = button.innerHTML;
  const origDisabled = Boolean(button.disabled);
  const span = button.querySelector("span");
  const labelText = (span ? span.textContent : button.textContent || "").trim();

  button.dataset.loading = "1";
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.classList.remove("is-btn-success");
  button.classList.add("is-loading");
  button.innerHTML = `<span class="ux-spinner" aria-hidden="true"></span><span>${_uxEscape(labelText)}</span>`;

  try {
    const result = await asyncFn();
    if (button.isConnected !== false) {
      button.classList.remove("is-loading");
      button.classList.add("is-btn-success");
      button.removeAttribute("aria-busy");
      button.innerHTML = `${_uxIcon("check")}<span>${_uxEscape(labelText)}</span>`;

      const timer = setTimeout(() => {
        btnLoadingTimers.delete(button);
        delete button.dataset.loading;
        if (button.isConnected !== false) {
          button.classList.remove("is-btn-success");
          button.innerHTML = origHtml;
          button.disabled = origDisabled;
        }
      }, successMs);
      btnLoadingTimers.set(button, timer);
    } else {
      delete button.dataset.loading;
    }
    return result;
  } catch (err) {
    delete button.dataset.loading;
    button.classList.remove("is-loading", "is-btn-success");
    button.removeAttribute("aria-busy");
    button.innerHTML = origHtml;
    button.disabled = origDisabled;
    throw err;
  }
}

function flashCopySuccess(button, { durationMs = 1800 } = {}) {
  if (!button) return;
  let state = copyFlashState.get(button);
  if (state) {
    if (state.timer) clearTimeout(state.timer);
  } else {
    state = { origHtml: button.innerHTML, timer: null };
    copyFlashState.set(button, state);
  }

  button.classList.add("is-copied");
  button.innerHTML = `${_uxIcon("check")} <span>${_uxEscape(_uxText("copiedShort"))}</span>`;

  state.timer = setTimeout(() => {
    button.classList.remove("is-copied");
    if (button.isConnected !== false) {
      button.innerHTML = state.origHtml;
    }
    copyFlashState.delete(button);
  }, durationMs);
}

// --- 6. Skeleton Image Loading Sync ---

function syncLoadedPhotos(root = document) {
  if (!root || typeof root.querySelectorAll !== "function") return;
  const imgs = root.querySelectorAll(".food-photo.photo-custom img");
  imgs.forEach(img => {
    const wrap = img.closest(".food-photo.photo-custom");
    if (!wrap) return;

    if (img.complete && img.naturalWidth > 0) {
      wrap.classList.remove("is-loading", "is-broken");
      wrap.classList.add("is-loaded");
      return;
    }

    const isLazy = img.getAttribute?.("loading") === "lazy" || img.loading === "lazy";
    if (img.complete && img.naturalWidth === 0 && !isLazy) {
      wrap.classList.remove("is-loading", "is-loaded");
      wrap.classList.add("is-broken");
      return;
    }

    if (img.dataset.uxPhotoBound === "1") return;
    img.dataset.uxPhotoBound = "1";

    img.addEventListener("load", () => {
      wrap.classList.remove("is-loading", "is-broken");
      wrap.classList.add("is-loaded");
    }, { once: true });

    img.addEventListener("error", () => {
      const currentSrc = img.currentSrc || img.src || "";
      const fallbackUrl = typeof stripCloudinaryTransform === "function"
        ? stripCloudinaryTransform(currentSrc)
        : "";
      if (fallbackUrl && fallbackUrl !== currentSrc && img.dataset.cloudinaryFallbackTried !== "1") {
        img.dataset.cloudinaryFallbackTried = "1";
        wrap.classList.remove("is-broken", "is-loaded");
        wrap.classList.add("is-loading");
        img.src = fallbackUrl;
        return;
      }
      wrap.classList.remove("is-loading", "is-loaded");
      wrap.classList.add("is-broken");
    });
  });
}

// --- 7. Delegated Controllers (Ripple, Hold-to-Confirm, Swipe, Pull-to-Refresh) ---

const UXInteractions = {
  _initialized: false,

  init() {
    if (this._initialized || typeof document === "undefined") return;
    this._initialized = true;

    this._initRipple();
    this._initHoldToConfirm();
    this._initSwipeActions();
    this._initPullToRefresh();
  },

  _initRipple() {
    document.addEventListener("pointerdown", event => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      const target = event.target?.closest?.(RIPPLE_TARGET_SELECTOR);
      if (!target || target.disabled) return;
      spawnPressRipple(target, event.clientX, event.clientY);
    }, { passive: true });
  },

  _initHoldToConfirm() {
    let activeHold = null;

    const cancelHold = (notifyShortTap = false) => {
      if (!activeHold) return;
      const { btn, timer, startedAt, fired } = activeHold;
      activeHold = null;
      if (timer) clearTimeout(timer);
      btn.classList.remove("is-holding");
      if (!fired && notifyShortTap && Date.now() - startedAt < HOLD_SHORT_TAP_MS) {
        if (typeof showToast === "function") showToast(_uxText("toastHoldHint"));
      }
    };

    const startHold = btn => {
      if (!btn || btn.disabled) return;
      cancelHold(false);
      btn.style.setProperty("--hold-ms", `${HOLD_CONFIRM_MS}ms`);
      btn.classList.remove("is-holding");
      void btn.offsetWidth;
      btn.classList.add("is-holding");

      const entry = {
        btn,
        startedAt: Date.now(),
        fired: false,
        timer: null
      };

      entry.timer = setTimeout(() => {
        if (activeHold !== entry || entry.fired) return;
        entry.fired = true;
        entry.btn.classList.remove("is-holding");
        activeHold = null;

        const actionName = entry.btn.dataset.holdAction;
        const handler = typeof actionHandlers === "object" ? actionHandlers?.[actionName] : null;
        if (typeof handler === "function") {
          handler({
            state: typeof readState === "function" ? readState() : undefined,
            action: actionName,
            value: entry.btn.dataset.value,
            button: entry.btn,
            confirmed: true
          });
        }
      }, HOLD_CONFIRM_MS);

      activeHold = entry;
    };

    document.addEventListener("pointerdown", event => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      const btn = event.target?.closest?.("[data-hold-action]");
      if (!btn || btn.disabled) return;
      startHold(btn);
    });

    document.addEventListener("pointerup", () => cancelHold(true));
    document.addEventListener("pointercancel", () => cancelHold(false));
    document.addEventListener("pointerleave", event => {
      if (activeHold && event.target === activeHold.btn) cancelHold(false);
    }, true);

    document.addEventListener("keydown", event => {
      if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
      const btn = event.target?.closest?.("[data-hold-action]");
      if (!btn || btn.disabled) return;
      event.preventDefault();
      startHold(btn);
    });

    document.addEventListener("keyup", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (activeHold) cancelHold(true);
    });

    window.addEventListener("blur", () => cancelHold(false));

    document.addEventListener("contextmenu", event => {
      if (event.target?.closest?.("[data-hold-action]")) event.preventDefault();
    });

    document.addEventListener("click", event => {
      const btn = event.target?.closest?.("[data-hold-action]");
      if (btn) event.preventDefault();
    });
  },

  _initSwipeActions() {
    let swipeState = null;

    const getMaxOffset = wrap => {
      const tray = wrap?.querySelector?.(".swipe-tray");
      const width = tray ? tray.offsetWidth : 0;
      if (width > 0) return Math.min(SWIPE_MAX_OFFSET, Math.max(60, width));
      return SWIPE_MAX_OFFSET;
    };

    const closeRow = wrap => {
      if (!wrap) return;
      wrap.classList.remove("is-open", "is-swiping");
      const surface = wrap.querySelector(".swipe-surface");
      if (surface) surface.style.transform = "";
    };

    const closeAllExcept = keepWrap => {
      document.querySelectorAll(".swipe-wrap.is-open").forEach(row => {
        if (row !== keepWrap) closeRow(row);
      });
    };

    document.addEventListener("touchstart", event => {
      if (event.touches.length !== 1) return;
      const wrap = event.target?.closest?.(".swipe-wrap");
      if (!wrap) {
        closeAllExcept(null);
        return;
      }
      if (event.target?.closest?.(".swipe-tray")) return;

      closeAllExcept(wrap);
      const surface = wrap.querySelector(".swipe-surface");
      if (!surface) return;

      const touch = event.touches[0];
      const maxOffset = getMaxOffset(wrap);
      swipeState = {
        wrap,
        surface,
        startX: touch.clientX,
        startY: touch.clientY,
        baseOffset: wrap.classList.contains("is-open") ? -maxOffset : 0,
        maxOffset,
        currentOffset: wrap.classList.contains("is-open") ? -maxOffset : 0,
        locked: false,
        cancelled: false
      };
    }, { passive: true });

    document.addEventListener("touchmove", event => {
      if (!swipeState || swipeState.cancelled || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - swipeState.startX;
      const dy = touch.clientY - swipeState.startY;

      if (!swipeState.locked) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          swipeState.cancelled = true;
          return;
        }
        if (Math.abs(dx) > SWIPE_ACTIVATE_DX && Math.abs(dx) > Math.abs(dy) * 1.3) {
          swipeState.locked = true;
          swipeState.wrap.classList.add("is-swiping");
        } else {
          return;
        }
      }

      const nextOffset = Math.max(-swipeState.maxOffset, Math.min(0, swipeState.baseOffset + dx));
      swipeState.currentOffset = nextOffset;
      swipeState.surface.style.transform = `translateX(${nextOffset}px)`;
      if (event.cancelable) event.preventDefault();
    }, { passive: false });

    const finishSwipe = () => {
      if (!swipeState) return;
      const { wrap, surface, currentOffset, maxOffset, locked } = swipeState;
      swipeState = null;
      wrap.classList.remove("is-swiping");
      if (!locked) return;

      if (-currentOffset >= SWIPE_SNAP_OPEN_OFFSET) {
        wrap.classList.add("is-open");
        surface.style.transform = `translateX(-${maxOffset}px)`;
      } else {
        closeRow(wrap);
      }
    };

    document.addEventListener("touchend", finishSwipe, { passive: true });
    document.addEventListener("touchcancel", finishSwipe, { passive: true });

    document.addEventListener("pointerdown", event => {
      if (event.target?.closest?.(".swipe-tray")) return;
      const wrap = event.target?.closest?.(".swipe-wrap");
      closeAllExcept(wrap);
    }, { passive: true });
  },

  _initPullToRefresh() {
    if (!document.body) return;

    let indicator = document.getElementById("ptr-indicator");
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.id = "ptr-indicator";
      indicator.setAttribute("aria-hidden", "true");
      indicator.innerHTML = `<span class="ptr-icon">${_uxIcon("sync")}</span><span class="ptr-label"></span>`;
      document.body.appendChild(indicator);
    }

    const iconEl = indicator.querySelector(".ptr-icon");
    const labelEl = indicator.querySelector(".ptr-label");

    let startY = 0;
    let startX = 0;
    let pullDist = 0;
    let tracking = false;
    let refreshing = false;

    const resetIndicator = () => {
      indicator.classList.remove("is-dragging", "is-ready", "is-refreshing");
      indicator.style.transform = "";
      indicator.style.opacity = "";
      if (iconEl) iconEl.style.transform = "";
    };

    document.addEventListener("touchstart", event => {
      if (refreshing || event.touches.length !== 1) return;
      if (window.scrollY > 0) return;
      if (typeof dialog !== "undefined" && dialog?.open) return;
      if (event.target?.closest?.(".swipe-wrap, .settings-tabs, input, textarea, select")) return;

      startY = event.touches[0].clientY;
      startX = event.touches[0].clientX;
      pullDist = 0;
      tracking = true;
    }, { passive: true });

    document.addEventListener("touchmove", event => {
      if (!tracking || refreshing || event.touches.length !== 1) return;
      if (window.scrollY > 0) {
        tracking = false;
        resetIndicator();
        return;
      }

      const dy = event.touches[0].clientY - startY;
      const dx = event.touches[0].clientX - startX;

      if (dy <= 0 || Math.abs(dx) > dy) {
        if (pullDist > 0) {
          pullDist = 0;
          resetIndicator();
        }
        return;
      }

      pullDist = Math.min(PTR_MAX_PULL, dy * 0.55);
      const ready = pullDist >= PTR_TRIGGER_PULL;

      indicator.classList.add("is-dragging");
      indicator.classList.toggle("is-ready", ready);
      indicator.style.transform = `translate(-50%, ${pullDist - 48}px)`;
      indicator.style.opacity = String(Math.min(1, pullDist / 32));
      if (iconEl) iconEl.style.transform = `rotate(${Math.round(pullDist * 4)}deg)`;
      if (labelEl) labelEl.textContent = _uxText(ready ? "ptrReleaseLabel" : "ptrPullLabel");

      if (event.cancelable) event.preventDefault();
    }, { passive: false });

    const finishPull = () => {
      if (!tracking) return;
      tracking = false;
      const dist = pullDist;
      pullDist = 0;

      if (dist < PTR_TRIGGER_PULL) {
        resetIndicator();
        return;
      }

      refreshing = true;
      indicator.classList.remove("is-dragging", "is-ready");
      indicator.classList.add("is-refreshing");
      indicator.style.transform = "translate(-50%, 12px)";
      indicator.style.opacity = "1";
      if (iconEl) iconEl.style.transform = "";
      if (labelEl) labelEl.textContent = _uxText("ptrRefreshingLabel");

      try {
        if (typeof reloadStateFromStorage === "function") reloadStateFromStorage();
        if (typeof render === "function") render();
        if (
          typeof isStaffUnlocked === "function" &&
          isStaffUnlocked() &&
          (typeof navigator === "undefined" || navigator.onLine !== false) &&
          typeof isSheetSyncConfigured === "function" &&
          isSheetSyncConfigured() &&
          typeof flushSheetQueue === "function"
        ) {
          Promise.resolve(flushSheetQueue({ silent: true })).catch(() => {});
        }
        if (typeof showToast === "function") showToast(_uxText("toastRefreshed"));
      } finally {
        setTimeout(() => {
          refreshing = false;
          resetIndicator();
        }, 400);
      }
    };

    document.addEventListener("touchend", finishPull, { passive: true });
    document.addEventListener("touchcancel", () => {
      tracking = false;
      pullDist = 0;
      if (!refreshing) resetIndicator();
    }, { passive: true });
  }
};

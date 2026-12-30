// ============================================================================
// 3. SEED DATA, DATASTORE & PERSISTENCE
// ข้อมูลเริ่มต้น, DataStore (cache/migration/archive/backup) และตะกร้า/PIN
// ============================================================================

const seedMenu = [
  { id: "m1", name: "ก๋วยเตี๋ยวเรือหมู", category: "จานหลัก", price: 65, description: "น้ำซุปเข้มข้น หอมเครื่องเทศ เสิร์ฟพร้อมลูกชิ้นหมู", image: null, available: true, hasSize: true, hasNoodle: true, hasMeat: true },
  { id: "m2", name: "ข้าวกะเพราหมูไข่ดาว", category: "จานหลัก", price: 85, description: "กะเพราหมูผัดพริกหอม ๆ กับไข่ดาวกรอบ", image: null, available: true, hasSize: true, hasNoodle: false, hasMeat: true },
  { id: "m3", name: "เกี๊ยวหมูทอด", category: "ของทานเล่น", price: 55, description: "เกี๊ยวไส้หมูกรอบ เสิร์ฟคู่กับน้ำจิ้มหวาน", image: null, available: true, hasSize: false, hasNoodle: false, hasMeat: false },
  { id: "m4", name: "ชาไทยเย็น", category: "เครื่องดื่ม", price: 45, description: "ชาไทยหอมเข้ม ชงกับนมสด", image: null, available: true, hasSize: false, hasNoodle: false, hasMeat: false },
  { id: "m5", name: "ไอศกรีมกะทิ", category: "ของหวาน", price: 49, description: "ไอศกรีมกะทิกลิ่นหอม รสหวานกำลังดี", image: null, available: true, hasSize: false, hasNoodle: false, hasMeat: false },
  { id: "m6", name: "ก๋วยเตี๋ยวต้มยำ", category: "จานหลัก", price: 75, description: "ต้มยำรสจัดจ้าน หอมมะนาวและถั่วคั่ว", image: null, available: true, hasSize: true, hasNoodle: true, hasMeat: true }
];

function normalizeOrderItemMeat(item) {
  let meat = item?.meat && meatMap[item.meat] ? item.meat : null;
  let noodleOverride = null;
  let noodleLabelOverride = null;
  let noodle2Override = null;
  let noodle2LabelOverride = null;
  let sizeOverride = null;
  let sizeLabelOverride = null;
  const rawOptions = Array.isArray(item?.options) ? item.options : [];
  const options = [];
  for (const opt of rawOptions) {
    const trimmed = typeof opt === "string" ? opt.trim() : "";
    const matchMeat = trimmed ? trimmed.match(/^meat:(pork|beef)$/i) : null;
    const matchGaolao = trimmed ? trimmed.match(/^noodle:(gaolao)$/i) : null;
    const matchCustomNoodle = trimmed ? trimmed.match(/^cnoodle:([^:]+):([\s\S]+)$/i) : null;
    const matchNoodle2 = trimmed ? trimmed.match(/^noodle2:([^:]+)$/i) : null;
    const matchCustomNoodle2 = trimmed ? trimmed.match(/^cnoodle2:([^:]+):([\s\S]+)$/i) : null;
    const matchCustomSize = trimmed ? trimmed.match(/^csize:([^:]+):([\s\S]+)$/i) : null;
    if (matchMeat) {
      if (!meat) meat = matchMeat[1].toLowerCase();
    } else if (matchGaolao) {
      noodleOverride = matchGaolao[1].toLowerCase();
    } else if (matchCustomNoodle) {
      noodleOverride = matchCustomNoodle[1].trim();
      noodleLabelOverride = matchCustomNoodle[2].trim().slice(0, 40);
    } else if (matchNoodle2) {
      noodle2Override = matchNoodle2[1].trim().toLowerCase();
    } else if (matchCustomNoodle2) {
      noodle2Override = matchCustomNoodle2[1].trim();
      noodle2LabelOverride = matchCustomNoodle2[2].trim().slice(0, 40);
    } else if (matchCustomSize) {
      sizeOverride = matchCustomSize[1].trim();
      sizeLabelOverride = matchCustomSize[2].trim().slice(0, 40);
    } else {
      options.push(opt);
    }
  }
  return { meat, noodleOverride, noodleLabelOverride, noodle2Override, noodle2LabelOverride, sizeOverride, sizeLabelOverride, options };
}

function extractOrderItemNoodles(item, parsed) {
  const baseList = getSelectedNoodles(item);
  const nextList = [...baseList];
  if (parsed?.noodleOverride) {
    if (nextList.length > 0) nextList[0] = parsed.noodleOverride;
    else nextList.push(parsed.noodleOverride);
  }
  if (parsed?.noodle2Override) {
    nextList.push(parsed.noodle2Override);
  }
  const noodles = normalizeSelectedNoodles(nextList);
  const noodle = noodles[0] || null;
  const labels = normalizeNoodleLabels(item?.noodleLabels, noodle, item?.noodleLabel);
  if (parsed?.noodleOverride && parsed?.noodleLabelOverride) {
    labels[parsed.noodleOverride] = parsed.noodleLabelOverride;
  }
  if (parsed?.noodle2Override && parsed?.noodle2LabelOverride) {
    labels[parsed.noodle2Override] = parsed.noodle2LabelOverride;
  }
  const filteredLabels = {};
  for (const id of noodles) {
    if (!noodleMap[id] && labels[id]) filteredLabels[id] = labels[id];
  }
  const noodleLabel = (noodle && filteredLabels[noodle]) || parsed?.noodleLabelOverride || (typeof item?.noodleLabel === "string" && item.noodleLabel.trim() ? item.noodleLabel.trim().slice(0, 40) : null);
  return {
    noodle,
    noodles,
    noodleLabel,
    noodleLabels: Object.keys(filteredLabels).length ? filteredLabels : null
  };
}

function defaultArchivedSummary() {
  return {
    orderCount: 0,
    voidOrderCount: 0,
    dishCount: 0,
    totalRevenue: 0,
    cashRevenue: 0,
    qrRevenue: 0,
    lastArchivedAt: null
  };
}

function initialState() {
  const siteCfg = typeof getSiteConfig === "function" ? getSiteConfig() : {};
  const tableCount = clampTableCount(siteCfg.tableCount ?? DEFAULT_TABLE_COUNT);
  const disabledNoodles = normalizeDisabledNoodles(siteCfg.disabledNoodles);
  const initialCategories = normalizeCategories(siteCfg.categories, { fallbackToDefault: true });
  const menu = Array.isArray(siteCfg.menu) && siteCfg.menu.length > 0
    ? validateAndMigrateState({ menu: siteCfg.menu, orders: [], settings: { tableCount, disabledNoodles, categories: initialCategories } }).menu
    : structuredClone(seedMenu);
  const multiNoodleCategories = Array.isArray(siteCfg.multiNoodleCategories)
    ? normalizeMultiNoodleCategories(siteCfg.multiNoodleCategories, initialCategories)
    : inferDefaultMultiNoodleCategories(menu, initialCategories);
  const defaultNoodlePreset = normalizeDefaultNoodlePreset(siteCfg.defaultNoodlePreset);

  if (siteCfg.productionMode === true) {
    return {
      schemaVersion: SCHEMA_VERSION,
      settings: { tableCount, disabledNoodles, categories: initialCategories, multiNoodleCategories, defaultNoodlePreset, staffPinHash: "" },
      menu,
      orders: [],
      archivedSummary: defaultArchivedSummary(),
      nextId: 1
    };
  }

  const item = (i, qty, extra = {}) => ({
    name: seedMenu[i].name,
    price: seedMenu[i].price,
    image: seedMenu[i].image,
    qty,
    takeaway: false,
    options: [],
    note: "",
    ...extra
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { tableCount, disabledNoodles, categories: initialCategories, multiNoodleCategories, defaultNoodlePreset, staffPinHash: "" },
    menu,
    orders: [
      {
        id: 1,
        table: "01",
        status: "new",
        items: [
          item(0, 2, { size: "special", noodle: "sen-lek", meat: "pork", price: 80, note: "ไม่เผ็ด ไม่ใส่ผัก" }),
          item(2, 1, { takeaway: true }),
          item(3, 2, { takeaway: true, note: "หวานน้อย" })
        ],
        createdAt: Date.now() - 120000
      },
      {
        id: 2,
        table: "02",
        status: "cooking",
        items: [
          item(1, 2, { size: "special", meat: "pork", price: 100, note: "เผ็ดมาก" })
        ],
        createdAt: Date.now() - 480000
      },
      {
        id: 3,
        table: "04",
        status: "served",
        items: [
          item(5, 2, { size: "regular", noodle: "bamee", meat: "beef", takeaway: true, note: "แยกน้ำ ไม่ถั่วงอก" }),
          item(3, 1)
        ],
        createdAt: Date.now() - 1260000
      },
      {
        id: 4,
        table: "07",
        status: "cooking",
        items: [
          item(0, 1, { size: "jumbo", noodle: "sen-mee", meat: "beef", price: 95 }),
          item(1, 1, { size: "regular", meat: "pork", takeaway: true, note: "ไม่เผ็ด" })
        ],
        createdAt: Date.now() - 360000
      }
    ],
    archivedSummary: defaultArchivedSummary(),
    nextId: 5
  };
}

// --- Schema v2 Validation & Migration ---

function safeMoneyRound(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function validateAndMigrateState(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return initialState();
  }

  const rawMenu = Array.isArray(raw.menu) ? raw.menu : structuredClone(seedMenu);
  const explicitCategories = Array.isArray(raw.settings?.categories)
    ? normalizeCategories(raw.settings.categories, { fallbackToDefault: false })
    : [];
  const activeCategories = explicitCategories.length > 0
    ? explicitCategories
    : normalizeCategories([
        ...DEFAULT_CATEGORIES,
        ...rawMenu.map(entry => (entry && typeof entry === "object" ? entry.category : ""))
      ], { fallbackToDefault: true });

  const menu = rawMenu
    .filter(entry => entry && typeof entry === "object")
    .map((entry, idx) => {
      const parsedPrice = safeMoneyRound(entry.price);
      const price = parsedPrice > 0 ? parsedPrice : 1;
      const rawCat = typeof entry.category === "string" ? entry.category.trim() : "";
      const category = activeCategories.includes(rawCat) ? rawCat : activeCategories[0];
      const base = {
        ...entry,
        id: String(entry.id || `m-migrated-${idx + 1}`),
        name: String(entry.name || "").trim() || `Menu ${idx + 1}`,
        category,
        price,
        description: String(entry.description || ""),
        available: entry.available !== false
      };
      base.hasSize = typeof entry.hasSize === "boolean" ? entry.hasSize : inferDefaultHasSize(base);
      base.hasNoodle = typeof entry.hasNoodle === "boolean" ? entry.hasNoodle : inferDefaultHasNoodle(base);
      base.hasMeat = typeof entry.hasMeat === "boolean" ? entry.hasMeat : inferDefaultHasMeat(base);
      base.customSizes = normalizeCustomSizes(entry.customSizes);
      base.customNoodles = normalizeCustomNoodles(entry.customNoodles);
      base.hiddenSizes = normalizeHiddenSizes(entry.hiddenSizes);
      base.hiddenNoodles = normalizeHiddenNoodles(entry.hiddenNoodles);
      base.disabledNoodles = normalizeDisabledNoodles(entry.disabledNoodles, base.customNoodles);
      base.disabledSizes = normalizeDisabledSizes(entry.disabledSizes, base.customSizes);
      const normalizedSizePrices = base.hasSize ? normalizeSizePrices(entry.sizePrices, price) : null;
      if (normalizedSizePrices) {
        base.sizePrices = normalizedSizePrices;
      } else {
        delete base.sizePrices;
      }
      base.allowTakeaway = entry.allowTakeaway !== false;
      const normalizedTwPrice = base.allowTakeaway && !base.hasSize ? normalizeTakeawayPrice(entry.takeawayPrice) : null;
      if (normalizedTwPrice) {
        base.takeawayPrice = normalizedTwPrice;
      } else {
        delete base.takeawayPrice;
      }
      const normalizedTwSizes = base.allowTakeaway && base.hasSize
        ? normalizeTakeawaySizePrices(entry.takeawaySizePrices, base.customSizes)
        : null;
      if (normalizedTwSizes) {
        base.takeawaySizePrices = normalizedTwSizes;
      } else {
        delete base.takeawaySizePrices;
      }
      base.takeawayDisabledSizes = base.allowTakeaway && base.hasSize
        ? normalizeTakeawayDisabledSizes(entry.takeawayDisabledSizes, base.customSizes)
        : [];
      return base;
    });

  const validStatuses = new Set(["new", "cooking", "served", "paid", "void"]);
  const rawOrders = Array.isArray(raw.orders) ? raw.orders : [];
  let maxOrderId = 0;
  let maxOrderTableNum = MIN_TABLE_COUNT;

  const orders = rawOrders
    .filter(order => order && typeof order === "object")
    .map((order, idx) => {
      const id = Number.isInteger(order.id) && order.id > 0 ? order.id : idx + 1;
      if (id > maxOrderId) maxOrderId = id;
      const rawTable = String(order.table || "01").trim();
      const table = /^\d{1,2}$/.test(rawTable) ? rawTable.padStart(2, "0") : rawTable;
      const tNum = Number(table);
      if (Number.isInteger(tNum) && tNum > maxOrderTableNum && tNum <= MAX_TABLE_COUNT) {
        maxOrderTableNum = tNum;
      }
      const status = validStatuses.has(order.status) ? order.status : "new";
      const items = (Array.isArray(order.items) ? order.items : [])
        .filter(item => item && typeof item === "object")
        .map(item => {
          const parsed = normalizeOrderItemMeat(item);
          const { meat, sizeOverride, sizeLabelOverride, options } = parsed;
          const { noodle, noodles, noodleLabel, noodleLabels } = extractOrderItemNoodles(item, parsed);
          const resolvedSizeLabel = sizeLabelOverride || (typeof item.sizeLabel === "string" && item.sizeLabel.trim() ? item.sizeLabel.trim().slice(0, 40) : null);
          return {
            ...item,
            name: String(item.name || ""),
            price: Math.max(0, safeMoneyRound(item.price)),
            qty: Math.max(1, Math.floor(Number(item.qty) || 1)),
            takeaway: Boolean(item.takeaway),
            ...(noodle ? { noodle } : {}),
            ...(noodles.length ? { noodles } : {}),
            ...(noodleLabel ? { noodleLabel } : {}),
            ...(noodleLabels ? { noodleLabels } : {}),
            ...(sizeOverride ? { size: sizeOverride } : {}),
            ...(resolvedSizeLabel ? { sizeLabel: resolvedSizeLabel } : {}),
            meat,
            options,
            note: String(item.note || "")
          };
        });
      return {
        ...order,
        id,
        table,
        status,
        items,
        createdAt: Number(order.createdAt) || Date.now()
      };
    });

  const requestedCount = clampTableCount(raw.settings?.tableCount ?? DEFAULT_TABLE_COUNT);
  const tableCount = clampTableCount(Math.max(requestedCount, maxOrderTableNum));
  const disabledNoodles = normalizeDisabledNoodles(raw.settings?.disabledNoodles);
  const staffPinHash = normalizePinHash(raw.settings?.staffPinHash);

  const rawArchived = raw.archivedSummary && typeof raw.archivedSummary === "object"
    ? raw.archivedSummary
    : {};
  const archivedSummary = {
    orderCount: Math.max(0, Math.floor(Number(rawArchived.orderCount) || 0)),
    voidOrderCount: Math.max(0, Math.floor(Number(rawArchived.voidOrderCount) || 0)),
    dishCount: Math.max(0, Math.floor(Number(rawArchived.dishCount) || 0)),
    totalRevenue: Math.max(0, safeMoneyRound(rawArchived.totalRevenue)),
    cashRevenue: Math.max(0, safeMoneyRound(rawArchived.cashRevenue)),
    qrRevenue: Math.max(0, safeMoneyRound(rawArchived.qrRevenue)),
    lastArchivedAt: Number(rawArchived.lastArchivedAt) || null
  };

  const multiNoodleCategories = Array.isArray(raw.settings?.multiNoodleCategories)
    ? normalizeMultiNoodleCategories(raw.settings.multiNoodleCategories, activeCategories)
    : inferDefaultMultiNoodleCategories(menu, activeCategories);
  const defaultNoodlePreset = normalizeDefaultNoodlePreset(raw.settings?.defaultNoodlePreset);

  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { tableCount, disabledNoodles, categories: activeCategories, multiNoodleCategories, defaultNoodlePreset, staffPinHash },
    menu,
    orders,
    archivedSummary,
    nextId: Math.max(Math.floor(Number(raw.nextId) || 1), maxOrderId + 1)
  };
}

// --- Pluggable DataStore + O(1) Memory Cache + BroadcastChannel ---

const syncChannel = typeof BroadcastChannel === "function"
  ? new BroadcastChannel(syncChannelName)
  : null;

const LocalStorageAdapter = {
  name: "localStorage",
  load() {
    let saved = null;
    try {
      saved = localStorage.getItem(stateKey);
    } catch {
      return initialState();
    }
    if (!saved) return initialState();
    try {
      return validateAndMigrateState(JSON.parse(saved));
    } catch {
      try { localStorage.setItem(corruptBackupKey, saved); } catch { /* Ignore backup failure. */ }
      return initialState();
    }
  },
  save(next) {
    try {
      localStorage.setItem(stateKey, JSON.stringify(next));
      try { syncChannel?.postMessage({ type: "state-updated", ts: Date.now() }); } catch { /* Ignore channel errors. */ }
      return true;
    } catch {
      return false;
    }
  },
  subscribe(listener) {
    const onStorage = event => {
      if (event.key === stateKey) listener();
    };
    const onMessage = event => {
      if (event?.data?.type === "state-updated") listener();
    };
    window.addEventListener("storage", onStorage);
    syncChannel?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("storage", onStorage);
      syncChannel?.removeEventListener("message", onMessage);
    };
  }
};

const DataStore = (() => {
  let adapter = LocalStorageAdapter;
  let cachedState = null;
  let isLoaded = false;
  let unsubscribeAdapter = null;
  const listeners = new Set();
  const syncStatusListeners = new Set();

  function defaultSyncStatus() {
    return {
      provider: "local",
      state: "local",
      pendingCount: 0,
      lastSyncedAt: null,
      lastError: "",
      authEmail: ""
    };
  }

  function getSyncStatus() {
    if (adapter && typeof adapter.getSyncStatus === "function") {
      try {
        const status = adapter.getSyncStatus();
        if (status && typeof status === "object") {
          return { ...defaultSyncStatus(), ...status };
        }
      } catch { /* Fall back to default sync status. */ }
    }
    return defaultSyncStatus();
  }

  function notifySyncStatus(status) {
    const payload = status && typeof status === "object"
      ? { ...defaultSyncStatus(), ...status }
      : getSyncStatus();
    syncStatusListeners.forEach(fn => {
      try { fn(payload); } catch { /* Isolate sync status subscriber errors. */ }
    });
    return payload;
  }

  function subscribeSyncStatus(listener) {
    if (typeof listener !== "function") return () => {};
    syncStatusListeners.add(listener);
    return () => syncStatusListeners.delete(listener);
  }

  function bindAdapterSubscription() {
    if (typeof unsubscribeAdapter === "function") {
      unsubscribeAdapter();
      unsubscribeAdapter = null;
    }
    if (typeof adapter.subscribe === "function") {
      unsubscribeAdapter = adapter.subscribe(() => {
        const next = reload();
        listeners.forEach(fn => {
          try { fn(next); } catch { /* Isolate subscriber errors. */ }
        });
      });
    }
  }

  function read() {
    if (!isLoaded || !cachedState) {
      cachedState = validateAndMigrateState(adapter.load());
      isLoaded = true;
      syncCustomerTableContext(cachedState);
      syncLocalPinFromState(cachedState);
    }
    return cachedState;
  }

  function reload() {
    cachedState = validateAndMigrateState(adapter.load());
    isLoaded = true;
    syncCustomerTableContext(cachedState);
    syncLocalPinFromState(cachedState);
    return cachedState;
  }

  function save(next) {
    const normalized = next && next.schemaVersion === SCHEMA_VERSION
      ? next
      : validateAndMigrateState(next);
    cachedState = normalized;
    isLoaded = true;
    syncCustomerTableContext(normalized);
    syncLocalPinFromState(normalized);
    return Boolean(adapter.save(normalized));
  }

  async function commitOrderAsync(orderDraft) {
    const rawTable = String(orderDraft?.table || "01").trim();
    const table = /^\d{1,2}$/.test(rawTable) ? rawTable.padStart(2, "0") : rawTable;
    const items = Array.isArray(orderDraft?.items) ? structuredClone(orderDraft.items) : [];
    const createdAt = Number(orderDraft?.createdAt) || Date.now();
    if (!items.length) {
      return { ok: false, order: null, synced: false, queued: false, error: "Order has no items" };
    }

    if (adapter && typeof adapter.createOrder === "function") {
      try {
        const result = await adapter.createOrder({
          ...orderDraft,
          table,
          items,
          createdAt
        });
        if (result && result.ok && result.order) {
          cachedState = validateAndMigrateState(adapter.load());
          isLoaded = true;
          syncCustomerTableContext(cachedState);
          return {
            ok: true,
            order: result.order,
            synced: Boolean(result.synced),
            queued: Boolean(result.queued),
            error: result.error ? String(result.error) : ""
          };
        }
        return {
          ok: false,
          order: result?.order || null,
          synced: false,
          queued: Boolean(result?.queued),
          error: result?.error ? String(result.error) : "Failed to create order"
        };
      } catch (err) {
        return {
          ok: false,
          order: null,
          synced: false,
          queued: false,
          error: err?.message ? String(err.message) : String(err)
        };
      }
    }

    const state = read();
    const id = state.nextId++;
    const order = {
      id,
      table,
      status: "new",
      items,
      createdAt
    };
    state.orders.push(order);
    save(state);
    return { ok: true, order, synced: false, queued: false };
  }

  async function resetOrdersAndSales(nextState) {
    const normalized = validateAndMigrateState({
      ...nextState,
      orders: [],
      archivedSummary: defaultArchivedSummary(),
      nextId: 1
    });

    if (adapter && typeof adapter.resetOrdersAndSales === "function") {
      try {
        const result = await adapter.resetOrdersAndSales(normalized);
        if (result && result.ok) {
          cachedState = validateAndMigrateState(adapter.load());
          isLoaded = true;
          syncCustomerTableContext(cachedState);
          return result;
        }
        return {
          ok: false,
          authRequired: Boolean(result?.authRequired),
          error: result?.error ? String(result.error) : "Failed to reset orders"
        };
      } catch (err) {
        return {
          ok: false,
          error: err?.message ? String(err.message) : String(err)
        };
      }
    }

    save(normalized);
    return { ok: true, synced: false, sequenceReset: true };
  }

  function useAdapter(customAdapter) {
    if (!customAdapter || typeof customAdapter.load !== "function" || typeof customAdapter.save !== "function") {
      throw new Error("DataStore adapter must implement load() and save().");
    }
    const prevAdapter = adapter;
    adapter = customAdapter;
    isLoaded = false;
    cachedState = null;
    bindAdapterSubscription();
    if (prevAdapter && prevAdapter !== customAdapter && typeof prevAdapter.destroy === "function") {
      try { prevAdapter.destroy(); } catch { /* Ignore previous adapter teardown errors. */ }
    }
    const state = reload();
    notifySyncStatus(getSyncStatus());
    if (typeof render === "function") render();
    return state;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  bindAdapterSubscription();

  return {
    read,
    peek: () => cachedState,
    reload,
    save,
    commitOrderAsync,
    resetOrdersAndSales,
    useAdapter,
    getAdapter: () => adapter,
    subscribe,
    getSyncStatus,
    subscribeSyncStatus,
    notifySyncStatus
  };
})();

function readState() {
  return DataStore.read();
}

function reloadStateFromStorage() {
  return DataStore.reload();
}

function saveState(next) {
  return DataStore.save(next);
}

let storageAvailable = saveState(readState());

// --- Storage Quota, Archive, Backup JSON & CSV Export ---

function getStorageUsageInfo() {
  let usedBytes = 0;
  try {
    const keys = [
      stateKey,
      sheetsQueueKey,
      cloudinaryConfigKey,
      sheetsConfigKey,
      staffPinHashKey,
      voiceConfigKey,
      backendConfigKey,
      backendWriteQueueKey,
      backendCacheKey
    ];
    for (const key of keys) {
      const val = localStorage.getItem(key);
      if (val) usedBytes += new TextEncoder().encode(val).length;
    }
  } catch { /* Ignore storage errors. */ }
  const ratio = Math.min(1, usedBytes / STORAGE_QUOTA_BYTES);
  return {
    usedBytes,
    usedKb: Math.max(1, Math.round(usedBytes / 1024)),
    limitKb: Math.round(STORAGE_QUOTA_BYTES / 1024),
    limitBytes: STORAGE_QUOTA_BYTES,
    ratio,
    percent: Math.round(ratio * 100),
    isWarning: ratio >= STORAGE_WARN_RATIO
  };
}

function archiveOldOrders(state, olderThanDays = 30) {
  const days = Math.max(0, Number(olderThanDays) || 0);
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const kept = [];
  const archived = [];

  for (const order of state.orders) {
    const isClosed = order.status === "paid" || order.status === "void";
    const closedAt = order.paidAt || order.voidedAt || order.createdAt || 0;
    if (isClosed && closedAt < cutoff) {
      archived.push(order);
    } else {
      kept.push(order);
    }
  }

  if (!archived.length) {
    return { archivedOrders: [], count: 0 };
  }

  if (!state.archivedSummary) state.archivedSummary = defaultArchivedSummary();

  for (const order of archived) {
    if (order.status === "void") {
      state.archivedSummary.voidOrderCount += 1;
      continue;
    }
    const orderTotal = safeMoneyRound(
      order.items.reduce((sum, item) => sum + (item.voided ? 0 : item.price * item.qty), 0)
    );
    const dishes = order.items.reduce((sum, item) => sum + (item.voided ? 0 : item.qty), 0);
    state.archivedSummary.orderCount += 1;
    state.archivedSummary.dishCount += dishes;
    state.archivedSummary.totalRevenue = safeMoneyRound(state.archivedSummary.totalRevenue + orderTotal);
    if (order.paymentMethod === "qr") {
      state.archivedSummary.qrRevenue = safeMoneyRound(state.archivedSummary.qrRevenue + orderTotal);
    } else {
      state.archivedSummary.cashRevenue = safeMoneyRound(state.archivedSummary.cashRevenue + orderTotal);
    }
  }

  state.archivedSummary.lastArchivedAt = Date.now();
  state.orders = kept;
  return { archivedOrders: archived, count: archived.length };
}

function resetOrdersAndSalesData(state) {
  const clearedOrders = Array.isArray(state?.orders) ? state.orders.length : 0;
  const prevArchived = state?.archivedSummary || defaultArchivedSummary();
  const clearedArchived = (Number(prevArchived.orderCount) || 0) + (Number(prevArchived.voidOrderCount) || 0);
  state.orders = [];
  state.archivedSummary = defaultArchivedSummary();
  state.nextId = 1;
  return { clearedOrders, clearedArchived };
}

function serializeBackupJson(state) {
  return JSON.stringify({
    exportedAt: new Date().toISOString(),
    app: "krua-na-soi-pos",
    schemaVersion: SCHEMA_VERSION,
    config: collectAllSettings(state, { includeSecrets: false, includeMenu: false }),
    state
  }, null, 2);
}

function extractBackupConfig(rawText) {
  try {
    const parsed = JSON.parse(String(rawText || ""));
    if (parsed && typeof parsed === "object" && parsed.config && typeof parsed.config === "object" && !Array.isArray(parsed.config)) {
      return parsed.config;
    }
  } catch { /* Ignore invalid JSON. */ }
  return null;
}

function collectAllSettings(state = readState(), { includeSecrets = false, includeMenu = false, productionMode = true } = {}) {
  const siteCfg = typeof getSiteConfig === "function" ? getSiteConfig() : {};
  const cloudCfg = readCloudinaryConfig();
  const sheetsRaw = typeof readSheetConfig === "function"
    ? readSheetConfig()
    : { webAppUrl: "", autoSync: true, secretToken: "" };
  const sheets = {
    webAppUrl: String(sheetsRaw?.webAppUrl || "").trim(),
    autoSync: sheetsRaw?.autoSync !== false,
    secretToken: includeSecrets ? String(sheetsRaw?.secretToken || "").trim() : ""
  };
  const backendRaw = typeof readBackendConfig === "function"
    ? readBackendConfig()
    : {
        ...BACKEND_DEFAULTS,
        ...(siteCfg.backend && typeof siteCfg.backend === "object" && !Array.isArray(siteCfg.backend) ? siteCfg.backend : {})
      };
  const backendProviderRaw = String(backendRaw?.provider || "local").trim().toLowerCase();
  const backend = {
    provider: ["local", "supabase", "rest"].includes(backendProviderRaw) ? backendProviderRaw : "local",
    supabaseUrl: String(backendRaw?.supabaseUrl || "").trim(),
    supabaseAnonKey: String(backendRaw?.supabaseAnonKey || "").trim(),
    storeId: String(backendRaw?.storeId || "default").trim() || "default",
    restBaseUrl: String(backendRaw?.restBaseUrl || "").trim(),
    restPollMs: Math.max(1000, Math.min(60000, Math.floor(Number(backendRaw?.restPollMs) || BACKEND_DEFAULTS.restPollMs)))
  };
  const voiceRaw = typeof readVoiceConfig === "function" ? readVoiceConfig() : {};
  const voice = voiceRaw && typeof voiceRaw === "object" && !Array.isArray(voiceRaw) ? { ...voiceRaw } : {};
  if (!includeSecrets) {
    voice.geminiApiKey = "";
  }
  const menu = includeMenu ? structuredClone(Array.isArray(state?.menu) ? state.menu : []) : null;

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    productionMode: Boolean(productionMode),
    tableCount: clampTableCount(state?.settings?.tableCount ?? siteCfg.tableCount ?? DEFAULT_TABLE_COUNT),
    disabledNoodles: getDisabledNoodles(state),
    categories: getCategories(state),
    multiNoodleCategories: getMultiNoodleCategories(state),
    defaultNoodlePreset: getDefaultNoodlePreset(state),
    staffPinHash: getActivePinHash(),
    cloudinary: {
      cloudName: cloudCfg.cloudName,
      uploadPreset: cloudCfg.uploadPreset,
      folder: cloudCfg.folder,
      signedEndpoint: cloudCfg.signedEndpoint
    },
    sheets,
    backend,
    voice,
    menu
  };
}

function buildSiteConfigJs(state = readState(), { includeSecrets = false, includeMenu = true, productionMode = true } = {}) {
  const cfg = collectAllSettings(state, { includeSecrets, includeMenu, productionMode });
  const safeJson = JSON.stringify(cfg, null, 2).replace(/<\/(script)/gi, "<\\/$1");
  return [
    "// ============================================================================",
    "// เตี๋ยวเรือโกบอยด์ · สาขา 8 ป่าแดด — ค่าตั้งค่ากลางสำหรับขึ้นเซิร์ฟเวอร์",
    "// วิธีอัปเดต: ตั้งค่าในหน้า POS → ตั้งค่าระบบร้าน → ข้อมูล → ดาวน์โหลด site-config.js",
    "// แล้วนำไฟล์ที่ได้มาวางทับไฟล์นี้ก่อน Deploy ขึ้นเซิร์ฟเวอร์",
    "// ============================================================================",
    `window.POS_SITE_CONFIG = ${safeJson};`,
    ""
  ].join("\n");
}

function serializeSettingsJson(state = readState(), { includeSecrets = true, includeMenu = false } = {}) {
  return JSON.stringify({
    app: "krua-na-soi-pos-settings",
    version: 1,
    exportedAt: new Date().toISOString(),
    config: collectAllSettings(state, { includeSecrets, includeMenu, productionMode: true })
  }, null, 2);
}

function applyImportedSettings(rawConfig, state = readState(), { preserveExistingSecrets = false } = {}) {
  const errMsg = () => (typeof t === "function" ? t("toastSettingsImportErr") : "Invalid settings file");
  if (!rawConfig || typeof rawConfig !== "object" || Array.isArray(rawConfig)) {
    throw new Error(errMsg());
  }
  const src = rawConfig.config && typeof rawConfig.config === "object" && !Array.isArray(rawConfig.config)
    ? rawConfig.config
    : rawConfig;
  if (!src || typeof src !== "object" || Array.isArray(src)) {
    throw new Error(errMsg());
  }

  const target = state && typeof state === "object" ? state : readState();
  const appliedKeys = [];

  if (src.tableCount !== undefined && src.tableCount !== null && String(src.tableCount).trim() !== "" && Number.isFinite(Number(src.tableCount))) {
    target.settings = { ...(target.settings || {}), tableCount: clampTableCount(src.tableCount) };
    appliedKeys.push("tableCount");
  }

  if (Array.isArray(src.disabledNoodles)) {
    target.settings = { ...(target.settings || {}), disabledNoodles: normalizeDisabledNoodles(src.disabledNoodles) };
    appliedKeys.push("disabledNoodles");
  }

  if (Array.isArray(src.categories)) {
    const cleanCats = normalizeCategories(src.categories, { fallbackToDefault: false });
    if (cleanCats.length > 0) {
      target.settings = { ...(target.settings || {}), categories: cleanCats };
      appliedKeys.push("categories");
    }
  }

  if (Array.isArray(src.multiNoodleCategories)) {
    const cleanMulti = normalizeMultiNoodleCategories(src.multiNoodleCategories, getCategories(target));
    target.settings = { ...(target.settings || {}), multiNoodleCategories: cleanMulti };
    appliedKeys.push("multiNoodleCategories");
  }

  if (src.defaultNoodlePreset && typeof src.defaultNoodlePreset === "object" && !Array.isArray(src.defaultNoodlePreset)) {
    const cleanPreset = normalizeDefaultNoodlePreset(src.defaultNoodlePreset);
    target.settings = { ...(target.settings || {}), defaultNoodlePreset: cleanPreset };
    appliedKeys.push("defaultNoodlePreset");
  }

  if (typeof src.staffPinHash === "string" && /^[a-f0-9]{64}$/i.test(src.staffPinHash.trim())) {
    const cleanPinHash = normalizePinHash(src.staffPinHash);
    try {
      localStorage.setItem(staffPinHashKey, cleanPinHash);
    } catch { /* Ignore storage errors. */ }
    target.settings = { ...(target.settings || {}), staffPinHash: cleanPinHash };
    appliedKeys.push("staffPinHash");
  }

  if (src.cloudinary && typeof src.cloudinary === "object" && !Array.isArray(src.cloudinary)) {
    saveCloudinaryConfig({ ...readCloudinaryConfig(), ...src.cloudinary });
    appliedKeys.push("cloudinary");
  }

  if (src.sheets && typeof src.sheets === "object" && !Array.isArray(src.sheets)) {
    if (typeof saveSheetConfig === "function") {
      const currentSheets = typeof readSheetConfig === "function"
        ? readSheetConfig()
        : { webAppUrl: "", autoSync: true, secretToken: "" };
      const mergedSheets = { ...currentSheets, ...src.sheets };
      if (preserveExistingSecrets && !String(src.sheets.secretToken || "").trim()) {
        mergedSheets.secretToken = currentSheets.secretToken;
      }
      saveSheetConfig(mergedSheets);
      appliedKeys.push("sheets");
    }
  }

  if (src.backend && typeof src.backend === "object" && !Array.isArray(src.backend)) {
    if (typeof saveBackendConfig === "function") {
      const currentBackend = typeof readBackendConfig === "function"
        ? readBackendConfig()
        : { ...BACKEND_DEFAULTS };
      saveBackendConfig({ ...currentBackend, ...src.backend });
      appliedKeys.push("backend");
    }
  }

  if (src.voice && typeof src.voice === "object" && !Array.isArray(src.voice)) {
    if (typeof saveVoiceConfig === "function") {
      const currentVoice = typeof readVoiceConfig === "function" ? readVoiceConfig() : {};
      const mergedVoice = { ...currentVoice, ...src.voice };
      if (preserveExistingSecrets && !String(src.voice.geminiApiKey || "").trim()) {
        mergedVoice.geminiApiKey = currentVoice.geminiApiKey;
      }
      saveVoiceConfig(mergedVoice);
      appliedKeys.push("voice");
    }
  }

  if (Array.isArray(src.menu) && src.menu.length > 0) {
    const tc = clampTableCount(target?.settings?.tableCount ?? DEFAULT_TABLE_COUNT);
    const cats = getCategories(target);
    target.menu = validateAndMigrateState({ menu: src.menu, orders: [], settings: { tableCount: tc, categories: cats } }).menu;
    appliedKeys.push("menu");
  }

  if (!appliedKeys.length) {
    throw new Error(errMsg());
  }

  saveState(target);
  return { state: target, appliedKeys };
}

function parseAndApplySettingsJson(rawText, state = readState()) {
  const errMsg = () => (typeof t === "function" ? t("toastSettingsImportErr") : "Invalid settings file");
  let parsed;
  try {
    parsed = JSON.parse(String(rawText || ""));
  } catch {
    throw new Error(errMsg());
  }
  return applyImportedSettings(parsed, state);
}

function resetLocalSettingOverrides(state = readState()) {
  const keys = [staffPinHashKey, staffRememberKey, cloudinaryConfigKey, sheetsConfigKey, voiceConfigKey, backendConfigKey];
  for (const key of keys) {
    try { localStorage.removeItem(key); } catch { /* Ignore storage errors. */ }
  }
  const siteCfg = typeof getSiteConfig === "function" ? getSiteConfig() : {};
  const target = state && typeof state === "object" ? state : readState();
  const resetCategories = normalizeCategories(siteCfg.categories, { fallbackToDefault: true });
  const resetMultiNoodleCategories = Array.isArray(siteCfg.multiNoodleCategories)
    ? normalizeMultiNoodleCategories(siteCfg.multiNoodleCategories, resetCategories)
    : inferDefaultMultiNoodleCategories(target.menu, resetCategories);
  target.settings = {
    ...(target.settings || {}),
    tableCount: clampTableCount(siteCfg.tableCount ?? DEFAULT_TABLE_COUNT),
    disabledNoodles: normalizeDisabledNoodles(siteCfg.disabledNoodles),
    categories: resetCategories,
    multiNoodleCategories: resetMultiNoodleCategories,
    defaultNoodlePreset: normalizeDefaultNoodlePreset(siteCfg.defaultNoodlePreset),
    staffPinHash: ""
  };
  saveState(target);
  return target;
}

function parseAndValidateBackupJson(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(String(rawText || ""));
  } catch {
    throw new Error(t("importErrInvalidJson"));
  }
  const candidate = parsed && typeof parsed === "object" && parsed.state ? parsed.state : parsed;
  if (!candidate || typeof candidate !== "object" || !Array.isArray(candidate.menu) || !Array.isArray(candidate.orders)) {
    throw new Error(t("importErrInvalidSchema"));
  }
  return validateAndMigrateState(candidate);
}

function sanitizeSpreadsheetText(val) {
  const str = String(val ?? "");
  return /^[\s]*[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function csvCell(val) {
  const str = sanitizeSpreadsheetText(val);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function buildSalesCsv(orders) {
  const headers = [
    "OrderNo",
    "Table",
    "Status",
    "PaymentMethod",
    "CreatedAt",
    "ClosedAt",
    "DishCount",
    "NetTotalTHB",
    "Items"
  ];
  const rows = [headers.map(csvCell).join(",")];
  for (const order of orders) {
    if (order.status !== "paid" && order.status !== "void") continue;
    const isVoid = order.status === "void";
    const net = isVoid ? 0 : safeMoneyRound(order.items.reduce((s, it) => s + (it.voided ? 0 : it.price * it.qty), 0));
    const dishes = isVoid ? 0 : order.items.reduce((s, it) => s + (it.voided ? 0 : it.qty), 0);
    const itemsSummary = order.items
      .map(it => `${it.name} x${it.qty}${it.voided ? " [VOID]" : ""}`)
      .join(" | ");
    rows.push([
      "#" + String(order.id).padStart(3, "0"),
      order.table,
      order.status,
      isVoid ? "-" : (order.paymentMethod === "qr" ? "qr" : "cash"),
      new Date(order.createdAt).toISOString(),
      new Date(order.paidAt || order.voidedAt || order.createdAt).toISOString(),
      dishes,
      net.toFixed(2),
      itemsSummary
    ].map(csvCell).join(","));
  }
  return "\uFEFF" + rows.join("\r\n");
}

function downloadTextFile(filename, content, mimeType = "application/json;charset=utf-8") {
  if (typeof Blob !== "function" || typeof URL?.createObjectURL !== "function") return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

// --- Upload Config Persistence ---

function readCloudinaryConfig() {
  const siteCfg = typeof getSiteConfig === "function" ? getSiteConfig() : {};
  const siteCloud = siteCfg.cloudinary && typeof siteCfg.cloudinary === "object" && !Array.isArray(siteCfg.cloudinary)
    ? siteCfg.cloudinary
    : {};
  let saved = null;
  try {
    const raw = localStorage.getItem(cloudinaryConfigKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        saved = parsed;
      }
    }
  } catch { /* Ignore storage errors. */ }

  const pick = (field, fallback) => {
    if (saved && saved[field] !== undefined) return saved[field];
    if (siteCloud[field] !== undefined) return siteCloud[field];
    return fallback;
  };

  return {
    cloudName: String(pick("cloudName", CLOUDINARY_DEFAULTS.cloudName) ?? "").trim(),
    uploadPreset: String(pick("uploadPreset", CLOUDINARY_DEFAULTS.uploadPreset) ?? "").trim(),
    folder: String(pick("folder", CLOUDINARY_DEFAULTS.folder ?? "menu-items") ?? "").trim(),
    signedEndpoint: String(pick("signedEndpoint", CLOUDINARY_DEFAULTS.signedEndpoint) ?? "").trim()
  };
}

function saveCloudinaryConfig(next) {
  const clean = {
    cloudName: String(next.cloudName || "").trim(),
    uploadPreset: String(next.uploadPreset || "").trim(),
    folder: String(next.folder || "").trim(),
    signedEndpoint: String(next.signedEndpoint || "").trim()
  };
  try {
    localStorage.setItem(cloudinaryConfigKey, JSON.stringify(clean));
  } catch { /* Ignore storage errors. */ }
  return clean;
}

function isCloudinaryConfigured(cfg = readCloudinaryConfig()) {
  return Boolean(cfg.signedEndpoint || (cfg.cloudName && cfg.uploadPreset));
}

// --- Customer & Staff Cart Persistence ---

function normalizeCartLines(parsed) {
  if (!Array.isArray(parsed)) return { lines: [], nextCounter: 1 };
  const maxId = parsed.reduce(
    (max, line) => Math.max(max, Number(String(line.lineId).replace(/\D/g, "")) || 0),
    0
  );
  const lines = parsed.map(line => {
    const noodles = getSelectedNoodles(line);
    const noodle = noodles[0] || null;
    const rawLabels = normalizeNoodleLabels(line.noodleLabels, noodle, line.noodleLabel);
    const noodleLabels = Object.keys(rawLabels).length ? rawLabels : null;
    const noodleLabel = (noodle && rawLabels[noodle]) || (typeof line.noodleLabel === "string" && line.noodleLabel.trim() ? line.noodleLabel.trim().slice(0, 40) : null);
    return {
      lineId: line.lineId,
      itemId: line.itemId,
      qty: Math.max(1, Number(line.qty) || 1),
      takeaway: Boolean(line.takeaway),
      size: line.size || null,
      sizeLabel: typeof line.sizeLabel === "string" && line.sizeLabel.trim() ? line.sizeLabel.trim().slice(0, 40) : null,
      noodle,
      noodles,
      noodleLabel,
      noodleLabels,
      meat: line.meat && meatMap[line.meat] ? line.meat : null,
      options: Array.isArray(line.options) ? line.options : [],
      note: line.note || ""
    };
  });
  return { lines, nextCounter: maxId + 1 };
}

function readCart() {
  if (!cartStorageKey) return { lines: [], nextCounter: 1 };
  try {
    const saved = localStorage.getItem(cartStorageKey);
    if (saved) return normalizeCartLines(JSON.parse(saved));
  } catch { /* Ignore storage errors. */ }
  return { lines: [], nextCounter: 1 };
}

function persistCart() {
  if (!cartStorageKey) return;
  try {
    if (ui.cart.length) localStorage.setItem(cartStorageKey, JSON.stringify(ui.cart));
    else localStorage.removeItem(cartStorageKey);
  } catch { /* Ignore storage errors. */ }
}

function readStaffCart() {
  try {
    const saved = sessionStorage.getItem(staffCartSessionKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const normalized = normalizeCartLines(parsed.lines);
        const table = typeof parsed.table === "string" && tableIds.includes(parsed.table)
          ? parsed.table
          : tableIds[0];
        return { table, ...normalized };
      }
      if (Array.isArray(parsed)) {
        return { table: tableIds[0], ...normalizeCartLines(parsed) };
      }
    }
  } catch { /* Ignore storage errors. */ }
  return { table: tableIds[0] || "01", lines: [], nextCounter: 1 };
}

function persistStaffCart() {
  try {
    if (ui.staffCart.length) {
      sessionStorage.setItem(staffCartSessionKey, JSON.stringify({
        table: ui.staffOrderTable,
        lines: ui.staffCart
      }));
    } else {
      sessionStorage.removeItem(staffCartSessionKey);
    }
  } catch { /* Ignore storage errors. */ }
}

// --- Staff PIN Security ---

function syncLocalPinFromState(state) {
  const hash = normalizePinHash(state?.settings?.staffPinHash);
  if (!hash) return "";
  try {
    const prev = normalizePinHash(localStorage.getItem(staffPinHashKey));
    if (prev !== hash) {
      localStorage.setItem(staffPinHashKey, hash);
    }
    const remembered = normalizePinHash(localStorage.getItem(staffRememberKey));
    if (remembered && remembered !== hash) {
      localStorage.removeItem(staffRememberKey);
    }
  } catch { /* Ignore storage errors. */ }
  return hash;
}

function getActivePinHash(stateOverride = null) {
  const activeState = stateOverride
    || (typeof DataStore === "object" && typeof DataStore.peek === "function" ? DataStore.peek() : null);
  const syncedHash = normalizePinHash(activeState?.settings?.staffPinHash);
  if (syncedHash) return syncedHash;
  try {
    const saved = normalizePinHash(localStorage.getItem(staffPinHashKey));
    if (saved) return saved;
  } catch { /* Ignore storage errors. */ }
  const siteHash = normalizePinHash(typeof getSiteConfig === "function" ? getSiteConfig().staffPinHash : "");
  if (siteHash) return siteHash;
  return STAFF_DEFAULT_PIN_HASH;
}

function isUsingDefaultPin() {
  return getActivePinHash() === STAFF_DEFAULT_PIN_HASH;
}

function readPinLockState() {
  try {
    const raw = localStorage.getItem(staffPinLockKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      const lockoutUntil = Number(parsed?.lockoutUntil) || 0;
      const attempts = Math.max(0, Math.floor(Number(parsed?.attempts) || 0));
      if (lockoutUntil > Date.now()) return { attempts: 0, lockoutUntil };
      return { attempts, lockoutUntil: 0 };
    }
  } catch { /* Ignore storage errors. */ }
  return { attempts: 0, lockoutUntil: 0 };
}

function savePinLockState(attempts, lockoutUntil) {
  try {
    if (!attempts && (!lockoutUntil || lockoutUntil <= Date.now())) {
      localStorage.removeItem(staffPinLockKey);
    } else {
      localStorage.setItem(staffPinLockKey, JSON.stringify({ attempts, lockoutUntil }));
    }
  } catch { /* Ignore storage errors. */ }
}

function isStaffPinRemembered() {
  try {
    const rememberedHash = localStorage.getItem(staffRememberKey);
    return Boolean(rememberedHash && rememberedHash.trim().toLowerCase() === getActivePinHash());
  } catch {
    return false;
  }
}

function readStaffSessionUnlocked() {
  try {
    if (sessionStorage.getItem(staffSessionKey) === "1") return true;
  } catch { /* Ignore storage errors. */ }
  try {
    const rememberedHash = localStorage.getItem(staffRememberKey);
    if (rememberedHash && rememberedHash.trim().toLowerCase() === getActivePinHash()) {
      try { sessionStorage.setItem(staffSessionKey, "1"); } catch { /* Ignore storage errors. */ }
      return true;
    }
    if (rememberedHash) {
      localStorage.removeItem(staffRememberKey);
    }
  } catch { /* Ignore storage errors. */ }
  return false;
}

function isStaffUnlocked() {
  if (customerTable || invalidTable) return false;
  return Boolean(ui.staffUnlocked);
}

function setStaffUnlocked(unlocked, options = {}) {
  ui.staffUnlocked = Boolean(unlocked);
  try {
    if (ui.staffUnlocked) {
      sessionStorage.setItem(staffSessionKey, "1");
      if (options.remember) {
        localStorage.setItem(staffRememberKey, getActivePinHash());
      } else if (options.remember === false) {
        localStorage.removeItem(staffRememberKey);
      }
    } else {
      sessionStorage.removeItem(staffSessionKey);
      localStorage.removeItem(staffRememberKey);
    }
  } catch { /* Ignore storage errors. */ }
}

function verifyStaffPin(pin) {
  return hashPin(pin) === getActivePinHash();
}

function updateStaffPin(newPin, state = null) {
  const clean = String(newPin || "").trim();
  if (!/^\d{4,8}$/.test(clean)) return null;
  const hashed = hashPin(clean);
  try {
    localStorage.setItem(staffPinHashKey, hashed);
    if (localStorage.getItem(staffRememberKey)) {
      localStorage.setItem(staffRememberKey, hashed);
    }
  } catch { /* Ignore storage errors. */ }
  const targetState = state && typeof state === "object" ? state : readState();
  targetState.settings = { ...(targetState.settings || {}), staffPinHash: hashed };
  if (typeof saveState === "function") {
    saveState(targetState);
  }
  return hashed;
}

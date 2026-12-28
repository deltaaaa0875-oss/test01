// ============================================================================
// 7. GOOGLE SHEETS WEBHOOK SYNC & OFFLINE RETRY QUEUE
// ระบบซิงก์บิลที่ปิดแล้วเข้า Google Sheets อัตโนมัติพร้อมคิวส่งซ้ำเมื่อออฟไลน์
// ============================================================================

const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * เตี๋ยวเรือโกบอยด์ POS · Google Sheets Webhook (Google Apps Script)
 * วิธีติดตั้ง:
 *   1. เปิด Google Sheet → Extensions → Apps Script
 *   2. วางโค้ดนี้แทนโค้ดเดิม แล้วกดบันทึก
 *   3. (แนะนำ) ตั้ง SECRET_TOKEN ให้ตรงกับหน้า "ตั้งค่าระบบ → Google Sheets"
 *   4. กด Deploy → New deployment → Web app (Execute as: Me, Access: Anyone)
 *   5. คัดลอก Web App URL (.../exec) ไปวางในระบบ POS
 */

const SECRET_TOKEN = "";
const ORDERS_SHEET_NAME = "Orders";
const ITEMS_SHEET_NAME = "OrderItems";

const ORDERS_HEADERS = [
  "Synced At (UTC)", "วัน-เวลา (Asia/Bangkok)", "เลขบิล", "โต๊ะ",
  "สถานะ", "วิธีชำระเงิน", "จำนวนจาน", "ยอดสุทธิ (บาท)", "สรุปรายการ", "SyncKey"
];
const ITEMS_HEADERS = [
  "วัน-เวลา (Asia/Bangkok)", "เลขบิล", "โต๊ะ", "รหัสเมนู", "ชื่อเมนู",
  "ขนาด", "เส้น", "ประเภทเสิร์ฟ", "จำนวน", "ราคาต่อหน่วย (บาท)",
  "ยอดรวมรายการ (บาท)", "หมายเหตุ", "สถานะรายการ", "SyncKey", "เนื้อสัตว์"
];

function safeCell(val) {
  const str = String(val == null ? "" : val);
  return /^[\\s]*[=+\\-@\\t\\r]/.test(str) ? "'" + str : str;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "";
    if (!rawBody) return jsonResponse({ ok: false, error: "Empty request body" });
    const payload = JSON.parse(rawBody);
    if (SECRET_TOKEN && String(payload.token || "") !== SECRET_TOKEN) {
      return jsonResponse({ ok: false, error: "Invalid secret token" });
    }
    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const ordersSheet = ensureSheet(ss, ORDERS_SHEET_NAME, ORDERS_HEADERS);
    const itemsSheet = ensureSheet(ss, ITEMS_SHEET_NAME, ITEMS_HEADERS);

    if (payload.action === "ping") {
      return jsonResponse({ ok: true, mode: "ping", spreadsheet: ss.getName() });
    }
    if (payload.action !== "syncBills" || !Array.isArray(payload.bills)) {
      return jsonResponse({ ok: false, error: "Unsupported action" });
    }

    const existingKeys = new Set();
    const lastRow = ordersSheet.getLastRow();
    if (lastRow > 1) {
      ordersSheet.getRange(2, 10, lastRow - 1, 1).getValues().forEach(row => {
        const key = String(row[0] || "").trim();
        if (key) existingKeys.add(key);
      });
    }

    const syncedAtIso = new Date().toISOString();
    const newOrderRows = [];
    const newItemRows = [];
    let skipped = 0;

    for (let i = 0; i < payload.bills.length; i++) {
      const bill = payload.bills[i];
      if (!bill || !bill.syncKey) continue;
      const key = String(bill.syncKey).trim();
      if (existingKeys.has(key)) { skipped++; continue; }
      existingKeys.add(key);

      newOrderRows.push([
        syncedAtIso, safeCell(bill.dateTimeBkk || ""), safeCell(bill.orderNo || ""), safeCell(String(bill.table || "")),
        safeCell(bill.status || ""), safeCell(bill.paymentMethod || ""), Number(bill.dishCount) || 0,
        Number(bill.netTotal) || 0, safeCell(bill.itemsSummary || ""), key
      ]);

      const items = Array.isArray(bill.items) ? bill.items : [];
      for (let j = 0; j < items.length; j++) {
        const item = items[j];
        newItemRows.push([
          safeCell(bill.dateTimeBkk || ""), safeCell(bill.orderNo || ""), safeCell(String(bill.table || "")),
          safeCell(item.itemId || ""), safeCell(item.name || ""), safeCell(item.size || ""), safeCell(item.noodle || ""),
          safeCell(item.servingType || ""), Number(item.qty) || 0, Number(item.unitPrice) || 0,
          Number(item.lineTotal) || 0, safeCell(item.note || ""), safeCell(item.status || ""), key, safeCell(item.meat || "")
        ]);
      }
    }

    if (newOrderRows.length > 0) {
      ordersSheet.getRange(ordersSheet.getLastRow() + 1, 1, newOrderRows.length, ORDERS_HEADERS.length).setValues(newOrderRows);
    }
    if (newItemRows.length > 0) {
      itemsSheet.getRange(itemsSheet.getLastRow() + 1, 1, newItemRows.length, ITEMS_HEADERS.length).setValues(newItemRows);
    }
    return jsonResponse({ ok: true, inserted: newOrderRows.length, skipped: skipped });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? String(err.message) : String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}`;

function readSheetConfig() {
  const siteCfg = typeof getSiteConfig === "function" ? getSiteConfig() : {};
  const siteSheets = siteCfg.sheets && typeof siteCfg.sheets === "object" && !Array.isArray(siteCfg.sheets)
    ? siteCfg.sheets
    : {};
  let saved = null;
  try {
    const raw = localStorage.getItem(sheetsConfigKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        saved = parsed;
      }
    }
  } catch { /* Ignore storage errors. */ }

  const webAppUrl = saved && saved.webAppUrl !== undefined
    ? saved.webAppUrl
    : (siteSheets.webAppUrl !== undefined ? siteSheets.webAppUrl : "");
  const secretToken = saved && saved.secretToken !== undefined
    ? saved.secretToken
    : (siteSheets.secretToken !== undefined ? siteSheets.secretToken : "");
  const autoSync = saved && typeof saved.autoSync === "boolean"
    ? saved.autoSync
    : (typeof siteSheets.autoSync === "boolean" ? siteSheets.autoSync : true);

  return {
    webAppUrl: String(webAppUrl ?? "").trim(),
    secretToken: String(secretToken ?? "").trim(),
    autoSync
  };
}

function saveSheetConfig(next) {
  const clean = {
    webAppUrl: String(next.webAppUrl || "").trim(),
    secretToken: String(next.secretToken || "").trim(),
    autoSync: next.autoSync !== false
  };
  try {
    localStorage.setItem(sheetsConfigKey, JSON.stringify(clean));
  } catch { /* Ignore storage errors. */ }
  return clean;
}

function isSheetSyncConfigured(cfg = readSheetConfig()) {
  return Boolean(cfg.webAppUrl && /^https?:\/\/\S+$/i.test(cfg.webAppUrl));
}

function readSheetQueue() {
  try {
    const raw = localStorage.getItem(sheetsQueueKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { /* Ignore storage errors. */ }
  return [];
}

function saveSheetQueue(queue) {
  try {
    if (queue.length) localStorage.setItem(sheetsQueueKey, JSON.stringify(queue));
    else localStorage.removeItem(sheetsQueueKey);
  } catch { /* Ignore storage errors. */ }
}

function getSheetQueueCount() {
  return readSheetQueue().length;
}

function formatBangkokTimestamp(epoch) {
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Bangkok"
  }).format(epoch);
}

function buildSheetOrderPayload(order) {
  const isVoid = order.status === "void";
  const closedAt = order.paidAt || order.voidedAt || order.createdAt || Date.now();
  const syncKey = `${order.status}-${order.id}-${closedAt}`;
  const payKey = order.paymentMethod === "qr" ? "qr" : "cash";

  const items = (order.items || []).map(item => {
    const selectedNoodles = typeof getSelectedNoodles === "function"
      ? getSelectedNoodles(item)
      : (item.noodle ? [item.noodle] : []);
    const noodleStr = selectedNoodles
      .map(id => (noodleMap[id] ? noodleMap[id].label : (item.noodleLabels?.[id] || (id === item.noodle ? item.noodleLabel : "") || "")))
      .filter(Boolean)
      .join(" + ") || (item.noodleLabel || "");
    return {
      itemId: item.itemId || "",
      name: sanitizeSpreadsheetText(item.name || ""),
      size: item.size && sizeMap[item.size] ? sizeMap[item.size].label : (item.sizeLabel || ""),
      noodle: sanitizeSpreadsheetText(noodleStr),
      meat: item.meat && meatMap[item.meat] ? meatMap[item.meat].label : "",
      servingType: item.takeaway ? "กลับบ้าน" : "ทานที่ร้าน",
      qty: Number(item.qty) || 0,
      unitPrice: roundMoney(item.price),
      lineTotal: item.voided ? 0 : roundMoney(item.price * item.qty),
      note: sanitizeSpreadsheetText(item.note || ""),
      status: item.voided ? "ยกเลิก" : "ปกติ"
    };
  });

  return {
    syncKey,
    dateTimeBkk: formatBangkokTimestamp(closedAt),
    orderNo: orderNo(order.id),
    table: String(order.table || ""),
    status: isVoid ? "ยกเลิก" : "ชำระแล้ว",
    paymentMethod: isVoid ? "-" : paymentMethods[payKey][0],
    dishCount: isVoid ? 0 : activeItemCount(order.items),
    netTotal: isVoid ? 0 : total(order.items),
    itemsSummary: sanitizeSpreadsheetText(items.map(it => `${it.name} x${it.qty}${it.status === "ยกเลิก" ? " [ยกเลิก]" : ""}`).join(", ")),
    items
  };
}

function enqueueOrderForSheetSync(order, { flush = true, force = false } = {}) {
  const cfg = readSheetConfig();
  if (!isSheetSyncConfigured(cfg)) return false;
  if (!cfg.autoSync && !force) return false;
  if (!order || (order.status !== "paid" && order.status !== "void")) return false;

  const bill = buildSheetOrderPayload(order);
  const queue = readSheetQueue();
  if (!queue.some(entry => entry.syncKey === bill.syncKey)) {
    queue.push({
      syncKey: bill.syncKey,
      bill,
      queuedAt: Date.now(),
      attempts: 0
    });
    saveSheetQueue(queue);
  }
  if (flush) {
    Promise.resolve().then(() => flushSheetQueue());
  }
  return true;
}

function enqueueAllClosedOrdersForSheetSync(state) {
  const cfg = readSheetConfig();
  if (!isSheetSyncConfigured(cfg)) return 0;
  const closed = state.orders.filter(order => order.status === "paid" || order.status === "void");
  if (!closed.length) return 0;
  const queue = readSheetQueue();
  const seen = new Set(queue.map(entry => entry.syncKey));
  let added = 0;
  for (const order of closed) {
    const bill = buildSheetOrderPayload(order);
    if (!seen.has(bill.syncKey)) {
      seen.add(bill.syncKey);
      queue.push({ syncKey: bill.syncKey, bill, queuedAt: Date.now(), attempts: 0 });
      added++;
    }
  }
  saveSheetQueue(queue);
  return added;
}

async function flushSheetQueue({ batchSize = 25, silent = true } = {}) {
  const cfg = readSheetConfig();
  if (ui.sheetSyncing || !isSheetSyncConfigured(cfg) || typeof fetch !== "function") {
    return { ok: false, skipped: true, synced: 0, remaining: getSheetQueueCount() };
  }

  let allQueue = readSheetQueue();
  if (!allQueue.length) {
    return { ok: true, synced: 0, remaining: 0 };
  }

  // Manual flush resets retry attempts; background auto-flush skips permanently failing items.
  if (!silent) {
    allQueue = allQueue.map(entry => ({ ...entry, attempts: 0 }));
    saveSheetQueue(allQueue);
  }
  let queue = silent
    ? allQueue.filter(entry => (entry.attempts || 0) < SHEETS_MAX_AUTO_ATTEMPTS)
    : allQueue;
  if (!queue.length) {
    return { ok: false, skipped: true, synced: 0, remaining: allQueue.length };
  }

  ui.sheetSyncing = true;
  ui.sheetLastError = "";
  let totalSynced = 0;
  let totalSkipped = 0;

  try {
    while (queue.length > 0) {
      const batch = queue.slice(0, batchSize);
      const res = await fetch(cfg.webAppUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "syncBills",
          token: cfg.secretToken,
          bills: batch.map(entry => entry.bill)
        }),
        redirect: "follow"
      });

      let data = null;
      try { data = await res.json(); } catch { /* Non-JSON response */ }

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }

      const sentKeys = new Set(batch.map(entry => entry.syncKey));
      const remainingAll = readSheetQueue().filter(entry => !sentKeys.has(entry.syncKey));
      saveSheetQueue(remainingAll);
      queue = silent
        ? remainingAll.filter(entry => (entry.attempts || 0) < SHEETS_MAX_AUTO_ATTEMPTS)
        : remainingAll;
      totalSynced += Number(data.inserted) || 0;
      totalSkipped += Number(data.skipped) || 0;
    }

    ui.sheetLastSyncedAt = Date.now();
    ui.sheetLastError = "";
    return { ok: true, synced: totalSynced, skipped: totalSkipped, remaining: getSheetQueueCount() };
  } catch (err) {
    const updated = readSheetQueue().map(entry => ({ ...entry, attempts: (entry.attempts || 0) + 1 }));
    saveSheetQueue(updated);
    ui.sheetLastError = err?.message ? String(err.message) : t("sheetsErrFailed");
    if (!silent) throw err;
    return { ok: false, error: ui.sheetLastError, synced: totalSynced, remaining: updated.length };
  } finally {
    ui.sheetSyncing = false;
    if (typeof refreshSheetSyncIndicators === "function") refreshSheetSyncIndicators();
  }
}

async function testSheetWebhookConnection(cfg = readSheetConfig()) {
  if (!isSheetSyncConfigured(cfg)) {
    throw new Error(t("sheetsErrNoUrl"));
  }
  const res = await fetch(cfg.webAppUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "ping",
      token: cfg.secretToken
    }),
    redirect: "follow"
  });
  let data = null;
  try { data = await res.json(); } catch { /* Non-JSON response */ }
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

function refreshSheetSyncIndicators() {
  if (typeof document !== "undefined" && typeof renderSheetSyncBadge === "function") {
    document.querySelectorAll("[data-sheet-sync-pill], #sheet-sync-pill").forEach(pill => {
      pill.outerHTML = renderSheetSyncBadge();
    });
  }
  if (dialog?.open && dialog.querySelector("#settings-sheets-form") && typeof systemSettingsModal === "function") {
    systemSettingsModal(readState(), "sheets");
  }
}

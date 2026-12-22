/**
 * ============================================================================
 * เตี๋ยวเรือโกบอยด์ POS · Google Sheets Webhook (Google Apps Script)
 * ============================================================================
 * วิธีติดตั้ง:
 *   1. เปิดไฟล์ Google Sheet ที่ต้องการเก็บข้อมูลยอดขาย
 *   2. ไปที่เมนู Extensions → Apps Script
 *   3. ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดนี้ลงไป กดบันทึก (Ctrl+S)
 *   4. (แนะนำ) กำหนดค่า SECRET_TOKEN ด้านล่างให้ตรงกับในหน้า "ตั้งค่าระบบ → Google Sheets"
 *   5. กด Deploy → New deployment → เลือกชนิด "Web app"
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   6. คัดลอก Web App URL (.../exec) ไปวางในหน้า "ตั้งค่าระบบ → Google Sheets" ของระบบ POS
 * ============================================================================
 */

// ใส่รหัสลับให้ตรงกับหน้าตั้งค่า POS (เว้นว่าง "" หากไม่ต้องการตรวจรหัส)
const SECRET_TOKEN = "";

const ORDERS_SHEET_NAME = "Orders";
const ITEMS_SHEET_NAME = "OrderItems";

const ORDERS_HEADERS = [
  "Synced At (UTC)",
  "วัน-เวลา (Asia/Bangkok)",
  "เลขบิล",
  "โต๊ะ",
  "สถานะ",
  "วิธีชำระเงิน",
  "จำนวนจาน",
  "ยอดสุทธิ (บาท)",
  "สรุปรายการ",
  "SyncKey"
];

const ITEMS_HEADERS = [
  "วัน-เวลา (Asia/Bangkok)",
  "เลขบิล",
  "โต๊ะ",
  "รหัสเมนู",
  "ชื่อเมนู",
  "ขนาด",
  "เส้น",
  "ประเภทเสิร์ฟ",
  "จำนวน",
  "ราคาต่อหน่วย (บาท)",
  "ยอดรวมรายการ (บาท)",
  "หมายเหตุ",
  "สถานะรายการ",
  "SyncKey",
  "เนื้อสัตว์"
];

function safeCell(val) {
  const str = String(val == null ? "" : val);
  return /^[\s]*[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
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
    if (!rawBody) {
      return jsonResponse({ ok: false, error: "Empty request body" });
    }

    const payload = JSON.parse(rawBody);
    if (SECRET_TOKEN && String(payload.token || "") !== SECRET_TOKEN) {
      return jsonResponse({ ok: false, error: "Invalid secret token" });
    }

    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const ordersSheet = ensureSheet(ss, ORDERS_SHEET_NAME, ORDERS_HEADERS);
    const itemsSheet = ensureSheet(ss, ITEMS_SHEET_NAME, ITEMS_HEADERS);

    if (payload.action === "ping") {
      return jsonResponse({
        ok: true,
        mode: "ping",
        spreadsheet: ss.getName(),
        sheets: [ORDERS_SHEET_NAME, ITEMS_SHEET_NAME]
      });
    }

    if (payload.action !== "syncBills" || !Array.isArray(payload.bills)) {
      return jsonResponse({ ok: false, error: "Unsupported action" });
    }

    // Read existing syncKeys (column 10 of Orders) for idempotent deduplication
    const existingKeys = new Set();
    const lastOrderRow = ordersSheet.getLastRow();
    if (lastOrderRow > 1) {
      const keyValues = ordersSheet.getRange(2, 10, lastOrderRow - 1, 1).getValues();
      for (let i = 0; i < keyValues.length; i++) {
        const key = String(keyValues[i][0] || "").trim();
        if (key) existingKeys.add(key);
      }
    }

    const syncedAtIso = new Date().toISOString();
    const newOrderRows = [];
    const newItemRows = [];
    let skipped = 0;

    for (let i = 0; i < payload.bills.length; i++) {
      const bill = payload.bills[i];
      if (!bill || !bill.syncKey) continue;
      const key = String(bill.syncKey).trim();
      if (existingKeys.has(key)) {
        skipped++;
        continue;
      }
      existingKeys.add(key);

      newOrderRows.push([
        syncedAtIso,
        safeCell(bill.dateTimeBkk || ""),
        safeCell(bill.orderNo || ""),
        safeCell(String(bill.table || "")),
        safeCell(bill.status || ""),
        safeCell(bill.paymentMethod || ""),
        Number(bill.dishCount) || 0,
        Number(bill.netTotal) || 0,
        safeCell(bill.itemsSummary || ""),
        key
      ]);

      const items = Array.isArray(bill.items) ? bill.items : [];
      for (let j = 0; j < items.length; j++) {
        const item = items[j];
        newItemRows.push([
          safeCell(bill.dateTimeBkk || ""),
          safeCell(bill.orderNo || ""),
          safeCell(String(bill.table || "")),
          safeCell(item.itemId || ""),
          safeCell(item.name || ""),
          safeCell(item.size || ""),
          safeCell(item.noodle || ""),
          safeCell(item.servingType || ""),
          Number(item.qty) || 0,
          Number(item.unitPrice) || 0,
          Number(item.lineTotal) || 0,
          safeCell(item.note || ""),
          safeCell(item.status || ""),
          key,
          safeCell(item.meat || "")
        ]);
      }
    }

    if (newOrderRows.length > 0) {
      ordersSheet
        .getRange(ordersSheet.getLastRow() + 1, 1, newOrderRows.length, ORDERS_HEADERS.length)
        .setValues(newOrderRows);
    }
    if (newItemRows.length > 0) {
      itemsSheet
        .getRange(itemsSheet.getLastRow() + 1, 1, newItemRows.length, ITEMS_HEADERS.length)
        .setValues(newItemRows);
    }

    return jsonResponse({
      ok: true,
      inserted: newOrderRows.length,
      skipped: skipped
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? String(err.message) : String(err)
    });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

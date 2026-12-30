// ============================================================================
// 5. FORMATTING, DATE & DOMAIN HELPERS
// ฟังก์ชันช่วยจัดรูปแบบ วันที่ และคำนวณออเดอร์/ตะกร้า
// ============================================================================

// --- Money & PIN hashing ---

const roundMoney = value => Math.round(((Number(value) || 0) + Number.EPSILON) * 100) / 100;

// Synchronous SHA-256 (works on https, http LAN, file:// and Node; no Web Crypto dependency).
function sha256HexSync(text) {
  const bytes = new TextEncoder().encode(text);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  const bitLen = bytes.length * 8;
  const padLen = (bytes.length + 9 + 63) & ~63;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Int32Array(64);
  for (let i = 0; i < padLen; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getInt32(i + t * 4, false);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(v => (v >>> 0).toString(16).padStart(8, "0")).join("");
}

const hashPin = pin => sha256HexSync(PIN_SALT + String(pin).trim());

// --- Basic UI formatters ---

const icon = name =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

const escapeHtml = value =>
  String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const money = value =>
  "฿" + value.toLocaleString(currentLocale(), { maximumFractionDigits: 2 });

const orderNo = id => "#" + String(id).padStart(3, "0");

const renderLogo = () =>
  `<span class="brand-mark">${icon("logo")}</span><span><strong>${t("brandName")}</strong><small>${t("brandBranch")}</small></span>`;

function tableLink(table) {
  const url = new URL(location.href);
  url.hash = "";
  url.search = "";
  url.searchParams.set("table", table);
  return url.href;
}

// --- Date & sales period helpers (Asia/Bangkok) ---

const time = epoch => {
  const formatted = new Intl.DateTimeFormat(currentLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Bangkok"
  }).format(epoch);
  return currentLang === "th" ? `${formatted} น.` : formatted;
};

const dateKey = epoch =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(epoch);

const dateTime = epoch => {
  const formatted = new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
    timeZone: "Asia/Bangkok"
  }).format(epoch);
  return currentLang === "th" ? `${formatted} น.` : formatted;
};

const todayKey = () => dateKey(Date.now());

function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
}

function formatKeyShort(key) {
  return new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: "medium",
    timeZone: "Asia/Bangkok"
  }).format(parseKey(key));
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(currentLocale(), {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok"
  }).format(new Date(Date.UTC(y, m - 1, 15, 5, 0, 0)));
}

function shiftDateKey(key, days) {
  const d = parseKey(key);
  d.setUTCDate(d.getUTCDate() + days);
  return dateKey(d.getTime());
}

function shiftMonthKey(ym, months) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 15, 5, 0, 0));
  return dateKey(d.getTime()).slice(0, 7);
}

function weekRange(key) {
  const d = parseKey(key);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Mon .. 6 = Sun
  const start = shiftDateKey(key, -dow);
  const end = shiftDateKey(start, 6);
  return { start, end };
}

function ensureSalesDate() {
  if (!ui.salesDateKey) ui.salesDateKey = todayKey();
  if (!ui.salesMonthKey) ui.salesMonthKey = todayKey().slice(0, 7);
}

// --- Order & cart calculations ---

const total = items =>
  roundMoney(items.reduce((sum, item) => sum + (item.voided ? 0 : item.price * item.qty), 0));

const activeItemCount = items =>
  items.reduce((sum, item) => sum + (item.voided ? 0 : item.qty), 0);

const active = state =>
  state.orders.filter(order => order.status !== "paid" && order.status !== "void");

const findActiveOrder = (state, orderId) =>
  state.orders.find(entry => entry.id === Number(orderId) && entry.status !== "paid" && entry.status !== "void");

const tableOrders = (state, table) =>
  active(state).filter(order => order.table === table);

const tableStatus = orders =>
  ["new", "cooking", "served"].find(status => orders.some(order => order.status === status)) || "free";

const matchesTableFilter = (status, choice) =>
  choice === "all" || (choice === "busy" ? status !== "free" : status === choice);

function lineUnitPrice(item, sizeId, takeaway = false) {
  let dineInPrice = roundMoney(item.price);
  if (sizeId) {
    const opt = typeof findItemSizeOption === "function" ? findItemSizeOption(item, sizeId) : null;
    if (opt?.custom && Number.isFinite(opt.price) && opt.price > 0) {
      dineInPrice = roundMoney(opt.price);
    } else if (sizeMap[sizeId]) {
      const custom = item?.sizePrices && typeof item.sizePrices === "object" ? Number(item.sizePrices[sizeId]) : NaN;
      if (Number.isFinite(custom) && custom > 0) dineInPrice = roundMoney(custom);
      else dineInPrice = roundMoney(item.price + sizeMap[sizeId].extra);
    }
  }
  if (takeaway && supportsTakeaway(item)) {
    if (sizeId) {
      const twSize = item?.takeawaySizePrices && typeof item.takeawaySizePrices === "object"
        ? Number(item.takeawaySizePrices[sizeId])
        : NaN;
      if (Number.isFinite(twSize) && twSize > 0) return roundMoney(twSize);
      return dineInPrice;
    }
    const twBase = Number(item?.takeawayPrice);
    if (Number.isFinite(twBase) && twBase > 0) return roundMoney(twBase);
  }
  return dineInPrice;
}

function resolveCart(state, list) {
  return list
    .map(line => {
      const item = state.menu.find(entry => entry.id === line.itemId && entry.available);
      if (!item) return null;
      const needSize = supportsSize(item) && getItemSizeOptions(item).length > 0;
      const sizeOpt = needSize && line.size ? findItemSizeOption(item, line.size) : null;
      const size = needSize
        ? (sizeOpt ? sizeOpt.id : getDefaultSizeForItem(item))
        : null;
      const resolvedSizeOpt = size ? findItemSizeOption(item, size) : null;
      const sizeLabel = resolvedSizeOpt?.custom ? resolvedSizeOpt.label : null;
      const sizeUnavailable = Boolean(needSize && (!size || !isSizeAvailableForItem(item, size)));
      const needNoodle = supportsNoodle(item) && getItemNoodleOptions(item).length > 0;
      let noodles = [];
      let noodleLabels = null;
      let unavailableNoodles = [];
      if (needNoodle) {
        const maxChoices = typeof getMaxNoodleChoicesForItem === "function"
          ? getMaxNoodleChoicesForItem(state, item)
          : MAX_NOODLE_CHOICES;
        const rawNoodles = getSelectedNoodles(line).filter(id => Boolean(findItemNoodleOption(item, id)));
        if (rawNoodles.length > 0) {
          noodles = rawNoodles.slice(0, maxChoices);
        } else {
          const def = getDefaultNoodleForItem(item);
          noodles = def ? [def] : [];
        }
        const labels = {};
        for (const nId of noodles) {
          const opt = findItemNoodleOption(item, nId);
          if (opt?.custom && opt.label) labels[nId] = opt.label;
        }
        if (Object.keys(labels).length) noodleLabels = labels;
        unavailableNoodles = noodles.filter(id => !isNoodleAvailableForItem(item, id));
      }
      const noodle = noodles[0] || null;
      const noodleLabel = (noodle && noodleLabels?.[noodle]) || null;
      const noodleUnavailable = Boolean(needNoodle && (noodles.length === 0 || unavailableNoodles.length > 0));
      const meat = supportsMeat(item) ? (line.meat && meatMap[line.meat] ? line.meat : "pork") : null;
      const takeaway = supportsTakeaway(item) ? Boolean(line.takeaway) : false;
      const sizeUnavailableForServing = Boolean(needSize && (!size || !isSizeAvailableForServing(item, size, takeaway)));
      return {
        ...item,
        basePrice: item.price,
        price: lineUnitPrice(item, size, takeaway),
        lineId: line.lineId,
        qty: line.qty,
        takeaway,
        size,
        sizeLabel,
        sizeUnavailable: sizeUnavailable || sizeUnavailableForServing,
        noodle,
        noodles,
        noodleLabel,
        noodleLabels,
        noodleUnavailable,
        unavailableNoodles,
        meat,
        options: line.options || [],
        note: line.note || ""
      };
    })
    .filter(Boolean);
}

const getCart = state => resolveCart(state, ui.cart);
const getStaffCart = state => resolveCart(state, ui.staffCart);

function cartQtyForItem(itemId, list = ui.cart) {
  return list.filter(line => line.itemId === itemId).reduce((sum, line) => sum + line.qty, 0);
}

function buildOrderItems(chosen) {
  return chosen.map(({ id, name, i18n, price, image, imageUrl, qty, takeaway, size, sizeLabel, noodle, noodles, noodleLabel, noodleLabels, meat, options, note }) => {
    const cleanNoodles = normalizeSelectedNoodles(noodles, noodle);
    const primaryNoodle = cleanNoodles[0] || null;
    const cleanLabels = normalizeNoodleLabels(noodleLabels, primaryNoodle, noodleLabel);
    const customLabelsOnly = {};
    for (const nId of cleanNoodles) {
      if (!noodleMap[nId] && cleanLabels[nId]) customLabelsOnly[nId] = cleanLabels[nId];
    }
    const primaryLabel = (primaryNoodle && customLabelsOnly[primaryNoodle]) || null;
    return {
      itemId: id,
      name,
      ...(i18n ? { i18n: structuredClone(i18n) } : {}),
      price,
      image: Number.isInteger(image) ? image : null,
      ...(isValidImageUrl(imageUrl) ? { imageUrl: imageUrl.trim() } : {}),
      qty,
      takeaway: Boolean(takeaway),
      size: size || null,
      ...(sizeLabel ? { sizeLabel } : {}),
      noodle: primaryNoodle,
      ...(cleanNoodles.length ? { noodles: cleanNoodles } : {}),
      ...(primaryLabel ? { noodleLabel: primaryLabel } : {}),
      ...(Object.keys(customLabelsOnly).length ? { noodleLabels: customLabelsOnly } : {}),
      meat: meat || null,
      options: [...(options || [])],
      note: (note || "").trim()
    };
  });
}

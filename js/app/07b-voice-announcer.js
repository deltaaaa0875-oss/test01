// ============================================================================
// 7B. COUNTER VOICE ANNOUNCER (LOCAL NEURAL TTS + WEB SPEECH + GEMINI 3.8 TTS)
// ระบบเสียงอ่านออเดอร์หน้าเคาน์เตอร์: รองรับเซิร์ฟเวอร์ Neural ฟรี (edge-tts),
// เสียงเบราว์เซอร์แบ่งจังหวะธรรมชาติ และ Gemini 3.8 TTS พร้อมสลับออฟไลน์อัตโนมัติ
// ============================================================================

const NEURAL_TTS_DEFAULT_ENDPOINT = "http://127.0.0.1:5050/tts";

const NEURAL_VOICE_OPTIONS = [
  { id: "th-TH-PremwadeeNeural", gender: "female", toneKey: "voiceNeuralPremwadee" },
  { id: "th-TH-NiwatNeural", gender: "male", toneKey: "voiceNeuralNiwat" }
];

const NEURAL_VOICE_ID_SET = new Set(NEURAL_VOICE_OPTIONS.map(opt => opt.id));
const NEURAL_CACHE_MAX = 30;
const NEURAL_TTS_TIMEOUT_MS = 8000;

const GEMINI_VOICE_OPTIONS = [
  { id: "Kore", gender: "female", toneKey: "voiceGeminiToneKore" },
  { id: "Aoede", gender: "female", toneKey: "voiceGeminiToneAoede" },
  { id: "Leda", gender: "female", toneKey: "voiceGeminiToneLeda" },
  { id: "Sulafat", gender: "female", toneKey: "voiceGeminiToneSulafat" },
  { id: "Puck", gender: "male", toneKey: "voiceGeminiTonePuck" },
  { id: "Charon", gender: "male", toneKey: "voiceGeminiToneCharon" }
];

const GEMINI_VOICE_ID_SET = new Set(GEMINI_VOICE_OPTIONS.map(opt => opt.id));
const GEMINI_TTS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const GEMINI_CACHE_MAX = 20;
const GEMINI_TTS_TIMEOUT_MS = 12000;

const VOICE_DEFAULTS = {
  engine: "neural",                     // "neural" | "browser" | "gemini"
  neuralEndpoint: NEURAL_TTS_DEFAULT_ENDPOINT,
  neuralVoice: "th-TH-PremwadeeNeural", // "th-TH-PremwadeeNeural" | "th-TH-NiwatNeural"
  enabled: true,
  chime: true,
  autoNewOrder: true,
  autoStaffOrder: false,
  autoPayment: false,
  detailLevel: "detailed",              // "detailed" | "summary"
  langMode: "th",                       // "th" | "ui"
  voiceURI: "",
  rate: 0.95,                           // clamped 0.7..1.4
  pitch: 1.02,                          // clamped 0.8..1.2
  volume: 1.0,                          // clamped 0.2..1.0
  repeat: 1,                            // clamped integer 1..2
  geminiApiKey: "",                     // stored only in localStorage
  geminiModel: "gemini-3.8-flash-lite-tts", // "gemini-3.8-flash-lite-tts" | "gemini-3.8-flash-tts"
  geminiVoice: "Kore"                   // Kore | Aoede | Leda | Sulafat | Puck | Charon
};

function isVoiceSupported() {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance === "function"
  );
}

function clampVoiceNumber(rawValue, fallback, min, max, decimals = 2) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
    return fallback;
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.min(max, Math.max(min, num));
  const factor = 10 ** decimals;
  return Math.round((clamped + Number.EPSILON) * factor) / factor;
}

function normalizeVoiceConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const repeatRaw = src.repeat;
  const repeatParsed =
    repeatRaw === undefined || repeatRaw === null || String(repeatRaw).trim() === ""
      ? VOICE_DEFAULTS.repeat
      : Math.round(Number(repeatRaw));
  const repeat = Number.isFinite(repeatParsed)
    ? Math.min(2, Math.max(1, repeatParsed))
    : VOICE_DEFAULTS.repeat;

  const geminiVoiceRaw = String(src.geminiVoice ?? "").trim();
  const neuralVoiceRaw = String(src.neuralVoice ?? "").trim();
  const engineRaw = String(src.engine ?? "").trim();
  const engine =
    engineRaw === "browser" || engineRaw === "gemini" || engineRaw === "neural"
      ? engineRaw
      : "neural";
  const neuralEndpoint =
    src.neuralEndpoint === undefined || src.neuralEndpoint === null
      ? NEURAL_TTS_DEFAULT_ENDPOINT
      : String(src.neuralEndpoint).trim();

  return {
    engine,
    neuralEndpoint,
    neuralVoice: NEURAL_VOICE_ID_SET.has(neuralVoiceRaw)
      ? neuralVoiceRaw
      : "th-TH-PremwadeeNeural",
    enabled: src.enabled !== false,
    chime: src.chime !== false,
    autoNewOrder: src.autoNewOrder !== false,
    autoStaffOrder: Boolean(src.autoStaffOrder),
    autoPayment: Boolean(src.autoPayment),
    detailLevel: src.detailLevel === "summary" ? "summary" : "detailed",
    langMode: src.langMode === "ui" ? "ui" : "th",
    voiceURI: String(src.voiceURI ?? "").trim(),
    rate: clampVoiceNumber(src.rate, VOICE_DEFAULTS.rate, 0.7, 1.4, 2),
    pitch: clampVoiceNumber(src.pitch, VOICE_DEFAULTS.pitch, 0.8, 1.2, 2),
    volume: clampVoiceNumber(src.volume, VOICE_DEFAULTS.volume, 0.2, 1.0, 2),
    repeat,
    geminiApiKey: String(src.geminiApiKey ?? "").trim(),
    geminiModel:
      src.geminiModel === "gemini-3.8-flash-tts"
        ? "gemini-3.8-flash-tts"
        : "gemini-3.8-flash-lite-tts",
    geminiVoice: GEMINI_VOICE_ID_SET.has(geminiVoiceRaw) ? geminiVoiceRaw : "Kore"
  };
}

function readVoiceConfig() {
  const siteCfg = typeof getSiteConfig === "function" ? getSiteConfig() : {};
  const siteVoice = siteCfg.voice && typeof siteCfg.voice === "object" && !Array.isArray(siteCfg.voice)
    ? siteCfg.voice
    : {};
  let saved = {};
  try {
    const raw = localStorage.getItem(voiceConfigKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        saved = parsed;
      }
    }
  } catch { /* Ignore storage errors. */ }
  return normalizeVoiceConfig({ ...VOICE_DEFAULTS, ...siteVoice, ...saved });
}

function saveVoiceConfig(next) {
  const clean = normalizeVoiceConfig(next);
  try {
    localStorage.setItem(voiceConfigKey, JSON.stringify(clean));
  } catch { /* Ignore storage errors. */ }
  return clean;
}

function isVoiceEngineAvailable(cfg = readVoiceConfig()) {
  const normalized = normalizeVoiceConfig(cfg);
  return (
    isVoiceSupported() ||
    (normalized.engine === "neural" && Boolean(normalized.neuralEndpoint)) ||
    (normalized.engine === "gemini" && Boolean(normalized.geminiApiKey))
  );
}

function resolveNeuralVoiceForLang(cfg = readVoiceConfig()) {
  const normalized = normalizeVoiceConfig(cfg);
  const lang = resolveSpeechLang(normalized);
  if (lang === "en") return "en-US-AvaNeural";
  if (lang === "zh") return "zh-CN-XiaoxiaoNeural";
  return normalized.neuralVoice || "th-TH-PremwadeeNeural";
}

function shortNeuralVoiceLabel(voiceId) {
  if (voiceId === "th-TH-NiwatNeural") return "Niwat";
  if (voiceId === "en-US-AvaNeural") return "Ava";
  if (voiceId === "zh-CN-XiaoxiaoNeural") return "Xiaoxiao";
  return "Premwadee";
}

function resolveSpeechLang(cfg = readVoiceConfig()) {
  if (!cfg || cfg.langMode !== "ui") return "th";
  return typeof currentLang === "string" && ["th", "en", "zh"].includes(currentLang)
    ? currentLang
    : "th";
}

function speechLocaleForLang(lang) {
  if (lang === "en") return "en-US";
  if (lang === "zh") return "zh-CN";
  return "th-TH";
}

function normalizeVoiceLangTag(tag) {
  return String(tag || "").trim().replace(/_/g, "-").toLowerCase();
}

const NEURAL_VOICE_RE = /\b(natural|neural|online|premwadee|niwat|achara)\b/i;
const GOOGLE_VOICE_RE = /\bgoogle\b/i;
const APPLE_ENHANCED_VOICE_RE = /\b(apple|siri|kanya|narisa|enhanced|premium)\b/i;
const ROBOTIC_LEGACY_VOICE_RE = /\b(pattara|espeak|festival|speechplatform|david|zira|mark)\b/i;
const QUALITY_NATURAL_NAME_RE = /\b(natural|neural|online|google|premwadee|niwat|achara|kanya|narisa|siri|enhanced|premium)\b/i;

function voiceQualityScore(voice, langCode) {
  const langTag = normalizeVoiceLangTag(voice?.lang);
  const name = String(voice?.name || "");
  const targetPrefix = normalizeVoiceLangTag(langCode);
  const targetLocale = normalizeVoiceLangTag(speechLocaleForLang(targetPrefix));
  let score = 0;

  if (targetPrefix) {
    if (langTag === targetLocale) score += 200;
    else if (langTag === targetPrefix || langTag.startsWith(`${targetPrefix}-`)) score += 100;
  }

  if (NEURAL_VOICE_RE.test(name)) score += 150;
  if (GOOGLE_VOICE_RE.test(name)) score += 100;
  if (APPLE_ENHANCED_VOICE_RE.test(name)) score += 85;
  if (voice?.localService === false) score += 25;
  if (ROBOTIC_LEGACY_VOICE_RE.test(name)) score -= 60;
  if (voice?.default) score += 2;
  return score;
}

function describeActiveVoice(cfg = readVoiceConfig()) {
  const normalized = normalizeVoiceConfig(cfg);
  const speechLang = resolveSpeechLang(normalized);

  if (normalized.engine === "neural" && normalized.neuralEndpoint) {
    const neuralVoiceId = resolveNeuralVoiceForLang(normalized);
    return {
      engine: "neural",
      tier: "neural",
      voiceName: `Neural · ${shortNeuralVoiceLabel(neuralVoiceId)}`,
      lang: speechLang,
      hasThaiVoice: true
    };
  }

  if (normalized.engine === "gemini" && normalized.geminiApiKey) {
    return {
      engine: "gemini",
      tier: "ai",
      voiceName: `Gemini AI · ${normalized.geminiVoice}`,
      lang: speechLang,
      hasThaiVoice: true
    };
  }

  const voices = getAvailableVoices(speechLang);
  const hasThaiVoice = voices.some(v => normalizeVoiceLangTag(v?.lang).startsWith("th"));
  const picked = VoiceAnnouncer.pickVoice(speechLang, normalized.voiceURI);

  if (!picked) {
    return {
      engine: "browser",
      tier: "missing",
      voiceName: "",
      lang: speechLang,
      hasThaiVoice
    };
  }

  const voiceName = String(picked.name || picked.voiceURI || "").trim();
  const isNatural = QUALITY_NATURAL_NAME_RE.test(voiceName);

  return {
    engine: "browser",
    tier: isNatural ? "natural" : "basic",
    voiceName,
    lang: speechLang,
    hasThaiVoice
  };
}

function safeEscapeText(text) {
  if (typeof escapeHtml === "function") return escapeHtml(text);
  return String(text ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function renderVoiceQualityBoxContent(info) {
  const safeInfo = info || describeActiveVoice();
  const tierKeyMap = {
    neural: "voiceQualityNeural",
    ai: "voiceQualityAi",
    natural: "voiceQualityNatural",
    basic: "voiceQualityBasic",
    missing: "voiceQualityMissing"
  };
  const label = typeof t === "function" ? t("voiceQualityLabel") : "Active voice";
  const missingText = typeof t === "function" ? t("voiceQualityMissing") : "No matching voice";
  const tipKey = tierKeyMap[safeInfo.tier] || "voiceQualityBasic";
  const tip = typeof t === "function" ? t(tipKey) : safeInfo.tier;
  const title = safeInfo.voiceName || missingText;

  return `<div class="voice-quality-head"><strong>${safeEscapeText(label)}: ${safeEscapeText(title)}</strong></div><small class="voice-quality-tip">${safeEscapeText(tip)}</small>`;
}

function refreshVoiceQualityBox(cfgOverride = null) {
  if (typeof document === "undefined") return;
  const dialogEl = typeof dialog !== "undefined" && dialog ? dialog : document.querySelector("#dialog");
  const root = dialogEl || document;
  const form = root.querySelector("#settings-voice-form");
  if (!form) return;

  const effectiveCfg = cfgOverride ? normalizeVoiceConfig(cfgOverride) : readVoiceConfig();
  const info = describeActiveVoice(effectiveCfg);

  const box = form.querySelector("#voice-quality-box");
  if (box) {
    const cssTier = info.tier === "neural" ? "natural" : info.tier;
    box.classList.remove("is-ai", "is-neural", "is-natural", "is-basic", "is-missing");
    box.classList.add("voice-quality-card", `is-${cssTier}`);
    box.innerHTML = renderVoiceQualityBoxContent(info);
  }

  const warnEl = form.querySelector("#voice-no-thai-warn");
  if (warnEl) {
    const neuralActive = effectiveCfg.engine === "neural" && Boolean(effectiveCfg.neuralEndpoint);
    const geminiActive = effectiveCfg.engine === "gemini" && Boolean(effectiveCfg.geminiApiKey);
    warnEl.hidden = neuralActive || geminiActive || info.lang !== "th" || info.hasThaiVoice;
  }
}

let voicesChangedListenerBound = false;

function refreshVoiceSettingsDropdown() {
  if (typeof document === "undefined") return;
  const dialogEl = typeof dialog !== "undefined" && dialog ? dialog : document.querySelector("#dialog");
  if (!dialogEl) return;
  const form = dialogEl.querySelector("#settings-voice-form");
  if (!form) return;

  const savedCfg = readVoiceConfig();
  const langSelect = form.querySelector('select[name="langMode"]');
  const engineSelect = form.querySelector("#voice-engine-select");
  const neuralUrlInput = form.querySelector("#voice-neural-url");
  const neuralVoiceSelect = form.querySelector("#voice-neural-voice");
  const keyInput = form.querySelector("#voice-gemini-key");
  const effectiveCfg = normalizeVoiceConfig({
    ...savedCfg,
    langMode: langSelect ? (langSelect.value === "ui" ? "ui" : "th") : savedCfg.langMode,
    engine: engineSelect ? engineSelect.value : savedCfg.engine,
    neuralEndpoint: neuralUrlInput ? neuralUrlInput.value : savedCfg.neuralEndpoint,
    neuralVoice: neuralVoiceSelect ? neuralVoiceSelect.value : savedCfg.neuralVoice,
    geminiApiKey: keyInput ? keyInput.value : savedCfg.geminiApiKey
  });
  const speechLang = resolveSpeechLang(effectiveCfg);
  const voices = getAvailableVoices(speechLang);

  const selectEl = form.querySelector("#voice-select");
  if (selectEl) {
    const previousValue = selectEl.value || savedCfg.voiceURI || "";
    const autoLabel = typeof t === "function" ? t("voiceAutoOption") : "Auto";
    selectEl.innerHTML = "";

    const autoOpt = document.createElement("option");
    autoOpt.value = "";
    autoOpt.textContent = autoLabel;
    selectEl.appendChild(autoOpt);

    for (const voice of voices) {
      if (!voice || !voice.voiceURI) continue;
      const opt = document.createElement("option");
      opt.value = voice.voiceURI;
      const langSuffix = voice.lang ? ` (${voice.lang})` : "";
      opt.textContent = `${voice.name || voice.voiceURI}${langSuffix}`;
      selectEl.appendChild(opt);
    }

    const hasPrev = Array.from(selectEl.options).some(opt => opt.value === previousValue);
    selectEl.value = hasPrev ? previousValue : "";
    effectiveCfg.voiceURI = selectEl.value;
  }

  refreshVoiceQualityBox(effectiveCfg);
}

function bindVoicesChangedListenerOnce() {
  if (voicesChangedListenerBound || !isVoiceSupported()) return;
  const synth = window.speechSynthesis;
  if (!synth || typeof synth.addEventListener !== "function") return;
  voicesChangedListenerBound = true;
  try {
    synth.addEventListener("voiceschanged", () => {
      refreshVoiceSettingsDropdown();
    });
  } catch { /* Ignore event binding errors. */ }
}

function getAvailableVoices(langCode = null) {
  if (!isVoiceSupported()) return [];
  bindVoicesChangedListenerOnce();
  let raw = [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (Array.isArray(list)) raw = list.slice();
  } catch {
    return [];
  }
  if (!langCode) return raw;

  const target = normalizeVoiceLangTag(langCode);
  return raw.sort((a, b) => {
    const scoreDiff = voiceQualityScore(b, target) - voiceQualityScore(a, target);
    if (scoreDiff !== 0) return scoreDiff;
    return String(a?.name || "").localeCompare(String(b?.name || ""));
  });
}

// --- Web Audio API chime ---

let voiceAudioCtx = null;

function getOrCreateAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (typeof AudioCtx !== "function") return null;
  if (!voiceAudioCtx) {
    try {
      voiceAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return voiceAudioCtx;
}

function unlockVoiceAudio() {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().then(() => {
        if (typeof ui === "object" && ui) ui.voiceAudioReady = ctx.state === "running";
      }).catch(() => { /* Ignore autoplay rejection. */ });
    }
    if (typeof ui === "object" && ui) ui.voiceAudioReady = true;
    return true;
  } catch {
    return false;
  }
}

function playVoiceChime(volume = 1.0) {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return Promise.resolve();

  const safeVol = clampVoiceNumber(volume, 1.0, 0.2, 1.0, 2);
  try {
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().catch(() => { /* Ignore autoplay rejection. */ });
    }
    if (ctx.state === "suspended") return Promise.resolve();

    const now = ctx.currentTime;
    const peakGain = 0.14 * safeVol;

    const playNote = (freq, startOffset, duration, type = "sine") => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // Gentle 2-note chime: A5 (880Hz) -> D6 (1174.66Hz), giving speakers 360ms to settle.
    playNote(880, 0, 0.13, "sine");
    playNote(1174.66, 0.11, 0.17, "triangle");

    return new Promise(resolve => setTimeout(resolve, 360));
  } catch {
    return Promise.resolve();
  }
}

// --- Thai unit classifier & chunked announcement builders ---

function normalizeAnnouncementTable(table) {
  const raw = String(table ?? "").trim();
  return /^\d+$/.test(raw) ? String(Number(raw)) : raw;
}

function resolveAnnouncementItemName(item, speechLang) {
  if (typeof itemName === "function") return itemName(item, speechLang);
  return item?.i18n?.[speechLang]?.name || item?.name || "";
}

function resolveAnnouncementNote(note, speechLang) {
  const raw = String(note || "").trim();
  if (!raw) return "";
  if (speechLang !== "th" && typeof DEMO_NOTE_I18N === "object" && DEMO_NOTE_I18N?.[raw]?.[speechLang]) {
    return DEMO_NOTE_I18N[raw][speechLang];
  }
  return raw;
}

function inferThaiClassifier(item) {
  if (!item || typeof item !== "object") return "จาน";
  const thName = `${item.name || ""} ${item.i18n?.th?.name || ""}`.trim();

  if (
    item.noodle ||
    (Array.isArray(item.noodles) && item.noodles.length > 0) ||
    (typeof supportsNoodle === "function" && supportsNoodle(item)) ||
    /ก๋วยเตี๋ยว|เตี๋ยว|บะหมี่|เกาเหลา|ต้มยำ|ซุป|แกง|โจ๊ก|ข้าวต้ม/i.test(thName)
  ) {
    return "ชาม";
  }
  if (/ขวด/i.test(thName)) return "ขวด";
  if (
    item.category === "เครื่องดื่ม" ||
    /ชา|กาแฟ|น้ำ|นม|โกโก้|โซดา|โอเลี้ยง|โค้ก|เป๊ปซี่|ลาเต้|เอสเปรสโซ/i.test(thName)
  ) {
    return "แก้ว";
  }
  if (
    item.category === "ของหวาน" ||
    /ไอศกรีม|ขนม|ลอดช่อง|เฉาก๊วย|ทับทิมกรอบ|บัวลอย/i.test(thName)
  ) {
    return "ถ้วย";
  }
  if (item.takeaway) return "กล่อง";
  return "จาน";
}

function buildOrderAnnouncementSegments(order, cfg = readVoiceConfig()) {
  const normalizedCfg = normalizeVoiceConfig(cfg);
  const speechLang = resolveSpeechLang(normalizedCfg);
  const tableLabel = normalizeAnnouncementTable(order?.table);
  const activeItems = (Array.isArray(order?.items) ? order.items : []).filter(it => it && !it.voided);
  const dishCount = activeItems.reduce((sum, it) => sum + (Number(it.qty) || 1), 0);

  if (normalizedCfg.detailLevel === "summary" || activeItems.length === 0) {
    if (speechLang === "en") {
      return [
        { text: `New order for table ${tableLabel}`, pauseAfterMs: 240 },
        { text: `${dishCount} item${dishCount === 1 ? "" : "s"} in total`, pauseAfterMs: 0 }
      ];
    }
    if (speechLang === "zh") {
      return [
        { text: `新订单，${tableLabel}号桌`, pauseAfterMs: 240 },
        { text: `共${dishCount}份`, pauseAfterMs: 0 }
      ];
    }
    return [
      { text: `มีออเดอร์ใหม่ โต๊ะ ${tableLabel} ค่ะ`, pauseAfterMs: 260 },
      { text: `ทั้งหมด ${dishCount} รายการค่ะ`, pauseAfterMs: 0 }
    ];
  }

  const segments = [];
  if (speechLang === "en") {
    segments.push({ text: `New order for table ${tableLabel}`, pauseAfterMs: 260 });
  } else if (speechLang === "zh") {
    segments.push({ text: `新订单，${tableLabel}号桌`, pauseAfterMs: 260 });
  } else {
    segments.push({ text: `มีออเดอร์ใหม่ โต๊ะ ${tableLabel} ค่ะ`, pauseAfterMs: 320 });
  }

  activeItems.forEach((item, idx) => {
    const isLast = idx === activeItems.length - 1;
    const qty = Number(item.qty) || 1;
    const name = resolveAnnouncementItemName(item, speechLang);
    const selectedNoodles = typeof getSelectedNoodles === "function"
      ? getSelectedNoodles(item)
      : (item.noodle ? [item.noodle] : []);
    const noodleParts = selectedNoodles
      .map(id => {
        const mapped = typeof NOODLE_I18N === "object" ? (NOODLE_I18N[id]?.[speechLang] || "") : "";
        return mapped || item.noodleLabels?.[id] || (id === item.noodle ? item.noodleLabel : "") || "";
      })
      .filter(Boolean);
    const noodleJoiner = speechLang === "en" ? " and " : speechLang === "zh" ? "拼" : " ผสม ";
    const noodle = noodleParts.length ? noodleParts.join(noodleJoiner) : (item.noodleLabel || "");
    const meat =
      item.meat && typeof MEAT_I18N === "object"
        ? (MEAT_I18N[item.meat]?.[speechLang] || "")
        : "";
    const size =
      item.size && item.size !== "regular"
        ? ((typeof SIZE_I18N === "object" ? (SIZE_I18N[item.size]?.[speechLang] || "") : "") || item.sizeLabel || "")
        : "";
    const takeaway = Boolean(item.takeaway);
    const note = resolveAnnouncementNote(item.note, speechLang);

    let mainText = "";
    let noteText = "";

    if (speechLang === "en") {
      mainText = `${activeItems.length > 1 ? `Item ${idx + 1}: ` : ""}${qty} ${name}${noodle ? ", " + noodle : ""}${meat ? ", " + meat : ""}${size ? ", " + size : ""}${takeaway ? ", takeaway" : ""}`;
      if (note) noteText = `Note: ${note}`;
    } else if (speechLang === "zh") {
      mainText = `${activeItems.length > 1 ? `第${idx + 1}项，` : ""}${name}${noodle ? " " + noodle : ""}${meat ? " " + meat : ""}${size ? " " + size : ""}${takeaway ? " 打包" : ""} ${qty}份`;
      if (note) noteText = `备注 ${note}`;
    } else {
      const classifier = inferThaiClassifier(item);
      mainText = `${activeItems.length > 1 ? `รายการที่ ${idx + 1} ` : ""}${name}${noodle ? " " + noodle : ""}${meat ? " " + meat : ""}${size ? " " + size : ""}${takeaway ? " สั่งกลับบ้าน" : ""} จำนวน ${qty} ${classifier}`
        .replace(/\s+/g, " ")
        .trim();
      if (note) noteText = `หมายเหตุ ${note}`;
    }

    if (noteText) {
      segments.push({ text: mainText, pauseAfterMs: 180 });
      segments.push({ text: noteText, pauseAfterMs: isLast ? 0 : 280 });
    } else {
      segments.push({ text: mainText, pauseAfterMs: isLast ? 0 : 280 });
    }
  });

  return segments;
}

function buildOrderAnnouncementText(order, cfg = readVoiceConfig()) {
  return buildOrderAnnouncementSegments(order, cfg).map(seg => seg.text).join("  ");
}

function buildPaymentAnnouncementSegments(table, amount, method, cfg = readVoiceConfig()) {
  const normalizedCfg = normalizeVoiceConfig(cfg);
  const speechLang = resolveSpeechLang(normalizedCfg);
  const tableLabel = normalizeAnnouncementTable(table);
  const payKey = method === "qr" ? "qr" : "cash";
  const fallbackLabels = {
    cash: { th: "เงินสด", en: "Cash", zh: "现金" },
    qr: { th: "สแกน QR", en: "QR Scan", zh: "扫码支付" }
  };
  const payLabel =
    (typeof PAY_METHOD_I18N === "object" && PAY_METHOD_I18N?.[payKey]?.[speechLang]?.label) ||
    fallbackLabels[payKey][speechLang] ||
    fallbackLabels[payKey].th;
  const rounded = typeof roundMoney === "function"
    ? roundMoney(amount)
    : Math.round(((Number(amount) || 0) + Number.EPSILON) * 100) / 100;
  const amt = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);

  if (speechLang === "en") {
    return [
      { text: `Received ${payLabel} payment for table ${tableLabel}`, pauseAfterMs: 220 },
      { text: `Total ${amt} baht`, pauseAfterMs: 0 }
    ];
  }
  if (speechLang === "zh") {
    return [
      { text: `${tableLabel}号桌${payLabel}结账成功`, pauseAfterMs: 220 },
      { text: `共计${amt}泰铢`, pauseAfterMs: 0 }
    ];
  }
  return [
    { text: `รับชำระเงิน${payLabel} โต๊ะ ${tableLabel}`, pauseAfterMs: 220 },
    { text: `ยอด ${amt} บาท เรียบร้อยแล้วค่ะ`, pauseAfterMs: 0 }
  ];
}

function buildPaymentAnnouncementText(table, amount, method, cfg = readVoiceConfig()) {
  return buildPaymentAnnouncementSegments(table, amount, method, cfg).map(seg => seg.text).join("  ");
}

function buildVoiceSampleOrder() {
  return {
    table: "01",
    items: [
      {
        itemId: "m1",
        name: "ก๋วยเตี๋ยวเรือหมู",
        category: "จานหลัก",
        qty: 2,
        size: "special",
        noodle: "sen-lek",
        meat: "pork",
        takeaway: false,
        note: "ไม่เผ็ด ไม่ใส่ผัก"
      },
      {
        itemId: "m4",
        name: "ชาไทยเย็น",
        category: "เครื่องดื่ม",
        qty: 1,
        size: null,
        noodle: null,
        takeaway: true,
        note: "หวานน้อย"
      }
    ]
  };
}

function buildVoiceSampleText(cfg = readVoiceConfig()) {
  return buildOrderAnnouncementText(buildVoiceSampleOrder(), cfg);
}

function previewVoiceSample(cfg = readVoiceConfig()) {
  const previewCfg = normalizeVoiceConfig({ ...cfg, enabled: true });
  const sample = buildVoiceSampleOrder();
  const segments = buildOrderAnnouncementSegments(sample, previewCfg);
  const text = segments.map(seg => seg.text).join("  ");
  return VoiceAnnouncer.speak(text, {
    force: true,
    config: previewCfg,
    chime: previewCfg.chime,
    repeat: 1,
    segments
  });
}

// --- Local Neural Voice Server client (edge-tts) + in-memory LRU cache ---

const neuralAudioCache = new Map();

function deriveNeuralHealthUrl(endpoint) {
  const clean = String(endpoint || "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  if (/\/tts$/i.test(clean)) return clean.replace(/\/tts$/i, "/health");
  return `${clean}/health`;
}

async function testNeuralVoiceServer(endpoint = readVoiceConfig().neuralEndpoint) {
  const healthUrl = deriveNeuralHealthUrl(endpoint);
  if (!healthUrl) throw new Error("Empty voice server URL");
  if (typeof fetch !== "function") throw new Error("fetch unavailable");

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;
  try {
    const response = await fetch(healthUrl, {
      method: "GET",
      signal: controller ? controller.signal : undefined
    });
    if (!response || !response.ok) {
      throw new Error(`HTTP ${response ? response.status : "error"}`);
    }
    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(data?.error || "Server reported not ok");
    }
    return data;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

function getCachedNeuralBlob(key) {
  if (!neuralAudioCache.has(key)) return null;
  const blob = neuralAudioCache.get(key);
  neuralAudioCache.delete(key);
  neuralAudioCache.set(key, blob);
  return blob;
}

function setCachedNeuralBlob(key, blob) {
  if (neuralAudioCache.has(key)) neuralAudioCache.delete(key);
  neuralAudioCache.set(key, blob);
  if (neuralAudioCache.size > NEURAL_CACHE_MAX) {
    const oldestKey = neuralAudioCache.keys().next().value;
    neuralAudioCache.delete(oldestKey);
  }
}

async function synthesizeNeuralSpeech(text, cfg, signal) {
  const endpoint = String(cfg.neuralEndpoint || "").trim();
  if (!endpoint) throw new Error("Neural TTS endpoint is empty");

  const voice = resolveNeuralVoiceForLang(cfg);
  const cacheKey = `${endpoint}|${voice}|${cfg.rate}|${cfg.pitch}|${text}`;
  const cached = getCachedNeuralBlob(cacheKey);
  if (cached) return cached;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      voice,
      rate: cfg.rate,
      pitch: cfg.pitch
    }),
    signal
  });

  if (!response || !response.ok) {
    const status = response ? response.status : "network";
    throw new Error(`Neural TTS failed (${status})`);
  }

  const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
  let blob;
  if (contentType.includes("application/json")) {
    const json = await response.json();
    const b64 = json?.data || json?.audioBase64;
    if (!b64) throw new Error("Neural TTS JSON contained no audio data");
    blob = decodeBase64ToBlob(b64, json?.mimeType || "audio/mpeg");
  } else {
    blob = await response.blob();
  }

  if (!blob || blob.size === 0) {
    throw new Error("Neural TTS returned empty audio");
  }

  setCachedNeuralBlob(cacheKey, blob);
  return blob;
}

// --- Gemini 3.8 TTS API client + in-memory LRU cache ---

const geminiAudioCache = new Map();

function speechStyleForLang(lang) {
  if (lang === "en") {
    return "Speak like a warm, polite, clear restaurant counter staff member reading an incoming order briskly and naturally.";
  }
  if (lang === "zh") {
    return "用温暖、礼貌、清晰自然的餐厅前台服务员语气，以利落适中的语速播报订单。";
  }
  return "พูดเหมือนพนักงานหน้าร้านก๋วยเตี๋ยวเรือในไทย น้ำเสียงสุภาพ อบอุ่น ชัดถ้อยชัดคำ เป็นธรรมชาติ จังหวะกระชับฟังง่าย";
}

function extractGeminiAudioPayload(json) {
  if (!json || typeof json !== "object") return null;

  if (json.output_audio && typeof json.output_audio === "object" && json.output_audio.data) {
    return {
      data: json.output_audio.data,
      mimeType: json.output_audio.mime_type || json.output_audio.mimeType || "audio/wav"
    };
  }

  if (Array.isArray(json.steps)) {
    for (const step of json.steps) {
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === "audio" && block.data) {
            return {
              data: block.data,
              mimeType: block.mime_type || block.mimeType || "audio/wav"
            };
          }
        }
      }
    }
  }

  if (Array.isArray(json.outputs)) {
    for (const block of json.outputs) {
      if (block?.type === "audio" && block.data) {
        return {
          data: block.data,
          mimeType: block.mime_type || block.mimeType || "audio/wav"
        };
      }
    }
  }

  return null;
}

function decodeBase64ToBlob(base64Raw, mimeType = "audio/wav") {
  const clean = String(base64Raw || "").replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
  let bytes;
  if (typeof atob === "function") {
    const bin = atob(clean);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
  } else if (typeof Buffer === "function") {
    bytes = new Uint8Array(Buffer.from(clean, "base64"));
  } else {
    throw new Error("Base64 decoder unavailable");
  }
  return new Blob([bytes], { type: mimeType || "audio/wav" });
}

function getCachedGeminiBlob(key) {
  if (!geminiAudioCache.has(key)) return null;
  const blob = geminiAudioCache.get(key);
  geminiAudioCache.delete(key);
  geminiAudioCache.set(key, blob);
  return blob;
}

function setCachedGeminiBlob(key, blob) {
  if (geminiAudioCache.has(key)) geminiAudioCache.delete(key);
  geminiAudioCache.set(key, blob);
  if (geminiAudioCache.size > GEMINI_CACHE_MAX) {
    const oldestKey = geminiAudioCache.keys().next().value;
    geminiAudioCache.delete(oldestKey);
  }
}

async function synthesizeGeminiSpeech(text, cfg, signal) {
  const lang = resolveSpeechLang(cfg);
  const cacheKey = `${cfg.geminiModel}|${cfg.geminiVoice}|${lang}|${text}`;
  const cached = getCachedGeminiBlob(cacheKey);
  if (cached) return cached;

  const response = await fetch(GEMINI_TTS_ENDPOINT, {
    method: "POST",
    headers: {
      "x-goog-api-key": cfg.geminiApiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: cfg.geminiModel,
      input: [{
        type: "user_input",
        content: [{
          type: "text",
          text,
          annotations: [{
            type: "speech_metadata",
            style: speechStyleForLang(lang)
          }]
        }]
      }],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [{ voice: cfg.geminiVoice }]
      }
    }),
    signal
  });

  if (!response || !response.ok) {
    const status = response ? response.status : "network";
    throw new Error(`Gemini TTS failed (${status})`);
  }

  const json = await response.json();
  const payload = extractGeminiAudioPayload(json);
  if (!payload || !payload.data) {
    throw new Error("Gemini TTS response contained no audio payload");
  }

  const blob = decodeBase64ToBlob(payload.data, payload.mimeType);
  setCachedGeminiBlob(cacheKey, blob);
  return blob;
}

// --- Access guard ---

function isVoiceStaffContext() {
  if (typeof customerTable !== "undefined" && customerTable) return false;
  if (typeof invalidTable !== "undefined" && invalidTable) return false;
  if (typeof isStaffUnlocked !== "function") return false;
  return Boolean(isStaffUnlocked());
}

// --- Speech queue controller ---

function normalizeSegmentList(textOrSegments, explicitSegments = null) {
  const candidate = Array.isArray(explicitSegments) && explicitSegments.length
    ? explicitSegments
    : (Array.isArray(textOrSegments) ? textOrSegments : null);

  if (candidate) {
    return candidate
      .map(seg => {
        if (typeof seg === "string") {
          const clean = seg.trim();
          return clean ? { text: clean, pauseAfterMs: 0 } : null;
        }
        const clean = String(seg?.text || "").trim();
        if (!clean) return null;
        const pause = Math.max(0, Math.round(Number(seg?.pauseAfterMs) || 0));
        return { text: clean, pauseAfterMs: pause };
      })
      .filter(Boolean);
  }

  const cleanText = String(textOrSegments || "").trim();
  return cleanText ? [{ text: cleanText, pauseAfterMs: 0 }] : [];
}

const VoiceAnnouncer = (() => {
  let queue = [];
  let processing = false;
  let watchdogTimer = null;
  let sleepTimer = null;
  let sleepResolve = null;
  let activeUtterance = null;
  let activeResolve = null;
  let activeAudio = null;
  let activeAudioUrl = null;
  let activeAbortController = null;
  let runToken = 0;

  function clearWatchdog() {
    if (watchdogTimer !== null) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  }

  function clearSleepTimer() {
    if (sleepTimer !== null) {
      clearTimeout(sleepTimer);
      sleepTimer = null;
    }
    const done = sleepResolve;
    sleepResolve = null;
    if (typeof done === "function") {
      try { done(); } catch { /* Ignore resolver errors. */ }
    }
  }

  function cleanupAudio() {
    if (activeAudio) {
      try {
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio.pause();
        activeAudio.src = "";
      } catch { /* Ignore audio cleanup errors. */ }
      activeAudio = null;
    }
    if (activeAudioUrl) {
      try {
        if (typeof URL?.revokeObjectURL === "function") URL.revokeObjectURL(activeAudioUrl);
      } catch { /* Ignore revoke errors. */ }
      activeAudioUrl = null;
    }
  }

  function abortGeminiRequest() {
    if (activeAbortController) {
      try { activeAbortController.abort(); } catch { /* Ignore abort errors. */ }
      activeAbortController = null;
    }
  }

  function sleepVoiceMs(ms, token) {
    const delay = Math.max(0, Math.round(Number(ms) || 0));
    if (!delay || token !== runToken) return Promise.resolve();
    return new Promise(resolve => {
      sleepResolve = resolve;
      sleepTimer = setTimeout(() => {
        sleepTimer = null;
        sleepResolve = null;
        resolve();
      }, delay);
    });
  }

  function setSpeakingState(speaking, orderId = null) {
    if (typeof ui === "object" && ui) {
      ui.voiceSpeaking = Boolean(speaking);
      ui.voiceSpeakingOrderId = speaking ? orderId : null;
    }
    refreshVoiceIndicators();
  }

  function pickVoice(langCode, voiceURI = "") {
    const voices = getAvailableVoices(langCode);
    if (!voices.length) return null;

    const wantedURI = String(voiceURI || "").trim();
    if (wantedURI) {
      const exact = voices.find(v => v && v.voiceURI === wantedURI);
      if (exact) return exact;
    }

    const targetLocale = normalizeVoiceLangTag(speechLocaleForLang(langCode));
    const targetPrefix = normalizeVoiceLangTag(langCode);
    const matching = voices.filter(v => {
      const vLang = normalizeVoiceLangTag(v?.lang);
      return vLang === targetLocale || vLang === targetPrefix || vLang.startsWith(`${targetPrefix}-`);
    });
    if (matching.length) return matching[0];
    return null;
  }

  function playAudioBlob(blob, item, token, { nativeRate = false } = {}) {
    return new Promise((resolve, reject) => {
      if (token !== runToken) {
        resolve();
        return;
      }
      if (typeof Audio !== "function" || typeof URL?.createObjectURL !== "function") {
        reject(new Error("Audio playback unavailable"));
        return;
      }

      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeAudio = audio;
      activeAudioUrl = url;

      let done = false;
      const finish = err => {
        if (done) return;
        done = true;
        clearWatchdog();
        if (activeResolve === abortPlayback) activeResolve = null;
        if (activeAudio === audio) cleanupAudio();
        if (err) reject(err);
        else resolve();
      };

      const abortPlayback = () => finish(null);
      activeResolve = abortPlayback;

      audio.volume = item.volume;
      audio.playbackRate = nativeRate ? 1.0 : item.rate;
      audio.onended = () => finish(null);
      audio.onerror = () => finish(new Error("Audio playback failed"));

      const watchdogMs = Math.max(15000, item.text.length * 300);
      watchdogTimer = setTimeout(() => finish(null), watchdogMs);

      try {
        const maybePromise = audio.play();
        if (maybePromise && typeof maybePromise.catch === "function") {
          maybePromise.catch(err => finish(err || new Error("Audio play rejected")));
        }
      } catch (err) {
        finish(err);
      }
    });
  }

  function speakSingleBrowserSegment(segText, item, token) {
    return new Promise(resolve => {
      if (token !== runToken || !isVoiceSupported()) {
        resolve();
        return;
      }

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearWatchdog();
        if (activeResolve === finish) activeResolve = null;
        activeUtterance = null;
        resolve();
      };

      activeResolve = finish;

      const utter = new SpeechSynthesisUtterance(segText);
      utter.lang = speechLocaleForLang(item.lang);
      utter.rate = item.rate;
      utter.pitch = item.pitch;
      utter.volume = item.volume;

      const picked = pickVoice(item.lang, item.voiceURI);
      if (picked) utter.voice = picked;

      utter.onend = finish;
      utter.onerror = finish;
      activeUtterance = utter;

      const watchdogMs = Math.max(12000, segText.length * 250);
      watchdogTimer = setTimeout(finish, watchdogMs);

      try {
        window.speechSynthesis.speak(utter);
      } catch {
        finish();
      }
    });
  }

  async function speakSegmentsViaBrowser(item, token) {
    if (!isVoiceSupported()) return;
    for (let i = 0; i < item.segments.length; i += 1) {
      if (token !== runToken) break;
      const seg = item.segments[i];
      await speakSingleBrowserSegment(seg.text, item, token);
      if (token !== runToken) break;
      if (seg.pauseAfterMs > 0 && i < item.segments.length - 1) {
        await sleepVoiceMs(Math.round(seg.pauseAfterMs / item.rate), token);
      }
    }
  }

  async function processItem(item, token) {
    const canTryNeural =
      item.useNeural &&
      item.neuralEndpoint &&
      typeof fetch === "function" &&
      typeof Audio === "function" &&
      typeof URL?.createObjectURL === "function";

    if (canTryNeural) {
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), NEURAL_TTS_TIMEOUT_MS) : null;
      activeAbortController = controller;
      try {
        const neuralText = item.segments.map(seg => seg.text).join("\n");
        const blob = await synthesizeNeuralSpeech(
          neuralText,
          item,
          controller ? controller.signal : undefined
        );
        if (timeoutId !== null) clearTimeout(timeoutId);
        if (activeAbortController === controller) activeAbortController = null;
        if (token !== runToken) return;
        await playAudioBlob(blob, item, token, { nativeRate: true });
        return;
      } catch {
        if (timeoutId !== null) clearTimeout(timeoutId);
        if (activeAbortController === controller) activeAbortController = null;
        if (token !== runToken) return;
        if (typeof showToast === "function" && typeof t === "function") {
          try { showToast(t("toastVoiceNeuralFallback")); } catch { /* Ignore toast errors. */ }
        }
        await speakSegmentsViaBrowser(item, token);
        return;
      }
    }

    const canTryGemini =
      item.useGemini &&
      item.geminiApiKey &&
      typeof fetch === "function" &&
      typeof Audio === "function" &&
      typeof URL?.createObjectURL === "function";

    if (canTryGemini) {
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), GEMINI_TTS_TIMEOUT_MS) : null;
      activeAbortController = controller;
      try {
        const blob = await synthesizeGeminiSpeech(item.text, item, controller ? controller.signal : undefined);
        if (timeoutId !== null) clearTimeout(timeoutId);
        if (activeAbortController === controller) activeAbortController = null;
        if (token !== runToken) return;
        await playAudioBlob(blob, item, token);
        return;
      } catch {
        if (timeoutId !== null) clearTimeout(timeoutId);
        if (activeAbortController === controller) activeAbortController = null;
        if (token !== runToken) return;
        if (typeof showToast === "function" && typeof t === "function") {
          try { showToast(t("toastVoiceGeminiFallback")); } catch { /* Ignore toast errors. */ }
        }
        await speakSegmentsViaBrowser(item, token);
        return;
      }
    }

    await speakSegmentsViaBrowser(item, token);
  }

  async function processQueue(token) {
    if (processing) return;
    processing = true;

    try {
      while (queue.length > 0 && token === runToken) {
        const item = queue.shift();
        setSpeakingState(true, item.orderId);

        if (item.playChime) {
          await playVoiceChime(item.volume);
          if (token !== runToken) break;
        }

        await processItem(item, token);
      }
    } finally {
      if (token === runToken) {
        processing = false;
        activeUtterance = null;
        cleanupAudio();
        abortGeminiRequest();
        clearSleepTimer();
        clearWatchdog();
        setSpeakingState(false, null);
      }
    }
  }

  function stop() {
    runToken += 1;
    queue = [];
    processing = false;
    clearWatchdog();
    clearSleepTimer();
    abortGeminiRequest();
    cleanupAudio();

    const finishPending = activeResolve;
    activeResolve = null;
    activeUtterance = null;

    if (isVoiceSupported()) {
      try { window.speechSynthesis.cancel(); } catch { /* Ignore cancel errors. */ }
    }
    if (typeof finishPending === "function") {
      try { finishPending(); } catch { /* Ignore resolver errors. */ }
    }
    setSpeakingState(false, null);
  }

  function speak(
    textOrSegments,
    { orderId = null, force = false, config = null, chime = null, repeat = null, segments = null } = {}
  ) {
    const cfg = config ? normalizeVoiceConfig(config) : readVoiceConfig();
    if (!isVoiceEngineAvailable(cfg)) return false;

    const segList = normalizeSegmentList(textOrSegments, segments);
    const fullText = Array.isArray(textOrSegments)
      ? segList.map(seg => seg.text).join("  ")
      : (String(textOrSegments || "").trim() || segList.map(seg => seg.text).join("  "));

    if (!fullText || !segList.length) return false;
    if (!force && (!isVoiceStaffContext() || !cfg.enabled)) return false;

    if (force) {
      stop();
    }

    const repeatRaw = repeat === null || repeat === undefined ? cfg.repeat : Number(repeat);
    const repeatCount = Number.isFinite(repeatRaw)
      ? Math.min(2, Math.max(1, Math.round(repeatRaw)))
      : 1;
    const useChime = chime === null || chime === undefined ? cfg.chime : Boolean(chime);
    const lang = resolveSpeechLang(cfg);
    const useNeural = cfg.engine === "neural" && Boolean(cfg.neuralEndpoint);
    const useGemini = cfg.engine === "gemini" && Boolean(cfg.geminiApiKey);

    for (let i = 0; i < repeatCount; i += 1) {
      queue.push({
        text: fullText,
        segments: segList,
        orderId: orderId === undefined ? null : orderId,
        lang,
        voiceURI: cfg.voiceURI,
        rate: cfg.rate,
        pitch: cfg.pitch,
        volume: cfg.volume,
        playChime: useChime && i === 0,
        useNeural,
        neuralEndpoint: cfg.neuralEndpoint,
        neuralVoice: cfg.neuralVoice,
        useGemini,
        geminiApiKey: cfg.geminiApiKey,
        geminiModel: cfg.geminiModel,
        geminiVoice: cfg.geminiVoice
      });
    }

    const token = runToken;
    processQueue(token);
    return true;
  }

  return {
    pickVoice,
    speak,
    stop
  };
})();

function stopVoiceAnnouncement() {
  VoiceAnnouncer.stop();
}

// --- Known order tracking & announcement helpers ---

const knownOrderIds = new Set();

function syncKnownOrderIds(state) {
  knownOrderIds.clear();
  const orders = Array.isArray(state?.orders) ? state.orders : [];
  for (const order of orders) {
    if (order && order.id !== undefined && order.id !== null) {
      knownOrderIds.add(order.id);
    }
  }
}

function detectNewOrdersToAnnounce(state) {
  const orders = Array.isArray(state?.orders) ? state.orders : [];
  const incoming = [];
  for (const order of orders) {
    if (!order || order.id === undefined || order.id === null) continue;
    if (order.status === "new" && !knownOrderIds.has(order.id)) {
      incoming.push(order);
    }
  }
  for (const order of orders) {
    if (order && order.id !== undefined && order.id !== null) {
      knownOrderIds.add(order.id);
    }
  }
  return incoming;
}

function announceNewOrders(state) {
  // Always update known IDs first so orders arriving while locked/muted are never replayed later.
  const incoming = detectNewOrdersToAnnounce(state);
  if (!incoming.length) return [];
  if (!isVoiceStaffContext()) return [];

  const cfg = readVoiceConfig();
  if (!cfg.enabled || !cfg.autoNewOrder) return [];

  for (const order of incoming) {
    const segments = buildOrderAnnouncementSegments(order, cfg);
    const text = segments.map(seg => seg.text).join("  ");
    VoiceAnnouncer.speak(text, { orderId: order.id, segments });
  }
  return incoming;
}

function announceOrderIfEnabled(order, source = "manual") {
  if (!order) return false;
  const cfg = readVoiceConfig();

  if (source === "manual") {
    if (
      typeof ui === "object" &&
      ui &&
      ui.voiceSpeaking &&
      ui.voiceSpeakingOrderId === order.id
    ) {
      stopVoiceAnnouncement();
      return false;
    }
    const segments = buildOrderAnnouncementSegments(order, cfg);
    const text = segments.map(seg => seg.text).join("  ");
    return VoiceAnnouncer.speak(text, {
      orderId: order.id,
      force: true,
      repeat: 1,
      segments
    });
  }

  if (source === "staff") {
    if (!isVoiceStaffContext() || !cfg.enabled || !cfg.autoStaffOrder) return false;
    const segments = buildOrderAnnouncementSegments(order, cfg);
    const text = segments.map(seg => seg.text).join("  ");
    return VoiceAnnouncer.speak(text, {
      orderId: order.id,
      segments
    });
  }

  return false;
}

function announcePaymentIfEnabled(table, amount, method) {
  if (!isVoiceStaffContext()) return false;
  const cfg = readVoiceConfig();
  if (!cfg.enabled || !cfg.autoPayment) return false;
  const segments = buildPaymentAnnouncementSegments(table, amount, method, cfg);
  const text = segments.map(seg => seg.text).join("  ");
  return VoiceAnnouncer.speak(text, { segments });
}

// --- In-place UI indicator updates ---

function refreshVoiceIndicators() {
  if (typeof document === "undefined") return;

  if (typeof renderVoiceTogglePill === "function") {
    document.querySelectorAll("[data-voice-toggle-pill], #voice-toggle-pill").forEach(pillEl => {
      const markup = renderVoiceTogglePill();
      if (typeof document.createElement === "function" && typeof pillEl.replaceWith === "function") {
        const temp = document.createElement("div");
        temp.innerHTML = markup;
        const nextPill = temp.firstElementChild;
        if (nextPill) {
          pillEl.replaceWith(nextPill);
          return;
        }
      }
      pillEl.outerHTML = markup;
    });
  }

  const speaking = Boolean(typeof ui === "object" && ui && ui.voiceSpeaking);
  const speakingOrderId = typeof ui === "object" && ui ? ui.voiceSpeakingOrderId : null;
  const buttons = document.querySelectorAll('[data-action="speak-order"]');
  buttons.forEach(btn => {
    const val = btn.dataset ? btn.dataset.value : btn.getAttribute("data-value");
    const isSpeakingThis = speaking && speakingOrderId !== null && String(speakingOrderId) === String(val);
    btn.classList.toggle("is-speaking", isSpeakingThis);
    btn.setAttribute("aria-pressed", String(isSpeakingThis));

    if (typeof t === "function") {
      const labelText = isSpeakingThis ? t("stopSpeakOrderBtn") : t("speakOrderBtn");
      btn.setAttribute("title", labelText);
      const span = btn.querySelector("span");
      if (span) span.textContent = labelText;
    }
    if (typeof icon === "function" && !btn.querySelector("svg")) {
      btn.insertAdjacentHTML("afterbegin", icon("volume"));
    }
  });
}

// Bind listener eagerly if speechSynthesis is already available at load time.
bindVoicesChangedListenerOnce();

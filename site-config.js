// ============================================================================
// เตี๋ยวเรือโกบอยด์ · สาขา 13 สันทราย — ค่าตั้งค่ากลางสำหรับขึ้นเซิร์ฟเวอร์
// วิธีอัปเดต: ตั้งค่าในหน้า POS → ตั้งค่าระบบร้าน → ข้อมูล → ดาวน์โหลด site-config.js
// แล้วนำไฟล์ที่ได้มาวางทับไฟล์นี้ก่อน Deploy ขึ้นเซิร์ฟเวอร์
// ============================================================================
window.POS_SITE_CONFIG = {
  version: 1,
  productionMode: false,
  tableCount: 8,
  staffPinHash: "b987715fbfe726758ed025a313682ef91ede8617dc47ae3c1341c93ccac01468",
  cloudinary: {
    cloudName: "",
    uploadPreset: "",
    folder: "menu-items",
    signedEndpoint: ""
  },
  sheets: {
    webAppUrl: "",
    autoSync: true,
    secretToken: ""
  },
  backend: {
    provider: "supabase",
    supabaseUrl: "https://cijpplgcjptihagjysqg.supabase.co",
    supabaseAnonKey: "sb_publishable_T2rl1cz00zMrTqFXRRBgBw_0KekOz73",
    storeId: "default",
    restBaseUrl: "",
    restPollMs: 5000
  },
  voice: {
    engine: "browser",
    enabled: true,
    chime: true,
    autoNewOrder: true,
    autoStaffOrder: false,
    autoPayment: false,
    detailLevel: "detailed",
    langMode: "th",
    voiceURI: "",
    neuralEndpoint: "http://127.0.0.1:5050/tts",
    neuralVoice: "th-TH-PremwadeeNeural",
    rate: 0.95,
    pitch: 1.02,
    volume: 1.0,
    repeat: 1,
    geminiModel: "gemini-3.8-flash-lite-tts",
    geminiVoice: "Kore",
    geminiApiKey: ""
  },
  menu: null
};

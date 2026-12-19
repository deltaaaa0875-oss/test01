const langStorageKey = "krua-na-soi-lang";

const LANGS = [
  { code: "th", short: "ไทย", label: "ไทย", htmlLang: "th", locale: "th-TH" },
  { code: "en", short: "EN", label: "English", htmlLang: "en", locale: "en-GB" },
  { code: "zh", short: "中文", label: "中文", htmlLang: "zh-CN", locale: "zh-CN" }
];
const LANG_MAP = Object.fromEntries(LANGS.map(entry => [entry.code, entry]));

const SEED_MENU_I18N = {
  m1: {
    th: { name: "ก๋วยเตี๋ยวเรือหมู", description: "น้ำซุปเข้มข้น หอมเครื่องเทศ เสิร์ฟพร้อมลูกชิ้นหมู" },
    en: { name: "Pork Boat Noodles", description: "Rich spiced broth served with tender pork and pork balls" },
    zh: { name: "猪肉船面", description: "浓郁香料汤底，配鲜嫩猪肉与猪肉丸" }
  },
  m2: {
    th: { name: "ข้าวกะเพราหมูไข่ดาว", description: "กะเพราหมูผัดพริกหอม ๆ กับไข่ดาวกรอบ" },
    en: { name: "Basil Pork Rice with Fried Egg", description: "Fragrant chili-basil minced pork over rice with a crispy fried egg" },
    zh: { name: "打抛猪肉饭配煎蛋", description: "香辣罗勒炒猪肉盖饭，配脆边煎蛋" }
  },
  m3: {
    th: { name: "เกี๊ยวหมูทอด", description: "เกี๊ยวไส้หมูกรอบ เสิร์ฟคู่กับน้ำจิ้มหวาน" },
    en: { name: "Crispy Fried Pork Wontons", description: "Golden crispy pork wontons served with sweet dipping sauce" },
    zh: { name: "炸猪肉云吞", description: "金黄酥脆猪肉云吞，配甜辣蘸酱" }
  },
  m4: {
    th: { name: "ชาไทยเย็น", description: "ชาไทยหอมเข้ม ชงกับนมสด" },
    en: { name: "Thai Iced Tea", description: "Aromatic strong Thai tea brewed with fresh milk" },
    zh: { name: "泰式冰奶茶", description: "浓郁泰式红茶调配鲜奶" }
  },
  m5: {
    th: { name: "ไอศกรีมกะทิ", description: "ไอศกรีมกะทิกลิ่นหอม รสหวานกำลังดี" },
    en: { name: "Coconut Milk Ice Cream", description: "Fragrant creamy coconut ice cream with balanced sweetness" },
    zh: { name: "椰奶冰淇淋", description: "椰香浓郁，甜度适中" }
  },
  m6: {
    th: { name: "ก๋วยเตี๋ยวต้มยำ", description: "ต้มยำรสจัดจ้าน หอมมะนาวและถั่วคั่ว" },
    en: { name: "Tom Yum Noodles", description: "Zesty spicy-sour soup with fresh lime and roasted peanuts" },
    zh: { name: "冬阴功汤面", description: "酸辣开胃汤底，伴鲜青柠与烤花生碎" }
  }
};

const SEED_BY_TH_NAME = Object.fromEntries(
  Object.entries(SEED_MENU_I18N).map(([id, map]) => [map.th.name, { id, ...map }])
);

const DEMO_NOTE_I18N = {
  "ไม่เผ็ด ไม่ใส่ผัก": { en: "No chili, no vegetables", zh: "免辣，不加蔬菜" },
  "หวานน้อย": { en: "Less sweet", zh: "少甜" },
  "เผ็ดมาก": { en: "Extra spicy", zh: "特辣" },
  "แยกน้ำ ไม่ถั่วงอก": { en: "Soup on the side, no bean sprouts", zh: "汤面分开，不加豆芽" },
  "ไม่เผ็ด": { en: "No chili", zh: "免辣" }
};

const CATEGORY_I18N = {
  all: { th: "ทั้งหมด", en: "All", zh: "全部" },
  "ทั้งหมด": { th: "ทั้งหมด", en: "All", zh: "全部" },
  "จานหลัก": { th: "จานหลัก", en: "Main Dishes", zh: "主菜" },
  "ของทานเล่น": { th: "ของทานเล่น", en: "Appetizers", zh: "小吃" },
  "เครื่องดื่ม": { th: "เครื่องดื่ม", en: "Drinks", zh: "饮品" },
  "ของหวาน": { th: "ของหวาน", en: "Desserts", zh: "甜点" }
};

const STATUS_I18N = {
  free: { th: "โต๊ะว่าง", en: "Available", zh: "空桌" },
  new: { th: "ออเดอร์ใหม่", en: "New Order", zh: "新订单" },
  cooking: { th: "กำลังทำ", en: "Cooking", zh: "制作中" },
  served: { th: "เสิร์ฟแล้ว", en: "Served", zh: "已上齐" },
  paid: { th: "ชำระแล้ว", en: "Paid", zh: "已结账" }
};

const SIZE_I18N = {
  regular: { th: "ธรรมดา", en: "Regular", zh: "普通" },
  special: { th: "พิเศษ", en: "Special", zh: "加量" },
  jumbo: { th: "จัมโบ้", en: "Jumbo", zh: "超大份" }
};

const NOODLE_I18N = {
  "sen-lek": { th: "เส้นเล็ก", en: "Thin Rice Noodles", zh: "细河粉" },
  "sen-mee": { th: "เส้นหมี่", en: "Rice Vermicelli", zh: "米粉" },
  bamee: { th: "บะหมี่", en: "Egg Noodles", zh: "鸡蛋面" },
  "sen-yai": { th: "เส้นใหญ่", en: "Wide Rice Noodles", zh: "宽河粉" },
  woonsen: { th: "วุ้นเส้น", en: "Glass Noodles", zh: "粉丝" }
};

const PAY_METHOD_I18N = {
  cash: {
    th: { label: "เงินสด", desc: "รับเงินสดหน้าร้าน" },
    en: { label: "Cash", desc: "Pay cash at counter" },
    zh: { label: "现金", desc: "前台现金收款" }
  },
  qr: {
    th: { label: "สแกน QR", desc: "โอนผ่าน QR ที่โต๊ะ" },
    en: { label: "QR Scan", desc: "Transfer via table QR" },
    zh: { label: "扫码支付", desc: "扫描桌台二维码支付" }
  }
};

const SECTION_I18N = {
  counter: { th: "ภาพรวมเคาน์เตอร์", en: "Counter Overview", zh: "前台总览" },
  order: { th: "สั่งอาหาร", en: "Take Order", zh: "代客点餐" },
  menus: { th: "จัดการเมนู", en: "Manage Menu", zh: "菜单管理" },
  sales: { th: "ประวัติการขาย", en: "Sales History", zh: "销售记录" }
};

const MESSAGES = {
  th: {
    docTitle: "เตี๋ยวเรือโกบอยด์ · สาขา 13 สันทราย",
    brandName: "เตี๋ยวเรือโกบอยด์",
    brandBranch: "สาขา 13 สันทราย",
    selectLanguage: "เลือกภาษา",
    undo: "เลิกทำ",
    dismissToast: "ปิดการแจ้งเตือน",
    close: "ปิด",
    sessionOnlySuffix: " · บันทึกเฉพาะเซสชันนี้",

    // Serving & badges
    takeaway: "กลับบ้าน",
    dineIn: "ทานที่ร้าน",
    notePrefix: "หมายเหตุ:",

    // Staff layout
    storeManage: "จัดการร้าน",
    viewCustomerPage: "ดูหน้าลูกค้า",
    customerPageShort: "หน้าลูกค้า",
    avatarInitial: "ค",
    frontCounter: "เคาน์เตอร์หน้าร้าน",
    posBreadcrumb: "ระบบหน้าร้าน",
    orderQr: "QR สั่งอาหาร",
    tableName: ({ table }) => `โต๊ะ ${table}`,

    // Counter view
    statusSummaryAria: "สรุปสถานะ",
    statOccupied: "โต๊ะที่มีลูกค้า",
    statNewOrders: "ออเดอร์ใหม่",
    statNewOrdersSuffix: ({ count }) => " รายการ",
    statUnpaid: "ยอดยังไม่ชำระ",
    diningTablesTitle: "โต๊ะอาหาร",
    diningTablesDesc: "แตะที่โต๊ะเพื่อเปิดหน้าออเดอร์แบบเต็มจอ",
    filterTablesAria: "กรองโต๊ะ",
    filterAll: "ทั้งหมด",
    filterNew: "ออเดอร์ใหม่",
    filterBusy: "มีลูกค้า",
    filterFree: "โต๊ะว่าง",
    readyForGuests: "พร้อมรับลูกค้า",
    tableCardSummary: ({ count, amount }) => `${count} รายการ · ${amount}`,
    hasTakeawayTitle: "มีรายการกลับบ้าน",
    emptyNoNewOrders: "ไม่มีออเดอร์ใหม่รอรับ",
    emptyNoTablesInStatus: "ไม่มีโต๊ะในสถานะนี้",

    // Table detail view
    backToTables: "กลับไปหน้าโต๊ะ",
    tableOrderDishCount: ({ orders, dishes }) => `${orders} ออเดอร์ · ${dishes} จาน`,
    orderFoodBtn: "สั่งอาหาร",
    qrTableBtn: ({ table }) => `QR โต๊ะ ${table}`,
    orderLabel: ({ no }) => `ออเดอร์ ${no}`,
    qtyAria: ({ qty }) => `จำนวน ${qty}`,
    removeItemAria: ({ name }) => `ลบ ${name}`,
    removeItemTitle: "ลบรายการนี้",
    voidedNoCharge: "ยกเลิกแล้ว · ไม่คิดเงิน",
    voidedShort: "ยกเลิก",
    acceptOrderBtn: "รับทำออเดอร์นี้",
    markServedBtn: "เสิร์ฟครบแล้ว",
    cancelOrderAria: ({ no }) => `ยกเลิกออเดอร์ ${no}`,
    cancelEntireOrderTitle: "ยกเลิกทั้งออเดอร์",
    servedReadyBanner: "เสิร์ฟครบแล้ว · พร้อมเช็กบิล",
    tableCheckoutSummary: ({ table, dishes }) => `ยอดรวมโต๊ะ ${table} (${dishes} รายการ)`,
    payBtn: "ชำระเงิน",
    unservedHint: ({ count }) => `เหลือ ${count} ออเดอร์ที่ยังไม่เสิร์ฟ`,
    tableEmptyTitle: ({ table }) => `โต๊ะ ${table} ยังไม่มีออเดอร์`,
    tableEmptyDesc: "ให้ลูกค้าสแกน QR ของโต๊ะนี้เพื่อสั่งอาหาร",
    orderForTableBtn: ({ table }) => `สั่งอาหารให้โต๊ะ ${table}`,
    openQrTableBtn: ({ table }) => `เปิด QR โต๊ะ ${table}`,

    // Manage menu
    manageMenuTitle: "จัดการเมนู",
    manageMenuDesc: "เพิ่ม แก้ไขราคา และกำหนดเมนูที่ลูกค้าสั่งได้",
    addMenuBtn: "เพิ่มเมนู",
    menuSearchPlaceholder: "ค้นหาชื่อเมนูหรือหมวดหมู่",
    menuSearchAria: "ค้นหาเมนู",
    colDish: "เมนูอาหาร",
    colPrice: "ราคา",
    colStatus: "สถานะ",
    toggleAvailAria: ({ name }) => `เปิดขาย ${name}`,
    availOn: "เปิดขาย",
    availOff: "ปิดขาย",
    editItemAria: ({ name }) => `แก้ไข ${name}`,
    emptyMenuSearch: "ไม่พบเมนูที่ตรงกับคำค้น",
    emptyCategoryMenu: "ยังไม่มีเมนูพร้อมขายในหมวดนี้",

    // Edit menu modal
    editMenuModalTitle: "แก้ไขเมนู",
    addMenuModalTitle: "เพิ่มเมนู",
    fieldDishName: "ชื่อเมนู",
    fieldDishNamePlaceholder: "เช่น ข้าวกะเพราหมู",
    dishNameRequiredMsg: "กรุณาระบุชื่อเมนู",
    fieldCategory: "หมวดหมู่",
    fieldPrice: "ราคา (บาท)",
    fieldDescription: "รายละเอียด",
    fieldDescriptionPlaceholder: "ส่วนประกอบหรือจุดเด่นของเมนู",
    i18nSectionToggle: "คำแปลภาษาอื่น (ไทย / EN / 中文)",
    fieldLangName: ({ lang }) => `ชื่อเมนู (${lang})`,
    fieldLangDesc: ({ lang }) => `รายละเอียด (${lang})`,
    fieldPhotoLegend: "รูปภาพเมนู",
    samplePhotoAria: ({ index }) => `ภาพตัวอย่าง ${index}`,
    noPhotoAria: "ไม่ใช้รูปภาพ",
    uploadPhotoBtn: "อัปโหลดรูป",
    changePhotoBtn: "เปลี่ยนรูป",
    removeUploadedPhotoBtn: "ลบรูปนี้",
    uploadPhotoHint: "JPG, PNG, WebP สูงสุด 10 MB · ย่อรูปและแปลงเป็น WebP ผ่าน Cloudinary CDN",
    uploadCustomBadge: "รูปจาก Cloud",
    uploadSampleHeading: "หรือเลือกจากภาพตัวอย่าง",
    uploadingPhotoStatus: "กำลังย่อขนาดและอัปโหลดขึ้น Cloudinary...",
    uploadSuccessMeta: ({ kb }) => `อัปโหลดขึ้น Cloudinary แล้ว · ${kb} KB (CDN WebP)`,
    uploadErrNotConfigured: "กรุณาระบุ Cloud Name และ Unsigned Upload Preset ด้านล่างก่อนอัปโหลด",
    uploadErrTooLarge: "ไฟล์รูปภาพมีขนาดใหญ่เกิน 10 MB",
    uploadErrInvalidType: "รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WebP, AVIF, GIF)",
    uploadErrFailed: "อัปโหลดขึ้น Cloudinary ไม่สำเร็จ กรุณาตรวจ Cloud Name, Unsigned Preset หรืออินเทอร์เน็ต",
    uploadInProgressNotice: "กรุณารอให้อัปโหลดรูปเสร็จก่อนบันทึก",
    cloudinarySettingsToggle: "ตั้งค่า Cloudinary (Unsigned Upload)",
    cloudinaryConfiguredTag: "ตั้งค่าแล้ว",
    cloudinaryUnconfiguredTag: "ยังไม่ตั้งค่า",
    cloudinaryCloudNameLabel: "Cloud Name",
    cloudinaryPresetLabel: "Unsigned Upload Preset",
    cloudinaryFolderLabel: "โฟลเดอร์ปลายทาง (ไม่บังคับ)",
    cloudinarySaveConfigBtn: "บันทึกการตั้งค่า",
    cloudinaryConfigSavedToast: "บันทึกการตั้งค่า Cloudinary แล้ว",
    cloudinaryConfigRequiredToast: "กรุณากรอกทั้ง Cloud Name และ Upload Preset",
    fieldAvailableCheckbox: "เปิดขายในหน้าลูกค้า",
    deleteMenuBtn: "ลบเมนู",
    confirmDeleteMenuBtn: "ยืนยันลบเมนูนี้?",
    cancelBtn: "ยกเลิก",
    saveMenuBtn: "บันทึกเมนู",

    // Sales history
    salesTitle: "ประวัติการขาย",
    salesDesc: "ดูยอดขายแยกตามวัน อาทิตย์ เดือน และรายเมนู",
    selectPeriodAria: "เลือกช่วงเวลา",
    periodDay: "รายวัน",
    periodWeek: "รายอาทิตย์",
    periodMonth: "รายเดือน",
    periodAll: "ทั้งหมด",
    today: "วันนี้",
    yesterday: "เมื่อวาน",
    thisWeek: "อาทิตย์นี้",
    thisMonth: "เดือนนี้",
    prevPeriodAria: "ช่วงก่อนหน้า",
    nextPeriodAria: "ช่วงถัดไป",
    pickDateAria: "เลือกวันที่",
    pickMonthAria: "เลือกเดือน",
    salesStatsAria: "สรุปยอดขายแยกตามวิธีชำระ",
    salesTotalStat: ({ bills, dishes }) => `ยอดขาย (${bills} บิล · ${dishes} ที่)`,
    salesCashStat: ({ bills }) => `เงินสด (${bills} บิล)`,
    salesQrStat: ({ bills }) => `สแกน QR (${bills} บิล)`,
    salesByDishAria: "ยอดขายรายเมนู",
    salesByDishHead: ({ period }) => `ยอดขายรายเมนู · ${period}`,
    itemsCount: ({ count }) => `${count} รายการ`,
    soldPortions: ({ qty }) => `${qty} ที่`,
    emptyDishSales: "ยังไม่มียอดขายรายเมนูในช่วงเวลานี้",
    filterPayMethodAria: "กรองวิธีชำระเงิน",
    voidWholeOrderTag: "ยกเลิกทั้งออเดอร์",
    voidStageLabel: ({ stage }) => `ตอน: ${stage}`,
    hasVoidItemsTag: ({ count }) => `มีรายการยกเลิก (${count})`,
    saleRowTitle: ({ table, no }) => `โต๊ะ ${table} · ออเดอร์ ${no}`,
    saleRowMeta: ({ dt, count }) => `${dt} · ${count} รายการ`,
    salesSearchPlaceholder: "ค้นหาโต๊ะ เลขออเดอร์ หรือเมนู",
    salesSearchAria: "ค้นหาประวัติการขาย",
    emptyVoidSearch: "ไม่พบประวัติยกเลิกที่ตรงกับคำค้น",
    emptyVoidPeriod: "ไม่มีออเดอร์ที่ยกเลิกในช่วงเวลานี้",
    emptySalesFilter: "ไม่พบประวัติที่ตรงกับเงื่อนไข",
    emptySalesPeriod: "ยังไม่มีรายการขายในช่วงเวลานี้",
    saleModalTitle: ({ table, no }) => `บิลโต๊ะ ${table} · ${no}`,
    voidedAtLabel: ({ dt }) => `ยกเลิกเมื่อ ${dt}`,
    paidAtLabel: ({ dt }) => `ชำระเมื่อ ${dt}`,
    totalPaidVoided: "ยอดชำระรวม (ยกเลิก)",
    totalPaid: "ยอดชำระรวม",

    // Staff ordering
    backToTableBtn: ({ table }) => `กลับไปโต๊ะ ${table}`,
    staffOrderTitle: "สั่งอาหารให้ลูกค้า",
    staffOrderDesc: "เลือกโต๊ะด้านล่าง แล้วแตะเมนูที่ลูกค้าต้องการสั่ง",
    pickTableToOrderAria: "เลือกโต๊ะที่จะสั่งอาหาร",
    menuCategoriesAria: "หมวดหมู่เมนู",
    foodSearchPlaceholder: "ค้นหาเมนูอาหาร",
    foodSearchAria: "ค้นหาเมนูอาหาร",
    staffCardAria: ({ name, price }) => `สั่ง ${name} ราคา ${price}`,
    customerCardAria: ({ name, price }) => `เลือกตัวเลือก ${name} ราคา ${price}`,
    selectedBadge: ({ qty }) => `เลือกแล้ว ${qty}`,
    inCartBadge: ({ qty }) => `ในตะกร้า ${qty}`,
    addMoreBtn: "เพิ่มอีก",
    selectBtn: "เลือก",
    staffCartAria: ({ table }) => `รายการที่จะสั่งให้โต๊ะ ${table}`,
    orderingForLabel: "กำลังสั่งให้",
    clearBtn: "ล้าง",
    editOptionsBtn: "แก้ไขตัวเลือก",
    emptyStaffCartTitle: "ยังไม่ได้เลือกเมนู",
    emptyStaffCartDesc: "แตะที่รูปอาหารเพื่อเลือกเส้น ขนาด และจำนวน",
    totalWithCount: ({ qty }) => `ยอดรวม (${qty} รายการ)`,
    totalLabel: "ยอดรวม",
    submitTableOrderBtn: ({ table }) => `ส่งออเดอร์โต๊ะ ${table}`,
    mobileTableCart: ({ table }) => `ตะกร้าโต๊ะ ${table}`,
    dotItemsCount: ({ qty }) => `· ${qty} รายการ`,
    decreaseItemAria: ({ name }) => `ลด ${name}`,
    increaseItemAria: ({ name }) => `เพิ่ม ${name}`,

    // Customer view & modals
    invalidTableTitle: "ไม่พบหมายเลขโต๊ะนี้",
    unspecifiedTable: "(ไม่ระบุ)",
    invalidTableBody: ({ table }) => `ลิงก์ที่เปิดระบุโต๊ะ <strong>${table}</strong> ซึ่งไม่มีในระบบ กรุณาสแกน QR โค้ดที่โต๊ะใหม่อีกครั้ง หรือแจ้งพนักงานหน้าร้าน`,
    customerOrdersBtn: "ออเดอร์",
    customerOrdersAria: ({ table, count }) => `ดูออเดอร์โต๊ะ ${table}${count ? ` (${count} ออเดอร์)` : ""}`,
    customerHeroTitle: "เมนูเตี๋ยวเรือโกบอยด์",
    customerHeroDesc: "สาขา 13 สันทราย · เลือกอาหารที่ชอบ แล้วส่งออเดอร์ได้เลย",
    customerMenuHeading: "เมนูอาหาร",
    viewCartBtn: "ดูตะกร้า",
    cartModalTitle: ({ table }) => `ตะกร้าของโต๊ะ ${table}`,
    emptyCart: "ตะกร้ายังว่าง",
    orderSentTitle: "ส่งออเดอร์แล้ว",
    orderSentMeta: ({ amount, time }) => `ยอดรวม <strong>${amount}</strong> · เวลา ${time}`,
    orderMoreBtn: "สั่งเพิ่ม",
    trackStatusBtn: "ดูสถานะ",
    myOrdersTitle: ({ table }) => `ออเดอร์โต๊ะ ${table}`,
    orderSubtotal: "ยอดออเดอร์",
    grandTotalOrders: ({ count }) => `ยอดรวมทั้งหมด (${count} ออเดอร์)`,
    noOpenOrders: "ไม่มีออเดอร์ที่เปิดอยู่",

    // Item option modal
    startingFrom: ({ price }) => `เริ่มต้น ${price}`,
    servingTypeTitle: "รูปแบบการทาน",
    pickOneReq: "เลือก 1",
    chooseNoodleTitle: "เลือกเส้น",
    chooseSizeTitle: "ขนาด (Size)",
    chooseSizeAria: "เลือกขนาด",
    basePriceLabel: "ราคาปกติ",
    noteFieldLabel: "หมายเหตุ",
    optionalLabel: "(ถ้ามี)",
    notePlaceholder: "เช่น ไม่เผ็ด ไม่ใส่ผัก หรือแยกน้ำ",
    decreaseQtyAria: "ลดจำนวน",
    increaseQtyAria: "เพิ่มจำนวน",
    updateCartBtn: "อัปเดตตะกร้า",
    addToCartBtn: "เพิ่มลงตะกร้า",

    // QR, payment, void modals
    selectTableLabel: "เลือกโต๊ะ",
    qrCanvasAria: ({ table }) => `QR เปิดเมนูโต๊ะ ${table}`,
    qrScanMsg: ({ table }) => `สแกนเพื่อเปิดเมนูโต๊ะ ${table}`,
    qrLocalhostNote: "หากต้องการสแกนจากมือถือ ให้เปิดระบบผ่าน URL ที่มือถือเข้าถึงได้",
    qrTooLongMsg: "ลิงก์นี้ยาวเกินขนาด QR กรุณาเปิดหรือคัดลอกลิงก์ด้านล่าง",
    openCustomerPageBtn: "เปิดหน้าลูกค้า",
    copyLinkBtn: "คัดลอกลิงก์",
    copyModalTitle: ({ table }) => `ลิงก์เมนูโต๊ะ ${table}`,
    copyModalLabel: "เลือกและคัดลอกลิงก์",
    payModalTitle: ({ table }) => `ชำระเงิน · โต๊ะ ${table}`,
    amountDueLabel: "ยอดที่ต้องชำระ",
    selectPayMethodAria: "เลือกวิธีชำระเงิน",
    confirmPayBtn: ({ method }) => `ยืนยันรับชำระ (${method})`,
    confirmCancelOrderTitle: ({ no }) => `ยกเลิกออเดอร์ ${no}`,
    confirmCancelOrderBody: ({ no, table, count, amount }) => `ต้องการยกเลิกออเดอร์ <strong>${no}</strong> ของโต๊ะ <strong>${table}</strong> (${count} รายการ · <strong>${amount}</strong>) ใช่ไหม?`,
    keepOrderBtn: "ไม่ยกเลิก",
    confirmCancelOrderBtn: "ยืนยันยกเลิกออเดอร์",
    confirmRemoveItemTitle: "ลบรายการอาหาร",
    confirmRemoveItemBody: ({ name, qty, amount, no }) => `ต้องการลบ <strong>${name} ×${qty}</strong> (${amount}) ออกจากออเดอร์ <strong>${no}</strong> ใช่ไหม?`,
    lastItemCancelWarning: "รายการนี้เป็นรายการสุดท้าย ระบบจะยกเลิกออเดอร์นี้ด้วย",
    keepItemBtn: "ไม่ลบ",
    confirmRemoveItemBtn: "ยืนยันลบรายการ",

    // Toasts
    toastClearedStaffCart: "ล้างรายการที่เลือกแล้ว",
    toastStaffOrderSent: ({ no, table }) => `ส่งออเดอร์ ${no} ให้โต๊ะ ${table} แล้ว`,
    toastLinkCopied: "คัดลอกลิงก์แล้ว",
    toastDeletedMenu: ({ name }) => `ลบเมนู "${name}" แล้ว`,
    toastMenuAvailOn: "เปิดขายเมนูแล้ว",
    toastMenuAvailOff: "ปิดขายเมนูแล้ว",
    toastAcceptedCooking: ({ no }) => `${no} รับทำออเดอร์แล้ว`,
    toastMarkedServed: ({ no }) => `${no} อัปเดตว่าเสิร์ฟแล้ว`,
    toastCancelledOrder: ({ no }) => `ยกเลิกออเดอร์ ${no} แล้ว`,
    toastRemovedItem: ({ name, no }) => `ลบ "${name}" ออกจาก ${no} แล้ว`,
    toastCannotRestoreItem: "ไม่สามารถคืนรายการนี้ได้",
    toastRestoredItem: ({ name, no }) => `คืน "${name}" กลับเข้า ${no} แล้ว`,
    toastCannotRestoreOrder: "ไม่สามารถคืนออเดอร์นี้ได้",
    toastRestoredOrder: ({ no }) => `คืนออเดอร์ ${no} แล้ว`,
    toastOrderStatusChangedNoUndo: "สถานะออเดอร์เปลี่ยนแล้ว เลิกทำไม่ได้",
    toastRestoredStatus: ({ no }) => `คืนสถานะออเดอร์ ${no} แล้ว`,
    toastOrdersChangedRecheck: "ออเดอร์มีการเปลี่ยนแปลง กรุณาเช็กยอดใหม่",
    toastPaidAndClosed: ({ method, table }) => `บันทึกชำระเงิน (${method}) และปิดโต๊ะ ${table} แล้ว`,
    toastAddedForTable: ({ name, table }) => `เพิ่ม "${name}" ให้โต๊ะ ${table} แล้ว`,
    toastAddedToCart: ({ name }) => `เพิ่ม "${name}" ลงตะกร้าแล้ว`,
    toastSomeUnavailable: "บางเมนูปิดขายแล้ว กรุณาตรวจตะกร้าอีกครั้ง",
    toastMenuSaved: "บันทึกเมนูแล้ว",
    toastStorageTableUpdated: "ข้อมูลโต๊ะอัปเดตแล้ว กรุณาเช็กยอดใหม่",
    toastStorageCartUnavailable: "บางเมนูในตะกร้าปิดขายแล้ว กรุณาตรวจตะกร้าอีกครั้ง",

    // PIN Lock, Settings, Google Sheets, Archive & Pagination
    pinLockTitle: "เข้าสู่ระบบพนักงานเคาน์เตอร์",
    pinLockDesc: "กรอกรหัส PIN พนักงาน 4–8 หลักเพื่อเปิดใช้งานหน้าจัดการร้าน",
    pinDotsAria: ({ count }) => `กรอกแล้ว ${count} หลัก`,
    pinKeypadAria: "แป้นพิมพ์รหัส PIN",
    pinBackspaceAria: "ลบตัวเลขล่าสุด",
    pinUnlockBtn: "ปลดล็อกหน้าเคาน์เตอร์",
    pinReturnCustomerBtn: ({ table }) => `กลับไปหน้าสั่งอาหาร · โต๊ะ ${table}`,
    pinWrongMsg: ({ remaining }) => `รหัส PIN ไม่ถูกต้อง (ลองได้อีก ${remaining} ครั้ง)`,
    pinLockoutMsg: ({ seconds }) => `กรอกผิดเกินกำหนด กรุณารอ ${seconds} วินาที`,
    defaultPinBanner: "ระบบกำลังใช้รหัส PIN เริ่มต้น แตะเพื่อเปลี่ยนรหัสใหม่ในตั้งค่าระบบ",
    storageWarningBanner: ({ percent }) => `พื้นที่จัดเก็บข้อมูลใกล้เต็ม (${percent}%) แตะเพื่อสำรองและตัดเก็บบิลเก่า`,
    lockPosAria: "ล็อกหน้าจอพนักงาน",
    lockNowBtn: "ล็อกหน้าจอทันที",

    settingsBtn: "ตั้งค่าระบบ",
    settingsShort: "ตั้งค่า",
    settingsModalTitle: "ตั้งค่าระบบร้าน",
    settingsTabGeneral: "ร้านและโต๊ะ",
    settingsTabSecurity: "รหัส PIN",
    settingsTabSheets: "Google Sheets",
    settingsTabUpload: "อัปโหลดรูป",
    settingsTabData: "ข้อมูล & สำรอง",
    saveSettingsBtn: "บันทึกการตั้งค่า",

    settingsTableCountLabel: "จำนวนโต๊ะทั้งหมดในร้าน",
    settingsTableCountHelp: ({ min, max }) => `กำหนดได้ตั้งแต่ ${min} ถึง ${max} โต๊ะ (มีผลกับหน้าเคาน์เตอร์และลิงก์ QR ทันที)`,
    settingsAdapterLabel: "ตัวจัดเก็บข้อมูลปัจจุบัน (DataStore Adapter)",
    settingsAdapterHelp: "พร้อมเชื่อมต่อฐานข้อมูลคลาวด์ (เช่น Supabase / REST API) ผ่าน DataStore.useAdapter() โดยไม่ต้องแก้หน้าจอ",

    settingsDefaultPinWarn: "กำลังใช้รหัส PIN เริ่มต้น แนะนำให้ตั้งรหัสใหม่เพื่อป้องกันลูกค้าเข้าหน้าพนักงาน",
    settingsCurrentPinLabel: "รหัส PIN ปัจจุบัน",
    settingsNewPinLabel: "รหัส PIN ใหม่ (ตัวเลข 4–8 หลัก)",
    settingsConfirmPinLabel: "ยืนยันรหัส PIN ใหม่",
    settingsCopyHashTitle: "ค่า Hash สำหรับ Deploy แบบ Static",
    settingsCopyHashDesc: "คัดลอกค่า SHA-256 Hash ไปวางใน js/app/01-config.js เพื่อให้ทุกเครื่องใช้รหัสเริ่มต้นเดียวกัน",
    copyHashBtn: "คัดลอก Hash",
    updatePinBtn: "เปลี่ยนรหัส PIN",

    sheetsTitle: "ซิงก์ Google Sheets",
    sheetsDesc: "ส่งสำเนาบิลที่ชำระเงินและยกเลิกขึ้น Google Sheets อัตโนมัติแบบเบื้องหลัง (ไม่หน่วงหน้าขาย และมีคิวส่งซ้ำเมื่อเน็ตหลุด)",
    sheetsUrlLabel: "Google Apps Script Web App URL",
    sheetsTokenLabel: "Secret Token (ไม่บังคับ)",
    sheetsTokenPlaceholder: "ต้องตรงกับ SECRET_TOKEN ใน Apps Script",
    sheetsAutoSyncLabel: "ส่งบิลขึ้น Google Sheets อัตโนมัติทุกครั้งที่ปิดบิลหรือยกเลิกบิล",
    sheetsQueueStatusTitle: "สถานะคิวซิงก์",
    sheetsSyncingBadge: "กำลังซิงก์...",
    sheetsPendingBadge: ({ count }) => `รอซิงก์ ${count}`,
    sheetsPendingTitle: "มีบิลรอส่งขึ้น Google Sheets แตะเพื่อดูรายละเอียด",
    sheetsSyncedBadge: "Sheets พร้อม",
    sheetsSyncedTitle: "เชื่อมต่อ Google Sheets แล้ว",
    sheetsQueuePendingDesc: ({ count }) => `มี ${count} บิลค้างในคิว รอส่งซ้ำอัตโนมัติเมื่อเชื่อมต่ออินเทอร์เน็ต`,
    sheetsQueueEmptyDesc: "ไม่มีบิลค้างในคิว",
    sheetsLastSyncedDesc: ({ dt }) => `ซิงก์ล่าสุดเมื่อ ${dt}`,
    sheetsTestingStatus: "กำลังทดสอบการเชื่อมต่อ...",
    sheetsTestBtn: "ทดสอบเชื่อมต่อ",
    sheetsFlushBtn: "ซิงก์คิวค้าง",
    sheetsBatchTitle: "ส่งบิลเก่าขึ้น Google Sheets",
    sheetsBatchDesc: ({ count }) => `มีบิลที่ปิดแล้วในเครื่องทั้งหมด ${count} บิล (ระบบกันบิลซ้ำอัตโนมัติ)`,
    sheetsBatchBtn: "ส่งทั้งหมดขึ้น Sheet",
    sheetsScriptTitle: "โค้ด Google Apps Script พร้อมใช้งาน",
    sheetsScriptDesc: "คัดลอกไปวางใน Extensions → Apps Script ของ Google Sheet แล้วกด Deploy เป็น Web App",
    sheetsCopyScriptBtn: "คัดลอกโค้ด",
    sheetsErrNoUrl: "กรุณาระบุ Google Apps Script Web App URL ก่อน",
    sheetsErrFailed: "ไม่สามารถเชื่อมต่อ Google Sheets ได้",

    uploadSettingsDesc: "ตั้งค่าบัญชี Cloudinary หรือ Signed Upload Endpoint สำหรับอัปโหลดรูปอาหาร (เก็บแยกจากโค้ดหลัก)",
    uploadCloudNameLabel: "Cloudinary Cloud Name",
    uploadPresetLabel: "Unsigned Upload Preset",
    uploadFolderLabel: "โฟลเดอร์เก็บรูป (Folder)",
    uploadSignedEndpointLabel: "Signed Upload API Endpoint (สำหรับระบบหลังบ้าน)",
    uploadSignedEndpointHelp: "หากระบุ URL นี้ ระบบจะอัปโหลดผ่านเซิร์ฟเวอร์ของคุณแทน Unsigned Preset โดยอัตโนมัติ",

    storageUsageTitle: "พื้นที่จัดเก็บข้อมูลบนเครื่อง (localStorage)",
    storageSummaryMeta: ({ orders, archived }) => `ออเดอร์ในเครื่อง ${orders} รายการ · ตัดเก็บประวัติแล้ว ${archived} บิล`,
    archivePendingSheetsWarn: ({ count }) => `ยังมี ${count} บิลค้างในคิว Google Sheets แนะนำให้กดซิงก์ให้เสร็จก่อนล้างบิลเก่า`,
    backupTitle: "สำรอง / กู้คืน และส่งออกยอดขาย",
    backupDesc: "ดาวน์โหลดข้อมูลร้านทั้งหมดเป็นไฟล์ JSON หรือส่งออกประวัติการขายเป็นไฟล์ CSV สำหรับเปิดใน Excel",
    importJsonBtn: "นำเข้า JSON",
    archiveOldTitle: "ตัดเก็บบิลเก่า (ป้องกันพื้นที่เต็ม)",
    archiveOldDesc: "ย้ายบิลที่ปิดแล้วไปรวมยอดสะสมและดาวน์โหลดไฟล์เก็บลงเครื่องอัตโนมัติก่อนลบออกจากพื้นที่หลัก",
    archive30Btn: "เก่ากว่า 30 วัน",
    archive90Btn: "เก่ากว่า 90 วัน",
    confirmArchiveBtn: ({ days }) => `ยืนยันตัดเก็บบิล > ${days} วัน`,
    importErrInvalidJson: "ไฟล์สำรองไม่ใช่รูปแบบ JSON ที่ถูกต้อง",
    importErrInvalidSchema: "โครงสร้างไฟล์สำรองไม่ตรงกับระบบ POS",

    fieldMenuOptionsLegend: "ตัวเลือกเพิ่มเติมสำหรับเมนูนี้",
    fieldHasSizeCheckbox: "มีตัวเลือกขนาด (ธรรมดา / พิเศษ / จัมโบ้)",
    fieldHasNoodleCheckbox: "มีตัวเลือกชนิดเส้น",
    priceInvalidMsg: "กรุณาระบุราคาที่มากกว่า 0",

    paginationAria: "เปลี่ยนหน้าประวัติการขาย",
    prevPageBtn: "ก่อนหน้า",
    nextPageBtn: "ถัดไป",
    paginationMeta: ({ page, pages, total }) => `หน้า ${page} / ${pages} (ทั้งหมด ${total} บิล)`,
    archivedBannerTitle: ({ bills, amount }) => `ยอดสะสมที่ตัดเก็บประวัติแล้ว: ${bills} บิล · ${amount}`,
    archivedBannerMeta: ({ dishes, cash, qr }) => `${dishes} จาน · เงินสด ${cash} · QR ${qr}`,

    toastPinUnlocked: "ปลดล็อกหน้าเคาน์เตอร์แล้ว",
    toastPosLocked: "ล็อกหน้าจอพนักงานแล้ว",
    toastPinCurrentWrong: "รหัส PIN ปัจจุบันไม่ถูกต้อง",
    toastPinFormatInvalid: "รหัส PIN ใหม่ต้องเป็นตัวเลข 4–8 หลัก",
    toastPinMismatch: "การยืนยันรหัส PIN ใหม่ไม่ตรงกัน",
    toastPinUpdated: "เปลี่ยนรหัส PIN พนักงานเรียบร้อยแล้ว",
    toastPinHashCopied: "คัดลอกค่า PIN Hash แล้ว",
    toastSettingsSaved: "บันทึกการตั้งค่าเรียบร้อยแล้ว",
    toastSheetsTestOk: ({ name }) => `เชื่อมต่อ "${name}" สำเร็จ`,
    toastSheetsTestFail: ({ error }) => `ซิงก์ไม่สำเร็จ: ${error}`,
    toastSheetsFlushed: ({ count }) => `ซิงก์ขึ้น Google Sheets แล้ว ${count} บิล`,
    toastSheetsBatchDone: ({ synced, skipped }) => `ส่งขึ้น Google Sheets แล้ว ${synced} บิล (ข้ามรายการซ้ำ ${skipped} บิล)`,
    toastScriptCopied: "คัดลอกโค้ด Google Apps Script แล้ว",
    toastExportedJson: "ดาวน์โหลดไฟล์สำรองข้อมูล JSON แล้ว",
    toastExportedCsv: "ดาวน์โหลดไฟล์ยอดขาย CSV แล้ว",
    toastImportedJson: "นำเข้าข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว",
    toastArchiveNone: ({ days }) => `ไม่พบบิลที่ปิดแล้วเก่ากว่า ${days} วัน`,
    toastArchivedOrders: ({ count }) => `ตัดเก็บบิลเก่า ${count} รายการและสำรองไฟล์เรียบร้อยแล้ว`
  },

  en: {
    docTitle: "Ko Boyd Boat Noodles · Branch 13 San Sai",
    brandName: "Ko Boyd Boat Noodles",
    brandBranch: "Branch 13 · San Sai",
    selectLanguage: "Select language",
    undo: "Undo",
    dismissToast: "Dismiss notification",
    close: "Close",
    sessionOnlySuffix: " · Saved for this session only",

    takeaway: "Takeaway",
    dineIn: "Dine-in",
    notePrefix: "Note:",

    storeManage: "Store Management",
    viewCustomerPage: "Customer View",
    customerPageShort: "Customer",
    avatarInitial: "C",
    frontCounter: "Front Counter",
    posBreadcrumb: "POS",
    orderQr: "Order QR",
    tableName: ({ table }) => `Table ${table}`,

    statusSummaryAria: "Status summary",
    statOccupied: "Occupied Tables",
    statNewOrders: "New Orders",
    statNewOrdersSuffix: ({ count }) => count === 1 ? " order" : " orders",
    statUnpaid: "Unpaid Total",
    diningTablesTitle: "Dining Tables",
    diningTablesDesc: "Tap a table to view and manage its orders",
    filterTablesAria: "Filter tables",
    filterAll: "All",
    filterNew: "New Orders",
    filterBusy: "Occupied",
    filterFree: "Available",
    readyForGuests: "Ready for guests",
    tableCardSummary: ({ count, amount }) => `${count} ${count === 1 ? "item" : "items"} · ${amount}`,
    hasTakeawayTitle: "Includes takeaway items",
    emptyNoNewOrders: "No new orders waiting",
    emptyNoTablesInStatus: "No tables in this status",

    backToTables: "Back to Tables",
    tableOrderDishCount: ({ orders, dishes }) => `${orders} ${orders === 1 ? "order" : "orders"} · ${dishes} ${dishes === 1 ? "dish" : "dishes"}`,
    orderFoodBtn: "Add Order",
    qrTableBtn: ({ table }) => `Table ${table} QR`,
    orderLabel: ({ no }) => `Order ${no}`,
    qtyAria: ({ qty }) => `Quantity ${qty}`,
    removeItemAria: ({ name }) => `Remove ${name}`,
    removeItemTitle: "Remove this item",
    voidedNoCharge: "Cancelled · No charge",
    voidedShort: "Cancelled",
    acceptOrderBtn: "Accept & Start Cooking",
    markServedBtn: "Mark All Served",
    cancelOrderAria: ({ no }) => `Cancel order ${no}`,
    cancelEntireOrderTitle: "Cancel entire order",
    servedReadyBanner: "All served · Ready to bill",
    tableCheckoutSummary: ({ table, dishes }) => `Table ${table} Total (${dishes} ${dishes === 1 ? "item" : "items"})`,
    payBtn: "Checkout",
    unservedHint: ({ count }) => `${count} unserved ${count === 1 ? "order" : "orders"} remaining`,
    tableEmptyTitle: ({ table }) => `No orders for Table ${table} yet`,
    tableEmptyDesc: "Have guests scan this table's QR code to order",
    orderForTableBtn: ({ table }) => `Order for Table ${table}`,
    openQrTableBtn: ({ table }) => `Show Table ${table} QR`,

    manageMenuTitle: "Manage Menu",
    manageMenuDesc: "Add dishes, update prices, and control item availability",
    addMenuBtn: "Add Dish",
    menuSearchPlaceholder: "Search dish name or category",
    menuSearchAria: "Search menu",
    colDish: "Dish",
    colPrice: "Price",
    colStatus: "Status",
    toggleAvailAria: ({ name }) => `Toggle availability for ${name}`,
    availOn: "Available",
    availOff: "Sold Out",
    editItemAria: ({ name }) => `Edit ${name}`,
    emptyMenuSearch: "No dishes match your search",
    emptyCategoryMenu: "No available dishes in this category",

    editMenuModalTitle: "Edit Dish",
    addMenuModalTitle: "Add Dish",
    fieldDishName: "Dish Name",
    fieldDishNamePlaceholder: "e.g. Basil Pork Rice",
    dishNameRequiredMsg: "Please enter a dish name",
    fieldCategory: "Category",
    fieldPrice: "Price (THB)",
    fieldDescription: "Description",
    fieldDescriptionPlaceholder: "Ingredients or highlights of this dish",
    i18nSectionToggle: "Translations (ไทย / EN / 中文)",
    fieldLangName: ({ lang }) => `Dish Name (${lang})`,
    fieldLangDesc: ({ lang }) => `Description (${lang})`,
    fieldPhotoLegend: "Dish Photo",
    samplePhotoAria: ({ index }) => `Sample photo ${index}`,
    noPhotoAria: "No photo",
    uploadPhotoBtn: "Upload Photo",
    changePhotoBtn: "Change Photo",
    removeUploadedPhotoBtn: "Remove",
    uploadPhotoHint: "JPG, PNG, WebP up to 10 MB · Auto-optimized WebP via Cloudinary CDN",
    uploadCustomBadge: "Cloud Photo",
    uploadSampleHeading: "Or choose a sample photo",
    uploadingPhotoStatus: "Optimizing & uploading to Cloudinary...",
    uploadSuccessMeta: ({ kb }) => `Uploaded to Cloudinary · ${kb} KB (CDN WebP)`,
    uploadErrNotConfigured: "Please enter your Cloudinary Cloud Name and Unsigned Upload Preset below first",
    uploadErrTooLarge: "Image file exceeds the 10 MB limit",
    uploadErrInvalidType: "Only image files (JPG, PNG, WebP, AVIF, GIF) are supported",
    uploadErrFailed: "Cloudinary upload failed. Check your Cloud Name, Unsigned Preset, or network.",
    uploadInProgressNotice: "Please wait for the photo upload to finish before saving",
    cloudinarySettingsToggle: "Cloudinary Settings (Unsigned Upload)",
    cloudinaryConfiguredTag: "Configured",
    cloudinaryUnconfiguredTag: "Not set",
    cloudinaryCloudNameLabel: "Cloud Name",
    cloudinaryPresetLabel: "Unsigned Upload Preset",
    cloudinaryFolderLabel: "Folder (optional)",
    cloudinarySaveConfigBtn: "Save Settings",
    cloudinaryConfigSavedToast: "Cloudinary settings saved",
    cloudinaryConfigRequiredToast: "Please enter both Cloud Name and Upload Preset",
    fieldAvailableCheckbox: "Available on customer menu",
    deleteMenuBtn: "Delete Dish",
    confirmDeleteMenuBtn: "Confirm delete?",
    cancelBtn: "Cancel",
    saveMenuBtn: "Save Dish",

    salesTitle: "Sales History",
    salesDesc: "View revenue by day, week, month, and dish",
    selectPeriodAria: "Select period",
    periodDay: "Daily",
    periodWeek: "Weekly",
    periodMonth: "Monthly",
    periodAll: "All Time",
    today: "Today",
    yesterday: "Yesterday",
    thisWeek: "This Week",
    thisMonth: "This Month",
    prevPeriodAria: "Previous period",
    nextPeriodAria: "Next period",
    pickDateAria: "Select date",
    pickMonthAria: "Select month",
    salesStatsAria: "Sales summary by payment method",
    salesTotalStat: ({ bills, dishes }) => `Revenue (${bills} ${bills === 1 ? "bill" : "bills"} · ${dishes} ${dishes === 1 ? "item" : "items"})`,
    salesCashStat: ({ bills }) => `Cash (${bills} ${bills === 1 ? "bill" : "bills"})`,
    salesQrStat: ({ bills }) => `QR Scan (${bills} ${bills === 1 ? "bill" : "bills"})`,
    salesByDishAria: "Sales by dish",
    salesByDishHead: ({ period }) => `Sales by Dish · ${period}`,
    itemsCount: ({ count }) => `${count} ${count === 1 ? "item" : "items"}`,
    soldPortions: ({ qty }) => `${qty} sold`,
    emptyDishSales: "No dish sales in this period yet",
    filterPayMethodAria: "Filter by payment method",
    voidWholeOrderTag: "Cancelled Orders",
    voidStageLabel: ({ stage }) => `Stage: ${stage}`,
    hasVoidItemsTag: ({ count }) => `Cancelled items (${count})`,
    saleRowTitle: ({ table, no }) => `Table ${table} · Order ${no}`,
    saleRowMeta: ({ dt, count }) => `${dt} · ${count} ${count === 1 ? "item" : "items"}`,
    salesSearchPlaceholder: "Search table, order #, or dish",
    salesSearchAria: "Search sales history",
    emptyVoidSearch: "No cancelled orders match your search",
    emptyVoidPeriod: "No cancelled orders in this period",
    emptySalesFilter: "No sales records match your filter",
    emptySalesPeriod: "No sales in this period yet",
    saleModalTitle: ({ table, no }) => `Receipt · Table ${table} · ${no}`,
    voidedAtLabel: ({ dt }) => `Cancelled at ${dt}`,
    paidAtLabel: ({ dt }) => `Paid at ${dt}`,
    totalPaidVoided: "Total Paid (Cancelled)",
    totalPaid: "Total Paid",

    backToTableBtn: ({ table }) => `Back to Table ${table}`,
    staffOrderTitle: "Order for Guests",
    staffOrderDesc: "Select a table below, then tap dishes to add",
    pickTableToOrderAria: "Select table to order for",
    menuCategoriesAria: "Menu categories",
    foodSearchPlaceholder: "Search dishes",
    foodSearchAria: "Search dishes",
    staffCardAria: ({ name, price }) => `Order ${name}, ${price}`,
    customerCardAria: ({ name, price }) => `Customize ${name}, ${price}`,
    selectedBadge: ({ qty }) => `${qty} selected`,
    inCartBadge: ({ qty }) => `${qty} in cart`,
    addMoreBtn: "Add More",
    selectBtn: "Select",
    staffCartAria: ({ table }) => `Order cart for Table ${table}`,
    orderingForLabel: "Ordering for",
    clearBtn: "Clear",
    editOptionsBtn: "Edit options",
    emptyStaffCartTitle: "No dishes selected",
    emptyStaffCartDesc: "Tap a dish card to choose noodles, size, and quantity",
    totalWithCount: ({ qty }) => `Total (${qty} ${qty === 1 ? "item" : "items"})`,
    totalLabel: "Total",
    submitTableOrderBtn: ({ table }) => `Send Order · Table ${table}`,
    mobileTableCart: ({ table }) => `Table ${table} Cart`,
    dotItemsCount: ({ qty }) => `· ${qty} ${qty === 1 ? "item" : "items"}`,
    decreaseItemAria: ({ name }) => `Decrease ${name}`,
    increaseItemAria: ({ name }) => `Increase ${name}`,

    invalidTableTitle: "Table Not Found",
    unspecifiedTable: "(unspecified)",
    invalidTableBody: ({ table }) => `The link specifies table <strong>${table}</strong>, which does not exist. Please scan the QR code at your table again or ask our staff.`,
    customerOrdersBtn: "Orders",
    customerOrdersAria: ({ table, count }) => `View Table ${table} orders${count ? ` (${count} ${count === 1 ? "order" : "orders"})` : ""}`,
    customerHeroTitle: "Ko Boyd Boat Noodles",
    customerHeroDesc: "Branch 13 San Sai · Pick your favorites and send your order right to the kitchen",
    customerMenuHeading: "Menu",
    viewCartBtn: "View Cart",
    cartModalTitle: ({ table }) => `Table ${table} Cart`,
    emptyCart: "Your cart is empty",
    orderSentTitle: "Order Sent!",
    orderSentMeta: ({ amount, time }) => `Total <strong>${amount}</strong> · ${time}`,
    orderMoreBtn: "Order More",
    trackStatusBtn: "Track Status",
    myOrdersTitle: ({ table }) => `Table ${table} Orders`,
    orderSubtotal: "Order Subtotal",
    grandTotalOrders: ({ count }) => `Grand Total (${count} ${count === 1 ? "order" : "orders"})`,
    noOpenOrders: "No active orders yet",

    startingFrom: ({ price }) => `From ${price}`,
    servingTypeTitle: "Dining Option",
    pickOneReq: "Pick 1",
    chooseNoodleTitle: "Choose Noodles",
    chooseSizeTitle: "Portion Size",
    chooseSizeAria: "Choose size",
    basePriceLabel: "Base price",
    noteFieldLabel: "Special Instructions",
    optionalLabel: "(optional)",
    notePlaceholder: "e.g. No chili, no vegetables, soup on the side",
    decreaseQtyAria: "Decrease quantity",
    increaseQtyAria: "Increase quantity",
    updateCartBtn: "Update Cart",
    addToCartBtn: "Add to Cart",

    selectTableLabel: "Select Table",
    qrCanvasAria: ({ table }) => `QR code for Table ${table} menu`,
    qrScanMsg: ({ table }) => `Scan to open menu for Table ${table}`,
    qrLocalhostNote: "To scan from a phone, open this app via a URL accessible on your mobile network",
    qrTooLongMsg: "Link is too long for QR code. Please open or copy the link below.",
    openCustomerPageBtn: "Open Customer Page",
    copyLinkBtn: "Copy Link",
    copyModalTitle: ({ table }) => `Table ${table} Menu Link`,
    copyModalLabel: "Select and copy link",
    payModalTitle: ({ table }) => `Checkout · Table ${table}`,
    amountDueLabel: "Amount Due",
    selectPayMethodAria: "Select payment method",
    confirmPayBtn: ({ method }) => `Confirm Payment (${method})`,
    confirmCancelOrderTitle: ({ no }) => `Cancel Order ${no}`,
    confirmCancelOrderBody: ({ no, table, count, amount }) => `Cancel order <strong>${no}</strong> for Table <strong>${table}</strong> (${count} ${count === 1 ? "item" : "items"} · <strong>${amount}</strong>)?`,
    keepOrderBtn: "Keep Order",
    confirmCancelOrderBtn: "Cancel Order",
    confirmRemoveItemTitle: "Remove Item",
    confirmRemoveItemBody: ({ name, qty, amount, no }) => `Remove <strong>${name} ×${qty}</strong> (${amount}) from order <strong>${no}</strong>?`,
    lastItemCancelWarning: "This is the last item — the entire order will also be cancelled.",
    keepItemBtn: "Keep Item",
    confirmRemoveItemBtn: "Remove Item",

    toastClearedStaffCart: "Cleared selected items",
    toastStaffOrderSent: ({ no, table }) => `Sent order ${no} for Table ${table}`,
    toastLinkCopied: "Link copied",
    toastDeletedMenu: ({ name }) => `Deleted "${name}"`,
    toastMenuAvailOn: "Dish marked available",
    toastMenuAvailOff: "Dish marked sold out",
    toastAcceptedCooking: ({ no }) => `${no} accepted for cooking`,
    toastMarkedServed: ({ no }) => `${no} marked as served`,
    toastCancelledOrder: ({ no }) => `Cancelled order ${no}`,
    toastRemovedItem: ({ name, no }) => `Removed "${name}" from ${no}`,
    toastCannotRestoreItem: "Cannot restore this item",
    toastRestoredItem: ({ name, no }) => `Restored "${name}" to ${no}`,
    toastCannotRestoreOrder: "Cannot restore this order",
    toastRestoredOrder: ({ no }) => `Restored order ${no}`,
    toastOrderStatusChangedNoUndo: "Order status changed; cannot undo",
    toastRestoredStatus: ({ no }) => `Reverted status for order ${no}`,
    toastOrdersChangedRecheck: "Orders changed, please review the bill again",
    toastPaidAndClosed: ({ method, table }) => `Payment (${method}) recorded · Table ${table} closed`,
    toastAddedForTable: ({ name, table }) => `Added "${name}" to Table ${table}`,
    toastAddedToCart: ({ name }) => `Added "${name}" to cart`,
    toastSomeUnavailable: "Some dishes are sold out. Please review your cart.",
    toastMenuSaved: "Dish saved",
    toastStorageTableUpdated: "Table orders updated. Please review the bill again.",
    toastStorageCartUnavailable: "Some items in your cart are now sold out. Please review your cart.",

    // PIN Lock, Settings, Google Sheets, Archive & Pagination
    pinLockTitle: "Staff Counter Access",
    pinLockDesc: "Enter your 4–8 digit staff PIN to unlock the POS console",
    pinDotsAria: ({ count }) => `${count} digits entered`,
    pinKeypadAria: "PIN keypad",
    pinBackspaceAria: "Delete last digit",
    pinUnlockBtn: "Unlock Counter",
    pinReturnCustomerBtn: ({ table }) => `Back to Ordering · Table ${table}`,
    pinWrongMsg: ({ remaining }) => `Incorrect PIN (${remaining} attempts left)`,
    pinLockoutMsg: ({ seconds }) => `Too many attempts. Try again in ${seconds}s`,
    defaultPinBanner: "Using default staff PIN — tap to set your own PIN in Settings",
    storageWarningBanner: ({ percent }) => `Local storage is ${percent}% full — tap to backup and archive old bills`,
    lockPosAria: "Lock staff screen",
    lockNowBtn: "Lock Screen",

    settingsBtn: "System Settings",
    settingsShort: "Settings",
    settingsModalTitle: "System Settings",
    settingsTabGeneral: "Store & Tables",
    settingsTabSecurity: "Staff PIN",
    settingsTabSheets: "Google Sheets",
    settingsTabUpload: "Image Upload",
    settingsTabData: "Data & Backup",
    saveSettingsBtn: "Save Settings",

    settingsTableCountLabel: "Total Dining Tables",
    settingsTableCountHelp: ({ min, max }) => `Set between ${min} and ${max} tables (updates floor plan and QR links immediately)`,
    settingsAdapterLabel: "Active DataStore Adapter",
    settingsAdapterHelp: "Ready for cloud sync (e.g. Supabase or REST API) via DataStore.useAdapter() with zero UI changes",

    settingsDefaultPinWarn: "Default PIN is still active. Change it to prevent customers from opening the counter screen.",
    settingsCurrentPinLabel: "Current PIN",
    settingsNewPinLabel: "New PIN (4–8 digits)",
    settingsConfirmPinLabel: "Confirm New PIN",
    settingsCopyHashTitle: "Static Deployment PIN Hash",
    settingsCopyHashDesc: "Copy this SHA-256 hash into js/app/01-config.js to enforce the same default PIN across devices",
    copyHashBtn: "Copy Hash",
    updatePinBtn: "Update PIN",

    sheetsTitle: "Google Sheets Sync",
    sheetsDesc: "Automatically sync closed and voided bills to Google Sheets in the background with offline retry queue.",
    sheetsUrlLabel: "Google Apps Script Web App URL",
    sheetsTokenLabel: "Secret Token (optional)",
    sheetsTokenPlaceholder: "Must match SECRET_TOKEN in Apps Script",
    sheetsAutoSyncLabel: "Auto-sync every bill to Google Sheets when paid or voided",
    sheetsQueueStatusTitle: "Sync Queue Status",
    sheetsSyncingBadge: "Syncing...",
    sheetsPendingBadge: ({ count }) => `${count} pending`,
    sheetsPendingTitle: "Bills queued for Google Sheets sync — click for details",
    sheetsSyncedBadge: "Sheets OK",
    sheetsSyncedTitle: "Connected to Google Sheets",
    sheetsQueuePendingDesc: ({ count }) => `${count} bill(s) waiting in queue — will retry automatically when online`,
    sheetsQueueEmptyDesc: "Queue is empty",
    sheetsLastSyncedDesc: ({ dt }) => `Last synced ${dt}`,
    sheetsTestingStatus: "Testing connection...",
    sheetsTestBtn: "Test Connection",
    sheetsFlushBtn: "Sync Queue Now",
    sheetsBatchTitle: "Backfill Closed Bills to Google Sheets",
    sheetsBatchDesc: ({ count }) => `${count} closed bill(s) on this device (duplicates are skipped automatically)`,
    sheetsBatchBtn: "Sync All to Sheet",
    sheetsScriptTitle: "Google Apps Script Template",
    sheetsScriptDesc: "Paste into Extensions → Apps Script in your Google Sheet and deploy as a Web App",
    sheetsCopyScriptBtn: "Copy Script",
    sheetsErrNoUrl: "Please enter a Google Apps Script Web App URL first",
    sheetsErrFailed: "Failed to connect to Google Sheets",

    uploadSettingsDesc: "Configure Cloudinary unsigned upload or a backend Signed Upload API endpoint (stored separately from source code).",
    uploadCloudNameLabel: "Cloudinary Cloud Name",
    uploadPresetLabel: "Unsigned Upload Preset",
    uploadFolderLabel: "Upload Folder",
    uploadSignedEndpointLabel: "Signed Upload API Endpoint (backend)",
    uploadSignedEndpointHelp: "When set, uploads are sent to your signed backend endpoint instead of an unsigned preset",

    storageUsageTitle: "Browser Storage Usage (localStorage)",
    storageSummaryMeta: ({ orders, archived }) => `${orders} active/recent records · ${archived} archived bills`,
    archivePendingSheetsWarn: ({ count }) => `${count} bill(s) are still pending in the Google Sheets queue. Sync them before archiving.`,
    backupTitle: "Backup, Restore & CSV Export",
    backupDesc: "Download a full JSON backup, restore from JSON, or export sales history to CSV for Excel.",
    importJsonBtn: "Import JSON",
    archiveOldTitle: "Archive Old Bills (Prevent Quota Limit)",
    archiveOldDesc: "Roll closed bills into archived summary totals and download a JSON archive file before freeing space.",
    archive30Btn: "Older than 30d",
    archive90Btn: "Older than 90d",
    confirmArchiveBtn: ({ days }) => `Confirm archive > ${days}d`,
    importErrInvalidJson: "Selected file is not valid JSON",
    importErrInvalidSchema: "Backup JSON schema does not match POS format",

    fieldMenuOptionsLegend: "Customization Options",
    fieldHasSizeCheckbox: "Enable size selection (Regular / Special / Jumbo)",
    fieldHasNoodleCheckbox: "Enable noodle type selection",
    priceInvalidMsg: "Please enter a valid price greater than 0",

    paginationAria: "Sales history pagination",
    prevPageBtn: "Previous",
    nextPageBtn: "Next",
    paginationMeta: ({ page, pages, total }) => `Page ${page} / ${pages} (${total} bills)`,
    archivedBannerTitle: ({ bills, amount }) => `Archived historical totals: ${bills} bills · ${amount}`,
    archivedBannerMeta: ({ dishes, cash, qr }) => `${dishes} items · Cash ${cash} · QR ${qr}`,

    toastPinUnlocked: "Staff counter unlocked",
    toastPosLocked: "Staff screen locked",
    toastPinCurrentWrong: "Current PIN is incorrect",
    toastPinFormatInvalid: "New PIN must be 4–8 digits",
    toastPinMismatch: "New PIN confirmation does not match",
    toastPinUpdated: "Staff PIN updated",
    toastPinHashCopied: "PIN hash copied to clipboard",
    toastSettingsSaved: "Settings saved",
    toastSheetsTestOk: ({ name }) => `Connected to "${name}" successfully`,
    toastSheetsTestFail: ({ error }) => `Sync failed: ${error}`,
    toastSheetsFlushed: ({ count }) => `Synced ${count} bill(s) to Google Sheets`,
    toastSheetsBatchDone: ({ synced, skipped }) => `Synced ${synced} bill(s) to Google Sheets (${skipped} duplicates skipped)`,
    toastScriptCopied: "Google Apps Script copied to clipboard",
    toastExportedJson: "JSON backup downloaded",
    toastExportedCsv: "Sales CSV downloaded",
    toastImportedJson: "Backup restored successfully",
    toastArchiveNone: ({ days }) => `No closed bills older than ${days} days`,
    toastArchivedOrders: ({ count }) => `Archived ${count} old bill(s) and downloaded backup`
  },

  zh: {
    docTitle: "戈博船面 · 第13分店（山赛）",
    brandName: "戈博船面",
    brandBranch: "第13分店 · 山赛",
    selectLanguage: "选择语言",
    undo: "撤销",
    dismissToast: "关闭提示",
    close: "关闭",
    sessionOnlySuffix: " · 仅在当前会话保存",

    takeaway: "打包",
    dineIn: "堂食",
    notePrefix: "备注：",

    storeManage: "门店管理",
    viewCustomerPage: "顾客端预览",
    customerPageShort: "顾客端",
    avatarInitial: "前",
    frontCounter: "前台收银",
    posBreadcrumb: "前台系统",
    orderQr: "点餐二维码",
    tableName: ({ table }) => `${table}号桌`,

    statusSummaryAria: "状态概览",
    statOccupied: "使用中桌台",
    statNewOrders: "新订单",
    statNewOrdersSuffix: () => " 单",
    statUnpaid: "待结金额",
    diningTablesTitle: "餐桌列表",
    diningTablesDesc: "点击餐桌打开全屏订单详情",
    filterTablesAria: "筛选餐桌",
    filterAll: "全部",
    filterNew: "新订单",
    filterBusy: "有客",
    filterFree: "空桌",
    readyForGuests: "可接待顾客",
    tableCardSummary: ({ count, amount }) => `${count} 份 · ${amount}`,
    hasTakeawayTitle: "含打包菜品",
    emptyNoNewOrders: "暂无待接新订单",
    emptyNoTablesInStatus: "该状态下暂无餐桌",

    backToTables: "返回餐桌",
    tableOrderDishCount: ({ orders, dishes }) => `${orders} 单 · ${dishes} 份`,
    orderFoodBtn: "点餐",
    qrTableBtn: ({ table }) => `${table}号桌二维码`,
    orderLabel: ({ no }) => `订单 ${no}`,
    qtyAria: ({ qty }) => `数量 ${qty}`,
    removeItemAria: ({ name }) => `删除 ${name}`,
    removeItemTitle: "删除此项",
    voidedNoCharge: "已取消 · 不计费",
    voidedShort: "已取消",
    acceptOrderBtn: "接单制作",
    markServedBtn: "全部已上齐",
    cancelOrderAria: ({ no }) => `取消订单 ${no}`,
    cancelEntireOrderTitle: "取消整单",
    servedReadyBanner: "已上齐 · 可结账",
    tableCheckoutSummary: ({ table, dishes }) => `${table}号桌合计（${dishes} 份）`,
    payBtn: "结账收款",
    unservedHint: ({ count }) => `还有 ${count} 单未上齐`,
    tableEmptyTitle: ({ table }) => `${table}号桌暂无订单`,
    tableEmptyDesc: "请顾客扫描此桌二维码点餐，或由店员代点",
    orderForTableBtn: ({ table }) => `为${table}号桌点餐`,
    openQrTableBtn: ({ table }) => `打开${table}号桌二维码`,

    manageMenuTitle: "菜单管理",
    manageMenuDesc: "添加菜品、修改价格并管理上架状态",
    addMenuBtn: "添加菜品",
    menuSearchPlaceholder: "搜索菜名或分类",
    menuSearchAria: "搜索菜单",
    colDish: "菜品",
    colPrice: "价格",
    colStatus: "状态",
    toggleAvailAria: ({ name }) => `切换 ${name} 上架状态`,
    availOn: "上架中",
    availOff: "已下架",
    editItemAria: ({ name }) => `编辑 ${name}`,
    emptyMenuSearch: "未找到匹配的菜品",
    emptyCategoryMenu: "该分类下暂无上架菜品",

    editMenuModalTitle: "编辑菜品",
    addMenuModalTitle: "添加菜品",
    fieldDishName: "菜品名称",
    fieldDishNamePlaceholder: "例如：打抛猪肉饭",
    dishNameRequiredMsg: "请输入菜品名称",
    fieldCategory: "分类",
    fieldPrice: "价格（泰铢）",
    fieldDescription: "菜品描述",
    fieldDescriptionPlaceholder: "食材组成或菜品特色",
    i18nSectionToggle: "多语言翻译（ไทย / EN / 中文）",
    fieldLangName: ({ lang }) => `菜品名称（${lang}）`,
    fieldLangDesc: ({ lang }) => `菜品描述（${lang}）`,
    fieldPhotoLegend: "菜品图片",
    samplePhotoAria: ({ index }) => `示例图片 ${index}`,
    noPhotoAria: "不使用图片",
    uploadPhotoBtn: "上传图片",
    changePhotoBtn: "更换图片",
    removeUploadedPhotoBtn: "移除图片",
    uploadPhotoHint: "支持 JPG、PNG、WebP（最大 10 MB）· 通过 Cloudinary CDN 自动转为 WebP",
    uploadCustomBadge: "云端图片",
    uploadSampleHeading: "或选择示例图片",
    uploadingPhotoStatus: "正在压缩并上传至 Cloudinary...",
    uploadSuccessMeta: ({ kb }) => `已上传至 Cloudinary · ${kb} KB（CDN WebP）`,
    uploadErrNotConfigured: "请先在下方填写 Cloudinary 的 Cloud Name 和 Unsigned Upload Preset",
    uploadErrTooLarge: "图片文件超过 10 MB 限制",
    uploadErrInvalidType: "仅支持图片格式（JPG、PNG、WebP、AVIF、GIF）",
    uploadErrFailed: "Cloudinary 上传失败，请检查 Cloud Name、Unsigned Preset 或网络连接",
    uploadInProgressNotice: "请等待图片上传完成后再保存",
    cloudinarySettingsToggle: "Cloudinary 设置（Unsigned 上传）",
    cloudinaryConfiguredTag: "已配置",
    cloudinaryUnconfiguredTag: "未配置",
    cloudinaryCloudNameLabel: "Cloud Name",
    cloudinaryPresetLabel: "Unsigned Upload Preset",
    cloudinaryFolderLabel: "目标文件夹（选填）",
    cloudinarySaveConfigBtn: "保存设置",
    cloudinaryConfigSavedToast: "已保存 Cloudinary 设置",
    cloudinaryConfigRequiredToast: "请填写 Cloud Name 和 Upload Preset",
    fieldAvailableCheckbox: "在顾客菜单中上架",
    deleteMenuBtn: "删除菜品",
    confirmDeleteMenuBtn: "确认删除此菜品？",
    cancelBtn: "取消",
    saveMenuBtn: "保存菜品",

    salesTitle: "销售记录",
    salesDesc: "按日、周、月及菜品查看销售明细",
    selectPeriodAria: "选择时间范围",
    periodDay: "按日",
    periodWeek: "按周",
    periodMonth: "按月",
    periodAll: "全部",
    today: "今天",
    yesterday: "昨天",
    thisWeek: "本周",
    thisMonth: "本月",
    prevPeriodAria: "上一周期",
    nextPeriodAria: "下一周期",
    pickDateAria: "选择日期",
    pickMonthAria: "选择月份",
    salesStatsAria: "按支付方式统计销售额",
    salesTotalStat: ({ bills, dishes }) => `销售额（${bills} 单 · ${dishes} 份）`,
    salesCashStat: ({ bills }) => `现金（${bills} 单）`,
    salesQrStat: ({ bills }) => `扫码支付（${bills} 单）`,
    salesByDishAria: "菜品销量排行",
    salesByDishHead: ({ period }) => `菜品销量 · ${period}`,
    itemsCount: ({ count }) => `${count} 份`,
    soldPortions: ({ qty }) => `${qty} 份`,
    emptyDishSales: "该时段暂无菜品销售记录",
    filterPayMethodAria: "按支付方式筛选",
    voidWholeOrderTag: "整单取消",
    voidStageLabel: ({ stage }) => `阶段：${stage}`,
    hasVoidItemsTag: ({ count }) => `含已取消项 (${count})`,
    saleRowTitle: ({ table, no }) => `${table}号桌 · 订单 ${no}`,
    saleRowMeta: ({ dt, count }) => `${dt} · ${count} 份`,
    salesSearchPlaceholder: "搜索桌号、订单号或菜品",
    salesSearchAria: "搜索销售记录",
    emptyVoidSearch: "未找到匹配的取消记录",
    emptyVoidPeriod: "该时段暂无取消订单",
    emptySalesFilter: "未找到符合条件的销售记录",
    emptySalesPeriod: "该时段暂无销售记录",
    saleModalTitle: ({ table, no }) => `${table}号桌账单 · ${no}`,
    voidedAtLabel: ({ dt }) => `取消时间：${dt}`,
    paidAtLabel: ({ dt }) => `结账时间：${dt}`,
    totalPaidVoided: "实付合计（已取消）",
    totalPaid: "实付合计",

    backToTableBtn: ({ table }) => `返回${table}号桌`,
    staffOrderTitle: "代客点餐",
    staffOrderDesc: "在下方选择桌号，然后点击菜品添加",
    pickTableToOrderAria: "选择要点餐的桌号",
    menuCategoriesAria: "菜单分类",
    foodSearchPlaceholder: "搜索菜品",
    foodSearchAria: "搜索菜品",
    staffCardAria: ({ name, price }) => `点选 ${name}，价格 ${price}`,
    customerCardAria: ({ name, price }) => `定制 ${name}，价格 ${price}`,
    selectedBadge: ({ qty }) => `已选 ${qty}`,
    inCartBadge: ({ qty }) => `已加 ${qty}`,
    addMoreBtn: "再加一份",
    selectBtn: "选择",
    staffCartAria: ({ table }) => `${table}号桌待点清单`,
    orderingForLabel: "当前点餐桌号",
    clearBtn: "清空",
    editOptionsBtn: "修改选项",
    emptyStaffCartTitle: "尚未选择菜品",
    emptyStaffCartDesc: "点击菜品图片选择面条、份量与数量",
    totalWithCount: ({ qty }) => `合计（${qty} 份）`,
    totalLabel: "合计",
    submitTableOrderBtn: ({ table }) => `提交${table}号桌订单`,
    mobileTableCart: ({ table }) => `${table}号桌购物车`,
    dotItemsCount: ({ qty }) => `· ${qty} 份`,
    decreaseItemAria: ({ name }) => `减少 ${name}`,
    increaseItemAria: ({ name }) => `增加 ${name}`,

    invalidTableTitle: "未找到该桌号",
    unspecifiedTable: "（未指定）",
    invalidTableBody: ({ table }) => `当前链接指向的桌号 <strong>${table}</strong> 不存在。请重新扫描桌上的二维码，或联系店员协助。`,
    customerOrdersBtn: "订单",
    customerOrdersAria: ({ table, count }) => `查看${table}号桌订单${count ? `（${count} 单）` : ""}`,
    customerHeroTitle: "戈博船面 · 精选菜单",
    customerHeroDesc: "第13分店（山赛）· 挑选心仪美食，一键下单即刻制作",
    customerMenuHeading: "菜单",
    viewCartBtn: "查看购物车",
    cartModalTitle: ({ table }) => `${table}号桌购物车`,
    emptyCart: "购物车还是空的",
    orderSentTitle: "下单成功",
    orderSentMeta: ({ amount, time }) => `合计 <strong>${amount}</strong> · 时间 ${time}`,
    orderMoreBtn: "继续加菜",
    trackStatusBtn: "查看进度",
    myOrdersTitle: ({ table }) => `${table}号桌订单`,
    orderSubtotal: "本单小计",
    grandTotalOrders: ({ count }) => `总计（共 ${count} 单）`,
    noOpenOrders: "当前暂无进行中的订单",

    startingFrom: ({ price }) => `起价 ${price}`,
    servingTypeTitle: "就餐方式",
    pickOneReq: "必选 1 项",
    chooseNoodleTitle: "选择面条",
    chooseSizeTitle: "份量规格",
    chooseSizeAria: "选择份量",
    basePriceLabel: "标准价",
    noteFieldLabel: "备注",
    optionalLabel: "（选填）",
    notePlaceholder: "例如：免辣、不加蔬菜、汤面分开",
    decreaseQtyAria: "减少数量",
    increaseQtyAria: "增加数量",
    updateCartBtn: "更新购物车",
    addToCartBtn: "加入购物车",

    selectTableLabel: "选择桌号",
    qrCanvasAria: ({ table }) => `${table}号桌点餐二维码`,
    qrScanMsg: ({ table }) => `扫码打开${table}号桌点餐菜单`,
    qrLocalhostNote: "如需手机扫码，请通过手机可访问的局域网或公网地址打开本系统",
    qrTooLongMsg: "链接超出二维码容量，请直接打开或复制下方链接",
    openCustomerPageBtn: "打开顾客页面",
    copyLinkBtn: "复制链接",
    copyModalTitle: ({ table }) => `${table}号桌菜单链接`,
    copyModalLabel: "全选并复制链接",
    payModalTitle: ({ table }) => `结账收款 · ${table}号桌`,
    amountDueLabel: "应收金额",
    selectPayMethodAria: "选择支付方式",
    confirmPayBtn: ({ method }) => `确认收款（${method}）`,
    confirmCancelOrderTitle: ({ no }) => `取消订单 ${no}`,
    confirmCancelOrderBody: ({ no, table, count, amount }) => `确定要取消 <strong>${table}</strong>号桌 的订单 <strong>${no}</strong>（${count} 份 · <strong>{amount}</strong>）吗？`.replace("{amount}", amount),
    keepOrderBtn: "暂不取消",
    confirmCancelOrderBtn: "确认取消整单",
    confirmRemoveItemTitle: "删除菜品",
    confirmRemoveItemBody: ({ name, qty, amount, no }) => `确定从订单 <strong>${no}</strong> 中删除 <strong>${name} ×${qty}</strong>（${amount}）吗？`,
    lastItemCancelWarning: "这是最后一项菜品，删除后整笔订单也将一并取消。",
    keepItemBtn: "保留",
    confirmRemoveItemBtn: "确认删除",

    toastClearedStaffCart: "已清空已选菜品",
    toastStaffOrderSent: ({ no, table }) => `已为${table}号桌提交订单 ${no}`,
    toastLinkCopied: "链接已复制",
    toastDeletedMenu: ({ name }) => `已删除菜品“${name}”`,
    toastMenuAvailOn: "菜品已上架",
    toastMenuAvailOff: "菜品已下架",
    toastAcceptedCooking: ({ no }) => `${no} 已接单制作`,
    toastMarkedServed: ({ no }) => `${no} 已标记为上齐`,
    toastCancelledOrder: ({ no }) => `已取消订单 ${no}`,
    toastRemovedItem: ({ name, no }) => `已从 ${no} 中删除“${name}”`,
    toastCannotRestoreItem: "无法恢复此菜品",
    toastRestoredItem: ({ name, no }) => `已将“${name}”恢复至 ${no}`,
    toastCannotRestoreOrder: "无法恢复此订单",
    toastRestoredOrder: ({ no }) => `已恢复订单 ${no}`,
    toastOrderStatusChangedNoUndo: "订单状态已变更，无法撤销",
    toastRestoredStatus: ({ no }) => `已撤回订单 ${no} 的状态`,
    toastOrdersChangedRecheck: "订单有变动，请重新核对账单",
    toastPaidAndClosed: ({ method, table }) => `已记录收款（${method}）并结清${table}号桌`,
    toastAddedForTable: ({ name, table }) => `已为${table}号桌添加“${name}”`,
    toastAddedToCart: ({ name }) => `已将“${name}”加入购物车`,
    toastSomeUnavailable: "部分菜品已下架，请重新确认购物车",
    toastMenuSaved: "菜品已保存",
    toastStorageTableUpdated: "桌台数据已更新，请重新核对账单",
    toastStorageCartUnavailable: "购物车中部分菜品已下架，请重新检查",

    // PIN Lock, Settings, Google Sheets, Archive & Pagination
    pinLockTitle: "前台员工解锁",
    pinLockDesc: "请输入 4–8 位员工 PIN 码以进入收银管理界面",
    pinDotsAria: ({ count }) => `已输入 ${count} 位`,
    pinKeypadAria: "PIN 数字键盘",
    pinBackspaceAria: "删除最后一位",
    pinUnlockBtn: "解锁前台",
    pinReturnCustomerBtn: ({ table }) => `返回点餐页面 · ${table}号桌`,
    pinWrongMsg: ({ remaining }) => `PIN 码错误（还可尝试 ${remaining} 次）`,
    pinLockoutMsg: ({ seconds }) => `错误次数过多，请等待 ${seconds} 秒后重试`,
    defaultPinBanner: "当前使用默认 PIN 码，点击前往系统设置修改",
    storageWarningBanner: ({ percent }) => `本地存储空间已使用 ${percent}%，点击备份并归档旧账单`,
    lockPosAria: "锁定员工界面",
    lockNowBtn: "立即锁屏",

    settingsBtn: "系统设置",
    settingsShort: "设置",
    settingsModalTitle: "系统设置",
    settingsTabGeneral: "门店与桌台",
    settingsTabSecurity: "员工 PIN",
    settingsTabSheets: "Google Sheets",
    settingsTabUpload: "图片上传",
    settingsTabData: "数据与备份",
    saveSettingsBtn: "保存设置",

    settingsTableCountLabel: "门店餐桌总数",
    settingsTableCountHelp: ({ min, max }) => `可设置 ${min} 至 ${max} 张桌台（立即生效于前台与二维码链接）`,
    settingsAdapterLabel: "当前数据存储适配器 (DataStore Adapter)",
    settingsAdapterHelp: "支持通过 DataStore.useAdapter() 无缝接入 Supabase 或后端 REST API，无需改动界面",

    settingsDefaultPinWarn: "当前仍为默认 PIN 码，建议立即修改以防顾客误入前台管理。",
    settingsCurrentPinLabel: "当前 PIN 码",
    settingsNewPinLabel: "新 PIN 码（4–8 位数字）",
    settingsConfirmPinLabel: "确认新 PIN 码",
    settingsCopyHashTitle: "静态部署 PIN 哈希值",
    settingsCopyHashDesc: "复制此 SHA-256 哈希到 js/app/01-config.js，即可在多设备部署时使用相同默认密码",
    copyHashBtn: "复制哈希",
    updatePinBtn: "修改 PIN 码",

    sheetsTitle: "Google Sheets 同步",
    sheetsDesc: "结账或取消订单后自动在后台同步至 Google Sheets，支持离线队列自动重试。",
    sheetsUrlLabel: "Google Apps Script Web App URL",
    sheetsTokenLabel: "安全密钥 Token（选填）",
    sheetsTokenPlaceholder: "需与 Apps Script 中的 SECRET_TOKEN 一致",
    sheetsAutoSyncLabel: "每次结账或整单取消时自动同步至 Google Sheets",
    sheetsQueueStatusTitle: "同步队列状态",
    sheetsSyncingBadge: "同步中...",
    sheetsPendingBadge: ({ count }) => `待同步 ${count}`,
    sheetsPendingTitle: "有账单等待同步到 Google Sheets，点击查看详情",
    sheetsSyncedBadge: "Sheets 已连",
    sheetsSyncedTitle: "已连接 Google Sheets",
    sheetsQueuePendingDesc: ({ count }) => `队列中有 ${count} 笔账单待发送，联网后将自动重试`,
    sheetsQueueEmptyDesc: "当前无待同步账单",
    sheetsLastSyncedDesc: ({ dt }) => `上次同步：${dt}`,
    sheetsTestingStatus: "正在测试连接...",
    sheetsTestBtn: "测试连接",
    sheetsFlushBtn: "立即同步队列",
    sheetsBatchTitle: "补传历史已结账单",
    sheetsBatchDesc: ({ count }) => `本机共有 ${count} 笔已结/取消账单（自动跳过重复项）`,
    sheetsBatchBtn: "全部上传至 Sheet",
    sheetsScriptTitle: "Google Apps Script 脚本代码",
    sheetsScriptDesc: "粘贴到 Google Sheet 的 Extensions → Apps Script 并部署为 Web App",
    sheetsCopyScriptBtn: "复制脚本",
    sheetsErrNoUrl: "请先填写 Google Apps Script Web App URL",
    sheetsErrFailed: "无法连接到 Google Sheets",

    uploadSettingsDesc: "配置 Cloudinary 凭据或后端签名上传接口（独立保存，不写入公开源码）。",
    uploadCloudNameLabel: "Cloudinary Cloud Name",
    uploadPresetLabel: "Unsigned Upload Preset",
    uploadFolderLabel: "图片目录 (Folder)",
    uploadSignedEndpointLabel: "Signed Upload API Endpoint（后端签名接口）",
    uploadSignedEndpointHelp: "填写此地址后，图片将优先通过后端签名接口上传",

    storageUsageTitle: "本机存储空间 (localStorage)",
    storageSummaryMeta: ({ orders, archived }) => `本机记录 ${orders} 笔 · 已归档历史 ${archived} 笔`,
    archivePendingSheetsWarn: ({ count }) => `尚有 ${count} 笔账单未同步到 Google Sheets，建议先完成同步再归档。`,
    backupTitle: "备份、恢复与导出 CSV",
    backupDesc: "导出完整 JSON 备份、导入恢复数据，或导出 Excel 可打开的销售 CSV 文件。",
    importJsonBtn: "导入 JSON",
    archiveOldTitle: "归档旧账单（防止空间写满）",
    archiveOldDesc: "将已结旧账单汇总到归档统计，并自动下载归档文件后再释放空间。",
    archive30Btn: "超过 30 天",
    archive90Btn: "超过 90 天",
    confirmArchiveBtn: ({ days }) => `确认归档 > ${days} 天`,
    importErrInvalidJson: "所选文件不是有效的 JSON 格式",
    importErrInvalidSchema: "备份文件结构与 POS 系统不匹配",

    fieldMenuOptionsLegend: "菜品可选配置",
    fieldHasSizeCheckbox: "启用分量选择（普通 / 加量 / 超大份）",
    fieldHasNoodleCheckbox: "启用面条种类选择",
    priceInvalidMsg: "请输入大于 0 的有效价格",

    paginationAria: "销售记录分页",
    prevPageBtn: "上一页",
    nextPageBtn: "下一页",
    paginationMeta: ({ page, pages, total }) => `第 ${page} / ${pages} 页（共 ${total} 笔）`,
    archivedBannerTitle: ({ bills, amount }) => `已归档历史累计：${bills} 笔 · ${amount}`,
    archivedBannerMeta: ({ dishes, cash, qr }) => `${dishes} 份 · 现金 ${cash} · 扫码 ${qr}`,

    toastPinUnlocked: "已解锁前台管理",
    toastPosLocked: "已锁定员工界面",
    toastPinCurrentWrong: "当前 PIN 码不正确",
    toastPinFormatInvalid: "新 PIN 码必须为 4–8 位数字",
    toastPinMismatch: "两次输入的新 PIN 码不一致",
    toastPinUpdated: "员工 PIN 码已更新",
    toastPinHashCopied: "已复制 PIN 哈希代码",
    toastSettingsSaved: "设置已保存",
    toastSheetsTestOk: ({ name }) => `已成功连接到“${name}”`,
    toastSheetsTestFail: ({ error }) => `同步失败：${error}`,
    toastSheetsFlushed: ({ count }) => `已同步 ${count} 笔账单至 Google Sheets`,
    toastSheetsBatchDone: ({ synced, skipped }) => `已上传 ${synced} 笔账单（跳过重复 ${skipped} 笔）`,
    toastScriptCopied: "已复制 Google Apps Script 代码",
    toastExportedJson: "已下载 JSON 备份文件",
    toastExportedCsv: "已下载 CSV 销售报表",
    toastImportedJson: "已成功恢复备份数据",
    toastArchiveNone: ({ days }) => `没有超过 ${days} 天的已结账单`,
    toastArchivedOrders: ({ count }) => `已归档 ${count} 笔旧账单并下载备份文件`
  }
};

function detectInitialLang() {
  const urlLang = new URLSearchParams(location.search).get("lang")?.trim().toLowerCase();
  if (urlLang && LANG_MAP[urlLang]) {
    try { localStorage.setItem(langStorageKey, urlLang); } catch { /* Ignore storage errors. */ }
    return urlLang;
  }
  try {
    const saved = localStorage.getItem(langStorageKey);
    if (saved && LANG_MAP[saved]) return saved;
  } catch { /* Ignore storage errors. */ }
  return "th";
}

let currentLang = detectInitialLang();

function currentLocale() {
  return LANG_MAP[currentLang]?.locale || "th-TH";
}

function t(key, vars = {}) {
  const dict = MESSAGES[currentLang] || MESSAGES.th;
  const entry = dict[key] ?? MESSAGES.th[key];
  if (typeof entry === "function") return entry(vars);
  if (typeof entry === "string") {
    return entry.replace(/\{(\w+)\}/g, (_, token) => (vars[token] ?? ""));
  }
  return key;
}

function syncDocumentLang() {
  const info = LANG_MAP[currentLang] || LANG_MAP.th;
  document.documentElement.lang = info.htmlLang;
  document.title = t("docTitle");
  const undoEl = document.querySelector("#toast [data-action=undo-status]");
  if (undoEl) undoEl.textContent = t("undo");
  const dismissEl = document.querySelector("#toast [data-action=dismiss-toast]");
  if (dismissEl) dismissEl.setAttribute("aria-label", t("dismissToast"));
}

function setLang(next) {
  if (!LANG_MAP[next] || next === currentLang) return false;
  currentLang = next;
  try { localStorage.setItem(langStorageKey, next); } catch { /* Ignore storage errors. */ }
  syncDocumentLang();
  return true;
}

function tCategory(cat) {
  return CATEGORY_I18N[cat]?.[currentLang] || cat;
}

function tStatus(status) {
  return STATUS_I18N[status]?.[currentLang] || status;
}

function tSize(id) {
  return SIZE_I18N[id]?.[currentLang] || id;
}

function tNoodle(id) {
  return NOODLE_I18N[id]?.[currentLang] || id;
}

function tPayMethod(method) {
  const key = method === "qr" ? "qr" : "cash";
  return PAY_METHOD_I18N[key][currentLang] || PAY_METHOD_I18N[key].th;
}

function tSection(section) {
  return SECTION_I18N[section]?.[currentLang] || section;
}

function resolveSeedEntry(item) {
  if (!item) return null;
  if (item.id && SEED_MENU_I18N[item.id]) {
    const seed = SEED_MENU_I18N[item.id];
    if (!item.name || item.name === seed.th.name) return seed;
  }
  const lookupId = item.itemId && SEED_MENU_I18N[item.itemId] ? item.itemId : null;
  if (lookupId) {
    const seed = SEED_MENU_I18N[lookupId];
    if (!item.name || item.name === seed.th.name) return seed;
  }
  if (item.name && SEED_BY_TH_NAME[item.name]) return SEED_BY_TH_NAME[item.name];
  return null;
}

function itemName(item, lang = currentLang) {
  if (!item) return "";
  const custom = item.i18n?.[lang]?.name?.trim();
  if (custom) return custom;
  const seed = resolveSeedEntry(item);
  if (seed?.[lang]?.name) return seed[lang].name;
  return item.name || item.i18n?.th?.name || item.i18n?.en?.name || item.i18n?.zh?.name || "";
}

function itemDesc(item, lang = currentLang) {
  if (!item) return "";
  const custom = item.i18n?.[lang]?.description?.trim();
  if (custom) return custom;
  const seed = resolveSeedEntry(item);
  if (seed?.[lang]?.description) {
    const origThDesc = seed.th.description;
    if (!item.description || item.description === origThDesc) return seed[lang].description;
  }
  return item.description || item.i18n?.th?.description || item.i18n?.en?.description || item.i18n?.zh?.description || "";
}

function itemRawLangField(item, lang, field) {
  if (!item) return "";
  const explicit = item.i18n?.[lang]?.[field];
  if (typeof explicit === "string" && explicit.trim()) return explicit.trim();
  const seed = resolveSeedEntry(item);
  if (seed?.[lang]?.[field]) {
    if (field === "name" && (!item.name || item.name === seed.th.name)) return seed[lang].name;
    if (field === "description" && (!item.description || item.description === seed.th.description)) return seed[lang].description;
  }
  if (lang === "th") return (item[field] || "").trim();
  return "";
}

function itemNoteText(note) {
  if (!note) return "";
  if (currentLang !== "th" && DEMO_NOTE_I18N[note]?.[currentLang]) {
    return DEMO_NOTE_I18N[note][currentLang];
  }
  return note;
}

function itemSearchText(item) {
  const parts = [
    item.name || "",
    item.description || "",
    item.category || "",
    ...LANGS.map(l => itemName(item, l.code)),
    ...LANGS.map(l => itemDesc(item, l.code)),
    ...LANGS.map(l => CATEGORY_I18N[item.category]?.[l.code] || "")
  ];
  return parts.join(" ").toLowerCase();
}

function langSwitcher(extraClass = "") {
  const globeSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14.5 14.5 0 0 1 0 18 14.5 14.5 0 0 1 0-18"/></svg>';
  return `<div class="lang-switch${extraClass ? " " + extraClass : ""}" role="group" aria-label="${t("selectLanguage")}">${globeSvg}${LANGS.map(entry =>
    `<button type="button" class="lang-btn ${currentLang === entry.code ? "is-active" : ""}" data-action="set-lang" data-value="${entry.code}" lang="${entry.htmlLang}" aria-pressed="${currentLang === entry.code}" title="${entry.label}">${entry.short}</button>`
  ).join("")}</div>`;
}

import { STORAGE_KEYS } from '../constants/index.js';
import { canonical, refreshRouteMin } from './formatters.js';

export const EMPTY_DATASET = {
  sourceMeta: {},
  vehicleTypes: [],
  fromValues: [],
  routes: [],
};

/**
 * อ่านและแปลง JSON จาก localStorage อย่างปลอดภัย (ป้องกันแอปรวนเมื่อข้อมูลเสียหาย)
 */
function readStorageJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * บันทึกข้อมูล JSON ลง localStorage อย่างปลอดภัย
 */
function writeStorageJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage quota or private browsing errors */
  }
}

/**
 * เพิ่มข้อเสนอ (Offer) หรือเส้นทางใหม่เข้าไปในโครงสร้าง routes พร้อมอัปเดต master filter lists
 */
export function createOffer(entry, offerId) {
  const { company, cost, receive, toProvince, toCity, toLocation, send } = entry;
  return {
    id: offerId || `added-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    company,
    cost,
    originalCost: cost,
    isEdited: false,
    sourceRow: null,
    receive: receive || '',
    toProvince: toProvince || '',
    toCity: toCity || '',
    toLocation: toLocation || '',
    send: send || '',
  };
}

/**
 * คัดลอกโครงสร้าง dataset (routes/offers/lists) แบบตื้นพอให้แก้ไขได้โดยไม่กระทบ state เดิม
 * จำเป็นเพื่อให้ React/useMemo เห็นว่าข้อมูลเปลี่ยน และตารางแสดงค่าล่าสุดทันที
 */
export function cloneDataset(dataset) {
  return {
    ...dataset,
    routes: dataset.routes.map((route) => ({ ...route, offers: [...route.offers] })),
    fromValues: [...dataset.fromValues],
    vehicleTypes: [...dataset.vehicleTypes],
  };
}

/**
 * คืน dataset ใหม่ที่อัปเดตข้อเสนอ (offer) ตาม id พร้อมคำนวณราคาต่ำสุดของเส้นทางใหม่
 */
export function updateOfferInDataset(dataset, offerId, changes) {
  return {
    ...dataset,
    routes: dataset.routes.map((route) => {
      if (!route.offers.some((o) => o.id === offerId)) return route;
      const next = {
        ...route,
        offers: route.offers.map((o) => (o.id === offerId ? { ...o, ...changes } : o)),
      };
      refreshRouteMin(next);
      return next;
    }),
  };
}

export function addOfferToDataset(dataset, entry, offerId) {
  const { from, to, vehicleType, company, cost } = entry;

  const newOffer = createOffer(entry, offerId);

  const existingRoute = dataset.routes.find(
    (item) =>
      canonical(item.from) === canonical(from) &&
      canonical(item.to) === canonical(to) &&
      canonical(item.vehicleType) === canonical(vehicleType)
  );

  if (existingRoute) {
    existingRoute.offers.push(newOffer);
    refreshRouteMin(existingRoute);
  } else {
    const newRoute = {
      from,
      to,
      vehicleType,
      minCost: cost,
      minCompany: company,
      offers: [newOffer],
    };
    dataset.routes.push(newRoute);
  }

  if (!dataset.fromValues.some((v) => canonical(v) === canonical(from))) {
    dataset.fromValues.push(from);
  }
  if (!dataset.vehicleTypes.some((v) => canonical(v) === canonical(vehicleType))) {
    dataset.vehicleTypes.push(vehicleType);
  }

  return newOffer;
}

/**
 * โหลดข้อมูลสำรอง (Offline Fallback) แบบ Lazy:
 * - อ่านจาก localStorage (IMPORTED_DATA) ก่อน
 * - ถ้าไม่มีจึง dynamic import ../data.js (395 KB) เพื่อไม่ให้ถูก bundle เข้าไฟล์หลักตอนโหลดครั้งแรก
 * - ผสานเส้นทางที่เพิ่มไว้ (ADDED_ROUTES) และราคาที่แก้ไข (PRICE_OVERRIDES)
 */
export async function loadFallbackData() {
  const imported = readStorageJson(STORAGE_KEYS.IMPORTED_DATA, null);
  let base;
  if (imported && Array.isArray(imported.routes) && imported.routes.length) {
    base = imported;
  } else {
    const { default: staticData } = await import('../data.js');
    base = {
      ...staticData,
      fromValues: [...staticData.fromValues],
      vehicleTypes: [...staticData.vehicleTypes],
      routes: staticData.routes.map((r) => ({
        ...r,
        offers: r.offers.map((o) => ({ ...o })),
      })),
    };
  }

  // ผูก ID เริ่มต้นและ originalCost ให้แต่ละข้อเสนอ
  base.routes.forEach((route, rIdx) => {
    route.offers.forEach((offer, oIdx) => {
      offer.id = `orig-${rIdx}-${oIdx}`;
      offer.originalCost = offer.cost;
      offer.isEdited = false;
    });
  });

  // 2. ผสานเส้นทางที่เคยเพิ่มไว้ใน LocalStorage
  const savedRoutes = readStorageJson(STORAGE_KEYS.ADDED_ROUTES, []);
  if (Array.isArray(savedRoutes)) {
    savedRoutes.forEach((route, rIdx) => {
      if (!route?.from || !route?.to || !route?.vehicleType || !Array.isArray(route.offers)) return;
      route.offers.forEach((offer, oIdx) => {
        addOfferToDataset(
          base,
          { ...offer, from: route.from, to: route.to, vehicleType: route.vehicleType },
          offer.id || `saved-${rIdx}-${oIdx}`
        );
      });
    });
  }

  // 3. นำการแก้ไขราคากลับมาใช้ (Price Overrides)
  const overrides = readStorageJson(STORAGE_KEYS.PRICE_OVERRIDES, {});
  if (overrides && typeof overrides === 'object') {
    base.routes.forEach((route) => {
      let changed = false;
      route.offers.forEach((offer) => {
        if (offer.id && overrides[offer.id] && Number.isFinite(overrides[offer.id].cost)) {
          offer.cost = overrides[offer.id].cost;
          offer.isEdited = offer.originalCost != null && offer.cost !== offer.originalCost;
          changed = true;
        }
      });
      if (changed) refreshRouteMin(route);
    });
  }

  return base;
}

/**
 * บันทึกหรือลบการแก้ไขราคาใน LocalStorage
 */
export function savePriceOverride(offerId, cost, isEdited) {
  const overrides = readStorageJson(STORAGE_KEYS.PRICE_OVERRIDES, {});
  if (isEdited) {
    overrides[offerId] = { cost, updatedAt: new Date().toISOString() };
  } else {
    delete overrides[offerId];
  }
  writeStorageJson(STORAGE_KEYS.PRICE_OVERRIDES, overrides);
}

/**
 * บันทึกเส้นทางใหม่ลงใน LocalStorage
 */
export function saveLocalAddedRoute(newEntry, offer) {
  const list = readStorageJson(STORAGE_KEYS.ADDED_ROUTES, []);
  const { from, to, vehicleType } = newEntry;

  const existingRoute = list.find(
    (item) =>
      canonical(item.from) === canonical(from) &&
      canonical(item.to) === canonical(to) &&
      canonical(item.vehicleType) === canonical(vehicleType)
  );

  if (existingRoute) {
    existingRoute.offers.push(offer);
    refreshRouteMin(existingRoute);
  } else {
    list.push({
      from,
      to,
      vehicleType,
      minCost: offer.cost,
      minCompany: offer.company,
      offers: [offer],
    });
  }

  writeStorageJson(STORAGE_KEYS.ADDED_ROUTES, list);
}

/**
 * บันทึกข้อมูลที่ Import จาก Excel ลงใน LocalStorage
 */
export function saveImportedData(parsedData) {
  writeStorageJson(STORAGE_KEYS.IMPORTED_DATA, parsedData);
  try {
    localStorage.removeItem(STORAGE_KEYS.PRICE_OVERRIDES);
  } catch { /* ignore */ }
}

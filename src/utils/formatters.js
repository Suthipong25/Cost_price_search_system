/**
 * ==============================================================================
 * FORMATTERS & LOGISTICS HELPERS
 * รวมฟังก์ชันช่วยจัดการ แปลงรูปแบบข้อความ ค้นหา และคำนวณราคาต่ำสุดสำหรับงานขนส่ง
 * ==============================================================================
 */

import { PROVINCE_THAI_NAMES } from '../constants/index.js';

/**
 * 1. ฟังก์ชัน Canonical: ทำความสะอาดข้อความเพื่อใช้ในการเปรียบเทียบ (Normalizing)
 * - ตัดช่องว่างหัว-ท้าย (.trim())
 * - ยุบช่องว่างซ้ำซ้อนตรงกลางให้เหลือ 1 เคาะ (/\s+/g -> ' ')
 * - แปลงเป็นตัวพิมพ์ใหญ่ตาม Locale ภาษาไทย เพื่อให้เทียบแบบ Case-Insensitive ได้แม่นยำ
 * ตัวอย่าง: " chev  chonburi " -> "CHEV CHONBURI"
 */
export const canonical = (value) =>
  (value || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('th-TH');

/**
 * 2. ฟอร์แมตตัวเลขเงินบาทไทย (Intl.NumberFormat)
 * - แสดงจุลภาคคั่นหลักพัน เช่น 2,900
 * - ไม่แสดงทศนิยม (maximumFractionDigits: 0) ตามมาตรฐานการเสนอราคาค่าขนส่งรถบรรทุก
 */
export const formatMoney = new Intl.NumberFormat('th-TH', {
  maximumFractionDigits: 0,
});

/**
 * 3. แปลงชื่อจังหวัดภาษาอังกฤษเป็นภาษาไทย (Province Name Mapping)
 * - อ่านค่าจาก Map ใน constants เช่น "RAYONG" -> "ระยอง", "BKK" -> "กรุงเทพมหานคร"
 */
export const provinceThaiName = (value) =>
  PROVINCE_THAI_NAMES.get(canonical(value)) || '';

/**
 * 4. ตรวจสอบว่าข้อความมีคำค้นหาอยู่ข้างในหรือไม่ (Partial Contains Check)
 * - คืนค่า true หาก query ว่าง หรือ value มีคำที่ค้นหาอยู่
 */
export const containsValue = (value, query) =>
  !canonical(query) || canonical(value).includes(canonical(query));

/**
 * 5. ตรวจสอบความสอดคล้องของจังหวัด (รองรับการค้นหาข้ามภาษา ไทย-อังกฤษ)
 * - ตรวจสอบว่าคำค้นตรงกับชื่อภาษาอังกฤษ หรือตรงกับชื่อภาษาไทยที่แมปไว้หรือไม่
 * ตัวอย่าง: หากจังหวัดคือ "Rayong" ผู้ใช้พิมพ์ "ระยอง" หรือ "Rayong" ก็ค้นหาเจอทั้งคู่
 */
export const matchesProvinceValue = (value, query) => {
  const q = canonical(query);
  if (!q) return true;
  return canonical(value).includes(q) || containsValue(provinceThaiName(value), query);
};

/**
 * 6. กรองค่าที่ไม่ซ้ำและเรียงลำดับตามตัวอักษรไทย (Unique and Sort)
 * - ใช้กับรายการ Dropdown ตัวเลือก (ต้นทาง, ปลายทาง, จังหวัด)
 * - ป้องกันค่าว่าง, ตัดช่องว่าง, ขจัดตัวซ้ำ (Case-insensitive via canonical)
 * - เรียงลำดับด้วย localeCompare('th') ตามพจนานุกรมไทย
 */
export const uniqueSorted = (values) => {
  const seen = new Set();
  return values
    .filter(Boolean)
    .map((v) => String(v).trim())
    .filter((v) => {
      const key = canonical(v);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.localeCompare(b, 'th'));
};

/**
 * 7. คำนวณหาผู้เสนอราคาต่ำสุดในเส้นทาง (Lowest Cost Recalculation)
 * Logic ทางธุรกิจ:
 * - ใน 1 เส้นทาง (FROM + TO + VEHICLE) จะมีผู้รับจ้างขนส่งหลายบริษัท (offers[])
 * - ฟังก์ชันนี้จะวนลูปหาข้อเสนอที่มี cost น้อยที่สุด
 * - อัปเดต route.minCost และ route.minCompany
 * - ถูกเรียกใช้ทุกครั้งที่มีการ: โหลดข้อมูล, แก้ไขราคา, คืนค่าราคาเดิม, หรือเพิ่มเส้นทางใหม่
 */
export const refreshRouteMin = (route) => {
  if (!route || !Array.isArray(route.offers) || !route.offers.length) return;
  let minOffer = route.offers[0];
  for (const o of route.offers) {
    if (o.cost < minOffer.cost) {
      minOffer = o;
    }
  }
  route.minCost = minOffer.cost;
  route.minCompany = minOffer.company;
};

/**
 * 8. จัดฟอร์แมตข้อมูลสำหรับคัดลอกลง Clipboard (Tab-Separated Values / TSV)
 * แยกออกจาก excel.js เพื่อไม่ให้ดึงไลบรารี xlsx (415 KB) เข้า bundle หลัก
 */
export function formatTableForClipboard(displayRows, percentages) {
  const headers = [
    'FROM',
    'รับ',
    'To province',
    'To City',
    'To location',
    'ส่ง',
    'ประเภทรถ',
    'บริษัท',
    'ราคาต้นทุน',
    ...percentages.map((p) => `${Math.round(p * 100)}%`),
  ];
  const lines = [headers.join('\t')];
  displayRows.forEach((r) => {
    const prices = percentages.map((p) => Math.round(r.cost * (1 + p)));
    lines.push(
      [
        r.from,
        r.receive || '',
        r.toProvince || '',
        r.toCity || '',
        r.toLocation || '',
        r.send || '',
        r.vehicleType,
        r.company,
        r.cost,
        ...prices,
      ].join('\t')
    );
  });
  return lines.join('\n');
}

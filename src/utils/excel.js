/**
 * ==============================================================================
 * EXCEL & CLIPBOARD UTILITIES
 * จัดการการอ่านไฟล์สเปรดชีต Excel การสร้างไฟล์ .xlsx และการจัดรูปแบบข้อมูลลง Clipboard
 * ==============================================================================
 */

import * as XLSX from 'xlsx';

/**
 * 1. ฟังก์ชันแปลงข้อมูลจากไฟล์ Excel (Workbook Parser)
 * Logic ทางธุรกิจ & โครงสร้างสเปรดชีตต้นฉบับ:
 * - อ่านไฟล์ Buffer ที่ผู้ใช้อัปโหลด
 * - ค้นหา Sheet ที่มีชื่อ "ราคาต้นทุนรถ (by lo)" หรือ "ราคาต้นทุนรถ"
 * - โครงสร้างตารางใน Excel ต้นฉบับ:
 *   - แถวที่ 1 (Index 1): หัวคอลัมน์ โดยประเภทรถจะเริ่มที่ Column index 10 ถึง 27 (เช่น 4W, 6W, 10W...)
 *   - แถวที่ 3 เป็นต้นไป (Index >= 2): ข้อมูลรายแถว:
 *     - Col 1: FROM (ต้นทาง)
 *     - Col 2: จุดรับสินค้า
 *     - Col 3: จังหวัดปลายทาง
 *     - Col 4: อำเภอปลายทาง
 *     - Col 5: รายละเอียดสถานที่ปลายทาง
 *     - Col 6: จุดส่งสินค้า
 *     - Col 7: บริษัทขนส่งที่เสนอราคา
 *     - Col 10-27: ราคาต้นทุนแยกตามประเภทรถ
 * - จัดกลุ่มเส้นทางด้วย Key: `FROM|||TO|||VEHICLE_TYPE`
 * - คืนค่าอ็อบเจกต์ที่มี metadata, vehicleTypes, fromValues, และ routes
 */
export function parseWorkbook(buffer, fileName) {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.includes('ราคาต้นทุนรถ (by lo)')) ||
    wb.SheetNames.find((n) => n.includes('ราคาต้นทุนรถ')) ||
    wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  if (!sheet) throw new Error('ไม่พบชีตข้อมูลราคาต้นทุนในไฟล์นี้');

  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

  // รูปแบบแถวยาว (Long format): 1 แถว = 1 ประเภทรถ มีคอลัมน์ "ประเภทรถ" และ "ราคาต้นทุน"
  const longHeaderIdx = rows.findIndex(
    (r) =>
      Array.isArray(r) &&
      r.some((c) => String(c ?? '').trim() === 'ประเภทรถ') &&
      r.some((c) => String(c ?? '').trim() === 'ราคาต้นทุน')
  );
  if (longHeaderIdx !== -1 && longHeaderIdx < 5) {
    return parseLongFormat(rows, longHeaderIdx, sheetName, fileName);
  }

  const headerRow = rows[1] || [];

  // อ่านหัวคอลัมน์ประเภทรถ (Column 10 - 27)
  const vehicleCols = [];
  for (let c = 10; c <= 27; c++) {
    const name = (headerRow[c] || '').toString().replace(/\s+/g, ' ').trim();
    if (name) vehicleCols.push({ index: c, type: name });
  }

  const routesMap = new Map();
  const fromValuesSet = new Set();
  const vehicleTypesOrdered = [];
  vehicleCols.forEach(({ type }) => {
    if (!vehicleTypesOrdered.includes(type)) vehicleTypesOrdered.push(type);
  });

  // วนลูปอ่านข้อมูลทีละแถว
  for (let i = 2; i < rows.length; i++) {
    const r = rows[i];
    if (!r) continue;
    const from = (r[1] || '').toString().trim();
    if (!from) continue;
    fromValuesSet.add(from);

    const receive = (r[2] || '').toString().trim();
    const toProvince = (r[3] || '').toString().trim();
    const toCity = (r[4] || '').toString().trim();
    const toLocation = (r[5] || '').toString().trim();
    const send = (r[6] || '').toString().trim();
    const company = (r[7] || '').toString().trim();
    const to = (toLocation || toCity || send || toProvince || '').replace(/\s+/g, ' ').trim();
    if (!to) continue;

    // วนลูปอ่านราคาต้นทุนของแต่ละประเภทรถในแถวนั้น
    vehicleCols.forEach(({ index, type }) => {
      const cellVal = r[index];
      const cost = typeof cellVal === 'number' ? cellVal : parseFloat(cellVal);
      if (Number.isFinite(cost) && cost > 0) {
        // จัดกลุ่มด้วย Composite Key เพื่อรองรับหลายบริษัทในเส้นทางเดียวกัน
        const key = from.toUpperCase() + '|||' + to.toUpperCase() + '|||' + type.toUpperCase();
        if (!routesMap.has(key)) {
          routesMap.set(key, {
            from,
            to,
            vehicleType: type,
            minCost: cost,
            minCompany: company,
            offers: [],
          });
        }
        const route = routesMap.get(key);
        route.offers.push({
          company,
          cost,
          sourceRow: i + 1,
          receive,
          toProvince,
          toCity,
          toLocation,
          send,
        });
        // ตรวจสอบราคาต่ำสุดของเส้นทาง
        if (cost < route.minCost) {
          route.minCost = cost;
          route.minCompany = company;
        }
      }
    });
  }

  const routes = Array.from(routesMap.values());
  const fromValues = Array.from(fromValuesSet);

  return {
    sourceMeta: {
      workbook: fileName || '2026.10.03 ราคาต้นทุนรถ.xlsx',
      sheet: sheetName,
      sourceRows: rows.length,
      routeRecords: routes.length,
      generatedAt: new Date().toISOString(),
    },
    vehicleTypes: vehicleTypesOrdered,
    fromValues,
    routes,
  };
}

/**
 * 1b. อ่านไฟล์รูปแบบแถวยาว (ไฟล์ที่ส่งออกจากระบบ / ไฟล์อัปเดตล่าสุด)
 * หัวคอลัมน์: FROM | รับ | To province | To City | To location | ส่ง | ประเภทรถ | บริษัท | ราคาต้นทุน | %...
 */
const VEHICLE_ORDER = [
  'ปิ๊กอัฟ', '6 ล้อ', '10ล้อ', '6ล้อเปลือย', '6ล้อเฮียบ', '6ล้อลิฟท้าย', '10 ล้อพื้นเรียบ',
  'หัวลากตู้สั้น 20', 'หัวลากตู้ยาว 40', 'หัวลากตู้ยาว 3 เพลา', 'รถโรเบส 20FR (No Low-Bed)', 'NO-PINK',
  'ปิ๊กอัฟตู้เย็น', '6ล้อตู้เย็น', '10ล้อตู้เย็น', 'หัวลากตู้สั้น(ตู้เย็น) 20', 'หัวลากตู้ยาว(ตู้เย็น) 40',
];

function parseLongFormat(rows, headerIdx, sheetName, fileName) {
  const header = rows[headerIdx].map((c) => String(c ?? '').trim().toLowerCase());
  const col = (name, fallback) => {
    const i = header.indexOf(name.toLowerCase());
    return i === -1 ? fallback : i;
  };
  const C = {
    from: col('FROM', 0),
    receive: col('รับ', 1),
    toProvince: col('To province', 2),
    toCity: col('To City', 3),
    toLocation: col('To location', 4),
    send: col('ส่ง', 5),
    vehicle: col('ประเภทรถ', 6),
    company: col('บริษัท', 7),
    cost: col('ราคาต้นทุน', 8),
  };
  const str = (r, k) => (r[C[k]] ?? '').toString().trim();

  const routesMap = new Map();
  const fromValuesSet = new Set();
  const vehicleTypesOrdered = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r) continue;
    const from = str(r, 'from');
    const type = str(r, 'vehicle').replace(/\s+/g, ' ');
    if (!from || !type) continue;
    const receive = str(r, 'receive');
    const toProvince = str(r, 'toProvince');
    const toCity = str(r, 'toCity');
    const toLocation = str(r, 'toLocation');
    const send = str(r, 'send');
    const company = str(r, 'company');
    const to = (toLocation || toCity || send || toProvince).replace(/\s+/g, ' ').trim();
    if (!to) continue;
    const cellVal = r[C.cost];
    const cost = typeof cellVal === 'number' ? cellVal : parseFloat(cellVal);
    if (!Number.isFinite(cost) || cost <= 0) continue;

    fromValuesSet.add(from);
    if (!vehicleTypesOrdered.includes(type)) vehicleTypesOrdered.push(type);

    const key = from.toUpperCase() + '|||' + to.toUpperCase() + '|||' + type.toUpperCase();
    if (!routesMap.has(key)) {
      routesMap.set(key, { from, to, vehicleType: type, minCost: cost, minCompany: company, offers: [] });
    }
    const route = routesMap.get(key);
    route.offers.push({ company, cost, sourceRow: i + 1, receive, toProvince, toCity, toLocation, send });
    if (cost < route.minCost) {
      route.minCost = cost;
      route.minCompany = company;
    }
  }

  // คงลำดับประเภทรถเดิมใน dropdown (ประเภทใหม่ต่อท้าย)
  const rank = (t) => {
    const i = VEHICLE_ORDER.indexOf(t);
    return i === -1 ? VEHICLE_ORDER.length : i;
  };
  vehicleTypesOrdered.sort((x, y) => rank(x) - rank(y));

  const routes = Array.from(routesMap.values());
  return {
    sourceMeta: {
      workbook: fileName || 'ราคาต้นทุนรถ.xlsx',
      sheet: sheetName,
      sourceRows: rows.length,
      routeRecords: routes.length,
      generatedAt: new Date().toISOString(),
    },
    vehicleTypes: vehicleTypesOrdered,
    fromValues: Array.from(fromValuesSet),
    routes,
  };
}

const pctLabel = (p) => `${Math.round(p * 100)}%`;

/**
 * 2. ส่งออกข้อมูลทั้งหมดเป็นไฟล์สเปรดชีต Excel (.xlsx)
 * - สร้าง Header พร้อมคอลัมน์คำนวณอัตรากำไรขาย (ตาม PERCENTAGES)
 * - ปัดเศษจำนวนเต็มบาทด้วย Math.round(cost * (1 + p))
 * - บันทึกและดาวน์โหลดไฟล์ลงเครื่องผู้ใช้ทันที
 */
export function exportRoutesToExcel(routes, percentages) {
  const rowsData = [
    [
      'FROM',
      'รับ',
      'To province',
      'To City',
      'To location',
      'ส่ง',
      'ประเภทรถ',
      'บริษัท',
      'ราคาต้นทุน',
      ...percentages.map(pctLabel),
    ],
  ];

  routes.forEach((route) => {
    route.offers.forEach((offer) => {
      const prices = percentages.map((p) => Math.round(offer.cost * (1 + p)));
      rowsData.push([
        route.from,
        offer.receive || '',
        offer.toProvince || '',
        offer.toCity || '',
        offer.toLocation || '',
        offer.send || '',
        route.vehicleType,
        offer.company,
        offer.cost,
        ...prices,
      ]);
    });
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rowsData);
  XLSX.utils.book_append_sheet(wb, ws, 'ราคาต้นทุนรถ_ล่าสุด');
  const exportName = `ราคาต้นทุนรถ_อัปเดตล่าสุด_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, exportName);
  return exportName;
}

/**
 * 3. จัดฟอร์แมตข้อมูลสำหรับคัดลอกลง Clipboard (Tab-Separated Values / TSV)
 * ความสามารถ:
 * - นำข้อมูลผลลัพธ์ที่กำลังกรองและแสดงอยู่ในหน้าจอ แปลงเป็นข้อความคั่นด้วยแท็บ (\t)
 * - ผู้ใช้สามารถกดปุ่ม "คัดลอกตาราง" แล้วเปิด Microsoft Excel / Google Sheets
 * - กดปุ่ม Ctrl + V เพื่อวางข้อมูลลงตารางได้ทันทีโดยเส้นตารางและคอลัมน์ไม่แตก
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
    ...percentages.map(pctLabel),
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

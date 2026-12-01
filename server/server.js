import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import pool from './db.js';

/**
 * PostgreSQL Backend REST API Server
 * สำหรับระบบค้นหาราคาต้นทุนค่าขนส่ง (Perkin Logistics (Thailand) Co., Ltd.)
 * 
 * หน้าที่หลัก:
 * 1. ให้บริการ API สำหรับ Frontend ในการดึงและบันทึกข้อมูลราคาต้นทุนแบบ Real-time
 * 2. ป้องกันความปลอดภัยระดับ Backend ด้วย Passcode Authentication Header (`x-edit-passcode`)
 * 3. จัดกลุ่มข้อมูลแบบ Flat Table ใน PostgreSQL ให้อยู่ในโครงสร้าง Nested Routes & Offers ที่ Frontend ใช้งานได้ทันที
 */

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

/**
 * Helper: แปลงแถวข้อมูลดิบแบบ Flat Rows จาก PostgreSQL (ตาราง vehicle_costs)
 * ให้อยู่ในโครงสร้าง Nested Routes ที่จัดกลุ่มตาม: ต้นทาง (FROM) + ปลายทาง (TO) + ประเภทรถ (Vehicle Type)
 * 
 * @param {Array<Object>} rows - ผลลัพธ์จาก SQL SELECT * FROM vehicle_costs
 * @returns {Object} โครงสร้าง JSON ที่มี routes, vehicleTypes, fromValues พร้อมคำนวณ minCost
 */
function formatRoutesFromRows(rows) {
  const routesMap = new Map();
  const fromSet = new Set();
  const vehicleSet = new Set();

  for (const row of rows) {
    const from = row.from_location;
    const to = row.to_location;
    const vehicleType = row.vehicle_type;
    const cost = parseFloat(row.cost);
    const originalCost = parseFloat(row.original_cost || row.cost);
    const isEdited = Boolean(row.is_edited);

    fromSet.add(from);
    vehicleSet.add(vehicleType);

    // สร้าง Composite Key เพื่อรวมข้อเสนอของแต่ละบริษัทในเส้นทางเดียวกัน
    const key = `${from.toUpperCase()}|||${to.toUpperCase()}|||${vehicleType.toUpperCase()}`;
    if (!routesMap.has(key)) {
      routesMap.set(key, {
        from,
        to,
        vehicleType,
        minCost: cost,
        minCompany: row.company,
        offers: [],
      });
    }

    const route = routesMap.get(key);
    const offer = {
      id: row.id,
      company: row.company,
      cost,
      originalCost,
      isEdited,
      sourceRow: row.source_row,
      receive: row.receive_location || '',
      toProvince: row.to_province || '',
      toCity: row.to_city || '',
      toLocation: row.to_detail_location || '',
      send: row.send_location || '',
    };

    route.offers.push(offer);

    // ตรวจสอบและอัปเดตราคาต้นทุนต่ำสุดของเส้นทางนี้
    if (cost < route.minCost) {
      route.minCost = cost;
      route.minCompany = row.company;
    }
  }

  return {
    sourceMeta: {
      source: 'PostgreSQL Database',
      database: process.env.DB_NAME || 'cost_price_db',
      routeRecords: routesMap.size,
      updatedAt: new Date().toISOString(),
    },
    vehicleTypes: Array.from(vehicleSet),
    fromValues: Array.from(fromSet).sort((a, b) => a.localeCompare(b, 'th')),
    routes: Array.from(routesMap.values()),
  };
}

/**
 * 1. ดึงข้อมูลราคาและเส้นทางทั้งหมด
 * Method: GET /api/costs
 */
app.get('/api/costs', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM vehicle_costs ORDER BY from_location, to_location, cost ASC'
    );
    const formatted = formatRoutesFromRows(result.rows);
    res.json(formatted);
  } catch (err) {
    console.error('Error fetching costs:', err);
    res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลจากฐานข้อมูลได้', details: err.message });
  }
});

/**
 * Middleware: ตรวจสอบความถูกต้องของรหัสผ่านยืนยันสิทธิ์ (Passcode Verification)
 * ป้องกันผู้ไม่ได้รับอนุญาตส่งคำขอแก้ไขหรือลบราคาตรงเข้ามาที่ API
 */
// ไม่มีค่า fallback ในโค้ด: ถ้าไม่ได้ตั้ง EDIT_PASSCODE ใน .env จะปฏิเสธทุกคำขอเขียน (fail-closed)
const EDIT_PASSCODE = (process.env.EDIT_PASSCODE || '').trim();

// เทียบรหัสแบบ constant-time (ผ่าน SHA-256 ให้ความยาวเท่ากันเสมอ) ป้องกันการเดารหัสจากเวลาตอบกลับ
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest();
const passcodeMatches = (input) =>
  crypto.timingSafeEqual(sha256(String(input).trim()), sha256(EDIT_PASSCODE));

// จำกัดจำนวนครั้งที่กรอกรหัสผิดต่อ IP (กันการสุ่มเดารหัส) — เก็บในหน่วยความจำ รีเซ็ตเมื่อ restart
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 20;
const failedAttempts = new Map(); // ip -> { count, firstAt }

function isLockedOut(ip, now) {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (now - entry.firstAt > FAIL_WINDOW_MS) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip, now) {
  if (failedAttempts.size > 10000) {
    for (const [key, entry] of failedAttempts) {
      if (now - entry.firstAt > FAIL_WINDOW_MS) failedAttempts.delete(key);
    }
  }
  const entry = failedAttempts.get(ip);
  if (!entry || now - entry.firstAt > FAIL_WINDOW_MS) {
    failedAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

// id ต้องเป็นจำนวนเต็มบวกในช่วงของ PostgreSQL SERIAL (int4)
const isValidId = (id) => /^\d{1,10}$/.test(id) && Number(id) >= 1 && Number(id) <= 2147483647;

function verifyEditPasscode(req, res, next) {
  if (!EDIT_PASSCODE) {
    return res.status(503).json({ error: 'ยังไม่ได้ตั้งค่า EDIT_PASSCODE บนเซิร์ฟเวอร์' });
  }
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  if (isLockedOut(ip, now)) {
    return res.status(429).json({ error: 'กรอกรหัสผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่' });
  }
  const passcode = req.headers['x-edit-passcode'];
  if (!passcode || !passcodeMatches(passcode)) {
    recordFailedAttempt(ip, now);
    return res.status(401).json({
      error: 'ไม่ได้รับอนุญาต: รหัสผ่านยืนยันสิทธิ์ไม่ถูกต้อง (Unauthorized)',
    });
  }
  next();
}

/**
 * 2. อัปเดตราคาต้นทุนของผู้ให้บริการ
 * Method: PUT /api/costs/:id
 * Header: x-edit-passcode: <passcode>
 * Body: { cost: number }
 */
app.put('/api/costs/:id', verifyEditPasscode, async (req, res) => {
  const { id } = req.params;
  const { cost } = req.body;
  const numCost = parseFloat(cost);

  if (!isValidId(id)) {
    return res.status(400).json({ error: 'รหัสรายการไม่ถูกต้อง' });
  }
  if (!Number.isFinite(numCost) || numCost < 0) {
    return res.status(400).json({ error: 'ราคาต้องเป็นตัวเลขมากกว่าหรือเท่ากับ 0' });
  }

  try {
    // ดึงราคาต้นฉบับเพื่อนำมาเปรียบเทียบว่ามีการเปลี่ยนแปลงจากเดิมหรือไม่
    const checkRes = await pool.query('SELECT original_cost FROM vehicle_costs WHERE id = $1', [id]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ error: 'ไม่พบรายการที่ต้องการแก้ไข' });
    }

    const originalCost = parseFloat(checkRes.rows[0].original_cost);
    // เทียบค่าตรง ๆ ให้ตรงกับ Frontend (Frontend ปัดเป็นจำนวนเต็มก่อนส่ง)
    const isEdited = numCost !== originalCost;

    const updateRes = await pool.query(
      `UPDATE vehicle_costs 
       SET cost = $1, is_edited = $2, updated_at = NOW() 
       WHERE id = $3 
       RETURNING *`,
      [numCost, isEdited, id]
    );

    res.json({
      success: true,
      message: 'อัปเดตราคาสำเร็จ',
      item: updateRes.rows[0],
    });
  } catch (err) {
    console.error('Error updating cost:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการบันทึกราคา', details: err.message });
  }
});

/**
 * 3. คืนค่าราคาเดิม (Revert to Original Cost)
 * Method: POST /api/costs/revert/:id
 * Header: x-edit-passcode: <passcode>
 */
app.post('/api/costs/revert/:id', verifyEditPasscode, async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return res.status(400).json({ error: 'รหัสรายการไม่ถูกต้อง' });
  }
  try {
    const result = await pool.query(
      `UPDATE vehicle_costs 
       SET cost = original_cost, is_edited = false, updated_at = NOW() 
       WHERE id = $1 
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'ไม่พบรายการที่ต้องการคืนค่า' });
    }

    res.json({
      success: true,
      message: 'คืนค่าราคาเดิมสำเร็จ',
      item: result.rows[0],
    });
  } catch (err) {
    console.error('Error reverting cost:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการคืนค่าราคาเดิม', details: err.message });
  }
});

/**
 * 4. เพิ่มข้อมูลเส้นทางและราคาใหม่
 * Method: POST /api/costs
 * Body: { from, to, vehicleType, company, cost, receive, toProvince, toCity, toLocation, send }
 */
app.post('/api/costs', verifyEditPasscode, async (req, res) => {
  const {
    from,
    to,
    vehicleType,
    company,
    cost,
    receive = '',
    toProvince = '',
    toCity = '',
    toLocation = '',
    send = '',
  } = req.body;

  const numCost = parseFloat(cost);
  if (!from || !to || !vehicleType || !company || !Number.isFinite(numCost) || numCost < 0) {
    return res.status(400).json({ error: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน' });
  }

  try {
    const insertRes = await pool.query(
      `INSERT INTO vehicle_costs 
        (from_location, to_location, receive_location, to_province, to_city, to_detail_location, send_location, vehicle_type, company, cost, original_cost, is_edited)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, false)
       RETURNING *`,
      [from, to, receive, toProvince, toCity, toLocation, send, vehicleType, company, numCost, numCost]
    );

    res.status(201).json({
      success: true,
      message: 'เพิ่มข้อมูลใหม่สำเร็จ',
      item: insertRes.rows[0],
    });
  } catch (err) {
    console.error('Error inserting cost:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเพิ่มข้อมูล', details: err.message });
  }
});

/**
 * Health Check Endpoint
 * ตรวจสอบสถานะการทำงานของ API Server
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', serverTime: new Date().toISOString() });
});

app.listen(port, () => {
  console.log(`🚀 PostgreSQL Backend API Server รันอยู่ที่ http://localhost:${port}`);
});

export default app;

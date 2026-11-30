/**
 * Frontend REST API Service Module
 * ทำหน้าที่เป็นตัวกลางในการสื่อสารระหว่าง React Client และ Express Backend (PostgreSQL)
 */

const API_BASE = '/api';

/**
 * ดึงข้อมูลเส้นทางและราคาต้นทุนทั้งหมดจากฐานข้อมูล PostgreSQL
 * @returns {Promise<Object>} โครงสร้างข้อมูล { sourceMeta, vehicleTypes, fromValues, routes }
 */
export async function fetchCosts() {
  const res = await fetch(`${API_BASE}/costs`);
  if (!res.ok) {
    throw new Error(`Failed to fetch costs: ${res.statusText}`);
  }
  return res.json();
}

/**
 * ส่งคำขออัปเดตราคาต้นทุนของผู้ให้บริการ
 * @param {number|string} id - Primary Key ID ในฐานข้อมูล
 * @param {number} cost - ราคาต้นทุนใหม่ (ปัดเศษจำนวนเต็ม)
 * @param {string} passcode - รหัสผ่านยืนยันสิทธิ์การแก้ไข (ส่งผ่าน Header x-edit-passcode)
 */
export async function updateCost(id, cost, passcode = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (passcode) {
    headers['x-edit-passcode'] = passcode;
  }
  const res = await fetch(`${API_BASE}/costs/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ cost }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to update cost: ${res.statusText}`);
  }
  return res.json();
}

/**
 * คืนค่าราคาเดิม (Original Cost) ที่นำเข้าจากไฟล์แรกเริ่ม
 * @param {number|string} id - Primary Key ID ในฐานข้อมูล
 * @param {string} passcode - รหัสผ่านยืนยันสิทธิ์
 */
export async function revertCost(id, passcode = '') {
  const headers = {};
  if (passcode) {
    headers['x-edit-passcode'] = passcode;
  }
  const res = await fetch(`${API_BASE}/costs/revert/${id}`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to revert cost: ${res.statusText}`);
  }
  return res.json();
}

/**
 * บันทึกเส้นทางและราคาต้นทุนใหม่เข้าสู่ฐานข้อมูล
 * @param {Object} costData - ข้อมูลเส้นทาง เช่น from, to, vehicleType, company, cost ฯลฯ
 */
export async function createCost(costData, passcode = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (passcode) {
    headers['x-edit-passcode'] = passcode;
  }
  const res = await fetch(`${API_BASE}/costs`, {
    method: 'POST',
    headers,
    body: JSON.stringify(costData),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to create cost: ${res.statusText}`);
  }
  return res.json();
}

/**
 * ตรวจสอบสถานะการเชื่อมต่อของ Backend API Server
 * @returns {Promise<boolean>} คืนค่า true หากเซิร์ฟเวอร์พร้อมให้บริการ
 */
export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return res.ok;
}

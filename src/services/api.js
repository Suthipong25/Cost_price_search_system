/**
 * Frontend REST API Service Module
 * ทำหน้าที่เป็นตัวกลางในการสื่อสารระหว่าง React Client และ Express Backend (PostgreSQL)
 */

const API_BASE = '/api';

async function request(path, { method = 'GET', body, passcode, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (passcode) headers['x-edit-passcode'] = passcode;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    signal,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed: ${res.statusText}`);
  }
  return res.json();
}

export const fetchCosts = ({ signal } = {}) => request('/costs', { signal });

export const updateCost = (id, cost, passcode = '') =>
  request(`/costs/${id}`, { method: 'PUT', body: { cost }, passcode });

export const revertCost = (id, passcode = '') =>
  request(`/costs/revert/${id}`, { method: 'POST', passcode });

export const createCost = (costData, passcode = '') =>
  request('/costs', { method: 'POST', body: costData, passcode });

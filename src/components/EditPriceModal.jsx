import React, { useState } from 'react';
import { formatMoney } from '../utils/formatters.js';

/**
 * EditPriceModal Component - หน้าต่าง Modal สำหรับแก้ไขและคืนค่าราคาต้นทุน
 */
export default function EditPriceModal({ row, onClose, onSave, onRevert }) {
  const [costValue, setCostValue] = useState(row.cost);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [error, setError] = useState('');

  const [isSaving, setIsSaving] = useState(false);

  const validatePasscode = (actionLabel) => {
    const trimmed = passcode.trim();
    if (!trimmed) {
      setError(`กรุณากรอกรหัสผ่านเพื่อยืนยัน${actionLabel}`);
      return null;
    }
    return trimmed;
  };

  // รหัสผ่านตรวจที่ Server เท่านั้น (ไม่เก็บรหัสไว้ในโค้ดฝั่ง client)
  // onSave/onRevert คืนข้อความ error เมื่อบันทึกไม่สำเร็จ เพื่อแสดงในหน้าต่างนี้
  const runAction = async (action) => {
    if (isSaving) return;
    setIsSaving(true);
    const errMsg = await action();
    if (errMsg) setError(errMsg);
    setIsSaving(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = Number(costValue);
    if (!Number.isFinite(num) || num < 0) {
      setError('กรุณากรอกราคาต้นทุนที่ถูกต้อง (ตัวเลข 0 ขึ้นไป)');
      return;
    }
    const verifiedPasscode = validatePasscode('การแก้ไขราคา');
    if (verifiedPasscode) {
      runAction(() => onSave(num, verifiedPasscode));
    }
  };

  const handleRevertClick = () => {
    const verifiedPasscode = validatePasscode('การคืนค่าราคาเดิม');
    if (verifiedPasscode) {
      runAction(() => onRevert(verifiedPasscode));
    }
  };

  return (
    <dialog
      className="data-dialog"
      open
      aria-labelledby="edit-cost-title"
    >
      <form className="data-form" onSubmit={handleSubmit}>
        <div className="dialog-heading">
          <div>
            <p className="field-label">ความปลอดภัย & การจัดการราคา</p>
            <h2 id="edit-cost-title">แก้ไขราคาต้นทุน</h2>
          </div>
          <button
            className="dialog-close"
            type="button"
            aria-label="ปิดหน้าต่างแก้ไขราคา"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="dialog-body">
          <div className="dialog-route-fields" aria-label="ข้อมูลเส้นทางที่กำลังแก้ไข">
            <div>
              <span className="field-label">เส้นทาง</span>
              <p className="dialog-static-text">
                {row.from} → {row.to}
              </p>
            </div>
            <div>
              <span className="field-label">ประเภทรถ / บริษัท</span>
              <p className="dialog-static-text">
                {row.vehicleType} · {row.company}
              </p>
            </div>
          </div>

          <label className="field">
            <span className="field-label">
              ราคาต้นทุนใหม่ (บาท) <span aria-hidden="true" className="field-required">*</span>
            </span>
            <input
              name="cost"
              type="number"
              min="0"
              step="1"
              autoFocus
              required
              value={costValue}
              onChange={(e) => {
                setCostValue(e.target.value);
                if (error) setError('');
              }}
            />
          </label>

          <label className="field">
            <span className="field-label">
              รหัสผ่านยืนยันสิทธิ์การแก้ไข <span aria-hidden="true" className="field-required">*</span>
            </span>
            <div className="password-input-wrap">
              <input
                name="passcode"
                type={showPasscode ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="กรอกรหัสผ่านยืนยันสิทธิ์"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (error) setError('');
                }}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPasscode(!showPasscode)}
                title={showPasscode ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-label={showPasscode ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                tabIndex={-1}
              >
                {showPasscode ? (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </label>

          <div className="dialog-hint">
            {row.isEdited && row.originalCost !== row.cost ? (
              <span>
                ราคาเดิมจากไฟล์: <strong>{formatMoney.format(row.originalCost)} บาท</strong>{' '}
                (กำลังใช้ราคาแก้ไข)
              </span>
            ) : (
              <span>
                ราคาปัจจุบัน: <strong>{formatMoney.format(row.cost)} บาท</strong>
              </span>
            )}
          </div>

          {error && (
            <p className="dialog-error" role="alert">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="dialog-actions">
          {row.isEdited && (
            <button className="utility-button" type="button" onClick={handleRevertClick} disabled={isSaving}>
              คืนค่าราคาเดิม
            </button>
          )}
          <button className="utility-button" type="button" onClick={onClose}>
            ยกเลิก
          </button>
          <button className="search-button" type="submit" disabled={isSaving}>
            {isSaving ? 'กำลังบันทึก...' : 'บันทึกราคา'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

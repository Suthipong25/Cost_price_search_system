import React from 'react';
import { formatMoney } from '../utils/formatters.js';
import { STD_PERCENTAGE } from '../constants/index.js';

/**
 * PriceTable Component - ตารางแสดงราคาต้นทุนและตารางอัตรากำไรเชิงพาณิชย์ (+10% ถึง +29%)
 */
export default function PriceTable({
  displayRows,
  percentages,
  selectedFrom,
  toQuery,
  provinceQuery,
  selectedVehicle,
  onEditRow,
}) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      aria-label="ตารางรายละเอียดเส้นทาง ราคาต้นทุนแยกตามบริษัท และราคาบวกเปอร์เซ็นต์"
    >
      <table className="price-ledger">
        <thead>
          <tr>
            {/* คอลัมน์ตรึง (Sticky Columns) ด้านซ้าย */}
            <th scope="col" className="sticky-col sticky-from">FROM</th>
            <th scope="col" className="col-sub">รับ</th>
            <th scope="col" className="col-province">To province</th>
            <th scope="col" className="col-city">To City</th>
            <th scope="col" className="sticky-col sticky-to">To location</th>
            <th scope="col" className="col-sub">ส่ง</th>
            <th scope="col" className="sticky-col sticky-vehicle">ประเภทรถ</th>
            <th scope="col" className="sticky-col sticky-company">บริษัท</th>

            {/* คอลัมน์ราคาต้นทุนสุทธิ (Net Cost) */}
            <th scope="col" className="cost-column">
              ราคาต้นทุน (Net)
            </th>

            {/* คอลัมน์ราคาขายเชิงพาณิชย์ตามมาร์จิ้นต่างๆ */}
            {percentages.map((p) => {
              const isStd = p === STD_PERCENTAGE;
              return (
                <th
                  key={p}
                  scope="col"
                  className={`margin-col ${isStd ? 'margin-std' : ''}`}
                >
                  +{Math.round(p * 100)}%{isStd ? ' (Std)' : ''}
                </th>
              );
            })}

          </tr>
        </thead>
        <tbody>
          {/* กรณีที่ 1: ผู้ใช้ยังไม่ได้เลือกจุดรับสินค้า (FROM) */}
          {!selectedFrom ? (
            <tr className="empty-row">
              <td colSpan={10 + percentages.length}>
                <div className="empty-message-wrap">
                  <p className="empty-title">กรุณาเลือกหรือค้นหาจุดรับสินค้า (FROM)</p>
                  <p className="empty-subtitle">ระบบจะแสดงข้อมูลราคาต้นทุนและเปรียบเทียบทุกบริษัทขนส่งในเส้นทางนั้น</p>
                </div>
              </td>
            </tr>
          ) : displayRows.length === 0 ? (
            /* กรณีที่ 2: เลือกต้นทางแล้วแต่ค้นหาไม่พบข้อมูลตามตัวกรอง */
            <tr className="missing-row">
              <td colSpan={10 + percentages.length}>
                <div className="missing-message-wrap">
                  <p className="missing-title">ไม่พบรายการราคาตามเงื่อนไขที่กำหนด</p>
                  <p className="missing-details">
                    ต้นทาง: <strong>{selectedFrom}</strong>
                    {toQuery && <> · ปลายทาง: <strong>{toQuery}</strong></>}
                    {provinceQuery && <> · จังหวัด: <strong>{provinceQuery}</strong></>}
                    {selectedVehicle && <> · ประเภทรถ: <strong>{selectedVehicle}</strong></>}
                  </p>
                </div>
              </td>
            </tr>
          ) : (
            /* กรณีที่ 3: แสดงรายการราคาตามเงื่อนไขที่ค้นหา */
            displayRows.map((row, idx) => (
              <tr
                key={`${row.from}-${row.to}-${row.vehicleType}-${row.company}-${idx}`}
                className={`result-row ${row.isMin ? 'row-is-lowest' : ''}`}
                style={{ animationDelay: `${Math.min(idx * 20, 240)}ms` }}
              >
                {/* ข้อมูลเส้นทางและสถานที่ */}
                <td className="sticky-col sticky-from font-medium">{row.from}</td>
                <td className="col-sub text-muted">{row.receive || '—'}</td>
                <td className="col-province text-muted">{row.toProvince || '—'}</td>
                <td className="col-city text-muted">{row.toCity || '—'}</td>
                <td className="sticky-col sticky-to font-medium">{row.toLocation || row.to || '—'}</td>
                <td className="col-sub text-muted">{row.send || '—'}</td>

                {/* ประเภทรถและบริษัทขนส่ง */}
                <td className="sticky-col sticky-vehicle">
                  <span className="vehicle-badge">{row.vehicleType}</span>
                </td>
                <td className="sticky-col sticky-company font-semibold">{row.company}</td>

                {/* ช่องราคาต้นทุนสุทธิ (Net) พร้อมป้ายสถานะและปุ่มแก้ไข */}
                <td className="cost-cell">
                  <div className="cost-display">
                    {row.isMin && (
                      <span className="badge-lowest" title="ราคาต่ำสุดของประเภทรถนี้">
                        ต่ำสุด
                      </span>
                    )}

                    {row.isEdited && (
                      <span
                        className="badge-edited"
                        title={`แก้ไขจากราคาเดิม: ${formatMoney.format(row.originalCost)} บาท`}
                      >
                        แก้ไขแล้ว
                      </span>
                    )}

                    <span className="cost-amount font-nums">{formatMoney.format(row.cost)}</span>

                    <button
                      type="button"
                      className="edit-cost-btn"
                      title={`แก้ไขราคา ${row.company}`}
                      aria-label={`แก้ไขราคา ${row.company} (${row.vehicleType})`}
                      onClick={() => onEditRow(row)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" fill="none" stroke="currentColor" strokeWidth="2" />
                      </svg>
                    </button>
                  </div>
                </td>

                {/* ราคาบวกกำไรตามเปอร์เซ็นต์มาร์จิ้นต่างๆ */}
                {percentages.map((p, pIdx) => {
                  const price = Math.round(row.cost * (1 + p));
                  const isStd = p === STD_PERCENTAGE;
                  const isLast = pIdx === percentages.length - 1;
                  const cellClass = [
                    'margin-cell',
                    'font-nums',
                    isStd ? 'margin-std font-semibold' : '',
                    isLast ? 'font-semibold text-strong' : '',
                  ].filter(Boolean).join(' ');

                  return (
                    <td key={p} className={cellClass}>
                      {formatMoney.format(price)}
                    </td>
                  );
                })}

              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

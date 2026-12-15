import React, { memo, useState, useEffect } from 'react';
import { formatMoney } from '../utils/formatters.js';
import { STD_PERCENTAGE } from '../constants/index.js';

const PAGE_SIZE = 50;
const SKELETON_ROWS = 6;

/**
 * PriceTable Component - ตารางแสดงราคาต้นทุนและตารางอัตรากำไรเชิงพาณิชย์ (+10% ถึง +29%)
 */
export default memo(function PriceTable({
  displayRows,
  percentages,
  selectedFrom,
  toQuery,
  provinceQuery,
  selectedVehicle,
  isLoading,
  onEditRow,
}) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [displayRows]);

  const totalCols = 9 + percentages.length;
  const totalPages = Math.max(1, Math.ceil(displayRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedRows = displayRows.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <>
      <div
        className="table-scroll"
        tabIndex={0}
        aria-busy={isLoading || undefined}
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
            {isLoading ? (
              Array.from({ length: SKELETON_ROWS }, (_, rIdx) => (
                <tr key={`skeleton-${rIdx}`} className="skeleton-row" aria-hidden="true">
                  <td className="sticky-col sticky-from"><span className="skeleton-bar skeleton-w-md" /></td>
                  <td className="col-sub"><span className="skeleton-bar skeleton-w-sm" /></td>
                  <td className="col-province"><span className="skeleton-bar skeleton-w-md" /></td>
                  <td className="col-city"><span className="skeleton-bar skeleton-w-sm" /></td>
                  <td className="sticky-col sticky-to"><span className="skeleton-bar skeleton-w-lg" /></td>
                  <td className="col-sub"><span className="skeleton-bar skeleton-w-sm" /></td>
                  <td className="sticky-col sticky-vehicle"><span className="skeleton-bar skeleton-w-sm" /></td>
                  <td className="sticky-col sticky-company"><span className="skeleton-bar skeleton-w-md" /></td>
                  <td className="cost-cell"><span className="skeleton-bar skeleton-w-num" /></td>
                  {percentages.map((p) => (
                    <td key={p} className="margin-cell"><span className="skeleton-bar skeleton-w-num" /></td>
                  ))}
                </tr>
              ))
            ) : !selectedFrom ? (
              <tr className="empty-row">
                <td colSpan={totalCols}>
                  <div className="empty-message-wrap">
                    <p className="empty-title">กรุณาเลือกหรือค้นหาจุดรับสินค้า (FROM)</p>
                    <p className="empty-subtitle">ระบบจะแสดงข้อมูลราคาต้นทุนและเปรียบเทียบทุกบริษัทขนส่งในเส้นทางนั้น</p>
                  </div>
                </td>
              </tr>
            ) : displayRows.length === 0 ? (
              <tr className="missing-row">
                <td colSpan={totalCols}>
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
              pagedRows.map((row, idx) => (
                <tr
                  key={row.offer.id ?? `${row.from}-${row.to}-${row.vehicleType}-${row.company}-${idx}`}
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
        {isLoading && <span className="sr-only" role="status">กำลังโหลดข้อมูลราคาต้นทุน...</span>}
      </div>

      {!isLoading && displayRows.length > PAGE_SIZE && (
        <nav className="table-pagination" aria-label="แบ่งหน้าตารางผลลัพธ์">
          <span className="pagination-info font-nums">
            แสดง {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, displayRows.length)} จาก {displayRows.length} รายการ
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="utility-button"
              disabled={safePage <= 1}
              aria-label="หน้าก่อนหน้า"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ก่อนหน้า
            </button>
            <span className="pagination-page font-nums" aria-current="page">
              หน้า {safePage} / {totalPages}
            </span>
            <button
              type="button"
              className="utility-button"
              disabled={safePage >= totalPages}
              aria-label="หน้าถัดไป"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              ถัดไป
            </button>
          </div>
        </nav>
      )}
    </>
  );
});

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PERCENTAGES } from './constants/index.js';
import {
  canonical,
  uniqueSorted,
  formatTableForClipboard,
} from './utils/formatters.js';
import { useCostData } from './hooks/useCostData.js';

import Header from './components/Header.jsx';
import LookupStrip from './components/LookupStrip.jsx';
import ResultToolbar from './components/ResultToolbar.jsx';
import PriceTable from './components/PriceTable.jsx';
import EditPriceModal from './components/EditPriceModal.jsx';
import AddDataModal from './components/AddDataModal.jsx';
import Toast from './components/Toast.jsx';

/**
 * App Component - คอมโพเนนต์หลักของระบบค้นหาราคาต้นทุนและตารางอัตรากำไรพาณิชย์
 */
export default function App() {
  // --- Search & Filter States ---
  const [selectedFrom, setSelectedFrom] = useState('');
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [provinceQuery, setProvinceQuery] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [activeDropdown, setActiveDropdown] = useState(null);

  // --- Modal & Notification States ---
  const [editingRow, setEditingRow] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const showToast = (msg) => {
    clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 3000);
  };

  // --- Data Layer (PostgreSQL / localStorage / Excel I/O) ---
  const {
    data,
    isLoading,
    updatePrice,
    revertPrice,
    addEntry,
    importExcelFile,
    exportExcel,
  } = useCostData(showToast);

  /**
   * ปิด Dropdown อัตโนมัติเมื่อคลิกนอกพื้นที่
   */
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.select-shell')) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    return () => document.removeEventListener('pointerdown', handleOutsideClick);
  }, []);

  // --- Computed Filter Lists ---
  const vehicleOrder = useMemo(
    () => new Map(data.vehicleTypes.map((type, idx) => [type, idx])),
    [data.vehicleTypes]
  );

  const fromOptions = useMemo(() => uniqueSorted(data.fromValues), [data.fromValues]);

  const allToOptions = useMemo(
    () => uniqueSorted(data.routes.map((r) => r.to)),
    [data.routes]
  );

  const allProvinceOptions = useMemo(
    () => uniqueSorted(data.routes.flatMap((r) => r.offers.map((o) => o.toProvince))),
    [data.routes]
  );

  const routesForFrom = useMemo(() => {
    if (!selectedFrom) return [];
    return data.routes.filter((r) => canonical(r.from) === canonical(selectedFrom));
  }, [data.routes, selectedFrom]);

  const toOptions = useMemo(() => {
    if (!selectedFrom) return [];
    const p = provinceQuery.trim().toLowerCase();
    const filtered = p
      ? routesForFrom.filter((r) =>
          r.offers.some((o) => (o.toProvince || '').toLowerCase().includes(p))
        )
      : routesForFrom;
    return uniqueSorted(filtered.map((r) => r.to));
  }, [selectedFrom, routesForFrom, provinceQuery]);

  const provinceOptions = useMemo(() => {
    if (!selectedFrom) return [];
    const t = toQuery.trim().toLowerCase();
    const filtered = t
      ? routesForFrom.filter((r) => r.to.toLowerCase().includes(t))
      : routesForFrom;
    return uniqueSorted(filtered.flatMap((r) => r.offers.map((o) => o.toProvince)));
  }, [selectedFrom, routesForFrom, toQuery]);

  const matchedRoutes = useMemo(() => {
    if (!selectedFrom) return [];
    const t = toQuery.trim().toLowerCase();
    const p = provinceQuery.trim().toLowerCase();

    return routesForFrom.filter((r) => {
      const matchTo = !t || r.to.toLowerCase().includes(t);
      const matchProvince =
        !p || r.offers.some((o) => (o.toProvince || '').toLowerCase().includes(p));
      return matchTo && matchProvince;
    });
  }, [selectedFrom, routesForFrom, toQuery, provinceQuery]);

  const availableVehicles = useMemo(() => {
    if (!matchedRoutes.length) return [];
    const set = new Set(matchedRoutes.map((r) => r.vehicleType));
    return Array.from(set).sort(
      (a, b) => (vehicleOrder.get(a) ?? 999) - (vehicleOrder.get(b) ?? 999)
    );
  }, [matchedRoutes, vehicleOrder]);

  const displayRows = useMemo(() => {
    if (!selectedFrom) return [];

    const targetRoutes = selectedVehicle
      ? matchedRoutes.filter((r) => canonical(r.vehicleType) === canonical(selectedVehicle))
      : matchedRoutes;

    const pQuery = provinceQuery.trim().toLowerCase();
    const rows = [];

    targetRoutes.forEach((route) => {
      route.offers.forEach((offer) => {
        if (pQuery && !(offer.toProvince || '').toLowerCase().includes(pQuery)) return;

        rows.push({
          route,
          offer,
          from: route.from,
          to: route.to,
          vehicleType: route.vehicleType,
          company: offer.company,
          cost: offer.cost,
          originalCost: offer.originalCost ?? offer.cost,
          isEdited: Boolean(offer.isEdited),
          receive: offer.receive,
          toProvince: offer.toProvince,
          toCity: offer.toCity,
          toLocation: offer.toLocation,
          send: offer.send,
          isMin: offer.cost === route.minCost,
          vehicleOrder: vehicleOrder.get(route.vehicleType) ?? 999,
        });
      });
    });

    return rows.sort((a, b) => {
      if (a.vehicleOrder !== b.vehicleOrder) return a.vehicleOrder - b.vehicleOrder;
      if (a.cost !== b.cost) return a.cost - b.cost;
      return a.company.localeCompare(b.company, 'th');
    });
  }, [selectedFrom, matchedRoutes, selectedVehicle, provinceQuery, vehicleOrder]);

  // --- UI Handlers ---
  const handleSelectFrom = (val) => {
    setSelectedFrom(val);
    setFromQuery(val);
    setToQuery('');
    setProvinceQuery('');
    setSelectedVehicle('');
    setActiveDropdown(null);
  };

  const handleEditPriceSave = async (row, newCost, passcode) => {
    const err = await updatePrice(row, newCost, passcode);
    if (!err) setEditingRow(null);
    return err;
  };

  const handleRevertPrice = async (row, passcode) => {
    const err = await revertPrice(row, passcode);
    if (!err) setEditingRow(null);
    return err;
  };

  const handleAddNewData = async (newEntry, passcode) => {
    const err = await addEntry(newEntry, passcode);
    if (!err) setIsAddModalOpen(false);
    return err;
  };

  const handleCopyClipboard = async () => {
    if (!displayRows.length) return;
    try {
      await navigator.clipboard.writeText(formatTableForClipboard(displayRows, PERCENTAGES));
      showToast(`คัดลอกตาราง ${displayRows.length} รายการแล้ว (สามารถวางใน Excel ได้ทันที)`);
    } catch {
      showToast('ไม่สามารถคัดลอกได้ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importExcelFile(file);
    e.target.value = '';
  };

  return (
    <div className="app-shell">
      <main className="app-main" aria-labelledby="page-title">
        <Header />

        <LookupStrip
          fromQuery={fromQuery}
          setFromQuery={setFromQuery}
          selectedFrom={selectedFrom}
          onSelectFrom={handleSelectFrom}
          toQuery={toQuery}
          setToQuery={setToQuery}
          provinceQuery={provinceQuery}
          setProvinceQuery={setProvinceQuery}
          selectedVehicle={selectedVehicle}
          setSelectedVehicle={setSelectedVehicle}
          activeDropdown={activeDropdown}
          setActiveDropdown={setActiveDropdown}
          fromOptions={fromOptions}
          toOptions={toOptions}
          provinceOptions={provinceOptions}
          availableVehicles={availableVehicles}
          onSearch={() => showToast(`ค้นหา ${selectedFrom} (${displayRows.length} รายการ)`)}
        />

        <section className="result-section" aria-labelledby="result-heading">
          <div className="result-heading-row">
            <div>
              <h2 id="result-heading">ผลการค้นหา</h2>
              <p id="result-summary">
                {isLoading
                  ? 'กำลังโหลดข้อมูลราคาต้นทุน...'
                  : selectedFrom
                  ? `พบ ${displayRows.length} รายการราคา · ต้นทาง: ${selectedFrom}${
                      toQuery ? ` · ปลายทาง: ${toQuery}` : ''
                    }${provinceQuery ? ` · จังหวัด: ${provinceQuery}` : ''}${
                      selectedVehicle ? ` · ประเภทรถ: ${selectedVehicle}` : ''
                    }`
                  : 'เลือกต้นทางเพื่อดูข้อมูลทุกปลายทาง'}
              </p>
            </div>

            <ResultToolbar
              hasData={displayRows.length > 0}
              onImportExcel={handleImportExcel}
              onExportExcel={() => exportExcel(PERCENTAGES)}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onCopyClipboard={handleCopyClipboard}
            />
          </div>

          <p className="scroll-hint">
            เลื่อนตารางในแนวนอนเพื่อดูรายละเอียดเส้นทางและเปอร์เซ็นต์ทั้งหมด
          </p>

          <PriceTable
            displayRows={displayRows}
            percentages={PERCENTAGES}
            selectedFrom={selectedFrom}
            toQuery={toQuery}
            provinceQuery={provinceQuery}
            selectedVehicle={selectedVehicle}
            isLoading={isLoading}
            onEditRow={setEditingRow}
          />
        </section>

        {editingRow && (
          <EditPriceModal
            row={editingRow}
            onClose={() => setEditingRow(null)}
            onSave={(newCost, passcode) => handleEditPriceSave(editingRow, newCost, passcode)}
            onRevert={(passcode) => handleRevertPrice(editingRow, passcode)}
          />
        )}

        {isAddModalOpen && (
          <AddDataModal
            fromOptions={fromOptions}
            toOptions={allToOptions}
            vehicleOptions={data.vehicleTypes}
            provinceOptions={allProvinceOptions}
            initialFrom={selectedFrom}
            initialTo={toQuery}
            initialProvince={provinceQuery}
            onClose={() => setIsAddModalOpen(false)}
            onSave={handleAddNewData}
          />
        )}
      </main>

      <Toast message={toastMessage} />
    </div>
  );
}

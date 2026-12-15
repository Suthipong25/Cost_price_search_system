import { useState, useEffect, useRef } from 'react';
import { formatMoney } from '../utils/formatters.js';
import {
  EMPTY_DATASET,
  loadFallbackData,
  savePriceOverride,
  saveLocalAddedRoute,
  saveImportedData,
  addOfferToDataset,
  createOffer,
  cloneDataset,
  updateOfferInDataset,
} from '../utils/storage.js';
import {
  fetchCosts,
  updateCost as updateCostApi,
  revertCost as revertCostApi,
  createCost as createCostApi,
} from '../services/api.js';

/**
 * Data Hook - แยกการสื่อสารกับ PostgreSQL / localStorage / Excel I/O ออกจาก UI Component
 */
export function useCostData(onNotify) {
  const [data, setData] = useState(EMPTY_DATASET);
  const [isLoading, setIsLoading] = useState(true);
  const [isUsingPostgres, setIsUsingPostgres] = useState(false);

  const notifyRef = useRef(onNotify);
  notifyRef.current = onNotify;

  useEffect(() => {
    const controller = new AbortController();

    async function initData() {
      try {
        const dbData = await fetchCosts({ signal: controller.signal });
        if (controller.signal.aborted) return;
        if (dbData?.routes?.length) {
          setData(dbData);
          setIsUsingPostgres(true);
          notifyRef.current?.(`🟢 เชื่อมต่อ PostgreSQL สำเร็จ (${dbData.routes.length} เส้นทาง)`);
          return;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }

      const fallback = await loadFallbackData();
      if (controller.signal.aborted) return;
      setData(fallback);
      setIsUsingPostgres(false);
    }

    initData().finally(() => {
      if (!controller.signal.aborted) setIsLoading(false);
    });

    return () => controller.abort();
  }, []);

  const updatePrice = async (row, newCost, passcode = '') => {
    const updatedCost = Math.round(newCost);
    const isEdited = row.offer.originalCost != null && updatedCost !== row.offer.originalCost;

    if (isUsingPostgres && typeof row.offer.id === 'number') {
      try {
        await updateCostApi(row.offer.id, updatedCost, passcode);
      } catch (err) {
        return err.message || 'เกิดข้อผิดพลาดในการบันทึกราคาลงฐานข้อมูล';
      }
    } else {
      savePriceOverride(row.offer.id, updatedCost, isEdited);
    }

    setData((prev) => updateOfferInDataset(prev, row.offer.id, { cost: updatedCost, isEdited }));
    notifyRef.current?.(`อัปเดตราคา ${row.company} เป็น ${formatMoney.format(updatedCost)} บาทแล้ว`);
    return null;
  };

  const revertPrice = async (row, passcode = '') => {
    const original = row.offer.originalCost ?? row.offer.cost;

    if (isUsingPostgres && typeof row.offer.id === 'number') {
      try {
        await revertCostApi(row.offer.id, passcode);
      } catch (err) {
        return err.message || 'เกิดข้อผิดพลาดในการคืนค่าราคาเดิม';
      }
    } else {
      savePriceOverride(row.offer.id, original, false);
    }

    setData((prev) => updateOfferInDataset(prev, row.offer.id, { cost: original, isEdited: false }));
    notifyRef.current?.(`คืนค่าราคาเดิม ${formatMoney.format(original)} บาท เรียบร้อยแล้ว`);
    return null;
  };

  const addEntry = async (newEntry, passcode = '') => {
    let offerId = null;

    if (isUsingPostgres) {
      try {
        const saved = await createCostApi(newEntry, passcode);
        offerId = saved?.item?.id ?? null;
      } catch (err) {
        return err.message || 'บันทึกข้อมูลลงฐานข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
      }
    }

    const createdOffer = createOffer(newEntry, offerId);
    if (!isUsingPostgres) {
      saveLocalAddedRoute(newEntry, createdOffer);
    }

    setData((prev) => {
      const next = cloneDataset(prev);
      addOfferToDataset(next, newEntry, createdOffer.id);
      return next;
    });
    notifyRef.current?.(`บันทึกข้อมูล ${newEntry.from} → ${newEntry.to} เรียบร้อยแล้ว`);
    return null;
  };

  const importExcelFile = async (file) => {
    try {
      const [buffer, { parseWorkbook }] = await Promise.all([
        file.arrayBuffer(),
        import('../utils/excel.js'),
      ]);
      const parsed = parseWorkbook(buffer, file.name);
      if (!parsed.routes.length) {
        notifyRef.current?.('ไม่พบข้อมูลเส้นทางในไฟล์ Excel นี้');
        return;
      }

      parsed.routes.forEach((route, rIndex) => {
        route.offers.forEach((offer, oIndex) => {
          offer.id = `orig-${rIndex}-${oIndex}`;
          offer.originalCost = offer.cost;
          offer.isEdited = false;
        });
      });

      saveImportedData(parsed);
      setData(parsed);
      notifyRef.current?.(`อัปเดตข้อมูลจาก ${file.name} สำเร็จ (${parsed.routes.length} เส้นทาง)`);
    } catch (err) {
      notifyRef.current?.(`เกิดข้อผิดพลาดในการอ่านไฟล์: ${err.message}`);
    }
  };

  const exportExcel = async (percentages) => {
    try {
      const { exportRoutesToExcel } = await import('../utils/excel.js');
      const filename = exportRoutesToExcel(data.routes, percentages);
      notifyRef.current?.(`ส่งออกไฟล์ ${filename} เรียบร้อยแล้ว`);
    } catch (err) {
      notifyRef.current?.(`ไม่สามารถส่งออกไฟล์ได้: ${err.message}`);
    }
  };

  return {
    data,
    isLoading,
    updatePrice,
    revertPrice,
    addEntry,
    importExcelFile,
    exportExcel,
  };
}

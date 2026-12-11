import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseWorkbook } from '../src/utils/excel.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function findExcelFile() {
  const searchDirs = [
    path.join(rootDir, 'data'),
    rootDir,
  ];

  for (const dir of searchDirs) {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      // เลือกไฟล์ล่าสุด (ชื่อไฟล์ขึ้นต้นด้วยวันที่ YYYY.MM.DD)
      const matched = files
        .filter((f) => f.endsWith('.xlsx') && !f.startsWith('~$') && f.includes('ราคาต้นทุนรถ'))
        .sort()
        .pop();
      if (matched) {
        return path.join(dir, matched);
      }
    }
  }
  return path.join(rootDir, 'data', '2026.10.03 ราคาต้นทุนรถ.xlsx');
}

function updateDataFromExcel(excelPath) {
  const fullPath = path.isAbsolute(excelPath) ? excelPath : path.resolve(rootDir, excelPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`❌ ไม่พบไฟล์ Excel: ${excelPath}`);
    process.exit(1);
  }

  console.log(`กำลังอ่านไฟล์ Excel: ${fullPath}...`);
  const buf = fs.readFileSync(fullPath);
  const resultData = parseWorkbook(buf, path.basename(fullPath));
  const routes = resultData.routes;
  const fromValues = resultData.fromValues;
  const vehicleTypesOrdered = resultData.vehicleTypes;

  const srcDataJsPath = path.resolve(rootDir, 'src', 'data.js');
  const srcOutputJs = `const VEHICLE_COST_DATA = ${JSON.stringify(resultData, null, 2)};\nexport default VEHICLE_COST_DATA;\nexport { VEHICLE_COST_DATA };\n`;
  fs.writeFileSync(srcDataJsPath, srcOutputJs, 'utf8');

  const legacyDataJsPath = path.resolve(rootDir, 'legacy', 'data.js');
  if (fs.existsSync(path.dirname(legacyDataJsPath))) {
    const legacyOutputJs = `window.VEHICLE_COST_DATA = ${JSON.stringify(resultData, null, 2)};\n`;
    fs.writeFileSync(legacyDataJsPath, legacyOutputJs, 'utf8');
  }

  console.log(`✅ อัปเดต src/data.js สำเร็จ!`);
  console.log(`- จำนวนเส้นทาง: ${routes.length} รายการ`);
  console.log(`- จำนวนต้นทาง (FROM): ${fromValues.length} แห่ง`);
  console.log(`- จำนวนประเภทรถ: ${vehicleTypesOrdered.length} ประเภท`);
}

const targetFile = process.argv[2] || findExcelFile();
updateDataFromExcel(targetFile);

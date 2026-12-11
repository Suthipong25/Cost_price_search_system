# 💻 คู่มือนักพัฒนาซอฟต์แวร์ (Developer Guide)
### ระบบค้นหาต้นทุนรถขนส่งและคำนวณราคาขาย · Perkin Logistics (Thailand) Co., Ltd.

เอกสารฉบับนี้จัดทำขึ้นสำหรับวิศวกรซอฟต์แวร์และนักพัฒนา (Software Engineers / Fullstack Developers) ที่จะเข้ามารับช่วงดูแล ปรับปรุง หรือพัฒนาฟีเจอร์เพิ่มเติมให้กับระบบ

---

## 📑 สารบัญ (Table of Contents)
1. [สถาปัตยกรรมระบบ (System Architecture)](#1-สถาปัตยกรรมระบบ-system-architecture)
2. [ข้อกำหนดระบบ (Prerequisites)](#2-ข้อกำหนดระบบ-prerequisites)
3. [ขั้นตอนการติดตั้งและเริ่มพัฒนา (Step-by-Step Setup)](#3-ขั้นตอนการติดตั้งและเริ่มพัฒนา-step-by-step-setup)
4. [การตั้งค่าฐานข้อมูล PostgreSQL ในวงแลน (LAN Setup)](#4-การตั้งค่าฐานข้อมูล-postgresql-ในวงแลน-lan-setup)
5. [การเปลี่ยนไปใช้ Cloud Database (Supabase / Neon / AWS)](#5-การเปลี่ยนไปใช้-cloud-database-supabase--neon--aws)
6. [โครงสร้างฐานข้อมูล (Database Schema & Migration)](#6-โครงสร้างฐานข้อมูล-database-schema--migration)
7. [รายการคำสั่ง NPM Scripts](#7-รายการคำสั่ง-npm-scripts)
8. [โครงสร้างซอร์สโค้ด (Directory Anatomy)](#8-โครงสร้างซอร์สโค้ด-directory-anatomy)
9. [การทำงานของ Business Logic & ความปลอดภัย](#9-การทำงานของ-business-logic--ความปลอดภัย)
10. [การแก้ไขปัญหาที่พบบ่อย (Troubleshooting Guide)](#10-การแก้ไขปัญหาที่พบบ่อย-troubleshooting-guide)

---

## 1. สถาปัตยกรรมระบบ (System Architecture)

ระบบถูกออกแบบในลักษณะ **Decoupled Client-Server with Hybrid Storage**:

```text
┌──────────────────────────────────────────────────────────────────┐
│                         React 18 + Vite                          │
│               - Single Page Application (Port 3000)              │
│               - Pure CSS (No bloated UI frameworks)              │
│               - Sticky 4-Column Ledger & Monospace Tabular Nums  │
└──────────────┬───────────────────────────────────┬───────────────┘
               │ HTTP REST Requests                │ LocalStorage
               ▼ (/api/costs)                      ▼ (Offline Fallback)
┌──────────────────────────────────────┐  ┌────────────────────────┐
│          Express.js Backend          │  │   Browser Storage      │
│             (Port 5000)              │  │  - Added Routes        │
│  - x-edit-passcode Auth Middleware   │  │  - Price Overrides     │
│  - Parameterized SQL (pg pool)       │  │  - Baseline data.js    │
└──────────────┬───────────────────────┘  └────────────────────────┘
               │ TCP Port 5432
               ▼
┌──────────────────────────────────────────────────────────────────┐
│                       PostgreSQL Database                        │
│          - On-Premise LAN Server (e.g. IP 192.168.1.148)         │
│          - หรือ Cloud PostgreSQL (Supabase / Neon / Railway)     │
│          - Table: vehicle_costs (Indexed for fast lookups)       │
└──────────────────────────────────────────────────────────────────┘
```

### จุดเด่นเชิงสถาปัตยกรรม:
1. **Graceful Degradation:** หาก Backend ปิด หรือเน็ตเวิร์กหลุด Frontend จะสลับไปใช้ LocalStorage อัตโนมัติ หน้าเว็บไม่มีวันค้างหรือ Crash
2. **High-Performance Bundling:** ใช้ Vite + Rollup แยก Chunks อิสระ (`vendor`, `xlsx`) ทำให้ขนาดไฟล์เริ่มต้นของหน้าเว็บเบาเพียง ~33 kB gzip
3. **Enterprise UI Standards:** ยึดหลัก Jakob Krehel Design Engineering และ Anti-Slop (ไม่มี Emoji ในดาต้าเบส, ฟอนต์สเกลคงที่, คอนทราสต์ผ่านเกณฑ์ WCAG 2.2 AA)

---

## 2. ข้อกำหนดระบบ (Prerequisites)

- **Node.js:** เวอร์ชัน `18.0.0` ขึ้นไป (แนะนำ Node 20 LTS)
- **NPM:** เวอร์ชัน `9.0.0` ขึ้นไป
- **PostgreSQL:** เวอร์ชัน `14.0` ขึ้นไป (ติดตั้งในเครื่องตนเอง หรือเครื่องอื่นในเครือข่าย)
- **Git**

---

## 3. ขั้นตอนการติดตั้งและเริ่มพัฒนา (Step-by-Step Setup)

### ขั้นตอนที่ 1: ติดตั้ง Dependencies
```bash
git clone <repository-url>
cd Cost_price_search_system
npm install
```

### ขั้นตอนที่ 2: สร้างและกำหนดค่า `.env`
คัดลอกไฟล์ตัวอย่าง `.env.example` ไปเป็น `.env`:
```bash
copy .env.example .env
```
เปิดไฟล์ `.env` แล้วกำหนดค่าตัวแปร:
```env
PORT=5000
DB_HOST=192.168.1.148       # ใส่ IP เครื่องที่มี PostgreSQL (หรือ localhost)
DB_PORT=5432
DB_USER=postgres            # Username ของ PostgreSQL
DB_PASSWORD=Perkin2Logistics # Password ของ PostgreSQL
DB_NAME=Test001             # ชื่อ Database
EDIT_PASSCODE=<ตั้งรหัสของคุณเอง>   # รหัสผ่านสำหรับอนุมัติการแก้ไขราคา
```

> **ข้อควรระวัง:** ไฟล์ `.env` มีความลับของระบบและรหัสผ่านฐานข้อมูล ห้าม Commit ขึ้น Git (ระบบได้เพิ่มใน `.gitignore` เรียบร้อยแล้ว)

### ขั้นตอนที่ 3: เริ่มต้นรันเซิร์ฟเวอร์พัฒนา (Development Mode)
เปิด Terminal แยก 2 หน้าต่าง หรือรันคำสั่ง:
```bash
# หน้าต่างที่ 1: รัน Backend API (Port 5000)
npm run server

# หน้าต่างที่ 2: รัน Frontend Vite Dev Server (Port 3000)
npm run dev
```
หรือรันสคริปต์คำสั่งเดียวผ่าน Windows:
```bash
start_all.bat
```

---

## 4. การตั้งค่าฐานข้อมูล PostgreSQL ในวงแลน (LAN Setup)

หากคุณติดตั้ง PostgreSQL ไว้ที่ **เครื่องคอมพิวเตอร์อีกเครื่องหนึ่งในวงแลน (Local Network)** ต้องเปิดอนุญาตให้เครื่องอื่นเชื่อมต่อเข้ามาได้ตาม 3 ขั้นตอนนี้:

### จุดที่ 1: เปิดการรับฟังการเชื่อมต่อภายนอก (`postgresql.conf`)
- ไฟล์อยู่ที่: `C:\Program Files\PostgreSQL\<เวอร์ชัน>\data\postgresql.conf`
- ค้นหาและแก้ไขบรรทัด `listen_addresses`:
  ```properties
  listen_addresses = '*'
  ```

### จุดที่ 2: อนุญาต Subnet ในวง LAN (`pg_hba.conf`)
- ไฟล์อยู่ในโฟลเดอร์ Data เดียวกัน
- เลื่อนลงมาล่างสุด และเพิ่มบรรทัดอนุญาตวง IP ของออฟฟิศ:
  ```properties
  host    all             all             192.168.1.0/24          scram-sha-256
  ```
  *(หมายเหตุ: หากใช้รหัสผ่านแบบเก่า ให้ระบุเป็น `md5` แทน `scram-sha-256`)*

### จุดที่ 3: เปิดพอร์ต 5432 ที่ Windows Defender Firewall
1. กดปุ่ม `Win + S` ค้นหา **Windows Defender Firewall with Advanced Security**
2. เลือก **Inbound Rules** ➔ คลิก **New Rule...** ด้านขวา
3. เลือก **Port** ➔ กด Next
4. เลือก **TCP** และระบุ Specific local ports: **`5432`**
5. เลือก **Allow the connection** ➔ กด Next จนถึงหน้าสุดท้าย
6. ตั้งชื่อ Rule เช่น `PostgreSQL Inbound (Port 5432)` ➔ กด Finish

### จุดที่ 4: รีสตาร์ตเซอร์วิส PostgreSQL
- กดปุ่ม `Win + R` พิมพ์ `services.msc`
- เลื่อนหาเซอร์วิส `postgresql-x64-...` คลิกขวาแล้วกด **Restart**

---

## 5. การเปลี่ยนไปใช้ Cloud Database (Supabase / Neon / AWS)

หากต้องการเปลี่ยนจาก On-premise LAN ไปใช้ **Cloud PostgreSQL** (เช่น Supabase, Neon.tech, AWS RDS) เพื่อให้ผู้ใช้งานทำงานจากนอกออฟฟิศได้:

1. สมัครบริการและสร้าง Project ใหม่บน [Supabase](https://supabase.com/) หรือ [Neon](https://neon.tech/)
2. คัดลอกค่า Connection Parameters จาก Dashboard มาใส่ในไฟล์ `.env` ในโปรเจกต์นี้:
   ```env
   DB_HOST=ep-example-pooler.ap-southeast-1.aws.neon.tech
   DB_PORT=5432
   DB_USER=neondb_owner
   DB_PASSWORD=your_neon_password
   DB_NAME=neondb
   EDIT_PASSCODE=<ตั้งรหัสของคุณเอง>
   ```
3. หากผู้ให้บริการต้องการ SSL ให้เปิดไฟล์ `server/db.js` และเปิดใช้งานค่า SSL:
   ```javascript
   export const pool = new Pool({
     host: process.env.DB_HOST,
     port: parseInt(process.env.DB_PORT || '5432', 10),
     user: process.env.DB_USER,
     password: process.env.DB_PASSWORD,
     database: process.env.DB_NAME,
     ssl: { rejectUnauthorized: false }, // สำหรับ Cloud Provider ที่ต้องการ SSL
   });
   ```
4. สั่ง Seed ข้อมูลขึ้น Cloud:
   ```bash
   npm run seed
   ```

---

## 6. โครงสร้างฐานข้อมูล (Database Schema & Migration)

ไฟล์โครงสร้าง DDL อยู่ที่ `server/schema.sql`:

```sql
CREATE TABLE IF NOT EXISTS vehicle_costs (
    id SERIAL PRIMARY KEY,
    from_location VARCHAR(150) NOT NULL,         -- จุดรับต้นทาง เช่น CHEV chonburi
    to_location VARCHAR(150) NOT NULL,           -- ปลายทาง เช่น Runner
    receive_location VARCHAR(255) DEFAULT '',    -- จุดรับสินค้า
    to_province VARCHAR(150) DEFAULT '',         -- จังหวัดปลายทาง
    to_city VARCHAR(150) DEFAULT '',             -- อำเภอปลายทาง
    to_detail_location VARCHAR(255) DEFAULT '',  -- รายละเอียดสถานที่ปลายทาง
    send_location VARCHAR(255) DEFAULT '',       -- จุดส่งสินค้า
    vehicle_type VARCHAR(100) NOT NULL,          -- ชนิดรถ เช่น 4 ล้อ, 6 ล้อ, 10 ล้อ
    company VARCHAR(200) NOT NULL,               -- ชื่อบริษัทขนส่ง (Vendor)
    cost NUMERIC(12, 2) NOT NULL,                -- ราคาต้นทุนสุทธิปัจจุบัน
    original_cost NUMERIC(12, 2) NOT NULL,       -- ราคาต้นทุนเดิม (สำหรับปุ่มคืนค่าเดิม)
    is_edited BOOLEAN DEFAULT FALSE,             -- สถานะการเคยแก้ไข (true/false)
    source_row INT,                              -- แถวอ้างอิงเดิมใน Excel
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ดัชนีประสิทธิภาพสำหรับการค้นหา (Index)
CREATE INDEX IF NOT EXISTS idx_costs_from ON vehicle_costs (from_location);
CREATE INDEX IF NOT EXISTS idx_costs_to ON vehicle_costs (to_location);
CREATE INDEX IF NOT EXISTS idx_costs_province ON vehicle_costs (to_province);
CREATE INDEX IF NOT EXISTS idx_costs_vehicle ON vehicle_costs (vehicle_type);
```

#### การ Seed ข้อมูล:
- สคริปต์ `server/seed.js` จะอ่านข้อมูลจาก `data/2026.10.03 ราคาต้นทุนรถ.xlsx` และแปลงเรตราคาลงในตาราง `vehicle_costs`
- สั่งรันด้วยคำสั่ง:
  ```bash
  npm run seed
  ```

---

## 7. รายการคำสั่ง NPM Scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "server": "node server/server.js",
    "seed": "node server/seed.js",
    "update:excel": "node scripts/update_from_excel.js"
  }
}
```

- **`npm run dev`**: รัน Vite Server โหมด Development พอร์ต 3000 พร้อม Hot Module Replacement (HMR)
- **`npm run server`**: รัน Express API Server พอร์ต 5000
- **`npm run build`**: บิลด์ React App แบบ Minify + Tree-shaking ลงโฟลเดอร์ `dist/`
- **`npm run preview`**: จำลองรันไฟล์โปรดักชันใน `dist/` ก่อน Deploy
- **`npm run seed`**: รัน DDL สร้างตารางและนำเข้าข้อมูลตั้งต้นจากไฟล์ Excel
- **`npm run update:excel`**: สคริปต์ช่วยอัปเดตข้อมูลจากไฟล์ Excel ต้นฉบับชุดใหม่

---

## 8. โครงสร้างซอร์สโค้ด (Directory Anatomy)

```text
Cost_price_search_system/
├── data/                              # ไฟล์สเปรดชีต Excel ต้นฉบับ
│   └── 2026.10.03 ราคาต้นทุนรถ.xlsx
├── server/                            # Backend API (Node.js + Express)
│   ├── db.js                          # Database Pool connection singleton
│   ├── schema.sql                     # DDL สร้างตารางและ Index
│   ├── seed.js                        # สคริปต์อ่าน Excel และ Insert เข้า PostgreSQL
│   └── server.js                      # Express REST Endpoints & Passcode Middleware
├── src/                               # Frontend Codebase (React 18)
│   ├── components/                    # UI Components
│   │   ├── Header.jsx                 # ส่วนหัวกระดาษ โลโก้ และ Breadcrumb
│   │   ├── LookupStrip.jsx            # แถบค้นหาหลัก Auto-complete 4 ช่อง
│   │   ├── ResultToolbar.jsx          # แถบปุ่มฟังก์ชัน (SharePoint, Excel, Copy, Add)
│   │   ├── PriceTable.jsx             # ตารางหลัก พร้อม Sticky Freeze Columns & Margin
│   │   ├── EditPriceModal.jsx         # หน้าต่างแก้ไขราคา พร้อมระบบตรวจสอบรหัสผ่าน
│   │   ├── AddDataModal.jsx           # หน้าต่างเพิ่มข้อมูลใหม่ (Grid 2 คอลัมน์)
│   │   └── Toast.jsx                  # กล่องแจ้งเตือนมุมขวาล่าง
│   ├── constants/                     # ค่าคงที่ (Margin Rates, Storage Keys, รหัสผ่าน)
│   │   └── index.js
│   ├── services/                      # API Client ฟังก์ชันยิง HTTP Fetch
│   │   └── api.js
│   ├── utils/                         # Logic Helpers (Pure Functions)
│   │   ├── excel.js                   # ประมวลผลและสร้างไฟล์สเปรดชีตผ่าน SheetJS
│   │   └── formatters.js              # จัดรูปแบบเงิน ตัวเลข และการคำนวณราคาต่ำสุด
│   ├── App.jsx                        # Root Controller State & Data Coordination
│   ├── main.jsx                       # จุด Mount React DOM
│   ├── data.js                        # ข้อมูลสำรองเริ่มต้นกรณี Offline
│   └── styles.css                     # ดีไซน์ระบบทั้งหมด (Corporate Linear Style)
├── start_all.bat                      # สคริปต์รันเซิร์ฟเวอร์ครบวงจรในคลิกเดียว
├── vite.config.js                     # การตั้งค่า Vite (Proxy, Build Chunks, Dev Server)
├── USER_MANUAL.md                     # คู่มือสำหรับผู้ใช้งานทั่วไป
└── DEVELOPER_GUIDE.md                 # คู่มือฉบับนี้
```

---

## 9. การทำงานของ Business Logic & ความปลอดภัย

### 9.1 สูตรคำนวณราคาขาย (Margin Matrix)
```javascript
// src/components/PriceTable.jsx
const prices = percentages.map((p) => Math.round(row.cost * (1 + p)));
```
- เปอร์เซ็นต์มาร์จิ้น: `[0.10, 0.12, 0.15, 0.17, 0.20, 0.23, 0.26, 0.29]` (`src/constants/index.js`)
- ใช้ `Math.round()` ปัดเศษเป็นจำนวนเต็มบาท ไม่มีเศษสตางค์ตามธรรมเนียมการเสนอราคาขนส่ง
- คอลัมน์ `STD_PERCENTAGE` (`+17%`) กำหนดให้มีคลาส `.margin-std` เพื่อเน้นเป็นเรตมาตรฐาน

### 9.2 การประเมินราคาต่ำสุด (`refreshRouteMin`)
```javascript
// src/utils/formatters.js
export const refreshRouteMin = (route) => {
  if (!route || !Array.isArray(route.offers) || !route.offers.length) return;
  let minOffer = route.offers[0];
  for (const o of route.offers) {
    if (o.cost < minOffer.cost) {
      minOffer = o;
    }
  }
  route.minCost = minOffer.cost;
  route.minCompany = minOffer.company;
};
```
- อัปเดต `minCost` ทันทีเมื่อมีการเพิ่มเส้นทางใหม่ หรือแก้ไขราคา
- ใน `App.jsx` จะกำหนดแฟล็ก `isMin: offer.cost === route.minCost` เพื่อแสดงป้ายไฟกะพริบ `ต่ำสุด`

### 9.3 ระบบความปลอดภัยตรวจสอบรหัสผ่าน 2 ชั้น (Two-Tier Security)
1. **Frontend Layer (`EditPriceModal.jsx`):**
   - ตรวจสอบความถูกต้องและทำ `.trim()` ตัดช่องว่างหน้า-หลัง
   - ป้องกันรหัสค้างในแคชด้วยการรีเซ็ต `passcode = ''` ทุกครั้งที่เปิด Modal
2. **Backend Middleware Layer (`server/server.js`):**
   ```javascript
   function verifyEditPasscode(req, res, next) {
     const passcode = req.headers['x-edit-passcode'];
     if (!passcode || String(passcode).trim() !== EDIT_PASSCODE.trim()) {
       return res.status(401).json({
         error: 'ไม่ได้รับอนุญาต: รหัสผ่านยืนยันสิทธิ์ไม่ถูกต้อง (Unauthorized)'
       });
     }
     next();
   }
   ```
   - ป้องกันการส่งคำขอ `PUT /api/costs/:id` หรือ `POST /api/costs/revert/:id` ข้ามชั้นโดยไม่มีรหัสผ่าน

### 9.4 การออกแบบ Modal Layout แบบป้องกันการล้น (Layout Containment)
```css
/* src/styles.css */
.data-dialog {
  display: flex;
  flex-direction: column;
  overflow: hidden; /* ป้องกันเนื้อหาหลุดทะลุขอบมน */
}
.dialog-heading { flex-shrink: 0; }
.dialog-body { flex: 1 1 auto; overflow-y: auto; } /* เลื่อน Scroll เฉพาะตรงกลาง */
.dialog-actions { flex-shrink: 0; } /* ตรึงปุ่มบันทึกไว้ในกล่องตลอดเวลา */
```

---

## 10. การแก้ไขปัญหาที่พบบ่อย (Troubleshooting Guide)

| อาการที่พบ | สาเหตุ | วิธีการแก้ไข |
| :--- | :--- | :--- |
| **`connect ETIMEDOUT` ไปยัง IP PostgreSQL** | Firewall บล็อกพอร์ต 5432 หรือยังไม่ได้แก้ `listen_addresses` | ทำตามขั้นตอนใน [หัวข้อที่ 4](#4-การตั้งค่าฐานข้อมูล-postgresql-ในวงแลน-lan-setup) |
| **`password authentication failed for user`** | รหัสผ่านใน `.env` ไม่ตรงกับ Database | ตรวจสอบค่า `DB_PASSWORD` ใน `.env` ให้ตรงกับรหัสที่ตั้งไว้ใน PostgreSQL |
| **หน้าเว็บขึ้น `Local Data Mode` ไม่ต่อ DB** | Backend Server (Port 5000) ไม่ได้รัน | รัน `npm run server` หรือใช้ `start_all.bat` |
| **Port 3000 ชนกับโปรเจกต์อื่น** | มีโปรแกรมอื่นใช้พอร์ต 3000 อยู่ | แก้ไขพอร์ตใน `vite.config.js` เช่น เปลี่ยนเป็น `port: 3001` |
| **อัปโหลด Excel แล้วข้อมูลไม่เข้า** | ชื่อชีตหรือโครงสร้างคอลัมน์ไม่ตรง | ตรวจสอบให้แน่ใจว่าชีตมีคำว่า `ราคาต้นทุนรถ` หรือ `(by lo)` และคอลัมน์ประเภทรถเริ่มที่คอลัมน์ 10 |

---

**จัดทำและดูแลโดย:** ฝ่ายพัฒนาระบบและเทคโนโลยีสารสนเทศ (IT & Logistics Operations)  
**บริษัท เพอร์คิน โลจิสติกส์ (ประเทศไทย) จำกัด**
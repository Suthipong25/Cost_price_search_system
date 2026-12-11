# 🚛 ระบบค้นหาต้นทุนรถขนส่งและคำนวณราคาขาย (Freight Cost & Pricing Matrix)
### Perkin Logistics (Thailand) Co., Ltd.

ระบบจัดการต้นทุนขนส่งสินค้า เปรียบเทียบราคาผู้รับเหมา และคำนวณราคาขายตามอัตรากำไร (Multi-Tier Margin Matrix) พัฒนาด้วย **React 18 (Vite)** เชื่อมโยงฐานข้อมูล **PostgreSQL** แบบ Real-time พร้อมโหมดสำรองข้อมูลออฟไลน์ (Offline Fallback) และระบบรักษาความปลอดภัยด้วยรหัสผ่าน

---

## 📚 เอกสารคู่มือระบบ (Documentation Hub)

โปรเจกต์นี้ได้แยกเอกสารคู่มือออกเป็น 2 ฉบับตามกลุ่มผู้ใช้งานอย่างชัดเจน:

| เอกสาร | สำหรับใคร | ลิงก์เข้าอ่าน |
| :--- | :--- | :---: |
| 📖 **คู่มือการใช้งานระบบ (User Manual)** | ฝ่ายปฏิบัติการ (Operations), ฝ่ายจัดซื้อ (Procurement), ฝ่ายขาย (Pricing) | [👉 เปิดอ่านคู่มือผู้ใช้](./docs/USER_MANUAL.md) |
| 💻 **คู่มือนักพัฒนาซอฟต์แวร์ (Developer Guide)** | Software Engineers, Fullstack Developers, IT Support | [👉 เปิดอ่านคู่มือนักพัฒนา](./docs/DEVELOPER_GUIDE.md) |

---

## ✨ ไฮไลต์และความสามารถหลักของระบบ (Key Features)

- 🔍 **ค้นหาและกรองเส้นทางอัจฉริยะ:** ค้นหาด้วย **ต้นทาง (FROM)**, **ปลายทาง (TO LOCATION)**, **จังหวัด (PROVINCE)** ทั้งไทยและอังกฤษ และกรองตาม **ประเภทรถ (VEHICLE)**
- 🏷️ **ไฮไลต์เรตราคาต่ำสุดอัตโนมัติ (Lowest Cost):** ค้นหาและติดป้ายไฟกะพริบสีเขียว `ต่ำสุด` ให้กับบริษัทขนส่งที่เสนอราคาดีที่สุดในแต่ละกลุ่มรถ พร้อมดึงขึ้นมาอยู่แถวบนสุดเสมอ
- 📊 **คำนวณราคาขายบวกกำไรแบบเรียลไทม์ (Margin Matrix):** คำนวณราคาขายครอบคลุม 8 ระดับ (**+10%, +12%, +15%, +17%, +20%, +23%, +26%, +29%**) โดยเน้นเรตมาตรฐาน **`+17% (STD)`**
- 🔒 **ระบบความปลอดภัยล็อกการแก้ไขราคาด้วยรหัสผ่าน:** มีระบบยืนยันสิทธิ์ด้วยรหัสผ่าน `<รหัสที่ได้รับจากผู้ดูแลระบบ>` ป้องกันการกดแก้ราคาโดยไม่ได้รับอนุญาตทั้งที่หน้าต่าง Modal และ Backend Express Middleware
- 📁 **การทำงานร่วมกับ Microsoft Excel & SharePoint:**
  - **คัดลอกตาราง (One-Click Copy):** กดปุ่มคัดลอกแล้วนำไปกด `Ctrl + V` วางใน Microsoft Excel ได้ทันทีโดยตารางไม่แตก
  - **ส่งออกไฟล์ Excel (.xlsx):** ดาวน์โหลดตารางราคาขายชุดล่าสุดออกมาเป็นไฟล์สเปรดชีต
  - **อัปเดตจาก Excel:** นำไฟล์ราคาชุดใหม่จากส่วนกลางมาอัปเดตเข้าระบบ
  - **ลิงก์ตรง SharePoint:** เชื่อมโยงไปยังไฟล์ Excel กลางบน Microsoft 365 SharePoint ของบริษัท
- 🛡️ **สถาปัตยกรรม Hybrid (Online + Offline Resilience):** บันทึกข้อมูลลงฐานข้อมูล PostgreSQL เป็นหลัก แต่หากเน็ตเวิร์กหลุดหรือไม่มีเซิร์ฟเวอร์ ระบบจะสลับไปใช้ LocalStorage อัตโนมัติ หน้าเว็บไม่มีวันค้าง

---

## 🛠️ สถาปัตยกรรมเทคโนโลยี (Tech Stack)

| ส่วนประกอบ | เทคโนโลยี | หน้าที่ |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite | UI Single Page Application สไตล์ Linear / Corporate Console |
| **Backend API** | Node.js, Express.js | REST API จัดการดึง แก้ไข คืนค่า และเพิ่มข้อมูลต้นทุน |
| **Database** | PostgreSQL | จัดเก็บข้อมูลในตาราง `vehicle_costs` รองรับทั้ง LAN Server และ Cloud |
| **Styling** | Pure CSS (CSS Variables) | ไม่มีเฟรมเวิร์ก CSS หนักๆ เบา คมชัด คอนทราสต์ผ่านมาตรฐาน WCAG AA |
| **Office Integration** | SheetJS (xlsx) | อ่าน เขียน และแปลงข้อมูลไฟล์สเปรดชีต Excel |

---

## ⚡ เริ่มต้นใช้งานด่วน (Quick Start for Developers)

### 1. ติดตั้ง Dependencies
```bash
npm install
```

### 2. ตั้งค่าไฟล์สภาพแวดล้อม (`.env`)
คัดลอก `.env.example` เป็น `.env` และระบุการเชื่อมต่อฐานข้อมูล PostgreSQL:
```env
PORT=5000
DB_HOST=192.168.1.148       # หรือ localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=Perkin2Logistics
DB_NAME=Test001
EDIT_PASSCODE=<ตั้งรหัสของคุณเอง>
```

### 3. นำเข้าข้อมูลเริ่มต้น (Seeding)
```bash
npm run seed
```

### 4. รันระบบ (เปิดพร้อมกันทั้ง Frontend + Backend)
ดับเบิลคลิกไฟล์ **`start_all.bat`** หรือรันผ่าน Terminal:
```bash
npm run server    # รัน Backend Port 5000
npm run dev       # รัน Frontend Port 3000
```
- เข้าใช้งานได้ที่: **[http://localhost:3000](http://localhost:3000)**

---

## 📂 โครงสร้างโปรเจกต์โดยย่อ

```text
Cost_price_search_system/
├── data/                              # ไฟล์ Excel ข้อมูลต้นทาง
├── docs/                              # เอกสารคู่มือระบบ
│   ├── USER_MANUAL.md                 # 📖 คู่มือการใช้งานสำหรับผู้ใช้ทั่วไป
│   └── DEVELOPER_GUIDE.md             # 💻 คู่มือนักพัฒนาซอฟต์แวร์
├── public/                            # โลโก้และ Static Assets
│   └── perkin-logo.png                # โลโก้บริษัท Perkin Logistics
├── scripts/                           # สคริปต์ช่วยงานบำรุงรักษา
│   ├── seed.bat                       # สคริปต์นำเข้าข้อมูลเข้า PostgreSQL
│   ├── start_dev.bat                  # สคริปต์รันเฉพาะ Frontend
│   ├── update_from_excel.bat          # สคริปต์อัปเดตข้อมูลจาก Excel
│   └── update_from_excel.js           # โค้ดแปลงสเปรดชีตเข้าสู่ระบบ
├── server/                            # Backend API (Express.js + PostgreSQL)
│   ├── db.js                          # Database Pool Singleton
│   ├── schema.sql                     # DDL สร้างตาราง vehicle_costs และ Index
│   ├── seed.js                        # สคริปต์อ่าน Excel และ Insert เข้า PostgreSQL
│   └── server.js                      # Express API Endpoints & Passcode Middleware
├── src/                               # Frontend Codebase (React 18 + Vite)
│   ├── components/                    # React Components (Header, Table, Modals)
│   ├── constants/                     # ค่าคงที่ระบบและรหัสผ่าน
│   ├── services/                      # API Client ฟังก์ชันยิง HTTP Fetch
│   ├── utils/                         # ฟังก์ชันคำนวณ, Formatter, จัดการ Excel
│   ├── App.jsx                        # Root Controller State
│   └── styles.css                     # ดีไซน์ระบบทั้งหมด (Corporate Linear Style)
├── legacy/                            # โค้ดเก่าเดิม (Vanilla JS) ที่แยกเก็บไว้เป็นประวัติ
├── start_all.bat                      # [Main] ดับเบิลคลิกเพื่อรันทั้งระบบในคลิกเดียว
├── index.html                         # Entry HTML สำหรับ Vite
├── vite.config.js                     # การตั้งค่า Vite (Proxy, Build Chunks, Dev Server)
├── package.json                       # รายการ Dependencies และคำสั่ง NPM Scripts
└── README.md                          # ศูนย์รวมข้อมูลและภาพรวมโปรเจกต์
```

---

**จัดทำและดูแลโดย:** ฝ่ายพัฒนาระบบและเทคโนโลยีสารสนเทศ (IT & Logistics Operations)  
**บริษัท เพอร์คิน โลจิสติกส์ (ประเทศไทย) จำกัด**

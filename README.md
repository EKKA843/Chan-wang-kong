# ชั้นวางของ — ระบบขายของมือสองส่วนตัว

เว็บสำหรับลงขายหนังสือ โมเดล และของสะสม ลูกค้าโอนผ่าน **QR พร้อมเพย์** แล้วแนบสลิป → ผู้ขายตรวจยอด → กรอกเลขพัสดุ → ลูกค้ากดติดตามพัสดุได้เอง

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React 19 + Vite + Tailwind CSS v4 + React Router |
| Backend | Node.js + Express 5 |
| Database | SQLite (ใช้ `node:sqlite` ที่มากับ Node — ไม่ต้องติดตั้งเพิ่ม) |
| Auth | Clerk |
| ชำระเงิน | QR พร้อมเพย์ (`promptpay-qr` + `qrcode`) + แนบสลิป |

> ต้องใช้ **Node.js 22.13 ขึ้นไป** (เครื่องนี้ใช้ v26 ✓)

---

## เริ่มใช้งาน

### 1. ตั้งค่า Clerk
1. สมัคร/เข้า https://dashboard.clerk.com → สร้าง Application (เปิด Email หรือ Google ตามต้องการ)
2. ไปที่ **API Keys** คัดลอก `Publishable key` และ `Secret key`

### 2. ใส่ค่าใน `.env`
**`server/.env`**
```env
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
PROMPTPAY_ID=0812345678          # เบอร์พร้อมเพย์ หรือเลขบัตร ปชช. 13 หลัก
PROMPTPAY_NAME=ชื่อบัญชีของคุณ
ADMIN_USER_IDS=                  # ใส่ทีหลัง (ข้อ 4)
```
**`client/.env`**
```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

### 3. ติดตั้งและรัน
```bash
npm run install:all
```
```bash
npm run seed
```
```bash
npm run dev
```
เปิด http://localhost:5173 (API อยู่ที่พอร์ต 4000 — Vite proxy ให้แล้ว)

### 4. ทำให้ตัวเองเป็นผู้ขาย
1. เข้าสู่ระบบบนเว็บ 1 ครั้ง
2. ใน Clerk Dashboard → **Users** → คลิกบัญชีของคุณ → คัดลอก User ID (`user_...`)
3. ใส่ใน `server/.env` → `ADMIN_USER_IDS=user_xxx` (หลายคนคั่นด้วย `,`) แล้วรีสตาร์ต server
4. เมนู **หลังร้าน** จะโผล่ที่ navbar

---

## Flow การซื้อขาย

```
ลูกค้า                              ผู้ขาย (หลังร้าน)
──────                              ────────────────
เลือกสินค้า → ตะกร้า
กรอกที่อยู่ → สร้างออเดอร์
   │  (ระบบจองสต็อกไว้ 60 นาที)
   ▼
[รอชำระเงิน]  สแกน QR พร้อมเพย์
              แนบสลิป ───────────────▶ [รอตรวจสอบสลิป]
                                       เช็คยอดเข้าในแอปธนาคาร
              ◀── สลิปไม่ผ่าน (แนบใหม่) ─┤
                                       ├─ ยืนยันยอด ─▶ [รอจัดส่ง]
                                                      แพ็กของ, กรอกขนส่ง + เลขพัสดุ
[กำลังจัดส่ง] ◀─────────────────────────────────────────┘
  กด "ติดตามพัสดุ" → เปิดเว็บขนส่ง
  กด "ได้รับสินค้าแล้ว" ─▶ [ได้รับแล้ว]
```

- **ไม่โอนภายในเวลา** (`PAYMENT_TIMEOUT_MINUTES`, ค่าเริ่ม 60) → ยกเลิกอัตโนมัติและคืนสต็อก
- ผู้ขายยกเลิกออเดอร์ได้ถึงขั้น "รอจัดส่ง" (ถ้าลูกค้าโอนแล้ว ต้องโอนคืนเอง — ระบบจะเตือน)
- **ค่าส่ง** คิดแบบส่งรวมกล่อง = ค่าส่งของสินค้าที่แพงที่สุดในออเดอร์

### แชทผู้ซื้อ ↔ ผู้ขาย
- ผู้ซื้อ 1 คน = 1 ห้องแชทกับร้าน เปิดได้จากปุ่ม **แชทกับผู้ขาย** มุมขวาล่าง หรือปุ่ม "ทักแชทถามผู้ขาย" ในหน้าสินค้า/ออเดอร์ (แนบการ์ดสินค้า/ออเดอร์ไปด้วย)
- ผู้ขายตอบจาก **หลังร้าน → แชท** เห็นรายชื่อลูกค้า ข้อความที่ยังไม่อ่าน และออเดอร์ล่าสุดของลูกค้าคนนั้น
- realtime ผ่าน Socket.IO (พอร์ตเดียวกับ API, path `/socket.io`) ยืนยันตัวตนด้วย Clerk token — ข้อความใหม่, "กำลังพิมพ์…", "อ่านแล้ว"
- ส่งรูปได้ รูปเก็บที่ `server/uploads/chat` และดูได้เฉพาะเจ้าของห้องกับผู้ขาย
- กันสแปม 20 ข้อความ/นาที/คน
- ถ้า deploy หลัง reverse proxy (nginx ฯลฯ) ต้องเปิด WebSocket upgrade ให้ path `/socket.io`

### QR พร้อมเพย์ทำงานยังไง
Server สร้าง payload มาตรฐาน **Thai QR Payment (EMVCo)** จากเบอร์พร้อมเพย์ + ยอดเงินของออเดอร์ แล้วแปลงเป็นรูป QR ลูกค้าสแกนด้วยแอปธนาคารไหนก็ได้ ยอดเงินจะขึ้นให้อัตโนมัติ ไม่ต้องมี merchant account และ **ไม่มีค่าธรรมเนียม** — เงินเข้าบัญชีคุณตรงๆ

ข้อจำกัดคือระบบไม่รู้เองว่าเงินเข้าแล้ว จึงต้องให้ลูกค้าแนบสลิป และผู้ขายกดยืนยันเอง (ดูหัวข้อ "ต่อยอด")

### ติดตามพัสดุ
ระบบสร้างลิงก์ไปหน้าติดตามของขนส่งจากเลขพัสดุ แก้/เพิ่มขนส่งได้ที่ `server/src/services/tracking.js`

---

## โครงสร้างโปรเจกต์

```
ecom/
├── package.json              # สคริปต์รวม: dev / seed / build / start
├── server/
│   ├── .env.example
│   ├── data/shop.db          # ไฟล์ SQLite (สร้างอัตโนมัติ)
│   ├── uploads/
│   │   ├── products/         # รูปสินค้า (public)
│   │   └── slips/            # สลิป (private — ดูได้เฉพาะเจ้าของออเดอร์/แอดมิน)
│   └── src/
│       ├── index.js          # Express app, static, error handler, ตัวยกเลิกออเดอร์หมดเวลา
│       ├── config.js         # อ่านค่า env ทั้งหมดที่นี่ที่เดียว
│       ├── db/               # schema.sql, การเชื่อมต่อ, seed
│       ├── middleware/       # auth (Clerk + admin), upload (multer)
│       ├── routes/           # public.js, orders.js (ลูกค้า), admin.js (ผู้ขาย)
│       ├── services/         # business logic: orders, products, promptpay, tracking
│       └── utils/
└── client/
    ├── .env.example
    └── src/
        ├── main.jsx          # ClerkProvider + Router + context
        ├── App.jsx           # routes ทั้งหมด
        ├── index.css         # ธีมสี/ฟอนต์ (Tailwind @theme)
        ├── context/          # Cart (localStorage), Shop (meta + สิทธิ์แอดมิน)
        ├── lib/              # api client, format, status, useCartLines
        ├── components/
        │   ├── ui/           # Button, Field, Alert, Spinner
        │   ├── layout/       # Navbar, Layout
        │   ├── order/        # PaymentPanel (QR + แนบสลิป), TrackingCard, Timeline ...
        │   └── admin/
        └── pages/
            ├── Home, ProductDetail, Cart, Checkout, Orders, OrderDetail
            └── admin/        # Dashboard, AdminOrders, AdminOrderDetail, AdminProducts, ProductForm
```

## API

| Method | Path | สิทธิ์ | ทำอะไร |
|---|---|---|---|
| GET | `/api/meta` | ทุกคน | ชื่อร้าน, หมวดหมู่, ขนส่ง |
| GET | `/api/products` `?category=&q=` | ทุกคน | รายการสินค้า |
| GET | `/api/products/:id` | ทุกคน | รายละเอียดสินค้า |
| POST | `/api/orders` | ล็อกอิน | สร้างออเดอร์ (จองสต็อก) |
| GET | `/api/orders` / `/:id` | เจ้าของ | ดูออเดอร์ + QR ถ้ายังไม่จ่าย |
| POST | `/api/orders/:id/slip` | เจ้าของ | แนบสลิป (multipart `slip`) |
| POST | `/api/orders/:id/cancel` | เจ้าของ | ยกเลิก (เฉพาะรอชำระ) |
| POST | `/api/orders/:id/received` | เจ้าของ | ยืนยันได้รับของ |
| GET | `/api/admin/stats` | แอดมิน | ตัวเลขภาพรวม |
| GET | `/api/admin/orders` `?status=` | แอดมิน | ออเดอร์ทั้งหมด |
| POST | `/api/admin/orders/:id/approve` · `reject` · `ship` · `delivered` · `cancel` | แอดมิน | เปลี่ยนสถานะ |
| GET/POST/PUT/DELETE | `/api/admin/products[/:id]` | แอดมิน | จัดการสินค้า + รูป |

## Deploy (production)

```bash
npm run build
```
```bash
npm start
```
ถ้ามีโฟลเดอร์ `client/dist` อยู่ Express จะเสิร์ฟไฟล์ React ให้เอง รันแค่โปรเซสเดียว ต้องใช้โฮสต์ที่มี **ดิสก์ถาวร** (VPS, Railway/Fly.io พร้อม volume) เพราะ SQLite และรูปเก็บเป็นไฟล์ — สำรอง `server/data/` และ `server/uploads/` เป็นระยะ อย่าลืมเปลี่ยน Clerk เป็น production keys

## ต่อยอด

- **ตรวจสลิปอัตโนมัติ** — ส่งรูปสลิปไป API เช่น SlipOK / EasySlip เพื่อเช็คยอด เลขอ้างอิง และกันสลิปซ้ำ แล้วเรียก `approvePayment()` ใน `services/orders.js` เลย
- **แจ้งเตือน** — ส่ง LINE / อีเมลหาผู้ขายตอนมีสลิปใหม่ และหาลูกค้าตอนได้เลขพัสดุ (จุดที่เพิ่มคือ `setStatus()`)
- **สถานะพัสดุในเว็บ** — ใช้ API ของขนส่ง/บริการรวม tracking เพื่อดึงสถานะมาแสดงเอง แทนการลิงก์ออก

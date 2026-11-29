-- ราคาทุกช่องเก็บเป็น "สตางค์" (integer) เพื่อเลี่ยงปัญหาทศนิยม
-- การเปลี่ยนโครงสร้างของฐานข้อมูลเดิมอยู่ใน migrate.js

-- หมวดหมู่ ผู้ขายเพิ่ม/แก้/ลบได้เองจากหลังร้าน
CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL UNIQUE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT    NOT NULL,
  description   TEXT    NOT NULL DEFAULT '',
  category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL, -- NULL = ไม่มีหมวด
  seller_id     TEXT,                                                 -- Clerk user id ของผู้ขาย
  condition     TEXT    NOT NULL DEFAULT 'good',    -- new | like_new | good | fair
  price         INTEGER NOT NULL,
  shipping_fee  INTEGER NOT NULL DEFAULT 0,
  stock         INTEGER NOT NULL DEFAULT 1,
  status        TEXT    NOT NULL DEFAULT 'active',  -- active | hidden
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS product_images (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  path        TEXT    NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id);

CREATE TABLE IF NOT EXISTS orders (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  code              TEXT    NOT NULL UNIQUE,
  user_id           TEXT    NOT NULL,
  customer_email    TEXT,
  -- pending_payment → verifying → paid → shipped → delivered  (หรือ cancelled)
  status            TEXT    NOT NULL DEFAULT 'pending_payment',
  subtotal          INTEGER NOT NULL,
  shipping_fee      INTEGER NOT NULL,
  total             INTEGER NOT NULL,
  ship_name         TEXT    NOT NULL,
  ship_phone        TEXT    NOT NULL,
  ship_address      TEXT    NOT NULL,
  ship_subdistrict  TEXT    NOT NULL,
  ship_district     TEXT    NOT NULL,
  ship_province     TEXT    NOT NULL,
  ship_postcode     TEXT    NOT NULL,
  note              TEXT    NOT NULL DEFAULT '',
  slip_path         TEXT,
  slip_uploaded_at  TEXT,
  paid_at           TEXT,
  carrier           TEXT,
  tracking_number   TEXT,
  shipped_at        TEXT,
  delivered_at      TEXT,
  cancelled_at      TEXT,
  cancel_reason     TEXT,
  expires_at        TEXT,
  created_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user   ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
  title       TEXT    NOT NULL,
  price       INTEGER NOT NULL,
  quantity    INTEGER NOT NULL,
  image       TEXT
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- ประวัติการเปลี่ยนสถานะ ใช้แสดง timeline ให้ลูกค้าดู
CREATE TABLE IF NOT EXISTS order_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status      TEXT    NOT NULL,
  message     TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id);

-- สมุดที่อยู่ของลูกค้า (ออเดอร์เก็บสำเนาที่อยู่ไว้เอง แก้ที่อยู่ทีหลังไม่กระทบออเดอร์เก่า)
CREATE TABLE IF NOT EXISTS addresses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      TEXT    NOT NULL,
  label        TEXT    NOT NULL DEFAULT '',
  name         TEXT    NOT NULL,
  phone        TEXT    NOT NULL,
  address      TEXT    NOT NULL,
  subdistrict  TEXT    NOT NULL,
  district     TEXT    NOT NULL,
  province     TEXT    NOT NULL,
  postcode     TEXT    NOT NULL,
  is_default   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);

-- แชทผู้ซื้อ ↔ ผู้ขาย: ผู้ซื้อ 1 คน = 1 ห้องแชท (เหมือนแชทร้านค้า)
CREATE TABLE IF NOT EXISTS conversations (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id            TEXT    NOT NULL UNIQUE,
  customer_name      TEXT    NOT NULL DEFAULT '',
  customer_email     TEXT,
  customer_image     TEXT,
  last_message       TEXT    NOT NULL DEFAULT '',
  last_message_at    TEXT,
  buyer_unread       INTEGER NOT NULL DEFAULT 0,  -- ข้อความจากผู้ขายที่ผู้ซื้อยังไม่ได้อ่าน
  seller_unread      INTEGER NOT NULL DEFAULT 0,  -- ข้อความจากผู้ซื้อที่ผู้ขายยังไม่ได้อ่าน
  buyer_read_at      TEXT,
  seller_read_at     TEXT,
  buyer_cleared_at   TEXT,                        -- ผู้ซื้อลบประวัติแชท: ซ่อนข้อความก่อนเวลานี้ (เฉพาะฝั่งผู้ซื้อ)
  seller_cleared_at  TEXT,                        -- เหมือนกันสำหรับฝั่งผู้ขาย
  created_at         TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_conversations_last ON conversations(last_message_at);

CREATE TABLE IF NOT EXISTS messages (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id  INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender           TEXT    NOT NULL,              -- buyer | seller
  sender_id        TEXT    NOT NULL,
  body             TEXT    NOT NULL DEFAULT '',
  image_path       TEXT,                          -- uploads/chat (ไม่เปิด public)
  ref_type         TEXT,                          -- product | order
  ref_id           INTEGER,
  ref_json         TEXT,                          -- สำเนาข้อมูลสินค้า/ออเดอร์ตอนส่ง
  deleted_at       TEXT,                          -- ผู้ส่งยกเลิกส่ง (ลบเนื้อหาแล้ว เหลือแค่แถว)
  created_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, id);

-- โปรไฟล์ผู้ขาย (แสดงในหน้าสินค้า) — 1 ผู้ใช้ Clerk = 1 โปรไฟล์
CREATE TABLE IF NOT EXISTS seller_profiles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       TEXT    NOT NULL UNIQUE,
  display_name  TEXT    NOT NULL,
  bio           TEXT    NOT NULL DEFAULT '',
  avatar_path   TEXT,                       -- รูปที่อัปโหลดเอง (uploads/avatars)
  avatar_url    TEXT,                       -- รูปจากบัญชี Clerk (ใช้เมื่อไม่ได้อัปโหลด)
  contact_url   TEXT    NOT NULL DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- การแจ้งเตือนในเว็บ (ไอคอนกระดิ่ง)
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT    NOT NULL,
  type        TEXT    NOT NULL,
  title       TEXT    NOT NULL,
  body        TEXT    NOT NULL DEFAULT '',
  url         TEXT,
  read_at     TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id);

-- อุปกรณ์ที่เปิดรับ push notification (แจ้งเตือนแม้ปิดแท็บ)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT    NOT NULL,
  endpoint    TEXT    NOT NULL UNIQUE,
  p256dh      TEXT    NOT NULL,
  auth        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);

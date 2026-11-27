import { Router } from 'express';
import { getAuth } from '@clerk/express';
import { config } from '../config.js';
import { isAdmin } from '../middleware/auth.js';
import { CONDITIONS, getProduct, listCategories, listProducts } from '../services/products.js';
import { getSellerPublic, sellerUserId } from '../services/sellers.js';
import { CARRIERS } from '../services/tracking.js';
import { notFound } from '../utils/http.js';

const router = Router();

router.get('/meta', (_req, res) => {
  res.json({
    shopName: config.shopName,
    contactUrl: config.contactUrl,
    conditions: CONDITIONS,
    carriers: CARRIERS.map(({ id, name }) => ({ id, name })),
    paymentTimeoutMinutes: config.paymentTimeoutMinutes,
  });
});

// แยกจาก /meta เพราะผู้ขายแก้หมวดได้ตลอด
router.get('/categories', (_req, res) => {
  res.json(listCategories());
});

router.get('/me', (req, res) => {
  const { userId } = getAuth(req);
  res.json({ userId: userId ?? null, isAdmin: isAdmin(userId) });
});

router.get('/products', (req, res) => {
  const category = Number(req.query.category) || undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : undefined;
  const seller = Number(req.query.seller) || undefined;
  if (seller && !sellerUserId(seller)) return res.json([]);
  res.json(listProducts({ category, q, sellerUserId: seller && sellerUserId(seller) }));
});

router.get('/products/:id', (req, res) => {
  const product = getProduct(Number(req.params.id));
  if (!product) throw notFound('ไม่พบสินค้า');
  res.json(product);
});

router.get('/sellers/:id', (req, res) => {
  const seller = getSellerPublic(Number(req.params.id));
  if (!seller) throw notFound('ไม่พบผู้ขาย');
  res.json(seller);
});

export default router;

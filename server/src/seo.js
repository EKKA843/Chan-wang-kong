import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { config } from './config.js';
import { db } from './db/index.js';
import { CONDITIONS, getProduct } from './services/products.js';
import { getSellerPublic } from './services/sellers.js';

/**
 * SEO: robots.txt, sitemap.xml และใส่ชื่อ/คำอธิบาย/รูปของแต่ละหน้าลงใน HTML ตั้งแต่ฝั่งเซิร์ฟเวอร์
 * (React สร้างเนื้อหาหลังโหลด — Google, Facebook, LINE จะเห็นข้อมูลสินค้าทันทีโดยไม่ต้องรัน JavaScript)
 */

const SITE = config.appUrl;
const DEFAULT_DESC = `${config.shopName} ร้านขายหนังสือ โมเดล ฟิกเกอร์ และของสะสม ทั้งมือหนึ่งและมือสอง ชำระผ่านพร้อมเพย์ ส่งพร้อมเลขพัสดุทุกออเดอร์`;

// หน้าที่ไม่ควรขึ้นใน Google (ข้อมูลส่วนตัว / ต้องล็อกอิน)
const PRIVATE = /^\/(admin|cart|checkout|orders|addresses)(\/|$)/;

const abs = (url) => (!url ? null : /^https?:\/\//.test(url) ? url : `${SITE}${url}`);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clip = (s, n = 160) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const baht = (satang) => (satang / 100).toFixed(2);

export const seoRouter = Router();

seoRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /cart',
      'Disallow: /checkout',
      'Disallow: /orders',
      'Disallow: /addresses',
      'Disallow: /api/',
      '',
      `Sitemap: ${SITE}/sitemap.xml`,
      '',
    ].join('\n'),
  );
});

seoRouter.get('/sitemap.xml', (_req, res) => {
  const products = db.prepare("SELECT id, updated_at FROM products WHERE status = 'active' ORDER BY id DESC").all();
  const sellers = db
    .prepare(
      `SELECT sp.id, sp.updated_at FROM seller_profiles sp
       WHERE EXISTS (SELECT 1 FROM products p WHERE p.seller_id = sp.user_id AND p.status = 'active')`,
    )
    .all();
  const url = (loc, lastmod) =>
    `  <url><loc>${esc(SITE + loc)}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}</url>`;
  const body = [
    url('/', products[0]?.updated_at),
    ...products.map((p) => url(`/products/${p.id}`, p.updated_at)),
    ...sellers.map((s) => url(`/sellers/${s.id}`, s.updated_at)),
    url('/privacy'),
  ];
  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=3600')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body.join('\n')}\n</urlset>\n`);
});

/** ข้อมูล SEO ของแต่ละหน้า → { status, title, description, image, type, noindex, jsonLd } */
function pageMeta(pathname) {
  const shop = config.shopName;
  const base = { status: 200, title: `${shop} — หนังสือ โมเดล และของสะสม`, description: DEFAULT_DESC, type: 'website' };

  if (pathname === '/') {
    return {
      ...base,
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: shop, alternateName: 'chanwangkong', url: SITE },
    };
  }
  if (pathname === '/privacy') return { ...base, title: `นโยบายความเป็นส่วนตัว — ${shop}` };
  if (PRIVATE.test(pathname)) return { ...base, title: shop, noindex: true };

  let m = pathname.match(/^\/products\/(\d+)$/);
  if (m) {
    const p = getProduct(Number(m[1]));
    if (!p) return { ...base, status: 404, title: `ไม่พบสินค้า — ${shop}`, noindex: true };
    const condition = CONDITIONS.find((c) => c.id === p.condition)?.name;
    const images = p.images.map((i) => abs(i.url));
    const description = clip(
      [`${p.title} ราคา ฿${(p.price / 100).toLocaleString('th-TH')}`, condition, p.description].filter(Boolean).join(' · '),
    );
    return {
      status: 200,
      title: `${p.title} — ${shop}`,
      description,
      image: images[0],
      type: 'product',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.title,
        description: clip(p.description || p.title, 5000),
        image: images,
        ...(p.categoryName && { category: p.categoryName }),
        offers: {
          '@type': 'Offer',
          url: `${SITE}/products/${p.id}`,
          priceCurrency: 'THB',
          price: baht(p.price),
          availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: p.condition === 'new' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition',
          seller: { '@type': 'Organization', name: shop },
        },
      },
    };
  }

  m = pathname.match(/^\/sellers\/(\d+)$/);
  if (m) {
    const s = getSellerPublic(Number(m[1]));
    if (!s) return { ...base, status: 404, title: `ไม่พบผู้ขาย — ${shop}`, noindex: true };
    return {
      ...base,
      title: `${s.displayName} — ${shop}`,
      description: clip(s.bio || `สินค้าจาก ${s.displayName} ที่ ${shop}`),
      image: abs(s.avatar),
      type: 'profile',
    };
  }

  // ไม่ตรงกับหน้าไหนเลย → 404 จริง (Google จะได้ไม่เก็บหน้าแปลกๆ)
  return { ...base, status: 404, title: `ไม่พบหน้านี้ — ${shop}`, noindex: true };
}

function headTags(pathname, meta) {
  const canonical = `${SITE}${pathname === '/' ? '/' : pathname}`;
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    meta.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:site_name" content="${esc(config.shopName)}" />`,
    `<meta property="og:type" content="${meta.type}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    '<meta property="og:locale" content="th_TH" />',
    `<meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}" />`,
  ];
  if (meta.image) tags.push(`<meta property="og:image" content="${esc(meta.image)}" />`);
  if (meta.jsonLd) {
    // กัน </script> ในชื่อสินค้าปิดแท็กก่อนเวลา
    const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }
  return tags.join('\n    ');
}

let template = null;
const indexHtml = () => (template ??= fs.readFileSync(path.join(config.paths.clientDist, 'index.html'), 'utf8'));

/** ใช้แทน sendFile(index.html) — ส่ง HTML ที่มีข้อมูล SEO ของหน้านั้นๆ */
export function renderApp(req, res) {
  const meta = pageMeta(req.path);
  const html = indexHtml()
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/<title>.*?<\/title>/s, headTags(req.path, meta));
  res.status(meta.status).set('Cache-Control', 'no-cache').type('html').send(html);
}

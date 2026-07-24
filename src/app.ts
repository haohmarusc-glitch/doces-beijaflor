import express, { type Express } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import multer from "multer";
import QRCode from "qrcode";
import { LeadStore, normalizeWhatsapp } from "./leads.js";
import { ProductStore } from "./products.js";
import { OrderStore, type OrderItem } from "./orders.js";
import { buildPixPayload } from "./pix.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface AppConfig {
  leadsFile: string;
  productsFile: string;
  ordersFile: string;
  adminToken: string | undefined;
  whatsappNumber: string; // dígitos com DDI, ex: 5511987654321
  instagramUrl: string;
  couponCode: string;
  couponDiscount: string; // texto exibido, ex: "10%"
  pixKey: string; // chave Pix da loja; vazio = checkout finaliza só via WhatsApp
  pixMerchantName: string;
  pixMerchantCity: string;
  storeTagline: string; // slogan exibido no hero das páginas
  storeName: string; // nome da loja exibido no h1 das páginas
}

export function configFromEnv(): AppConfig {
  const dataDir = path.join(__dirname, "..", "data");
  return {
    leadsFile: process.env.LEADS_FILE ?? path.join(dataDir, "leads.json"),
    productsFile: process.env.PRODUCTS_FILE ?? path.join(dataDir, "products.json"),
    ordersFile: process.env.ORDERS_FILE ?? path.join(dataDir, "orders.json"),
    adminToken: process.env.ADMIN_TOKEN,
    whatsappNumber: process.env.WHATSAPP_NUMBER ?? "",
    instagramUrl: process.env.INSTAGRAM_URL ?? "https://www.instagram.com/docesbeijaflor/",
    couponCode: process.env.COUPON_CODE ?? "BEIJAFLOR10",
    couponDiscount: process.env.COUPON_DISCOUNT ?? "10%",
    pixKey: process.env.PIX_KEY ?? "",
    pixMerchantName: process.env.PIX_MERCHANT_NAME ?? "Doces Beija-Flor",
    pixMerchantCity: process.env.PIX_MERCHANT_CITY ?? "SAO PAULO",
    storeTagline: process.env.STORE_TAGLINE ?? "Doces artesanais feitos com carinho",
    storeName: process.env.STORE_NAME ?? "Doces Beija-Flor",
  };
}

// "10%" -> 10. Qualquer coisa não-numérica vira 0 (cupom sem efeito).
function couponPercent(discount: string): number {
  const n = parseFloat(discount.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 && n < 100 ? n : 0;
}

export function createApp(config: AppConfig): Express {
  const app = express();
  const store = new LeadStore(config.leadsFile);
  const products = new ProductStore(config.productsFile);
  const orders = new OrderStore(config.ordersFile);

  const uploadsDir = path.join(__dirname, "..", "public", "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, uploadsDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
        cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
      },
    }),
    limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith("image/")) cb(null, true);
      else cb(new Error("Apenas imagens são aceitas."));
    },
  });

  app.use(express.json());
  app.use(express.static(path.join(__dirname, "..", "public")));

  // Config pública consumida pela landing (número do WhatsApp, cupom etc.) --
  // fica em env var em vez de hardcoded no HTML pra trocar sem redeploy.
  app.get("/api/config", (_req, res) => {
    res.json({
      whatsappNumber: config.whatsappNumber,
      instagramUrl: config.instagramUrl,
      couponCode: config.couponCode,
      couponDiscount: config.couponDiscount,
      pixEnabled: config.pixKey.trim().length > 0,
      storeTagline: config.storeTagline,
      storeName: config.storeName,
    });
  });

  app.post("/api/leads", (req, res) => {
    const { name, whatsapp, source } = req.body ?? {};
    if (typeof name !== "string" || name.trim().length < 2) {
      res.status(400).json({ error: "Informe seu nome." });
      return;
    }
    if (typeof whatsapp !== "string") {
      res.status(400).json({ error: "Informe seu WhatsApp." });
      return;
    }
    const normalized = normalizeWhatsapp(whatsapp);
    if (!normalized) {
      res.status(400).json({ error: "WhatsApp inválido — use DDD + número, ex: (11) 98765-4321." });
      return;
    }
    const src = typeof source === "string" && source.trim() ? source.trim().slice(0, 40) : "site";
    const { lead, created } = store.upsert(name.trim().slice(0, 80), normalized, src);
    res.status(created ? 201 : 200).json({
      couponCode: config.couponCode,
      couponDiscount: config.couponDiscount,
      alreadyRegistered: !created,
      leadId: lead.id,
    });
  });

  // Lista de leads -- protegida por token (header X-Admin-Token). Sem
  // ADMIN_TOKEN configurado a rota fica desligada por completo, nunca aberta.
  app.get("/api/leads", (req, res) => {
    if (!config.adminToken) {
      res.status(503).json({ error: "ADMIN_TOKEN não configurado no servidor." });
      return;
    }
    if (req.get("x-admin-token") !== config.adminToken) {
      res.status(401).json({ error: "Token inválido." });
      return;
    }
    res.json(store.list());
  });

  // ── Loja: catálogo + pedidos + Pix ──────────────────────────────────────────

  function requireAdmin(req: express.Request, res: express.Response): boolean {
    if (!config.adminToken) {
      res.status(503).json({ error: "ADMIN_TOKEN não configurado no servidor." });
      return false;
    }
    if (req.get("x-admin-token") !== config.adminToken) {
      res.status(401).json({ error: "Token inválido." });
      return false;
    }
    return true;
  }

  app.get("/api/products", (_req, res) => {
    res.json(products.list().filter((p) => p.available));
  });

  // Lista todos os produtos (inclusive indisponíveis) para o painel admin
  app.get("/api/admin/products", (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.json(products.list());
  });

  // Upload de foto de produto
  app.post("/api/admin/products/:id/image", (req, res) => {
    if (!requireAdmin(req, res)) return;
    upload.single("image")(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message ?? "Erro no upload." });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: "Nenhuma imagem enviada." });
        return;
      }
      const productId = req.params.id;
      const imageUrl = `/uploads/${req.file.filename}`;
      const updated = products.updateImageUrl(productId, imageUrl);
      if (!updated) {
        // remove o arquivo orphan
        fs.unlink(req.file.path, () => {});
        res.status(404).json({ error: "Produto não encontrado." });
        return;
      }
      res.json({ imageUrl });
    });
  });

  app.post("/api/orders", (req, res) => {
    const { customer, items, delivery, note, coupon } = req.body ?? {};

    if (typeof customer?.name !== "string" || customer.name.trim().length < 2) {
      res.status(400).json({ error: "Informe seu nome." });
      return;
    }
    const whatsapp = typeof customer?.whatsapp === "string" ? normalizeWhatsapp(customer.whatsapp) : null;
    if (!whatsapp) {
      res.status(400).json({ error: "WhatsApp inválido — use DDD + número, ex: (11) 98765-4321." });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: "Carrinho vazio." });
      return;
    }
    const method = delivery?.method === "entrega" ? "entrega" : "retirada";
    const address = typeof delivery?.address === "string" ? delivery.address.trim().slice(0, 200) : "";
    if (method === "entrega" && address.length < 8) {
      res.status(400).json({ error: "Informe o endereço de entrega." });
      return;
    }

    // Preços SEMPRE recalculados do catálogo no servidor -- o cliente manda só
    // productId + quantidade, nunca valores.
    const orderItems: OrderItem[] = [];
    for (const item of items) {
      const product = products.byId(String(item?.productId ?? ""));
      const qty = Number(item?.qty);
      if (!product || !product.available) {
        res.status(400).json({ error: `Produto indisponível: ${item?.productId}` });
        return;
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
        res.status(400).json({ error: `Quantidade inválida para ${product.name}.` });
        return;
      }
      orderItems.push({ productId: product.id, name: product.name, qty, unitPriceCents: product.priceCents });
    }

    const subtotalCents = orderItems.reduce((s, i) => s + i.qty * i.unitPriceCents, 0);
    const couponUsed =
      typeof coupon === "string" && coupon.trim().toUpperCase() === config.couponCode.toUpperCase()
        ? config.couponCode
        : null;
    const discountCents = couponUsed
      ? Math.round((subtotalCents * couponPercent(config.couponDiscount)) / 100)
      : 0;
    const totalCents = subtotalCents - discountCents;

    const order = orders.create({
      customer: { name: customer.name.trim().slice(0, 80), whatsapp },
      items: orderItems,
      delivery: { method, address },
      note: typeof note === "string" ? note.trim().slice(0, 300) : "",
      coupon: couponUsed,
      subtotalCents,
      discountCents,
      totalCents,
    });

    const pixCopiaECola = config.pixKey.trim()
      ? buildPixPayload({
          key: config.pixKey,
          merchantName: config.pixMerchantName,
          city: config.pixMerchantCity,
          amountCents: totalCents,
          txid: `BF${order.id}${order.token.slice(0, 8)}`,
        })
      : null;

    res.status(201).json({
      orderId: order.id,
      token: order.token,
      subtotalCents,
      discountCents,
      totalCents,
      coupon: couponUsed,
      pixCopiaECola,
    });
  });

  // QR Code do Pix do pedido (PNG). Exige o token do pedido -- ids são
  // sequenciais e sem isso qualquer um enumeraria QRs/valores alheios.
  app.get("/api/orders/:id/pix.png", async (req, res) => {
    const order = orders.byId(parseInt(req.params.id, 10));
    if (!order || req.query.t !== order.token) {
      res.status(404).json({ error: "Pedido não encontrado." });
      return;
    }
    if (!config.pixKey.trim()) {
      res.status(503).json({ error: "Pix não configurado." });
      return;
    }
    const payload = buildPixPayload({
      key: config.pixKey,
      merchantName: config.pixMerchantName,
      city: config.pixMerchantCity,
      amountCents: order.totalCents,
      txid: `BF${order.id}${order.token.slice(0, 8)}`,
    });
    const png = await QRCode.toBuffer(payload, { width: 320, margin: 2 });
    res.type("png").send(png);
  });

  app.get("/api/orders", (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.json(orders.list());
  });

  // Pix estático não tem webhook -- a confirmação é manual: a loja confere o
  // extrato e marca o pedido como pago no painel.
  app.post("/api/orders/:id/status", (req, res) => {
    if (!requireAdmin(req, res)) return;
    const status = req.body?.status;
    if (!["aguardando_pagamento", "pago", "entregue", "cancelado"].includes(status)) {
      res.status(400).json({ error: "Status inválido." });
      return;
    }
    const order = orders.setStatus(parseInt(req.params.id, 10), status);
    if (!order) {
      res.status(404).json({ error: "Pedido não encontrado." });
      return;
    }
    res.json(order);
  });

  return app;
}

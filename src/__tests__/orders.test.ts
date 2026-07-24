import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { createApp, type AppConfig } from "../app.js";

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "beijaflor-orders-"));
  return {
    leadsFile: path.join(dir, "leads.json"),
    productsFile: path.join(dir, "products.json"),
    ordersFile: path.join(dir, "orders.json"),
    adminToken: "segredo",
    whatsappNumber: "5511987654321",
    instagramUrl: "https://www.instagram.com/docesbeijaflor/",
    couponCode: "BEIJAFLOR10",
    couponDiscount: "10%",
    pixKey: "doces@beijaflor.com",
    pixMerchantName: "Doces Beija-Flor",
    pixMerchantCity: "SAO PAULO",
    storeTagline: "Doces artesanais feitos com carinho",
    storeName: "Doces Beija-Flor",
    ...overrides,
  };
}

const validOrder = {
  customer: { name: "Maria", whatsapp: "(11) 98765-4321" },
  items: [{ productId: "fatia-bolo", qty: 2 }],
  delivery: { method: "retirada" },
};

describe("GET /api/products", () => {
  it("lista o cardápio (só itens disponíveis)", async () => {
    const config = makeConfig();
    const app = createApp(config);
    const resp = await request(app).get("/api/products");
    expect(resp.status).toBe(200);
    expect(resp.body.length).toBeGreaterThan(0);
    expect(resp.body.every((p: { available: boolean }) => p.available)).toBe(true);
    // seed criado no primeiro start pra edição manual
    expect(fs.existsSync(config.productsFile)).toBe(true);
  });
});

describe("POST /api/orders", () => {
  let config: AppConfig;
  beforeEach(() => {
    config = makeConfig();
  });

  it("cria o pedido com preço calculado no servidor e Pix copia-e-cola", async () => {
    const app = createApp(config);
    const resp = await request(app).post("/api/orders").send(validOrder);
    expect(resp.status).toBe(201);
    expect(resp.body.subtotalCents).toBe(5000); // 2 × caixa-6 (R$ 25,00)
    expect(resp.body.totalCents).toBe(5000);
    expect(resp.body.pixCopiaECola).toContain("br.gov.bcb.pix");
    expect(resp.body.pixCopiaECola).toContain("540550.00");
    expect(resp.body.token).toMatch(/^[0-9a-f]{16}$/);
  });

  it("aplica o cupom (case-insensitive) sobre o subtotal", async () => {
    const app = createApp(config);
    const resp = await request(app).post("/api/orders").send({ ...validOrder, coupon: "beijaflor10" });
    expect(resp.status).toBe(201);
    expect(resp.body.discountCents).toBe(500);
    expect(resp.body.totalCents).toBe(4500);
    expect(resp.body.coupon).toBe("BEIJAFLOR10");
  });

  it("ignora cupom inválido e valores de preço vindos do cliente", async () => {
    const app = createApp(config);
    const resp = await request(app).post("/api/orders").send({
      ...validOrder,
      coupon: "HACKER99",
      items: [{ productId: "fatia-bolo", qty: 2, unitPriceCents: 1 }],
    });
    expect(resp.body.discountCents).toBe(0);
    expect(resp.body.totalCents).toBe(5000);
  });

  it("rejeita produto inexistente, quantidade inválida e carrinho vazio", async () => {
    const app = createApp(config);
    expect((await request(app).post("/api/orders").send({ ...validOrder, items: [{ productId: "nao-existe", qty: 1 }] })).status).toBe(400);
    expect((await request(app).post("/api/orders").send({ ...validOrder, items: [{ productId: "fatia-bolo", qty: 0 }] })).status).toBe(400);
    expect((await request(app).post("/api/orders").send({ ...validOrder, items: [] })).status).toBe(400);
  });

  it("exige endereço quando o método é entrega", async () => {
    const app = createApp(config);
    const semEndereco = await request(app).post("/api/orders").send({ ...validOrder, delivery: { method: "entrega" } });
    expect(semEndereco.status).toBe(400);
    const comEndereco = await request(app).post("/api/orders").send({
      ...validOrder,
      delivery: { method: "entrega", address: "Rua das Flores, 123" },
    });
    expect(comEndereco.status).toBe(201);
  });

  it("sem PIX_KEY o pedido é criado sem copia-e-cola", async () => {
    const app = createApp(makeConfig({ pixKey: "" }));
    const resp = await request(app).post("/api/orders").send(validOrder);
    expect(resp.status).toBe(201);
    expect(resp.body.pixCopiaECola).toBeNull();
  });
});

describe("GET /api/orders/:id/pix.png", () => {
  it("gera o QR PNG com o token certo e 404 sem ele", async () => {
    const app = createApp(makeConfig());
    const order = (await request(app).post("/api/orders").send(validOrder)).body;
    const ok = await request(app).get(`/api/orders/${order.orderId}/pix.png?t=${order.token}`);
    expect(ok.status).toBe(200);
    expect(ok.headers["content-type"]).toContain("image/png");
    expect((await request(app).get(`/api/orders/${order.orderId}/pix.png?t=errado`)).status).toBe(404);
  });
});

describe("admin de pedidos", () => {
  it("lista pedidos e atualiza status com token; bloqueia sem token", async () => {
    const app = createApp(makeConfig());
    const order = (await request(app).post("/api/orders").send(validOrder)).body;

    expect((await request(app).get("/api/orders")).status).toBe(401);
    const list = await request(app).get("/api/orders").set("X-Admin-Token", "segredo");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].status).toBe("aguardando_pagamento");

    expect((await request(app).post(`/api/orders/${order.orderId}/status`).send({ status: "pago" })).status).toBe(401);
    const paid = await request(app)
      .post(`/api/orders/${order.orderId}/status`)
      .set("X-Admin-Token", "segredo")
      .send({ status: "pago" });
    expect(paid.status).toBe(200);
    expect(paid.body.status).toBe("pago");

    expect(
      (await request(app).post(`/api/orders/${order.orderId}/status`).set("X-Admin-Token", "segredo").send({ status: "invalido" })).status,
    ).toBe(400);
  });
});

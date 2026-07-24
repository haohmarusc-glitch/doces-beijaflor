import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export interface OrderItem {
  productId: string;
  name: string;
  qty: number;
  unitPriceCents: number;
}

export type OrderStatus = "aguardando_pagamento" | "pago" | "entregue" | "cancelado";

export interface Order {
  id: number;
  // Token aleatório exigido nas rotas públicas do pedido (QR do Pix) -- os
  // ids são sequenciais, sem o token qualquer um enumeraria pedidos alheios.
  token: string;
  customer: { name: string; whatsapp: string };
  items: OrderItem[];
  delivery: { method: "retirada" | "entrega"; address: string };
  note: string;
  coupon: string | null;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  status: OrderStatus;
  createdAt: string;
}

export class OrderStore {
  private file: string;
  private orders: Order[];

  constructor(file: string) {
    this.file = file;
    this.orders = [];
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(parsed)) this.orders = parsed;
    } catch {
      // arquivo ainda não existe -- começa vazio.
    }
  }

  private persist(): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.orders, null, 2));
    fs.renameSync(tmp, this.file);
  }

  list(): Order[] {
    return [...this.orders];
  }

  byId(id: number): Order | undefined {
    return this.orders.find((o) => o.id === id);
  }

  create(data: Omit<Order, "id" | "token" | "status" | "createdAt">): Order {
    const order: Order = {
      ...data,
      id: this.orders.length ? Math.max(...this.orders.map((o) => o.id)) + 1 : 1,
      token: crypto.randomBytes(8).toString("hex"),
      status: "aguardando_pagamento",
      createdAt: new Date().toISOString(),
    };
    this.orders.push(order);
    this.persist();
    return order;
  }

  setStatus(id: number, status: OrderStatus): Order | undefined {
    const order = this.byId(id);
    if (!order) return undefined;
    order.status = status;
    this.persist();
    return order;
  }
}

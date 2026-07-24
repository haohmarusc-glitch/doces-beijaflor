import fs from "node:fs";
import path from "node:path";

export interface Product {
  id: string;
  name: string;
  description: string;
  emoji: string; // usado como "foto" enquanto não houver imagens reais
  priceCents: number;
  available: boolean;
}

// Cardápio inicial de exemplo -- edite data/products.json depois do primeiro
// start pra colocar os produtos e preços reais da loja (o arquivo é criado
// automaticamente com estes itens na primeira execução).
export const DEFAULT_PRODUCTS: Product[] = [
  { id: "brigadeiro-un", name: "Brigadeiro gourmet (unidade)", description: "Chocolate belga com granulado macio", emoji: "🍫", priceCents: 450, available: true },
  { id: "caixa-6", name: "Caixa 6 brigadeiros", description: "Sabores sortidos da semana", emoji: "🎁", priceCents: 2500, available: true },
  { id: "caixa-12", name: "Caixa 12 brigadeiros", description: "Sabores sortidos da semana", emoji: "💝", priceCents: 4500, available: true },
  { id: "bolo-pote", name: "Bolo de pote", description: "Massa fofinha com recheio cremoso", emoji: "🍰", priceCents: 1500, available: true },
  { id: "brownie", name: "Brownie recheado", description: "Com doce de leite ou Nutella", emoji: "🍩", priceCents: 1200, available: true },
  { id: "morango-amor", name: "Morango do amor", description: "Morango coberto com brigadeiro e chocolate", emoji: "🍓", priceCents: 900, available: true },
];

export class ProductStore {
  private file: string;

  constructor(file: string) {
    this.file = file;
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(DEFAULT_PRODUCTS, null, 2));
    }
  }

  // Lê do disco a cada chamada: deixa editar o data/products.json com a loja
  // no ar (trocar preço, esgotar item) sem reiniciar o servidor.
  list(): Product[] {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // arquivo corrompido -- cai no cardápio padrão em vez de derrubar a loja.
    }
    return DEFAULT_PRODUCTS;
  }

  byId(id: string): Product | undefined {
    return this.list().find((p) => p.id === id);
  }
}

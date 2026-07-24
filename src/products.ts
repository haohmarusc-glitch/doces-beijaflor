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
  { id: "fatia-bolo", name: "Fatia de bolo", description: "", emoji: "🍰", priceCents: 2500, available: true },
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

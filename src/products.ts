import fs from "node:fs";
import path from "node:path";

export interface Product {
  id: string;
  name: string;
  description: string;
  emoji: string;
  imageUrl?: string; // URL de foto real do produto; quando ausente usa o emoji
  priceCents: number;
  available: boolean;
}

// Cardápio inicial de exemplo -- edite data/products.json depois do primeiro
// start pra colocar os produtos e preços reais da loja (o arquivo é criado
// automaticamente com estes itens na primeira execução).
export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: "fatia-bolo",
    name: "Fatia de bolo",
    description: "Fatia generosa de bolo caseiro, macio e fresquinho — sabor do dia consulte disponibilidade.",
    emoji: "🍰",
    priceCents: 2500,
    available: true,
  },
  {
    id: "brigadeiro-un",
    name: "Brigadeiro gourmet (unidade)",
    description: "Feito com chocolate belga 70% cacau, envolto em granulado macio importado. Derrete na boca!",
    emoji: "🍫",
    imageUrl: "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=400&q=80",
    priceCents: 450,
    available: true,
  },
  {
    id: "caixa-6",
    name: "Caixa 6 brigadeiros",
    description: "Seis brigadeiros gourmet em sabores sortidos da semana — chocolate belga, pistache, coco e mais. Embalagem presenteável.",
    emoji: "🎁",
    imageUrl: "https://images.unsplash.com/photo-1481391319762-47dff72954d9?auto=format&fit=crop&w=400&q=80",
    priceCents: 2500,
    available: true,
  },
  {
    id: "caixa-12",
    name: "Caixa 12 brigadeiros",
    description: "Doze brigadeiros gourmet em caixa elegante, perfeita para presentear. Combinação especial de sabores clássicos e criativos.",
    emoji: "💝",
    imageUrl: "https://images.unsplash.com/photo-1606312619070-d48b4c652a52?auto=format&fit=crop&w=400&q=80",
    priceCents: 4500,
    available: true,
  },
  {
    id: "bolo-pote",
    name: "Bolo de pote",
    description: "Camadas generosas de massa fofinha, recheio cremoso de brigadeiro e cobertura irresistível. Disponível em chocolate, morango ou red velvet.",
    emoji: "🍰",
    imageUrl: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=400&q=80",
    priceCents: 1500,
    available: true,
  },
  {
    id: "brownie",
    name: "Brownie recheado",
    description: "Brownie denso e fudgy por fora, com recheio cremoso de doce de leite ou Nutella. Crocante nas bordas, molinho no centro.",
    emoji: "🍩",
    imageUrl: "https://images.unsplash.com/photo-1564355808539-22fda35bed7e?auto=format&fit=crop&w=400&q=80",
    priceCents: 1200,
    available: true,
  },
  {
    id: "morango-amor",
    name: "Morango do amor",
    description: "Morango fresco, selecionado no ponto certo, coberto com camada de brigadeiro e mergulhado em chocolate belga. Uma explosão de sabor!",
    emoji: "🍓",
    imageUrl: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80",
    priceCents: 900,
    available: true,
  },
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

  updateImageUrl(id: string, imageUrl: string): Product | undefined {
    const all = this.list();
    const product = all.find((p) => p.id === id);
    if (!product) return undefined;
    product.imageUrl = imageUrl;
    fs.writeFileSync(this.file, JSON.stringify(all, null, 2));
    return product;
  }
}

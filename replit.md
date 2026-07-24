# Doces Beija-Flor

Loja online com landing de captura de clientes e checkout Pix, voltada para migrar clientes do iFood para o canal direto da loja.

## Stack

- **Runtime:** Node.js + TypeScript (tsx)
- **Framework:** Express 5
- **Checkout:** Pix BR Code estático (sem gateway, sem taxa)
- **Testes:** Vitest + Supertest

## Como rodar

```bash
npm install
npm run dev   # porta 5000
```

O workflow **"Start application"** já está configurado no Replit e inicia automaticamente com `npm run dev`.

## Páginas

| Rota | Descrição |
|---|---|
| `/` | Landing de captura (nome + WhatsApp → cupom de desconto) |
| `/loja.html` | Loja com carrinho e checkout Pix |
| `/admin.html` | Painel admin (leads e pedidos) — requer `ADMIN_TOKEN` |

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `WHATSAPP_NUMBER` | Número da loja com DDI (ex: `5547984056082`) |
| `ADMIN_TOKEN` | Senha do painel admin (secret) |
| `PIX_KEY` | Chave Pix da loja (secret) |
| `PIX_MERCHANT_NAME` | Nome do recebedor no Pix (padrão: `Doces Beija-Flor`) |
| `PIX_MERCHANT_CITY` | Cidade do recebedor (padrão: `SAO PAULO`) |
| `PORT` | Porta do servidor (configurado como `5000` no Replit) |
| `COUPON_CODE` | Código do cupom (padrão: `BEIJAFLOR10`) |
| `COUPON_DISCOUNT` | Texto do desconto (padrão: `10%`) |
| `INSTAGRAM_URL` | Link do Instagram |
| `LEADS_FILE` | Caminho do arquivo de leads (padrão: `data/leads.json`) |
| `PRODUCTS_FILE` | Caminho do cardápio (padrão: `data/products.json`) |
| `ORDERS_FILE` | Caminho dos pedidos (padrão: `data/orders.json`) |

## Cardápio

No primeiro start o app cria `data/products.json` com itens de exemplo. Edite esse arquivo com os produtos e preços reais (em **centavos**: `2500` = R$ 25,00). As mudanças valem na hora, sem reiniciar.

## User preferences

- Cidade do recebedor Pix: Itajaí

# 🍬 Doces Beija-Flor — Loja online + captura de clientes

Duas frentes no mesmo app:

1. **Landing de captura** (`/`) — migra clientes do iFood pro canal direto:
   cadastro de nome + WhatsApp em troca de cupom de desconto.
2. **Loja online** (`/loja.html`) — cardápio com carrinho e **checkout Pix**:
   o cliente monta o pedido, aplica o cupom e recebe QR Code + copia-e-cola
   gerados na hora (BR Code estático do Banco Central — funciona com qualquer
   chave Pix, sem gateway e sem taxa).

**Fluxo:** o cliente recebe o pedido do iFood com um cartão/QR Code na
embalagem → escaneia → cai nesta página → cadastra nome + WhatsApp → ganha o
cupom e um botão que já abre o WhatsApp da loja com a mensagem pronta.

## Rodando

```bash
npm install
WHATSAPP_NUMBER=5511987654321 ADMIN_TOKEN=meu-segredo npm run dev
# abre http://localhost:3300
```

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `WHATSAPP_NUMBER` | sim (pro botão aparecer) | Número da loja, só dígitos com DDI: `5511987654321` |
| `ADMIN_TOKEN` | sim (pro painel) | Senha do painel `/admin.html` (leads e pedidos) |
| `PIX_KEY` | sim (pro checkout Pix) | Chave Pix da loja (CPF/CNPJ/celular/e-mail/aleatória) |
| `PIX_MERCHANT_NAME` | não | Nome do recebedor no Pix (padrão `Doces Beija-Flor`) |
| `PIX_MERCHANT_CITY` | não | Cidade do recebedor (padrão `SAO PAULO`) |
| `COUPON_CODE` | não | Código do cupom (padrão `BEIJAFLOR10`) |
| `COUPON_DISCOUNT` | não | Texto do desconto (padrão `10%`) |
| `INSTAGRAM_URL` | não | Link do perfil (padrão @docesbeijaflor) |
| `LEADS_FILE` | não | Caminho do arquivo de leads (padrão `data/leads.json`) |
| `PRODUCTS_FILE` | não | Caminho do cardápio (padrão `data/products.json`) |
| `ORDERS_FILE` | não | Caminho dos pedidos (padrão `data/orders.json`) |
| `PORT` | não | Porta do servidor (padrão `3300`) |

## QR Code da embalagem

Gere o QR apontando para a URL pública com `?src=ifood-qr`:

```
https://SEU-DOMINIO/?src=ifood-qr
```

O parâmetro `src` fica gravado em cada lead — o painel admin mostra quantos
clientes vieram do iFood versus outros canais (bio do Instagram etc.).

## Cardápio (produtos e preços)

No primeiro start o app cria `data/products.json` com itens de exemplo —
edite esse arquivo com os produtos e preços reais (em **centavos**:
`2500` = R$ 25,00). As mudanças valem na hora, sem reiniciar o servidor;
`"available": false` esconde um item esgotado.

## Fluxo do pedido Pix

1. Cliente monta o carrinho em `/loja.html`, aplica o cupom e fecha o pedido
2. O servidor recalcula os preços pelo catálogo (nunca confia no navegador)
   e gera o BR Code Pix com o valor exato e o número do pedido
3. Cliente paga pelo QR Code / copia-e-cola e envia o comprovante no WhatsApp
4. A loja confere e marca **Pago → Entregue** no painel admin

> Pix estático não tem confirmação automática (webhook) — a conferência é
> manual pelo extrato. Se um dia precisar de confirmação automática, dá pra
> trocar o módulo `src/pix.ts` por um gateway (Mercado Pago/EFI) sem mexer
> no resto.

## Painel admin

`https://SEU-DOMINIO/admin.html` — pede o `ADMIN_TOKEN` e tem duas abas:

- **Pedidos**: fila com status (Aguardando Pix / Pago / Entregue / Cancelado),
  botões de ação e total já recebido
- **Clientes**: leads capturados, com origem e link direto pro WhatsApp

## Próximas fases (planejadas)

1. Fluxo de recompra automático via WhatsApp (~30 dias após o cadastro)
2. Integração com a API de parceiros do iFood (pedidos + pausa de itens)

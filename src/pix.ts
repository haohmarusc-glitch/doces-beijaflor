// Geração de BR Code Pix estático (padrão EMV-MPM do Banco Central).
// Com uma chave Pix qualquer (CPF/CNPJ/celular/e-mail/aleatória) montamos o
// payload "copia e cola" com valor e identificador do pedido -- funciona em
// qualquer banco, sem gateway nem taxa. A confirmação do pagamento é manual
// (painel admin), já que Pix estático não tem webhook; se um dia a loja
// migrar pra Mercado Pago/EFI, a troca fica isolada neste módulo.

function tlv(id: string, value: string): string {
  return id + value.length.toString().padStart(2, "0") + value;
}

// CRC16-CCITT (polinômio 0x1021, inicial 0xFFFF) -- exigido pelo campo 63.
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// Nome/cidade entram sem acento e truncados (limites do padrão: 25/15).
function sanitizeText(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .-]/g, "")
    .trim()
    .slice(0, max);
}

export interface PixPayloadOptions {
  key: string;
  merchantName: string;
  city: string;
  amountCents: number;
  txid: string; // só [A-Za-z0-9], até 25 chars
}

export function buildPixPayload(opts: PixPayloadOptions): string {
  const txid = opts.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const account = tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", opts.key.trim()));
  let payload =
    tlv("00", "01") +
    account +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", (opts.amountCents / 100).toFixed(2)) +
    tlv("58", "BR") +
    tlv("59", sanitizeText(opts.merchantName, 25) || "LOJA") +
    tlv("60", sanitizeText(opts.city, 15) || "BRASIL") +
    tlv("62", tlv("05", txid));
  payload += "6304";
  return payload + crc16(payload);
}

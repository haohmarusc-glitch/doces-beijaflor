import { describe, it, expect } from "vitest";
import { buildPixPayload, crc16 } from "../pix.js";

describe("crc16", () => {
  it("bate com o vetor conhecido do manual do BR Code", () => {
    // Exemplo do manual do Banco Central (payload de teste "123456789" tem
    // CRC-CCITT/FALSE bem documentado: 0x29B1).
    expect(crc16("123456789")).toBe("29B1");
  });
});

describe("buildPixPayload", () => {
  const base = {
    key: "doces@beijaflor.com",
    merchantName: "Doces Beija-Flor",
    city: "São Paulo",
    amountCents: 2500,
    txid: "BF1abcd1234",
  };

  it("monta o payload EMV com os campos obrigatórios", () => {
    const p = buildPixPayload(base);
    expect(p.startsWith("000201")).toBe(true); // payload format indicator
    expect(p).toContain("br.gov.bcb.pix");
    expect(p).toContain("doces@beijaflor.com");
    expect(p).toContain("5303986"); // moeda BRL
    expect(p).toContain("540525.00"); // valor com 2 casas
    expect(p).toContain("5802BR");
    expect(p).toContain("BF1abcd1234");
  });

  it("remove acentos e trunca nome/cidade nos limites do padrão", () => {
    const p = buildPixPayload({
      ...base,
      merchantName: "Doçaria Açucarada do Coração Enorme LTDA",
      city: "São João del-Rei Grande",
    });
    // 59 = nome (max 25), 60 = cidade (max 15) -- sem acento
    expect(p).toContain("5925Docaria Acucarada do Cora");
    expect(p).toContain("6015Sao Joao del-Re");
  });

  it("termina com CRC válido (recalculável)", () => {
    const p = buildPixPayload(base);
    const body = p.slice(0, -4); // tudo até "6304" inclusive
    expect(body.endsWith("6304")).toBe(true);
    expect(p.slice(-4)).toBe(crc16(body));
  });

  it("sanitiza o txid pra alfanumérico", () => {
    const p = buildPixPayload({ ...base, txid: "BF-1/ab#cd" });
    // 62 (additional data) contém 05 (txid) já sem os separadores
    expect(p).toContain("62110507BF1abcd");
  });
});

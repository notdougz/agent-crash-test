import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { digital, sha256 } from "../src/hash.ts";
import { criarSorteio } from "../src/sorteio.ts";

test("a mesma semente dá a mesma sequência, e assuntos diferentes não se misturam", () => {
  const tirar = (semente: number, assunto: string) => {
    const s = criarSorteio(semente, assunto);
    return Array.from({ length: 50 }, () => s.numero());
  };
  assert.deepEqual(tirar(7, "falhas"), tirar(7, "falhas"));
  assert.notDeepEqual(tirar(7, "falhas"), tirar(8, "falhas"));
  assert.notDeepEqual(tirar(7, "falhas"), tirar(7, "atrasos"));
});

test("o sorteio é bem espalhado", () => {
  const s = criarSorteio(1, "espalhado");
  const caixas = new Array<number>(10).fill(0);
  for (let i = 0; i < 100_000; i++) caixas[Math.floor(s.numero() * 10)]!++;
  for (const n of caixas) assert.ok(Math.abs(n - 10_000) < 400, `caixa com ${n}`);
});

test("o SHA-256 daqui é igual ao do Node", () => {
  for (const t of ["", "abc", "ação e coração", "x".repeat(55), "x".repeat(56), "x".repeat(64), "y".repeat(1000)])
    assert.equal(sha256(t), createHash("sha256").update(t).digest("hex"));
});

test("um centavo de diferença muda a digital do pagamento", () => {
  const a = { pedido: "4471", valor: 38_000, conta: "0001/11-1" };
  assert.equal(digital(a), digital({ ...a }));
  assert.notEqual(digital(a), digital({ ...a, valor: 38_001 }));
  assert.notEqual(digital(a), digital({ ...a, conta: "0001/11-2" }));
});

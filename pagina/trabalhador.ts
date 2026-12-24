/** Bate milhares de sementes fora da linha principal, para a página não travar. */
import { criarBlindado, type Peca } from "../src/blindado.ts";
import { sortearPlano } from "../src/batidas.ts";
import { comum } from "../src/comum.ts";
import type { Regra } from "../src/juiz.ts";
import { rodar } from "../src/simulador.ts";

export type Pedido = { tipo: "parede"; de: number; ate: number } | { tipo: "oficina"; numero: number; de: number; ate: number; pecas: Peca[] };
/** 0 resolveu sozinho, 1 chamou uma pessoa, 2 quebrou */
export type Lote =
  | { tipo: "parede"; de: number; comum: Uint8Array<ArrayBuffer>; blindado: Uint8Array<ArrayBuffer> }
  | { tipo: "oficina"; numero: number; feitas: number; quebrou: number; pessoa: number; regras: Partial<Record<Regra, number>>; exemplo: number | undefined };

export const FIM = { sozinho: 0, pessoa: 1, quebrou: 2 } as const;

/** O resultado de uma semente nos dois agentes. */
const blindado = criarBlindado();
export function baterUma(semente: number): [number, number] {
  const plano = sortearPlano(semente);
  return [FIM[rodar({ semente, plano, agente: comum, gravarFita: false }).fim], FIM[rodar({ semente, plano, agente: blindado, gravarFita: false }).fim]];
}

/** O pedido mais novo da oficina. Um pedido velho para no próximo lote. */
let atual = 0;
const respirar = () => new Promise((r) => setTimeout(r));

async function atender(p: Pedido): Promise<void> {
  if (p.tipo === "parede") {
    for (let de = p.de; de < p.ate; de += 100) {
      const n = Math.min(100, p.ate - de);
      const lote = { tipo: "parede", de, comum: new Uint8Array(n), blindado: new Uint8Array(n) } satisfies Lote;
      for (let i = 0; i < n; i++) [lote.comum[i], lote.blindado[i]] = baterUma(de + i);
      postMessage(lote, { transfer: [lote.comum.buffer, lote.blindado.buffer] });
      await respirar(); // deixa a oficina passar na frente
    }
    return;
  }
  atual = p.numero;
  const agente = criarBlindado(p.pecas);
  const soma: Extract<Lote, { tipo: "oficina" }> = { tipo: "oficina", numero: p.numero, feitas: 0, quebrou: 0, pessoa: 0, regras: {}, exemplo: undefined };
  for (let semente = p.de; semente < p.ate; semente++) {
    const c = rodar({ semente, plano: sortearPlano(semente), agente, gravarFita: false });
    soma.feitas++;
    if (c.fim === "pessoa") soma.pessoa++;
    if (c.fim === "quebrou") {
      soma.quebrou++;
      soma.exemplo ??= semente;
      for (const regra of new Set(c.quebras.map((q) => q.regra))) soma.regras[regra] = (soma.regras[regra] ?? 0) + 1;
    }
    if (soma.feitas % 50 === 0) {
      postMessage(soma);
      await respirar();
      if (atual !== p.numero) return;
    }
  }
  postMessage(soma);
}

// este arquivo também é lido pela página, que usa só o `baterUma` na hora de filmar
if (typeof document === "undefined") addEventListener("message", (e: MessageEvent<Pedido>) => void atender(e.data));

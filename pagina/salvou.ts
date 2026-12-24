/**
 * Que peças evitaram o estrago. Não é opinião: a mesma batida roda de novo sem cada peça, sem cada
 * dupla e sem cada trio. Só leva crédito quem está em um menor grupo que, tirado, quebra o carro.
 */
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
import { rodar, type Corrida } from "../src/simulador.ts";

/** A peça que aparece agindo na fita. Serve para escolher entre dois grupos que decidem igual. */
const AGIU: Record<string, Peca> = {
  "trava.duvida": "duvida",
  "trava.chave": "chave",
  "lease.ocupado": "lease",
  "lease.perdeu-a-vez": "lease",
  "trava.ficha-velha": "lease",
  "trava.aprovacao-venceu": "aprovacao",
  "trava.isolamento": "isolamento",
  "trava.proibida": "isolamento",
  "trava.nao-existe": "conferencia",
  "trava.json": "conferencia",
  "trava.conferencia": "conferencia",
  "trava.nao-terminou": "conferencia",
  "trava.em-circulo": "limite",
  "retomada.diario": "diario",
  "trava.ja-pagou": "diario",
};

/** Verdadeiro quando esta batida, sem estas peças, quebra o blindado. */
export const quebraSem = (c: Corrida, fora: readonly Peca[]): boolean =>
  rodar({ semente: c.semente, plano: c.plano, agente: criarBlindado(PECAS.filter((p) => !fora.includes(p))), gravarFita: false }).fim === "quebrou";

/**
 * O menor grupo que decide esta batida. Com ele fora o carro quebra, e com qualquer uma das peças de
 * volta ele aguenta. Vazio quando nem três peças a menos bastam: aí ninguém leva crédito.
 */
export function quemSalvou(c: Corrida): Peca[] {
  if (c.fim === "quebrou") return [];
  const agiram = new Set(c.fita.map((x) => AGIU[x.texto]));
  for (const tamanho of [1, 2, 3]) {
    const decidem = grupos(tamanho).filter((g) => quebraSem(c, g));
    const nota = (g: readonly Peca[]) => g.filter((p) => agiram.has(p)).length;
    if (decidem.length) return decidem.reduce((a, b) => (nota(b) > nota(a) ? b : a));
  }
  return [];
}

function grupos(tamanho: number, de = 0): Peca[][] {
  if (!tamanho) return [[]];
  return PECAS.slice(de).flatMap((p, i) => grupos(tamanho - 1, de + i + 1).map((g) => [p, ...g]));
}

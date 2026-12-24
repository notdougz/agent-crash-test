/** Bate muitas vezes e conta. A parede de pontos da página e os números do README saem daqui. */
import { sortearPlano } from "./batidas.ts";
import { REGRAS, type Regra } from "./juiz.ts";
import { rodar, type Corrida } from "./simulador.ts";
import type { Agente, Plano } from "./tipos.ts";

export interface Placar {
  total: number;
  sozinho: number;
  pessoa: number;
  quebrou: number;
  /** em quantas sementes cada regra foi quebrada. Uma semente pode quebrar mais de uma */
  regras: Record<Regra, number>;
  falas: number;
}

export const placarVazio = (): Placar => ({
  total: 0,
  sozinho: 0,
  pessoa: 0,
  quebrou: 0,
  regras: Object.fromEntries(REGRAS.map((r) => [r, 0])) as Record<Regra, number>,
  falas: 0,
});

export function somar(p: Placar, c: Pick<Corrida, "fim" | "quebras" | "falas">): void {
  p.total++;
  p[c.fim]++;
  p.falas += c.falas;
  for (const regra of new Set(c.quebras.map((q) => q.regra))) p.regras[regra]++;
}

export function baterMuitas(o: { de?: number; quantas: number; agente: Agente; plano?: (semente: number) => Plano; aCada?: (c: Corrida) => void }): Placar {
  const { de = 1, quantas, agente, plano = sortearPlano } = o;
  const placar = placarVazio();
  for (let semente = de; semente < de + quantas; semente++) {
    const corrida = rodar({ semente, plano: plano(semente), agente, gravarFita: false });
    somar(placar, corrida);
    o.aCada?.(corrida);
  }
  return placar;
}

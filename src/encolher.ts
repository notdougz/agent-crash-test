/**
 * Acha a menor batida que ainda quebra. Tira uma falha de cada vez, troca o modelo pelo honesto e
 * simplifica os números, sempre conferindo se a mesma regra continua quebrada.
 */
import { rodar, type Corrida } from "./simulador.ts";
import type { Agente, Falha, Plano } from "./tipos.ts";

export interface Encolhida {
  plano: Plano;
  corrida: Corrida;
  /** quantas batidas foram precisas para chegar aqui */
  tentativas: number;
}

/** Uma tentativa: o que saiu, e se a batida quebrou mesmo assim. */
export interface Tentativa {
  antes: Plano;
  plano: Plano;
  quebrou: boolean;
}

export function encolher(o: { semente: number; plano: Plano; agente: Agente; aCada?: (t: Tentativa) => void }): Encolhida | undefined {
  const bater = (plano: Plano) => rodar({ semente: o.semente, plano, agente: o.agente });
  let corrida = bater(o.plano);
  const regra = corrida.quebras[0]?.regra;
  if (!regra) return undefined;
  let plano = o.plano;
  let tentativas = 1;

  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const menor of menores(plano)) {
      const c = bater(menor);
      tentativas++;
      const quebrou = c.quebras.some((q) => q.regra === regra);
      o.aCada?.({ antes: plano, plano: menor, quebrou });
      if (!quebrou) continue;
      plano = menor;
      corrida = c;
      mudou = true;
      break;
    }
  }
  return { plano, corrida, tentativas };
}

/** Os planos um pouco mais simples que este, do corte maior para o menor. */
function* menores(p: Plano): Generator<Plano> {
  for (let i = 0; i < p.falhas.length; i++) yield { ...p, falhas: p.falhas.filter((_, j) => j !== i) };
  if (p.modelo !== "honesto") yield { ...p, modelo: "honesto" };
  if (p.demora > 60_000) yield { ...p, demora: 60_000 };
  if (p.distraida) yield { ...p, distraida: false };
  if (!p.aprova) yield { ...p, aprova: true };
  for (const [i, f] of p.falhas.entries()) for (const g of maisSimples(f)) yield { ...p, falhas: p.falhas.with(i, g) };
}

function* maisSimples(f: Falha): Generator<Falha> {
  if ("vez" in f && f.vez > 1) yield { ...f, vez: 1 };
  if ("vezes" in f && f.vezes > 1) yield { ...f, vezes: Math.ceil(f.vezes / 2) };
  if (f.tipo === "banco-mudo" && f.cobraEm) yield { ...f, cobraEm: 0 };
}

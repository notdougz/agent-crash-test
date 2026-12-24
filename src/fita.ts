/** Como a fita vira cinema: horas de espera viram um segundo, e o que importa continua legível. */
import type { Cena } from "./tipos.ts";

export interface CenaNaTela extends Cena {
  /** milissegundos desde o começo, no tempo de quem assiste */
  tela: number;
  /** quanto tempo de verdade foi cortado antes desta cena */
  pulou: number;
}

export function paraTela(fita: readonly Cena[], { curto = 90, longo = 900 } = {}): CenaNaTela[] {
  let tela = 0;
  let antes = 0;
  return fita.map((cena) => {
    const vao = cena.t - antes;
    antes = cena.t;
    // dobra o vão, ganha um passo: 100 ms e 10 h cabem na mesma régua
    const visivel = vao <= 0 ? curto : Math.min(longo, curto + 70 * Math.log2(1 + vao / 100));
    tela += visivel;
    return { ...cena, tela: Math.round(tela), pulou: vao > 60_000 ? vao : 0 };
  });
}

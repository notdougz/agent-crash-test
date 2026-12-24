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
  const vistas = new Map<string, number>();
  return fita.map((cena) => {
    const vao = cena.t - antes;
    antes = cena.t;
    // dobra o vão, ganha um passo: 100 ms e 10 h cabem na mesma régua
    const visivel = vao <= 0 ? curto : Math.min(longo, curto + 70 * Math.log2(1 + vao / 100));
    // da terceira vez em diante a mesma cena passa cada vez mais rápido, senão um loop dura meio minuto
    const igual = `${cena.texto} ${JSON.stringify(cena.dados)}`;
    const vezes = (vistas.get(igual) ?? 0) + 1;
    vistas.set(igual, vezes);
    tela += Math.max(35, visivel * 0.85 ** Math.max(0, vezes - 2));
    return { ...cena, tela: Math.round(tela), pulou: vao > 60_000 ? vao : 0 };
  });
}

/**
 * A filmagem. Quem grava manda no relógio: `avancar(33.3)` anda tudo, inclusive o que o CSS anima.
 *
 *   ?filme=1#banco-mudo/457      só as duas pistas
 *   ?filme=parede                só a parede de pontos enchendo
 *   ?filme=video#banco-mudo/457  a história inteira: as pistas, a parede e o placar
 */
import type { Idioma } from "../src/textos.ts";
import { TOTAL, type Muro } from "./muro.ts";
import { diz, numero, type Solto } from "./textos.ts";

interface Set {
  idioma: () => Idioma;
  passo: (ms: number) => void;
  /** onde as pistas estão, em ms, e se as duas já terminaram */
  pistas: () => { t: number; acabou: boolean };
  medir: () => void;
  muro: Muro;
}

/** Quanto cada parte fica parada depois de terminar, para dar tempo de ler. */
const LEITURA = { pista: 3000, parede: 1500, fim: 4500 };
type Parte = keyof typeof LEITURA;

export function filmar(modo: string, { idioma, passo, pistas, medir, muro }: Set): void {
  const raiz = document.documentElement;
  const video = modo === "video";
  raiz.classList.add("filme", ...(modo === "parede" ? ["filme-parede"] : video ? ["filme-video"] : []));

  const gancho = document.createElement("p");
  gancho.className = "gancho";
  const cartaz = document.createElement("p");
  cartaz.className = "cartaz";
  let parte: Parte = modo === "parede" ? "parede" : "pista";
  let parada = 0;
  let total = 0;

  const entrar = (qual: Parte) => {
    parte = qual;
    parada = 0;
    if (!video) return;
    raiz.dataset.parte = qual;
    gancho.innerHTML = qual === "fim" ? "" : diz(idioma(), `filme.${qual}` as Solto);
    if (qual === "fim") {
      const { comum, blindado } = muro.quebraram;
      cartaz.innerHTML = diz(idioma(), "filme.fim", { c: numero(idioma(), comum), b: numero(idioma(), blindado) });
    }
    medir();
  };
  if (video) {
    document.querySelector("main")!.prepend(gancho);
    document.querySelector("main")!.append(cartaz);
  }
  entrar(parte);

  const presas = new WeakSet<Animation>();
  const prender = (ms: number) => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = presas.has(a) ? Number(a.currentTime ?? 0) + ms : 0;
      presas.add(a);
    }
  };
  const avancar = (ms: number) => {
    total += ms;
    if (parte === "parede") muro.avancar(ms);
    else passo(ms);
    const pronta = parte === "fim" || (parte === "parede" ? muro.feitas >= TOTAL : pistas().acabou);
    if (pronta) parada += ms;
    if (video && parte !== "fim" && parada >= LEITURA[parte]) entrar(parte === "pista" ? "parede" : "fim");
    prender(ms);
    return { t: Math.round(video ? total : pistas().t), acabou: video ? parte === "fim" && parada >= LEITURA.fim : pronta };
  };
  Object.assign(window, { avancar });
}

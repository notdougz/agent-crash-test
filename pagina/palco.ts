/** O palco: toca a história na pista, uma cena de cada vez, e escreve o que está em volta dela. */
import laudo from "../dados/laudo.json" with { type: "json" };
import { dinheiro, type Idioma } from "../src/textos.ts";
import { e } from "./galpao.ts";
import type { Historia } from "./historia.ts";
import type { Pista } from "./pista.ts";
import { diz, numero } from "./textos.ts";

/** Quanto o contador leva para chegar ao valor novo, e o placar do fim ao número inteiro. */
const CONTA = 420;
const PLACAR = 1100;

export class Palco {
  readonly #pista: Pista;
  readonly #quieto: () => boolean;
  #historia!: Historia;
  #idioma: Idioma = "pt";
  #cena = 0;
  #t = 0;
  /** o dinheiro que o contador mostra agora, de onde ele partiu e há quanto tempo */
  #conta = { de: 0, para: 0, t: 0 };
  #fim = 0;
  #semCaixa = false;

  constructor(pista: Pista, quieto: () => boolean) {
    this.#pista = pista;
    this.#quieto = quieto;
  }

  get acabou(): boolean {
    return this.#cena >= this.#historia.cenas.length;
  }
  /** o quadro final já chegou nos números */
  get assentou(): boolean {
    return this.acabou && this.#fim >= PLACAR;
  }

  tocar(h: Historia, idioma: Idioma, semCaixa = false): void {
    this.#historia = h;
    this.#idioma = idioma;
    this.#semCaixa = semCaixa;
    this.#t = this.#fim = this.#cena = 0;
    this.#pista.carregar(h.atos[0].corrida, h.atos[0].roteiro);
    this.#entrar();
    this.passo(0);
  }

  /** Só troca as palavras. A história continua de onde estava. */
  falar(h: Historia, idioma: Idioma): void {
    this.#historia = h;
    this.#idioma = idioma;
    this.#entrar(false);
    this.passo(0);
  }

  pular(): void {
    this.#cena = this.#historia.cenas.length;
    this.#entrar();
    this.passo(0);
  }

  passo(ms: number): void {
    this.#t += ms;
    for (let cena = this.#historia.cenas[this.#cena]; cena && this.#t >= cena.dura; cena = this.#historia.cenas[this.#cena]) {
      this.#pista.avancar(cena.ate - this.#pista.t);
      this.#t -= cena.dura;
      this.#cena++;
      const nova = this.#historia.cenas[this.#cena];
      if (nova && nova.ato !== cena.ato) {
        const ato = this.#historia.atos[nova.ato];
        this.#pista.carregar(ato.corrida, ato.roteiro, { semCaixa: this.#semCaixa, troca: !this.#quieto() });
      }
      this.#entrar();
    }
    const cena = this.#historia.cenas[this.#cena];
    if (cena) {
      // com menos movimento, cada cena é uma foto do momento em que ela termina
      const alvo = this.#quieto() ? cena.ate : cena.de + ((cena.ate - cena.de) * this.#t) / cena.dura;
      this.#pista.avancar(alvo - this.#pista.t);
    } else this.#fim += ms;
    this.#pista.desenhar();
    this.#escrever(ms);
  }

  /** O que muda uma vez por cena. */
  #entrar(novo = true): void {
    const cena = this.#historia.cenas[this.#cena];
    const legenda = e("legenda");
    legenda.textContent = cena?.frase ?? diz(this.#idioma, "fim.frase");
    if (novo) {
      legenda.classList.remove("entra");
      void legenda.offsetWidth; // recomeça a animação
      legenda.classList.add("entra");
    }
    e("palco").dataset.parte = cena ? `ato-${cena.ato}` : "fim";
    e("placar").hidden = !!cena;
    e("caixa").hidden = !cena?.conta;
    e("selo").hidden = true;
    this.#pista.carimbada = false;
    if (!cena) this.#pista.finalizar();
    if (novo && !cena?.conta) this.#conta = { de: 0, para: 0, t: CONTA };
    if (novo) this.#fim = 0;
  }

  #escrever(ms: number): void {
    const cena = this.#historia.cenas[this.#cena];
    if (!cena) {
      const n = this.#quieto() ? 1 : 1 - (1 - Math.min(1, this.#fim / PLACAR)) ** 3;
      e("placar-comum").textContent = numero(this.#idioma, Math.round(laudo.comum.quebrou * n));
      e("placar-blindado").textContent = numero(this.#idioma, laudo.blindado.quebrou);
      return;
    }
    const sairam = this.#historia.atos[cena.ato].roteiro.pagos.filter((p) => p.tela <= this.#pista.t);
    const soma = sairam.reduce((s, p) => s + p.valor, 0);
    const c = this.#conta;
    if (soma !== c.para) this.#conta = { de: this.#valor(), para: soma, t: 0 };
    else c.t += ms;
    e("dinheiro").textContent = dinheiro(this.#idioma, this.#quieto() ? soma : this.#valor());
    e("caixa").classList.toggle("ruim", sairam.some((p) => p.ruim));

    const selo = e("selo");
    const { carimbo } = cena;
    const hora = !!carimbo && this.#pista.t >= carimbo.tela;
    if (hora && selo.hidden) {
      selo.className = `selo ${carimbo.ruim ? "ruim" : "bom"}`;
      selo.textContent = carimbo.texto;
    }
    selo.hidden = !hora;
    this.#pista.carimbada = hora;
  }

  #valor(): number {
    const { de, para, t } = this.#conta;
    return Math.round(de + (para - de) * (1 - (1 - Math.min(1, t / CONTA)) ** 3));
  }
}

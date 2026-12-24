/** Encolhe a semente 230 na frente da pessoa: tira uma coisa, bate, guarda ou devolve. */
import { sortearPlano } from "../src/batidas.ts";
import { comum } from "../src/comum.ts";
import { encolher, type Tentativa } from "../src/encolher.ts";
import { dizer, type Idioma } from "../src/textos.ts";
import type { Falha } from "../src/tipos.ts";
import { desenharNaPrateleira } from "./pista.ts";
import { diz, type Solto } from "./textos.ts";

export const SEMENTE = 230;

interface Peso {
  nome: () => string;
  desenho: Falha["tipo"] | "modelo";
  item: HTMLLIElement;
}

export class Encolhe {
  #idioma: Idioma;
  readonly #lista = document.getElementById("sucata")!;
  readonly #marcas = document.getElementById("tentativas")!;
  readonly #conta = document.getElementById("tentativa")!;
  readonly #botao = document.getElementById("encolher") as HTMLButtonElement;
  readonly #ver = document.getElementById("ver-menor") as HTMLButtonElement;
  readonly #plano = sortearPlano(SEMENTE);
  readonly #quieto: () => boolean;
  #pesos: Peso[] = [];
  #passos: Tentativa[] = [];
  #passo = -1;
  #relogio = 0;

  constructor(idioma: Idioma, quieto: () => boolean, abrir: () => void) {
    this.#idioma = idioma;
    this.#quieto = quieto;
    this.#botao.addEventListener("click", () => this.#comecar());
    this.#ver.addEventListener("click", abrir);
    this.falar(idioma);
    // sem movimento, a conta já aparece feita
    if (quieto()) this.#comecar();
  }

  falar(idioma: Idioma): void {
    this.#idioma = idioma;
    const pesos: Omit<Peso, "item">[] = this.#plano.falhas.map((f) => ({
      desenho: f.tipo,
      nome: () => {
        const o = diz(this.#idioma, `falha.${f.tipo}` as Solto);
        if (!("em" in f)) return o;
        return diz(this.#idioma, "encolhe.ao", { o, x: f.em === "modelo" ? diz(this.#idioma, "encolhe.no-modelo") : dizer(this.#idioma, `ferramenta.${f.em}`) });
      },
    }));
    pesos.splice(2, 0, { desenho: "modelo", nome: () => diz(this.#idioma, "falha.modelo") });
    this.#pesos = pesos.map((p) => {
      const item = document.createElement("li");
      item.innerHTML = "<canvas></canvas><b></b><small></small>";
      item.querySelector("b")!.textContent = p.nome();
      return { ...p, item };
    });
    this.#lista.replaceChildren(...this.#pesos.map((p) => p.item));
    this.pintar();
    this.#mostrar();
  }

  pintar(): void {
    for (const p of this.#pesos) desenharNaPrateleira(p.item.querySelector("canvas")!, p.desenho, 0.4);
  }

  #comecar(): void {
    clearTimeout(this.#relogio);
    this.#passos = [];
    encolher({ semente: SEMENTE, plano: this.#plano, agente: comum, aCada: (t) => this.#passos.push(t) });
    this.#passo = this.#quieto() ? this.#passos.length : 0;
    this.#andar();
  }

  #andar(): void {
    this.#mostrar();
    if (this.#passo >= this.#passos.length) return;
    // as primeiras tiram coisas grandes e pedem mais tempo; o resto é ajuste fino
    this.#relogio = window.setTimeout(() => {
      this.#passo++;
      this.#andar();
    }, this.#passo < 6 ? 900 : 330);
  }

  /** O que esta tentativa tirou: uma das coisas da lista, ou só um detalhe. */
  #tirou(t: Tentativa): Peso | undefined {
    if (t.plano.modelo !== t.antes.modelo) return this.#pesos.find((p) => p.desenho === "modelo");
    const sumiu = t.antes.falhas.length > t.plano.falhas.length ? t.antes.falhas.find((f) => !t.plano.falhas.includes(f)) : undefined;
    // as falhas mudam de forma quando encolhem, então a volta é pelo tipo e pelo lugar
    const i = sumiu ? this.#plano.falhas.findIndex((f) => f.tipo === sumiu.tipo && ("em" in f && "em" in sumiu ? f.em === sumiu.em : true)) : -1;
    return i < 0 ? undefined : this.#pesos.filter((p) => p.desenho !== "modelo")[i];
  }

  #mostrar(): void {
    const id = this.#idioma;
    const comecou = this.#passo >= 0;
    const acabou = comecou && this.#passo >= this.#passos.length;
    const agora = comecou && !acabou ? this.#passos[this.#passo] : undefined;
    const fora = new Set<Peso | undefined>();
    const fica = new Set<Peso | undefined>();
    for (const t of this.#passos.slice(0, Math.max(0, this.#passo))) (t.quebrou ? fora : fica).add(this.#tirou(t));
    const testando = agora && this.#tirou(agora);
    for (const p of this.#pesos) {
      p.item.className = p === testando ? "testando" : fora.has(p) ? "fora" : fica.has(p) ? "fica" : "";
      p.item.querySelector("small")!.textContent = p === testando ? "" : fora.has(p) ? diz(id, "encolhe.quebra") : fica.has(p) ? diz(id, "encolhe.precisa") : "";
    }
    // uma marca por batida: cheia quando ainda quebrou, vazia quando o carro sobreviveu
    this.#marcas.replaceChildren(
      ...(comecou ? [true, ...this.#passos.slice(0, this.#passo).map((t) => t.quebrou)] : [true]).map((quebrou) => {
        const m = document.createElement("i");
        m.className = quebrou ? "bateu" : "";
        return m;
      }),
    );
    const sobrou = this.#pesos.find((p) => fica.has(p));
    this.#conta.textContent = !comecou
      ? diz(id, "encolhe.antes", { n: this.#pesos.length })
      : acabou
        ? diz(id, "encolhe.fim", { n: this.#passos.length + 1, o: sobrou?.nome() ?? "" })
        : diz(id, testando ? "encolhe.testando" : "encolhe.ajuste", { n: this.#passo + 2, o: testando?.nome() ?? "" });
    this.#ver.hidden = !acabou;
    this.#botao.disabled = comecou && !acabou;
  }
}

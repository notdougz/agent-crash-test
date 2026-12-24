/** A oficina: tira uma peça do blindado, bate 2 mil sementes e mostra o que volta a quebrar. */
import laudo from "../dados/laudo.json" with { type: "json" };
import { PECAS, type Peca } from "../src/blindado.ts";
import { REGRAS } from "../src/juiz.ts";
import { dizer, type Idioma } from "../src/textos.ts";
import { Elevador } from "./elevador.ts";
import { diz, numero } from "./textos.ts";
import type { Lote, Pedido } from "./trabalhador.ts";

export const LEVA = 2000;

/** Cada peça é um desenho de oficina, e a parte amarela é a que trabalha. */
const DESENHOS: Record<Peca, string> = {
  diario: '<path d="M6 20h46v28H6z" fill="#f07a1c" stroke="#17171b"/><path d="M12 20v-6h34v6M12 29h22M12 36h15" stroke="#17171b"/><circle class="a" cx="43" cy="37" r="5"/>',
  chave: '<circle class="a" cx="17" cy="21" r="12"/><circle cx="17" cy="21" r="4.5"/><path d="M25.500 29.500 49 53l4-4-5-5 4-4-6-6-4 4-8-8"/>',
  duvida: '<path d="M10 6h31v46l-5-4-5 4-5-4-5 4-5-4-6 4z"/><path d="M17 19a8.500 8.500 0 1 1 12 7.700c-2.600 1.200-3.500 2.700-3.500 5.300" fill="none" stroke-width="5"/><circle cx="25.500" cy="39.500" r="1.800" fill="currentColor"/>',
  lease: '<circle cx="29" cy="29" r="23"/><circle cx="29" cy="29" r="16.500"/><path d="M13 26h32M29 34v11M25 34l-10 3M33 34l10 3"/><circle class="a" cx="29" cy="29" r="7"/>',
  aprovacao: '<path d="M8 42h42v10H8z"/><path class="a" d="M23 42c2-9-6-13-6-22a12 12 0 0 1 24 0c0 9-8 13-6 22z"/><path d="M23.500 22a5.500 5.500 0 0 1 11 0M29 22v8M20.500 19a8.500 8.500 0 0 1 17 0" stroke="#17171b" fill="none" stroke-width="2"/>',
  isolamento: '<path d="M5 50h48"/><path d="M13 50V32h9v18M36 50V32h9v18" fill="none"/><circle cx="17.500" cy="25" r="5.500"/><circle class="a" cx="40.500" cy="25" r="5.500"/><path d="M26 6h6v44h-6z" fill="#a9cbd8" stroke="#17171b"/>',
  conferencia: '<path d="M11 10h36v43H11z"/><path class="a" d="M21 5h16v10H21z"/><path d="m17 25 3.500 3.500 6-6.500M17 38l3.500 3.500 6-6.500M32 26h9M32 39h9"/>',
  limite: '<path d="M5 44a24 24 0 1 1 48 0z"/><path class="a" d="M29 44 45.500 27A24 24 0 0 1 53 44z"/><path d="M29 44 20 26M10 34l4 2M18 24l2.500 3.500M29 20v4"/><circle cx="29" cy="44" r="3.500" fill="currentColor"/>',
  espera: '<path d="M12 6h34M12 52h34M16 6c0 13 11 15 11 23S16 39 16 52M42 6c0 13-11 15-11 23s11 10 11 23"/><path class="a" d="M20 49c2-6 6-8 9-11 3 3 7 5 9 11zM22 17h14c-2 4-5 6-7 9-2-3-5-5-7-9z"/>',
};

export class Oficina {
  readonly #fora = new Set<Peca>();
  readonly #enviar: (p: Pedido) => void;
  readonly #abrir: (semente: number) => void;
  #idioma: Idioma;
  #numero = 0;
  #leva = 0;
  readonly elevador = new Elevador(document.getElementById("elevador") as HTMLCanvasElement);
  readonly #quieto: () => boolean;
  #ultimo: Extract<Lote, { tipo: "oficina" }> | undefined;

  constructor(idioma: Idioma, enviar: (p: Pedido) => void, quieto: () => boolean, abrir: (semente: number) => void) {
    this.#idioma = idioma;
    this.#enviar = enviar;
    this.#quieto = quieto;
    this.#abrir = abrir;
    this.#e("bater-oficina").addEventListener("click", () => {
      this.#leva = (this.#leva + 1) % 5;
      this.bater();
    });
    this.falar(idioma);
  }

  #e = (id: string) => document.getElementById(id)!;

  falar(idioma: Idioma): void {
    this.#idioma = idioma;
    this.#e("pecas").replaceChildren(
      ...PECAS.map((p) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-pressed", String(!this.#fora.has(p)));
        b.innerHTML = `<svg viewBox="0 0 58 58" aria-hidden="true">${DESENHOS[p]}</svg><b></b><small></small>`;
        b.querySelector("b")!.textContent = dizer(idioma, `peca.${p}.nome`);
        b.querySelector("small")!.textContent = dizer(idioma, `peca.${p}.tecnico`);
        b.title = dizer(idioma, `peca.${p}.frase`);
        b.addEventListener("click", () => {
          if (!this.#fora.delete(p)) this.#fora.add(p);
          b.setAttribute("aria-pressed", String(!this.#fora.has(p)));
          this.#leva = 0;
          this.bater();
        });
        return b;
      }),
    );
    this.#mostrar();
  }

  bater(): void {
    this.#ultimo = undefined;
    const de = this.#leva * LEVA + 1;
    this.#enviar({ tipo: "oficina", numero: ++this.#numero, de, ate: de + LEVA, pecas: PECAS.filter((p) => !this.#fora.has(p)) });
  }

  iluminar(escuro: boolean): void {
    this.elevador.escuro = escuro;
    this.elevador.desenhar();
  }

  receber(l: Extract<Lote, { tipo: "oficina" }>): void {
    if (l.numero !== this.#numero) return;
    const comecou = !this.#ultimo;
    this.#ultimo = l;
    this.#mostrar();
    this.elevador.semCaixa = this.#fora.has("diario");
    this.elevador.bater(l.quebrou, comecou);
    if (this.#quieto()) this.elevador.assentar();
  }

  #mostrar(): void {
    const id = this.#idioma;
    const l = this.#ultimo;
    const visor = this.#e("visor");
    visor.textContent = numero(id, l?.quebrou ?? 0);
    visor.classList.toggle("ruim", !!l?.quebrou);
    this.#e("visor-de").textContent = diz(id, "visor.de", { n: numero(id, l?.feitas ?? 0) });
    const [tirada] = this.#fora;
    this.#e("visor-sem").textContent = !tirada
      ? diz(id, "oficina.inteiro")
      : this.#fora.size > 1
        ? diz(id, "oficina.menos", { n: this.#fora.size })
        : diz(id, "oficina.sem", { o: `“${dizer(id, `peca.${tirada}.nome`)}”` });
    this.#e("regras-titulo").textContent = l?.quebrou ? diz(id, "oficina.regras") : "";
    const maior = Math.max(1, ...REGRAS.map((r) => l?.regras[r] ?? 0));
    this.#e("regras").replaceChildren(
      ...REGRAS.filter((r) => l?.regras[r]).map((r) => {
        const li = document.createElement("li");
        const nome = document.createElement("span");
        nome.textContent = dizer(id, `regra.${r}`);
        const n = document.createElement("b");
        n.textContent = numero(id, l!.regras[r]!);
        const barra = document.createElement("i");
        barra.style.width = `${(l!.regras[r]! / maior) * 100}%`;
        li.append(nome, n, barra);
        return li;
      }),
    );
    if (!l || l.feitas < LEVA) return;
    const p = this.#e("oficina-laudo");
    p.textContent = this.#explicar();
    if (l.exemplo !== undefined) {
      const ver = document.createElement("button");
      ver.type = "button";
      ver.className = "link";
      ver.textContent = diz(id, "oficina.ver", { n: numero(id, l.exemplo) });
      const { exemplo } = l;
      ver.addEventListener("click", () => this.#abrir(exemplo));
      p.append(" ", ver);
    }
  }

  get fora(): Peca[] {
    return [...this.#fora];
  }

  #explicar(): string {
    const id = this.#idioma;
    const [p] = this.#fora;
    if (!p) return diz(id, "oficina.todas");
    if (this.#fora.size > 1) return diz(id, "oficina.varias");
    const frase = dizer(id, `peca.${p}.frase`);
    const n = laudo.semUmaPeca[p];
    if (n.quebrou) return `${frase} ${diz(id, "oficina.uma", { n: numero(id, n.quebrou) })}`;
    return `${frase} ${diz(id, "oficina.espera", { n: numero(id, n.pessoa), m: numero(id, laudo.blindado.pessoa) })}`;
  }
}

/** A parede de pontos: um por semente, na mesma posição para os dois agentes. */
import { diz, numero } from "./textos.ts";
import { FIM, baterUma, type Lote } from "./trabalhador.ts";
import type { Idioma } from "../src/textos.ts";

export const TOTAL = 10_000;
const COLUNAS = 125;
const LINHAS = TOTAL / COLUNAS;
/** pontos novos por milissegundo quando a página está sendo filmada */
const RITMO = 1.7;

type Nome = "comum" | "blindado";

export class Muro {
  readonly #dados: Record<Nome, Uint8Array> = { comum: new Uint8Array(TOTAL).fill(9), blindado: new Uint8Array(TOTAL).fill(9) };
  readonly #telas: Record<Nome, HTMLCanvasElement>;
  readonly #contas: Record<Nome, HTMLElement>;
  readonly #quebrou: Record<Nome, number> = { comum: 0, blindado: 0 };
  #idioma: Idioma;
  feitas = 0;
  #pintadas = 0;
  #foco = -1;
  #resto = 0;
  #quadro = 0;
  readonly #abrir: (semente: number) => void;

  constructor(idioma: Idioma, abrir: (semente: number) => void) {
    const pegar = <T extends Element>(id: string) => document.getElementById(id) as unknown as T;
    this.#idioma = idioma;
    this.#abrir = abrir;
    this.#telas = { comum: pegar("muro-comum"), blindado: pegar("muro-blindado") };
    this.#contas = { comum: pegar("conta-comum"), blindado: pegar("conta-blindado") };
    for (const nome of ["comum", "blindado"] as const) {
      const tela = this.#telas[nome];
      tela.addEventListener("pointermove", (e) => this.#focar(this.#onde(tela, e)));
      tela.addEventListener("pointerleave", () => this.#focar(-1));
      tela.addEventListener("blur", () => this.#focar(-1));
      tela.addEventListener("click", (e) => this.#escolher(this.#perto(nome, this.#onde(tela, e))));
      tela.addEventListener("keydown", (e) => {
        const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUNAS, ArrowUp: -COLUNAS }[e.key];
        if (passo) this.#mover(Math.min(this.feitas - 1, Math.max(0, this.#foco < 0 ? 0 : this.#foco + passo)));
        else if (e.key === "Enter" || e.key === " ") this.#escolher(this.#foco);
        else return;
        e.preventDefault();
      });
    }
  }

  receber(l: Extract<Lote, { tipo: "parede" }>): void {
    this.#dados.comum.set(l.comum, l.de - 1);
    this.#dados.blindado.set(l.blindado, l.de - 1);
    this.feitas = Math.max(this.feitas, l.de - 1 + l.comum.length);
    this.#quadro ||= requestAnimationFrame(() => ((this.#quadro = 0), this.#pintar()));
  }

  /** Na filmagem não há worker: cada quadro bate a sua parte, sempre a mesma. */
  avancar(ms: number): void {
    this.#resto += ms * RITMO;
    for (; this.#resto >= 1 && this.feitas < TOTAL; this.#resto--, this.feitas++) [this.#dados.comum[this.feitas], this.#dados.blindado[this.feitas]] = baterUma(this.feitas + 1);
    this.#pintar();
  }

  get quebraram(): Readonly<Record<Nome, number>> {
    return this.#quebrou;
  }

  falar(idioma: Idioma): void {
    this.#idioma = idioma;
    this.#contar();
  }

  repintar(): void {
    this.#pintadas = 0;
    this.#quebrou.comum = this.#quebrou.blindado = 0;
    this.#pintar();
  }

  #onde(tela: HTMLCanvasElement, e: MouseEvent): number {
    const c = tela.getBoundingClientRect();
    const x = Math.floor(((e.clientX - c.left) / c.width) * COLUNAS);
    const y = Math.floor(((e.clientY - c.top) / c.height) * LINHAS);
    const i = y * COLUNAS + x;
    return x >= 0 && x < COLUNAS && y >= 0 && i < this.feitas ? i : -1;
  }

  /** Dedo não acerta ponto de três pixels: vale o vermelho mais próximo do toque. */
  #perto(nome: Nome, i: number): number {
    if (i < 0) return i;
    const d = this.#dados[nome];
    const [x, y] = [i % COLUNAS, Math.floor(i / COLUNAS)];
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
      const j = (y + dy) * COLUNAS + x + dx;
      if (x + dx >= 0 && x + dx < COLUNAS && d[j] === FIM.quebrou) return j;
    }
    return i;
  }

  /** Pelo teclado, quem não vê os pontos ouve o que cada um é. */
  #mover(i: number): void {
    this.#focar(i);
    const fim = (["sozinho", "pessoa", "quebrou"] as const)[this.#dados.comum[i]!];
    document.getElementById("muro-fala")!.textContent = `${diz(this.#idioma, "semente")} ${i + 1}: ${diz(this.#idioma, `muro.${fim ?? "sozinho"}`)}`;
  }

  #escolher(i: number): void {
    if (i >= 0) this.#abrir(i + 1);
  }

  #focar(i: number): void {
    if (i === this.#foco) return;
    const antes = this.#foco;
    this.#foco = i;
    for (const nome of ["comum", "blindado"] as const) {
      const c = this.#telas[nome].getContext("2d")!;
      // limpa a moldura antiga repintando os vizinhos
      if (antes >= 0) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) this.#ponto(c, nome, antes + y * COLUNAS + x, true);
      if (i < 0) continue;
      const k = this.#telas[nome].width / COLUNAS;
      c.lineWidth = Math.max(2, k * 0.35);
      c.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--tinta");
      c.strokeRect((i % COLUNAS) * k - k * 0.7, Math.floor(i / COLUNAS) * k - k * 0.7, k * 2.4, k * 2.4);
    }
    this.#contar();
  }

  #ponto(c: CanvasRenderingContext2D, nome: Nome, i: number, limpar = false): void {
    if (i < 0 || i >= TOTAL) return;
    const k = this.#telas[nome].width / COLUNAS;
    const x = (i % COLUNAS) * k;
    const y = Math.floor(i / COLUNAS) * k;
    if (limpar) c.clearRect(x - 0.5, y - 0.5, k + 1, k + 1);
    const v = this.#dados[nome][i];
    if (v === 9) return;
    c.fillStyle = v === FIM.quebrou ? "#d3281c" : v === FIM.pessoa ? "#e0a800" : "#93b59a";
    const t = v === FIM.quebrou ? 0.86 : 0.62;
    c.fillRect(x + (k * (1 - t)) / 2, y + (k * (1 - t)) / 2, k * t, k * t);
  }

  #pintar(): void {
    for (const nome of ["comum", "blindado"] as const) {
      const tela = this.#telas[nome];
      const largura = Math.round(tela.clientWidth * Math.min(2, devicePixelRatio || 1));
      const c = tela.getContext("2d")!;
      if (largura && tela.width !== largura) {
        tela.width = largura;
        tela.height = Math.round((largura / COLUNAS) * LINHAS);
        for (let i = 0; i < this.#pintadas; i++) this.#ponto(c, nome, i);
      }
      if (!this.#pintadas) c.clearRect(0, 0, tela.width, tela.height);
      for (let i = this.#pintadas; i < this.feitas; i++) {
        this.#ponto(c, nome, i);
        if (this.#dados[nome][i] === FIM.quebrou) this.#quebrou[nome]++;
      }
    }
    this.#pintadas = this.feitas;
    this.#contar();
  }

  #contar(): void {
    const id = this.#idioma;
    for (const nome of ["comum", "blindado"] as const) {
      const forte = document.createElement("strong");
      forte.textContent = numero(id, this.#quebrou[nome]);
      forte.classList.toggle("zero", !this.#quebrou[nome]);
      const semente = this.#foco >= 0 ? `${diz(id, "semente").toLowerCase()} ${this.#foco + 1}` : diz(id, "conta.de", { n: numero(id, this.feitas) });
      this.#contas[nome].replaceChildren(forte, ` ${semente}`);
      this.#telas[nome].setAttribute("aria-label", diz(id, "muro.rotulo", { n: numero(id, this.feitas), nome: diz(id, `nome.${nome}`), q: numero(id, this.#quebrou[nome]) }));
    }
  }
}

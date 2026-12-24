/**
 * A lataria que amassa de verdade: uma grade de massas ligadas por molas que cedem.
 *
 * Quando a mola passa do limite, ela fica do tamanho novo para sempre. O desenho do carro inteiro
 * passa por esta grade (`dobra`), então porta, vidro e capô entortam junto com o metal.
 */
import { criarSorteio, type Sorteio } from "../src/sorteio.ts";

export const COMPRIMENTO = 150;
const COLUNAS = 16;
const LINHAS = 6;
const BASE = 6;
const TOPO = 64;
const PASSO_X = COMPRIMENTO / (COLUNAS - 1);
const PASSO_Y = (TOPO - BASE) / (LINHAS - 1);
const N = COLUNAS * LINHAS;
/** o mínimo que um gomo ocupa depois de esmagado */
const GOMO = PASSO_X * 0.33;

export interface Metal {
  /** onde acaba a cabine e começa a zona de amassar, de 0 (traseira) a 1 (frente) */
  cabine: number;
  /** quanto a cabine aguenta antes de entortar */
  rigida: number;
}
/** Mesmo carro, mesma batida. Só muda o que tem em volta de quem está dentro. */
export const COMUM: Metal = { cabine: 0.3, rigida: 0.02 };
export const BLINDADO: Metal = { cabine: 0.72, rigida: 1 };

export class Lata {
  readonly x = new Float32Array(N);
  readonly y = new Float32Array(N);
  readonly #ax = new Float32Array(N);
  readonly #ay = new Float32Array(N);
  /** a forma de descanso, que muda quando o metal cede */
  readonly #cx = new Float32Array(N);
  readonly #cy = new Float32Array(N);
  readonly #cede = new Float32Array(N);
  readonly #molas: { a: number; b: number; r: number; r0: number; dura: number; cede: number }[] = [];
  readonly #sorte: Sorteio;
  #resto = 0;

  constructor(metal: Metal, semente: number) {
    this.#sorte = criarSorteio(semente, "lata");
    for (let c = 0; c < COLUNAS; c++)
      for (let l = 0; l < LINHAS; l++) {
        const i = c * LINHAS + l;
        this.x[i] = this.#ax[i] = this.#cx[i] = c * PASSO_X;
        this.y[i] = this.#ay[i] = this.#cy[i] = BASE + l * PASSO_Y;
        const f = c / (COLUNAS - 1);
        const naCabine = f > 0.1 && f < metal.cabine;
        this.#cede[i] = naCabine ? 0.6 + metal.rigida * 60 : 0.5;
      }
    const ligar = (a: number, b: number, dura: number) => {
      const r = Math.hypot(this.x[b]! - this.x[a]!, this.y[b]! - this.y[a]!);
      const f = Math.floor(a / LINHAS) / (COLUNAS - 1);
      const firme = f > 0.1 && f < metal.cabine;
      this.#molas.push({ a, b, r, r0: r, dura, cede: firme ? 0.03 + metal.rigida : 0.03 });
    };
    for (let c = 0; c < COLUNAS; c++)
      for (let l = 0; l < LINHAS; l++) {
        const i = c * LINHAS + l;
        if (l + 1 < LINHAS) ligar(i, i + 1, 0.9);
        if (c + 1 < COLUNAS) ligar(i, i + LINHAS, 0.8);
        if (c + 1 < COLUNAS && l + 1 < LINHAS) {
          ligar(i, i + LINHAS + 1, 0.45);
          ligar(i + 1, i + LINHAS, 0.45);
        }
        if (l + 2 < LINHAS) ligar(i, i + 2, 0.3);
      }
  }

  /**
   * Anda a física. `frente` e `tras` são as paredes, no lugar em que o carro as vê; `freada` empurra
   * a massa para a frente enquanto o carro para.
   */
  passo(ms: number, frente = Infinity, tras = -Infinity, freada = 0): void {
    this.#resto += Math.min(ms, 60);
    while (this.#resto >= 4) {
      this.#resto -= 4;
      this.#miudo(frente, tras, freada);
    }
  }

  #miudo(frente: number, tras: number, freada: number): void {
    const { x, y } = this;
    for (let i = 0; i < N; i++) {
      const vx = (x[i]! - this.#ax[i]!) * 0.86;
      const vy = (y[i]! - this.#ay[i]!) * 0.86;
      this.#ax[i] = x[i]!;
      this.#ay[i] = y[i]!;
      x[i] = x[i]! + vx + (this.#cx[i]! - x[i]!) * 0.045 + freada * 0.012;
      y[i] = y[i]! + vy + (this.#cy[i]! - y[i]!) * 0.045;
    }
    for (let volta = 0; volta < 3; volta++) {
      for (const m of this.#molas) {
        const dx = x[m.b]! - x[m.a]!;
        const dy = y[m.b]! - y[m.a]!;
        const d = Math.hypot(dx, dy) || 0.001;
        const puxa = ((d - m.r) / d) * 0.5 * m.dura;
        x[m.a] = x[m.a]! + dx * puxa;
        y[m.a] = y[m.a]! + dy * puxa;
        x[m.b] = x[m.b]! - dx * puxa;
        y[m.b] = y[m.b]! - dy * puxa;
        const torta = (d - m.r) / m.r0;
        if (volta === 2 && Math.abs(torta) > m.cede) m.r = Math.max(m.r0 * 0.3, m.r + (d - m.r) * 0.3);
      }
      for (let i = 0; i < N; i++) {
        // chapa amassada ainda ocupa lugar: cada gomo empurra o de trás, e assim nasce a sanfona
        const limite = frente - (COLUNAS - 1 - Math.floor(i / LINHAS)) * GOMO;
        if (x[i]! > limite) {
          x[i] = limite - this.#sorte.numero() * 0.8;
          y[i] = y[i]! + (this.#sorte.numero() - 0.5) * 0.9;
        }
        if (x[i]! < tras) {
          x[i] = tras + this.#sorte.numero() * 0.8;
          y[i] = y[i]! + (this.#sorte.numero() - 0.5) * 0.9;
        }
        if (y[i]! < 3) y[i] = 3;
      }
    }
    // chapa apertada demais não encurta: dobra, uma crista para cima e um vale para baixo
    for (let i = LINHAS; i < N; i++) {
      const aperto = this.aperto(i);
      if (aperto < 0.3) continue;
      const c = Math.floor(i / LINHAS);
      const l = i % LINHAS;
      // a dobra parte da altura de fábrica, então cresce até um limite e não levanta o carro
      const dobrada = BASE + l * PASSO_Y + (c % 2 ? 13 : -15) * (aperto - 0.3) * (0.15 + l / LINHAS);
      y[i] = y[i]! + (dobrada - y[i]!) * 0.12;
    }
    for (let i = 0; i < N; i++) {
      const dx = x[i]! - this.#cx[i]!;
      const dy = y[i]! - this.#cy[i]!;
      if (Math.hypot(dx, dy) > this.#cede[i]!) {
        this.#cx[i] = this.#cx[i]! + dx * 0.22;
        this.#cy[i] = this.#cy[i]! + dy * 0.22;
      }
    }
  }

  /** Um solavanco em um ponto só, para a peça que se solta e para o carro que roda demais. */
  tranco(coluna: number, linha: number, dx: number, dy: number): void {
    const i = Math.min(COLUNAS - 1, coluna) * LINHAS + Math.min(LINHAS - 1, linha);
    this.x[i] = this.x[i]! + dx;
    this.y[i] = this.y[i]! + dy;
  }

  /** Leva um ponto do desenho original para onde ele está agora. */
  dobra(px: number, py: number, saida: [number, number] = [0, 0]): [number, number] {
    const u = Math.min(COLUNAS - 1.001, Math.max(0, px / PASSO_X));
    const v = Math.min(LINHAS - 1.001, Math.max(0, (py - BASE) / PASSO_Y));
    const c = Math.floor(u);
    const l = Math.floor(v);
    const fu = u - c;
    const fv = v - l;
    const i = c * LINHAS + l;
    const a = (1 - fu) * (1 - fv);
    const b = fu * (1 - fv);
    const d = (1 - fu) * fv;
    const e = fu * fv;
    // o que passa da borda da grade anda junto com ela
    const sobraX = px - (c + fu) * PASSO_X;
    const sobraY = py - (BASE + (l + fv) * PASSO_Y);
    saida[0] = a * this.x[i]! + b * this.x[i + LINHAS]! + d * this.x[i + 1]! + e * this.x[i + LINHAS + 1]! + sobraX;
    saida[1] = a * this.y[i]! + b * this.y[i + LINHAS]! + d * this.y[i + 1]! + e * this.y[i + LINHAS + 1]! + sobraY;
    return saida;
  }

  /** Quanto este ponto está espremido contra o vizinho de trás: 0 solto, 1 esmagado. */
  aperto(i: number): number {
    return 1 - (this.x[i]! - this.x[i - LINHAS]!) / PASSO_X;
  }

  /** As dobras da chapa: uma linha por coluna espremida, para quem desenha. */
  *vincos(): Generator<{ forca: number; crista: boolean; pontos: [number, number][] }> {
    for (let c = 1; c < COLUNAS; c++) {
      let forca = 0;
      for (let l = 0; l < LINHAS; l++) forca += Math.max(0, this.aperto(c * LINHAS + l)) / LINHAS;
      if (forca < 0.22) continue;
      yield { forca: Math.min(1, forca), crista: c % 2 === 1, pontos: Array.from({ length: LINHAS }, (_, l) => [this.x[c * LINHAS + l]!, this.y[c * LINHAS + l]!]) };
    }
  }

  /** a ponta da frente, no tamanho de agora */
  get frente(): number {
    let maior = 0;
    for (let l = 0; l < LINHAS; l++) maior = Math.max(maior, this.x[(COLUNAS - 1) * LINHAS + l]!);
    return maior;
  }
}

/** Uma pista do laboratório: a câmera, a parede, o carro, o obstáculo e o que voa. */
import { criarSorteio, type Sorteio } from "../src/sorteio.ts";
import type { Corrida } from "../src/simulador.ts";
import { Boneco, PINTURAS, alvoReto, desenharCarro, desenharRoda } from "./carro.ts";
import { BLINDADO, COMPRIMENTO, COMUM, Lata } from "./lata.ts";
import { LARGURA, desenharObstaculo, voltaRedonda } from "./obstaculos.ts";
import type { Choque, Roteiro } from "./roteiro.ts";

/** onde a frente do carro está quando a tarefa ainda não andou nada, e quando terminou */
const INICIO = 172;
const PERCURSO = 660;
const MUNDO = 900;
/** quanto do mundo cabe na altura: o maior obstáculo mais o chão */
const ALTURA = 148;
const PASSO = 8;
const mundo = (x: number) => INICIO + x * PERCURSO;
const suave = (n: number) => n * n * (3 - 2 * n);
/** depois do fim a fita acabou, mas a fumaça ainda precisa se desfazer */
export const SOBRA = 2700;
const entre = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

interface Solta {
  x: number;
  y: number;
  vx: number;
  vy: number;
  giro: number;
  vg: number;
  tipo: "vidro" | "chapa" | "roda" | "capo" | "poeira" | "nota" | "fumaca";
  cor: string;
  tam: number;
  vida: number;
}

class Corpo {
  readonly lata: Lata;
  readonly boneco: Boneco;
  x: number;
  giro = 0;
  estrago = 0;
  /** quanto o carro inteiro encolheu na frente, em unidades de desenho */
  amasso = 0;
  amassoTras = 0;
  altura = 0;
  inclina = 0;
  semRoda = false;
  semCapo = false;

  constructor(resiste: boolean, semente: number, x: number) {
    this.lata = new Lata(resiste ? BLINDADO : COMUM, semente);
    this.boneco = new Boneco(resiste);
    this.x = x;
  }
}

export interface Textos {
  nome: string;
  semente: string;
  quadros: string;
  estacoes: readonly string[];
  escuro: boolean;
}

export class Pista {
  readonly #tela: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #blindado: boolean;
  textos: Textos;
  #largura = 0;
  #alto = 0;
  #roteiro: Roteiro | undefined;
  #semente = 0;
  #resiste = false;
  #semCaixa = false;
  #sorte: Sorteio = criarSorteio(0, "cena");
  #corpos: Corpo[] = [];
  #soltas: Solta[] = [];
  #t = 0;
  #resto = 0;
  #zoom = 1;
  #cam = 0;
  #tremor = 0;
  #voltas = 0;
  #fundo: HTMLCanvasElement | undefined;
  #fundoDe = "";

  constructor(tela: HTMLCanvasElement, blindado: boolean, textos: Textos) {
    this.#tela = tela;
    this.#ctx = tela.getContext("2d")!;
    this.#blindado = blindado;
    this.textos = textos;
  }

  get t(): number {
    return this.#t;
  }
  get parada(): boolean {
    return this.#t >= (this.#roteiro?.duracao ?? 0) + SOBRA;
  }

  carregar(corrida: Corrida, roteiro: Roteiro, semCaixa = false): void {
    this.#semCaixa = semCaixa;
    this.#roteiro = roteiro;
    this.#semente = corrida.semente;
    this.#sorte = criarSorteio(corrida.semente, "cena");
    // sem uma peça que fazia falta, a gaiola do blindado cede como a do outro
    this.#resiste = this.#blindado && corrida.fim !== "quebrou";
    this.#corpos = [new Corpo(this.#resiste, corrida.semente, 0)];
    this.#soltas = [];
    this.#t = this.#resto = 0;
    this.#zoom = 1;
    this.#cam = 0;
    this.#tremor = 0;
    this.#voltas = 0;
  }

  medir(): void {
    const c = this.#tela.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.#largura = c.width;
    this.#alto = c.height;
    this.#tela.width = Math.round(c.width * dpr);
    this.#tela.height = Math.round(c.height * dpr);
    this.#fundoDe = "";
  }

  /** Sempre em passos do mesmo tamanho: a mesma semente dá o mesmo filme em qualquer tela. */
  avancar(ms: number): void {
    this.#resto += ms;
    while (this.#resto >= PASSO) {
      this.#resto -= PASSO;
      this.#tique();
    }
  }

  // ---------- o que acontece ----------

  #tique(): void {
    const r = this.#roteiro;
    if (!r || this.parada) return;
    this.#t += PASSO;
    const t = this.#t;
    const lenta = r.choques.find((c) => t >= c.tela && t < c.tela + c.lento);
    // na câmera lenta a física anda devagar, mas o relógio da página não
    const passo = lenta ? PASSO * 0.34 : PASSO;

    if (r.corpos[1] && !this.#corpos[1] && t >= r.corpos[1].entra) this.#corpos[1] = new Corpo(this.#resiste, this.#semente + 1, -0.35);

    for (const [i, corpo] of this.#corpos.entries()) this.#mover(corpo, i as 0 | 1, passo);
    for (const c of r.choques) this.#bater(c, passo);
    this.#rolar(passo);

    for (const s of this.#soltas) {
      const q = passo / 16;
      s.vida -= passo;
      s.x += s.vx * q;
      s.y += s.vy * q;
      s.giro += s.vg * q;
      if (s.tipo === "fumaca" || s.tipo === "poeira") {
        s.vx = s.vx * 0.975 ** q - 0.006 * q;
        s.vy = s.vy * 0.985 ** q + 0.006 * q;
        s.tam += 0.11 * q;
        continue;
      }
      s.vy -= 0.34 * q;
      const chao = s.tipo === "roda" ? 13 : s.tam * 0.4;
      if (s.y < chao) {
        s.y = chao;
        s.vy = Math.abs(s.vy) < 1 ? 0 : -s.vy * 0.36;
        s.vx *= s.tipo === "roda" ? 0.985 : 0.72;
        s.vg = s.tipo === "roda" ? -s.vx / 13 : s.vg * 0.5;
      }
    }
    this.#soltas = this.#soltas.filter((s) => s.vida > 0);

    // a câmera chega perto na batida e volta
    this.#zoom += ((lenta && lenta.vez < 3 && lenta.obstaculo !== "loop" ? this.#aproxima() : 1) - this.#zoom) * (lenta ? 0.05 : 0.02);
    const alvo = lenta ? mundo(lenta.x) - 10 : mundo(this.#corpos[0]!.x) - 60;
    this.#cam += (alvo - this.#cam) * (this.#t < 60 ? 1 : 0.09);
    this.#tremor *= 0.93;
  }

  #mover(corpo: Corpo, i: 0 | 1, passo: number): void {
    const quadros = this.#roteiro!.corpos[i]!.quadros;
    const t = this.#t;
    let a = quadros[0]!;
    let b = a;
    for (const q of quadros) {
      if (q.tela <= t) a = b = q;
      else {
        b = q;
        break;
      }
    }
    const antes = corpo.x;
    if (a === b) corpo.x = a.x;
    else if (b.como === "guincho") {
      const n = entre((t - a.tela) / (b.tela - a.tela));
      // prende, sobe, leva e solta
      corpo.altura = 34 * suave(entre(n / 0.25)) * (1 - suave(entre((n - 0.78) / 0.22)));
      corpo.x = a.x + (b.x - a.x) * suave(entre((n - 0.2) / 0.6));
      corpo.inclina += (-0.16 * Math.sin(n * Math.PI) - corpo.inclina) * 0.1;
    } else {
      // depois de amassado o carro espera a cena acabar e só então anda
      const anda = Math.min(b.tela - a.tela, Math.max(260, Math.abs(b.x - a.x) * 3500));
      const n = entre((t - (b.tela - anda)) / anda);
      corpo.x = a.x + (b.x - a.x) * n;
    }
    if (corpo.altura > 0 && b.como !== "guincho") corpo.altura = 0;
    const andou = (corpo.x - antes) * PERCURSO;
    corpo.giro += corpo.altura > 1 ? 0 : andou / 13;
    if (b.como !== "guincho") corpo.inclina += ((corpo.estrago > 0.6 ? (corpo.semRoda ? 0.045 : 0.02) + (andou > 0.3 ? Math.sin(t / 38) * 0.008 : 0) : 0) - corpo.inclina) * 0.08;

    corpo.lata.passo(passo, COMPRIMENTO - corpo.amasso, corpo.amassoTras, 0);
    corpo.boneco.passo(passo, 0);
    if (corpo.estrago > 0.6 && t % 120 < PASSO && t < this.#roteiro!.duracao) {
      const s = this.#sorte;
      this.#soltar("fumaca", mundo(corpo.x) - 30 - corpo.amasso * 0.4 + s.numero() * 16, 40, (s.numero() - 0.62) * 0.7, 0.5 + s.numero() * 0.35, 4 + s.numero() * 5, 2200 + s.numero() * 500);
    }
  }

  #bater(c: Choque, passo: number): void {
    const t = this.#t - c.tela;
    if (t < 0 || t > c.lento) return;
    const corpo = this.#corpos[c.corpo];
    if (!corpo) return;
    const forca = c.grave ? (c.vez === 1 ? 1 : 0.35) : c.vez === 1 ? 0.5 : 0.12;
    const n = entre(t / (c.lento * 0.55));
    const quanto = 1 - (1 - n) ** 2.2;
    const porTras = c.obstaculo === "clique-duplo" || c.obstaculo === "entrega-dupla";
    const base = c.vez === 1 ? 0 : -1;
    if (c.obstaculo !== "loop") {
      const alvo = (c.vez === 1 ? 66 : 14) * forca * quanto;
      if (base === 0) corpo.amasso = Math.max(corpo.amasso, alvo);
      else corpo.amasso += (14 * forca * passo) / (c.lento * 0.2);
      if (porTras && this.#corpos[0]) this.#corpos[0].amassoTras = Math.max(this.#corpos[0].amassoTras, 44 * forca * quanto);
    }
    // o corpo de quem está dentro continua andando quando o carro para
    const freada = n < 1 ? (1 - n) * 2.1 * Math.min(1, forca + 0.25) : 0;
    for (const alvo of porTras ? [corpo, this.#corpos[0]!] : [corpo]) {
      alvo.boneco.passo(passo, freada);
      if (this.#resiste) alvo.boneco.bolsa = Math.min(1, alvo.boneco.bolsa + 0.05);
      else if (c.grave) alvo.boneco.solto = Math.max(alvo.boneco.solto, suave(n));
      alvo.estrago = Math.max(alvo.estrago, c.grave ? n : Math.min(0.5, n * 0.5));
    }
    if (t < PASSO) {
      this.#tremor = 5 * forca;
      const ponta = mundo(c.x) - 4;
      const s = this.#sorte;
      const muitas = Math.round(10 + 46 * forca);
      for (let i = 0; i < muitas; i++) this.#soltar(i % 3 ? "vidro" : "chapa", ponta - s.numero() * 46, 16 + s.numero() * 40, (s.numero() - 0.62) * 9 * (0.5 + forca), 1.5 + s.numero() * 7 * (0.5 + forca * 0.6), 2 + s.numero() * 4.5, 9000);
      for (let i = 0; i < 9; i++) this.#soltar("poeira", ponta - s.numero() * 40, 1 + s.numero() * 6, (s.numero() - 0.7) * 5, s.numero() * 0.5, 3 + s.numero() * 5, 1300);
    }
    if (c.grave && c.vez === 1 && n > 0.3 && !corpo.semCapo) {
      corpo.semCapo = true;
      this.#soltar("capo", mundo(c.x) - 40, 48, -3.4, 8.2, 34, 60000);
    }
    if (c.grave && c.vez === 1 && n > 0.45 && !corpo.semRoda) {
      corpo.semRoda = true;
      this.#soltar("roda", mundo(c.x) - 34, 16, -5.6, 5.2, 13, 60000);
    }
  }

  #rolar(passo: number): void {
    const rolo = this.#roteiro?.rolo;
    if (!rolo || this.#t < rolo.de || this.#t > rolo.ate) return;
    const n = (this.#t - rolo.de) / (rolo.ate - rolo.de);
    const corpo = this.#corpos[0]!;
    this.#voltas = Math.max(1, Math.round(rolo.voltas * (rolo.voltas > 6 ? n ** 1.7 : n)));
    corpo.giro += passo * (0.012 + (rolo.solta ? 0.02 : 0.09) * n);
    corpo.inclina = Math.sin(this.#t / 21) * 0.006 * (1 + n * (rolo.solta ? 0 : 3));
    if (!rolo.solta && this.#t % 40 < PASSO) this.#soltar("fumaca", mundo(corpo.x) - 32, 8, -0.7, 0.4 + n, 4 + n * 7, 1500);
  }

  #soltar(tipo: Solta["tipo"], x: number, y: number, vx: number, vy: number, tam: number, vida: number): void {
    if (this.#soltas.length > 190 && tipo !== "roda" && tipo !== "capo") return;
    const p = PINTURAS[this.#blindado ? "blindado" : "comum"];
    const cor = tipo === "vidro" ? "#a9cbd8" : tipo === "chapa" ? p.cor : p.luz;
    this.#soltas.push({ tipo, x, y, vx, vy, tam, vida, cor, giro: this.#sorte.numero() * 6, vg: (this.#sorte.numero() - 0.5) * 0.7 });
  }

  // ---------- o que se vê ----------

  desenhar(): void {
    const r = this.#roteiro;
    const c = this.#ctx;
    const L = this.#largura;
    const A = this.#alto;
    if (!r || !L) return;
    const dpr = this.#tela.width / L;
    const escala = this.#base() * this.#zoom;
    const chao = A - 27 * escala;
    const visivel = L / escala;
    const cheia = L / (escala / this.#zoom) >= MUNDO - 2;
    const centro = cheia ? MUNDO / 2 + (this.#cam - MUNDO / 2) * entre((this.#zoom - 1) / 0.32) : this.#cam;
    const esquerda = entre(centro - visivel / 2, 0, Math.max(0, MUNDO - visivel));
    const treme = this.#tremor * Math.sin(this.#t * 0.9);

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ox = -esquerda * escala;
    this.#pintarFundo(c, L, A, chao, escala, ox);
    this.#pintarEstacoes(c, escala, ox, chao, r);

    c.save();
    c.translate(ox + treme, chao + treme * 0.5);
    c.scale(escala, escala);
    const e = this.textos.escuro;

    // obstáculos: sobem do chão e descem de novo depois da batida
    for (const k of r.choques) {
      if (k.obstaculo === "clique-duplo" || k.obstaculo === "entrega-dupla") continue;
      const t = this.#t - k.tela;
      const sobe = k.obstaculo === "loop" ? 1 : k.vez === 1 ? 1 : suave(entre((t + 420) / 260));
      const desce = k.obstaculo === "loop" ? 0 : suave(entre((t - k.lento - 60) / 420));
      const h = 118 * (1 - sobe * (1 - desce));
      if (h > 117) continue;
      c.save();
      c.beginPath();
      c.rect(mundo(k.x) - 40, -240, 180, 242);
      c.clip();
      // o que leva a pancada também sente
      const recuo = t > 0 ? 5 * Math.exp(-t / 260) * Math.cos(t / 55) : 0;
      c.translate(mundo(k.x) - (k.obstaculo === "loop" ? 118 : 0) + recuo, h);
      if (k.obstaculo !== "loop") desenharObstaculo(c, k.obstaculo, { t: this.#t / 1000, bateu: entre(t / 500), dados: k.dados });
      c.restore();
    }
    if (r.rolo) this.#desenharRolo(c, r.rolo.x, r.rolo);

    for (const [i, corpo] of this.#corpos.entries()) {
      const ultima = r.gravacoes.findLast((g) => this.#t >= g);
      const leitura = r.leituras.findLast((g) => this.#t >= g);
      const brilho = Math.max(ultima === undefined ? 0 : 1 - (this.#t - ultima) / 450, leitura === undefined ? 0 : 1 - (this.#t - leitura) / 900);
      c.save();
      // a frente encosta no obstáculo; o que amassou, a traseira andou
      c.translate(mundo(corpo.x) - (COMPRIMENTO - corpo.amasso) * 1, -corpo.altura);
      if (corpo.altura > 0.5) this.#desenharGuincho(c, corpo, A / escala);
      c.rotate(corpo.inclina);
      desenharCarro(c, corpo.lata, corpo.boneco, {
        pintura: PINTURAS[this.#blindado ? "blindado" : "comum"],
        estrago: corpo.estrago,
        giroDaRoda: corpo.giro,
        semRoda: corpo.semRoda,
        semCapo: corpo.semCapo,
        aceso: corpo.estrago < 0.1,
        gravando: Math.max(0, brilho) * 5,
        escuro: e,
        semCaixa: this.#semCaixa,
      });
      if (brilho > 0 && this.#blindado && i === (r.corpos[1]?.espera && this.#t > r.corpos[1].entra + 1200 && leitura ? 1 : 0)) {
        c.beginPath();
        c.arc(16, -31, 8 + (1 - brilho) * 26, 0, 7);
        c.lineWidth = 3 * brilho;
        c.strokeStyle = "#f07a1c";
        c.stroke();
      }
      c.restore();
      if (i === 1 && r.corpos[1]?.espera) this.#desenharCancela(c, mundo(corpo.x) + 10, entre((this.#t - r.corpos[1].entra - 300) / 350));
    }

    for (const s of this.#soltas) this.#desenharSolta(c, s);
    if (r.rolo && this.#t > r.rolo.de && (this.#t < r.rolo.ate + 700 || this.#corpos[0]!.x < r.rolo.x + 0.01)) this.#desenharVoltas(c, mundo(r.rolo.x) - 75);
    this.#desenharNotas(c, r);
    c.restore();

    this.#desenharCamera(c, L, A, r);
  }

  #base(): number {
    return Math.max(this.#alto / ALTURA, this.#largura >= 560 ? this.#largura / MUNDO : 0);
  }

  /** Quanto a câmera chega perto na batida, sem cortar o obstáculo em tela baixa. */
  #aproxima(): number {
    return entre(this.#alto / (this.#base() * 124), 1, this.#largura < 560 ? 1.12 : 1.32);
  }

  #pintarFundo(c: CanvasRenderingContext2D, L: number, A: number, chao: number, escala: number, ox: number): void {
    const { escuro, nome } = this.textos;
    // a parede é cara de desenhar e quase nunca muda: fica guardada
    const de = `${L} ${A} ${escuro} ${nome}`;
    const base = Math.max(A / ALTURA, L >= 560 ? L / MUNDO : 0);
    const chaoBase = A - 27 * base;
    const k = Math.min(2, devicePixelRatio || 1) * 1.15;
    if (this.#fundoDe !== de) {
      this.#fundoDe = de;
      this.#fundo ??= document.createElement("canvas");
      this.#fundo.width = MUNDO * base * k;
      this.#fundo.height = A * k;
      const f = this.#fundo.getContext("2d")!;
      f.setTransform(base * k, 0, 0, base * k, 0, chaoBase * k);
      this.#pintarParede(f, chaoBase / base, 27);
    }
    const z = escala / base;
    c.fillStyle = escuro ? "#0e0f12" : "#e9e7e0";
    c.fillRect(0, 0, L, A);
    c.drawImage(this.#fundo!, ox, chao - chaoBase * z, MUNDO * base * z, A * z);
    // a luz: no escuro, só a pista acesa
    const foco = ox + mundo(this.#corpos[0]?.x ?? 0) * escala - 50;
    const luz = c.createRadialGradient(foco, chao - A * 0.2, 10, foco, chao - A * 0.2, Math.max(260, L * 0.42));
    if (escuro) {
      luz.addColorStop(0, "rgba(14,15,18,0)");
      luz.addColorStop(0.45, "rgba(14,15,18,.25)");
      luz.addColorStop(1, "rgba(14,15,18,.8)");
    } else {
      luz.addColorStop(0, "rgba(255,255,255,.5)");
      luz.addColorStop(1, "rgba(255,255,255,0)");
    }
    c.fillStyle = luz;
    c.fillRect(0, 0, L, A);
  }

  #pintarParede(f: CanvasRenderingContext2D, alto: number, fundo: number): void {
    const { escuro, nome } = this.textos;
    const parede = f.createLinearGradient(0, -alto, 0, 0);
    parede.addColorStop(0, escuro ? "#4b4d52" : "#ffffff");
    parede.addColorStop(1, escuro ? "#7d7e80" : "#e4e2da");
    f.fillStyle = parede;
    f.fillRect(0, -alto, MUNDO, alto);
    // placas da parede e seus parafusos
    f.lineWidth = 1;
    f.strokeStyle = "rgba(20,20,30,.13)";
    for (let x = 0; x <= MUNDO; x += 90) {
      f.beginPath();
      f.moveTo(x, -alto);
      f.lineTo(x, 0);
      f.stroke();
    }
    f.beginPath();
    f.moveTo(0, -84);
    f.lineTo(MUNDO, -84);
    f.stroke();
    // o nome, pintado com molde
    f.font = "70px 'Saira Stencil One'";
    f.textBaseline = "alphabetic";
    f.textAlign = "left";
    f.fillStyle = escuro ? "rgba(255,255,255,.16)" : "rgba(23,23,27,.1)";
    f.fillText(nome.toUpperCase(), 16, -28);
    for (const x of [450, 810]) alvoReto(f, x, -64, 9);
    // o chão
    const piso = f.createLinearGradient(0, 0, 0, fundo);
    piso.addColorStop(0, escuro ? "#8b8a86" : "#cfcdc5");
    piso.addColorStop(1, escuro ? "#a3a29d" : "#e3e1d9");
    f.fillStyle = piso;
    f.fillRect(0, 0, MUNDO, fundo);
    f.strokeStyle = "rgba(20,20,30,.2)";
    for (let x = -300; x < MUNDO + 300; x += 45) {
      f.beginPath();
      f.moveTo(x, 0);
      f.lineTo(MUNDO / 2 + (x - MUNDO / 2) * 1.16, fundo);
      f.stroke();
    }
    // a fita métrica no pé da parede
    for (let x = 0; x < MUNDO; x += 15) {
      f.fillStyle = (x / 15) % 2 ? "#17171b" : "#ffcc00";
      f.fillRect(x, -6, 15, 6);
    }
    f.lineWidth = 1.2;
    f.strokeStyle = "#17171b";
    f.strokeRect(-2, -6, MUNDO + 4, 6);
  }

  /** As estações da tarefa no chão. Acendem quando o carro passa, e a do dinheiro conta as vezes. */
  #pintarEstacoes(c: CanvasRenderingContext2D, escala: number, ox: number, chao: number, r: Roteiro): void {
    const { estacoes } = this.textos;
    const onde = [0.15, 0.3, 0.45, 0.55, 0.75, 0.92];
    const foi = Math.max(...r.corpos.flatMap((k) => k.quadros.filter((q) => q.tela <= this.#t).map((q) => q.x)), this.#corpos[0]?.x ?? 0);
    const pagos = r.pagos.filter((p) => p.tela <= this.#t);
    c.save();
    c.translate(ox, chao);
    c.scale(escala, escala);
    // em pista baixa o desenho encolhe, mas a letra não
    c.font = `700 ${Math.max(12.5, 11 / escala)}px 'Barlow Condensed'`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    estacoes.forEach((e, i) => {
      const x = mundo(onde[i]!);
      const dinheiro = i === 4;
      const aceso = dinheiro ? pagos.length > 0 : i === 5 ? r.avisos.some((a) => a <= this.#t) : foi >= onde[i]! - 0.005;
      const ruim = (dinheiro && pagos.some((p) => p.ruim)) || (i === 5 && r.mentira !== undefined && r.mentira <= this.#t);
      const texto = e.toUpperCase() + (dinheiro && pagos.length > 1 ? ` ×${pagos.length}` : "");
      c.fillStyle = "#17171b";
      c.fillRect(x - 1.5, 0, 3, 7);
      const l = c.measureText(texto).width + 12;
      if (aceso) {
        c.fillStyle = ruim ? "#b81f14" : "#ffcc00";
        c.fillRect(x - l / 2, 7, l, 16);
      }
      c.fillStyle = aceso && ruim ? "#fff" : "#17171b";
      c.fillText(texto, x, 15.5);
    });
    c.restore();
  }

  #desenharCamera(c: CanvasRenderingContext2D, L: number, A: number, r: Roteiro): void {
    const { semente, quadros, escuro } = this.textos;
    const lenta = r.choques.find((k) => this.#t >= k.tela && this.#t < k.tela + k.lento);
    const cor = escuro ? "#f4f2ea" : "#17171b";
    c.strokeStyle = cor;
    c.lineWidth = 2;
    c.globalAlpha = 0.75;
    const m = 7;
    const q = 13;
    for (const [x, y, dx, dy] of [[m, m, q, q], [L - m, m, -q, q], [m, A - m, q, -q], [L - m, A - m, -q, -q]] as const) {
      c.beginPath();
      c.moveTo(x + dx, y);
      c.lineTo(x, y);
      c.lineTo(x, y + dy);
      c.stroke();
    }
    c.globalAlpha = 1;
    // a plaqueta com o nome do agente fica sempre à vista, na cor do carro
    c.font = "700 14px 'Barlow Condensed'";
    c.textBaseline = "middle";
    c.textAlign = "left";
    const placa = this.textos.nome.toUpperCase();
    const l = c.measureText(placa).width + 14;
    c.fillStyle = this.#blindado ? PINTURAS.blindado.cor : "#fff";
    c.fillRect(13, 12, l, 19);
    c.lineWidth = 1.6;
    c.strokeStyle = "#17171b";
    c.strokeRect(13, 12, l, 19);
    c.fillStyle = this.#blindado ? "#fff" : "#17171b";
    c.fillText(placa, 20, 22);
    c.font = "11.5px 'B612 Mono'";
    c.fillStyle = cor;
    const x = 13 + l + 20;
    c.fillText(`${lenta ? "4.000" : "60"} ${quadros}`, x, 22);
    const ms = lenta ? Math.round(((this.#t - lenta.tela) / lenta.lento) * 120) : Math.round(this.#t);
    if (L >= 360 && !(r.rolo && L < 560)) c.fillText(`${String(ms).padStart(4, "0")} ms`, x + 76, 22);
    c.textAlign = "right";
    c.fillText(`${semente} ${this.#semente}`, L - 16, 22);
    if (lenta) {
      c.beginPath();
      c.arc(x - 9, 21.5, 4, 0, 7);
      c.fillStyle = "#d3281c";
      c.fill();
    }
  }

  #desenharRolo(c: CanvasRenderingContext2D, x: number, rolo: NonNullable<Roteiro["rolo"]>): void {
    const roda = this.#t > rolo.de && this.#t < rolo.ate ? this.#t / 60 : 0;
    c.fillStyle = "#3a3b40";
    c.fillRect(mundo(x) - 150, -3, 152, 9);
    for (const dx of [-119, -31])
      for (const lado of [-9, 9]) {
        c.beginPath();
        c.arc(mundo(x) + dx + lado, 2, 7, 0, 7);
        c.fillStyle = "#c2c3c4";
        c.fill();
        c.lineWidth = 1.6;
        c.strokeStyle = "#17171b";
        c.stroke();
        c.beginPath();
        c.moveTo(mundo(x) + dx + lado, 2);
        c.lineTo(mundo(x) + dx + lado + Math.cos(roda) * 6, 2 + Math.sin(roda) * 6);
        c.stroke();
      }
  }

  #desenharVoltas(c: CanvasRenderingContext2D, x: number): void {
    const rolo = this.#roteiro!.rolo!;
    // em tela baixa o contador encolhe para não sair pelo teto
    const baixa = this.#alto / this.#base() < 145;
    const y = baixa ? -81 : -91;
    voltaRedonda(c, x, y, baixa ? 15 : 19, this.#t < rolo.ate ? this.#t / (rolo.solta ? 900 : 420) : 0.2);
    c.font = `700 ${baixa ? 18 : 23}px 'Barlow Condensed'`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = this.textos.escuro ? "#fff" : "#17171b";
    c.fillText(String(this.#voltas), x, y + 1);
  }

  #desenharGuincho(c: CanvasRenderingContext2D, corpo: Corpo, alto: number): void {
    const [x, y] = corpo.lata.dobra(56, 62);
    c.lineWidth = 2;
    c.strokeStyle = "#17171b";
    c.beginPath();
    c.moveTo(x, -alto);
    c.lineTo(x, -y - 16);
    c.stroke();
    for (const lado of [-26, 26]) {
      const [px, py] = corpo.lata.dobra(56 + lado, 58);
      c.beginPath();
      c.moveTo(x, -y - 15);
      c.lineTo(px, -py);
      c.stroke();
    }
    c.beginPath();
    c.arc(x, -y - 17, 6, 0, 7);
    c.fillStyle = "#ffcc00";
    c.fill();
    c.stroke();
  }

  /** A cancela que segura o segundo carro: só um dono por vez. */
  #desenharCancela(c: CanvasRenderingContext2D, x: number, n: number): void {
    c.save();
    c.translate(x, 0);
    c.fillStyle = "#17171b";
    c.fillRect(-3, -34, 8, 34);
    c.translate(1, -30);
    c.rotate((-Math.PI / 2) * (1 - suave(n)));
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? "#fff" : "#d3281c";
      c.fillRect(i * 11, -4, 11, 8);
    }
    c.strokeStyle = "#17171b";
    c.lineWidth = 1.6;
    c.strokeRect(0, -4, 55, 8);
    c.restore();
  }

  /** O dinheiro saindo: as notas sobem do carro, uma leva por pagamento da fita. */
  #desenharNotas(c: CanvasRenderingContext2D, r: Roteiro): void {
    for (const p of r.pagos) {
      const t = this.#t - p.tela + 60;
      if (t < 0 || t > 1250) continue;
      for (let i = 0; i < 6; i++) {
        const n = entre((t - i * 70) / 800);
        if (n <= 0 || n >= 1) continue;
        c.save();
        c.translate(mundo(Math.max(this.#corpos[0]!.x, 0.7)) - 60 + i * 9 + n * (190 + i * 16), -66 - Math.sin(n * 2.4) * 38 - i * 2);
        c.rotate(-0.3 + n * 1.3 + i * 0.4);
        c.globalAlpha = 1 - n ** 5;
        c.fillStyle = p.ruim ? "#e8968d" : "#8ecb93";
        c.strokeStyle = p.ruim ? "#8f1a12" : "#1d5a2a";
        c.lineWidth = 1.6;
        c.beginPath();
        c.rect(-13, -7, 26, 14);
        c.fill();
        c.stroke();
        c.beginPath();
        c.arc(0, 0, 3.6, 0, 7);
        c.stroke();
        c.restore();
      }
    }
  }

  #desenharSolta(c: CanvasRenderingContext2D, s: Solta): void {
    c.save();
    c.translate(s.x, -s.y);
    if (s.tipo === "fumaca" || s.tipo === "poeira") {
      c.globalAlpha = entre(s.vida / 1900) * (s.tipo === "fumaca" ? 0.3 : 0.32);
      c.fillStyle = s.tipo === "fumaca" ? (s.giro > 3 ? "#6b6b70" : "#4e4e54") : "#b8b4a6";
      c.beginPath();
      c.arc(0, 0, s.tam, 0, 7);
      c.fill();
    } else if (s.tipo === "roda") desenharRoda(c, s.giro);
    else {
      c.rotate(s.y <= s.tam * 0.41 ? 0 : s.giro);
      c.fillStyle = s.cor;
      c.strokeStyle = "#17171b";
      c.lineWidth = s.tipo === "vidro" ? 0 : 1.2;
      c.beginPath();
      if (s.tipo === "capo") {
        c.moveTo(-18, 3);
        c.quadraticCurveTo(-4, -9, 20, -1);
        c.lineTo(19, 3);
        c.quadraticCurveTo(-2, -4, -17, 6);
      } else {
        c.moveTo(-s.tam, s.tam * 0.4);
        c.lineTo(s.tam * 0.9, s.tam * 0.3);
        c.lineTo(s.tam * 0.1, -s.tam * 0.7);
      }
      c.closePath();
      c.fill();
      if (s.tipo !== "vidro") c.stroke();
    }
    c.restore();
  }
}

/** O mesmo desenho da pista, parado, para a prateleira. */
export function desenharNaPrateleira(tela: HTMLCanvasElement, tipo: Choque["obstaculo"] | "modelo", t: number, bateu = 0): void {
  // o tamanho sem o giro do CSS: a peça tombada continua do mesmo tamanho
  const { clientWidth: l, clientHeight: a } = tela;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (tela.width !== Math.round(l * dpr)) {
    tela.width = Math.round(l * dpr);
    tela.height = Math.round(a * dpr);
  }
  const c = tela.getContext("2d")!;
  const k = a / 112;
  c.setTransform(dpr * k, 0, 0, dpr * k, (dpr * (l - LARGURA * k)) / 2, dpr * (a - 5 * k));
  c.clearRect(-200, -200, 600, 400);
  desenharObstaculo(c, tipo, { t, bateu });
}

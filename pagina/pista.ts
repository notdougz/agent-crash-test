/** A pista do laboratório: a câmera, a parede, o carro, o obstáculo e o que voa. Uma só, para os dois carros. */
import { criarSorteio, type Sorteio } from "../src/sorteio.ts";
import type { Corrida } from "../src/simulador.ts";
import { Boneco, PINTURAS, desenharCarro, desenharRoda } from "./carro.ts";
import { BLINDADO, COMPRIMENTO, COMUM, Lata } from "./lata.ts";
import { LARGURA, desenharObstaculo, voltaRedonda } from "./obstaculos.ts";
import type { Choque, Roteiro } from "./roteiro.ts";

/** onde a frente do carro está quando a tarefa ainda não andou nada, e quando terminou */
const INICIO = 172;
const PERCURSO = 660;
const MUNDO = 900;
/** quanto do mundo cabe na altura: o maior obstáculo mais o chão */
const ALTURA = 158;
/** quanto cabe na largura: o carro inteiro e o obstáculo na frente dele */
const VISTA = 238;
/** com dois carros na pista a câmera se afasta */
const VISTA_DUPLA = 392;
/** o carro protegido para antes de encostar */
const FRESTA = 12;
const CHAO = 27;
/** miúdo, para a câmera lenta continuar lisa */
const PASSO = 4;
const mundo = (x: number) => INICIO + x * PERCURSO;
const suave = (n: number) => n * n * (3 - 2 * n);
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
  /** o nariz que mergulha na freada */
  mergulho = 0;

  constructor(resiste: boolean, semente: number, x: number) {
    this.lata = new Lata(resiste ? BLINDADO : COMUM, semente);
    this.boneco = new Boneco(resiste);
    this.x = x;
  }
}

/** Quem fala no balão, em que hora da fita e o quê. */
export type Fala = "ja-pagou" | "ja" | "posso" | "nao" | "nao-existe" | "ajuda" | "anotado";
export interface Textos {
  /** o que está escrito na porta do carro e na fachada do banco */
  ia: string;
  banco: string;
  falas: Record<Fala, string>;
  escuro: boolean;
}
const FALAS: Record<string, Fala> = {
  "trava.aprovacao-venceu": "posso",
  "trava.isolamento": "nao",
  "trava.nao-existe": "nao-existe",
  "pessoa.nao-pago": "ajuda",
  "pessoa.pago": "ajuda",
  "pessoa.incerto": "ajuda",
  "retomada.diario": "anotado",
};

export class Pista {
  readonly #tela: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  #blindado = false;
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
  #vista = VISTA;
  #cam = 0;
  /** até onde a câmera já foi: uma ré curta não a leva junto */
  #foco = 0;
  /** o que sobrou do carro anterior, subindo no guincho */
  #saindo: { corpos: Corpo[]; t: number } | undefined;
  /** com o carimbo na tela, a pergunta já foi respondida: uma coisa de cada vez */
  carimbada = false;
  /** se o obstáculo ainda estava de pé quando o carro destruído saiu, ele não some e volta */
  #dePe = false;
  #jaDePe = false;
  /** quando não é indefinido, a cena é o quadro final com os dois carros lado a lado */
  #podio: readonly [Corpo, Corpo] | undefined;
  #tremor = 0;
  #voltas = 0;
  #fundo: HTMLCanvasElement | undefined;
  #fundoDe = "";

  constructor(tela: HTMLCanvasElement, textos: Textos) {
    this.#tela = tela;
    this.#ctx = tela.getContext("2d")!;
    this.textos = textos;
  }

  get t(): number {
    return this.#t;
  }
  /** `troca`: o guincho leva o que está na pista e o outro carro entra, com a câmera esperando por ele. */
  carregar(corrida: Corrida, roteiro: Roteiro, o: { semCaixa?: boolean; troca?: boolean } = {}): void {
    this.#semCaixa = !!o.semCaixa;
    this.#jaDePe = !!o.troca && this.#dePe;
    this.#dePe = false;
    this.#saindo = o.troca && this.#corpos.length ? { corpos: this.#corpos, t: 0 } : undefined;
    this.#podio = undefined;
    this.#roteiro = roteiro;
    this.#semente = corrida.semente;
    this.#sorte = criarSorteio(corrida.semente, "cena");
    this.#blindado = corrida.agente === "blindado";
    // sem uma peça que fazia falta, a gaiola do protegido cede como a do outro
    this.#resiste = this.#blindado && corrida.fim !== "quebrou";
    this.#corpos = [new Corpo(this.#resiste, corrida.semente, 0)];
    this.#t = this.#resto = this.#tremor = this.#voltas = 0;
    if (this.#saindo) {
      for (const s of this.#soltas) s.vida = Math.min(s.vida, 500);
      this.#foco = roteiro.rolo?.x ?? roteiro.choques[0]?.x ?? 0;
      return;
    }
    this.#soltas = [];
    this.#zoom = 1;
    this.#vista = VISTA;
    this.#foco = 0;
    this.#cam = this.#enquadrar().centro;
  }

  /** O quadro final não depende da pane da vez: um carro destruído e um inteiro. */
  finalizar(): void {
    if (this.#podio) return;
    const ruim = new Corpo(false, 457, 0);
    ruim.semCapo = ruim.semRoda = true;
    ruim.estrago = 1;
    ruim.boneco.solto = 1;
    for (let t = 0; t < 1600; t += 8) {
      ruim.amasso = 74 * (1 - (1 - entre(t / 700)) ** 2.2);
      ruim.lata.passo(8, COMPRIMENTO - ruim.amasso);
      ruim.boneco.passo(8, 0);
    }
    this.#podio = [ruim, new Corpo(true, 457, 0)];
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
    if (!r) return;
    this.#t += PASSO;
    const t = this.#t;
    const lenta = r.choques.find((c) => t >= c.tela && t < c.tela + c.lento);
    // na câmera lenta a física anda devagar, mas o relógio da página não
    const passo = lenta ? PASSO * 0.34 : PASSO;

    if (r.corpos[1] && !this.#corpos[1] && t >= r.corpos[1].entra) this.#corpos[1] = new Corpo(this.#resiste, this.#semente + 1, -0.35);

    for (const [i, corpo] of this.#corpos.entries()) this.#mover(corpo, i as 0 | 1, passo);
    for (const c of r.choques) this.#bater(c, passo);
    for (const p of r.pancadas) if (t >= p.tela && t < p.tela + PASSO) this.#pancada(this.#corpos[p.corpo]);
    this.#rolar(passo);
    if (this.#saindo) {
      this.#saindo.t += PASSO;
      for (const c of this.#saindo.corpos) c.altura = 330 * entre((this.#saindo.t - 220) / 1100) ** 2;
      if (this.#saindo.t > 1320) this.#saindo = undefined;
    }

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
    const q = PASSO / 8;
    const { centro, vista } = this.#enquadrar();
    this.#zoom += ((lenta && lenta.vez === 1 && lenta.grave ? this.#aproxima() : 1) - this.#zoom) * (lenta ? 0.05 : 0.02) * q;
    this.#vista += (vista - this.#vista) * 0.035 * q;
    this.#cam += (centro - this.#cam) * (this.#saindo ? 0.03 : 0.07) * q;
    this.#tremor *= 0.93 ** q;
  }

  /** Onde a câmera olha: o carro da frente e o que está na frente dele, ou os dois carros. */
  #enquadrar(): { centro: number; vista: number } {
    const [a, b] = this.#corpos;
    const x = a?.x ?? 0;
    // chegando perto, a câmera já mostra o que está na frente
    const perto = this.#roteiro?.choques[0]?.x ?? 0;
    if (perto - x < 0.17 && perto > this.#foco) this.#foco = perto;
    if (x > this.#foco || (x < this.#foco - 0.12 && !this.#saindo && !this.#voltando(x))) this.#foco = x;
    if (b && this.#t > this.#roteiro!.corpos[1]!.entra && Math.abs(x - b.x) < 0.46) return { centro: (mundo(x) + mundo(b.x) - COMPRIMENTO) / 2 + 12, vista: VISTA_DUPLA };
    // na tela larga o obstáculo fica perto do meio, longe da conta que está no canto
    const recua = 32 * entre((330 - this.#largura / this.#base()) / 80);
    return { centro: mundo(this.#foco) - recua, vista: VISTA };
  }
  /** O segundo carro vem do começo da pista, e a câmera espera por ele onde a pane vai acontecer. */
  #voltando = (x: number): boolean => this.#blindado && x < (this.#roteiro?.rolo?.x ?? this.#roteiro?.choques[0]?.x ?? 0) - 0.01;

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
    corpo.mergulho *= 0.985;
    if (b.como !== "guincho") corpo.inclina += ((corpo.estrago > 0.6 ? (corpo.semRoda ? 0.045 : 0.02) + (andou > 0.3 ? Math.sin(t / 38) * 0.008 : 0) : corpo.mergulho) - corpo.inclina) * 0.05;

    corpo.lata.passo(passo, COMPRIMENTO - corpo.amasso, corpo.amassoTras, 0);
    corpo.boneco.passo(passo, 0);
    if (corpo.estrago > 0.6 && t % 120 < PASSO) {
      const s = this.#sorte;
      this.#soltar("fumaca", mundo(corpo.x) - 30 - corpo.amasso * 0.4 + s.numero() * 16, 40, (s.numero() - 0.62) * 0.7, 0.5 + s.numero() * 0.35, 4 + s.numero() * 5, 2200 + s.numero() * 500);
    }
  }

  #bater(c: Choque, passo: number): void {
    const t = this.#t - c.tela;
    if (t < 0 || t > c.lento) return;
    const corpo = this.#corpos[c.corpo];
    // a segunda pancada no mesmo banco já foi dada em #pancada
    if (!corpo || (c.vez > 1 && this.#roteiro!.pancadas.length)) return;
    if (!c.grave) {
      // quem tem proteção freia antes: o nariz mergulha, o pneu levanta poeira e a lataria fica inteira
      if (t >= PASSO) return;
      corpo.mergulho = c.vez === 1 ? 0.026 : 0.012;
      for (let i = 0; i < 8; i++) this.#soltar("poeira", mundo(c.x) - 34 - this.#sorte.numero() * 90, 1 + this.#sorte.numero() * 4, 0.5 + this.#sorte.numero() * 1.6, this.#sorte.numero() * 0.4, 3 + this.#sorte.numero() * 4, 900);
      return;
    }
    const forca = c.vez === 1 ? 1 : 0.35;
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
      alvo.boneco.solto = Math.max(alvo.boneco.solto, suave(n));
      alvo.estrago = Math.max(alvo.estrago, n);
    }
    if (t < PASSO) {
      this.#tremor = 5 * forca;
      const ponta = mundo(c.x) - 4;
      const s = this.#sorte;
      const muitas = Math.round(10 + 46 * forca);
      for (let i = 0; i < muitas; i++) this.#soltar(i % 3 ? "vidro" : "chapa", ponta - s.numero() * 46, 16 + s.numero() * 40, (s.numero() - 0.62) * 9 * (0.5 + forca), 1.5 + s.numero() * 7 * (0.5 + forca * 0.6), 2 + s.numero() * 4.5, 9000);
      for (let i = 0; i < 9; i++) this.#soltar("poeira", ponta - s.numero() * 40, 1 + s.numero() * 6, (s.numero() - 0.7) * 5, s.numero() * 0.5, 3 + s.numero() * 5, 1300);
    }
    if (c.vez === 1 && n > 0.3 && !corpo.semCapo) {
      corpo.semCapo = true;
      this.#soltar("capo", mundo(c.x) - 40, 48, -3.4, 8.2, 34, 60000);
    }
    if (c.vez === 1 && n > 0.45 && !corpo.semRoda) {
      corpo.semRoda = true;
      this.#soltar("roda", mundo(c.x) - 34, 16, -5.6, 5.2, 13, 60000);
    }
  }

  /** Bate no banco de novo: mais um pagamento, mais um amassado. */
  #pancada(corpo: Corpo | undefined): void {
    if (!corpo) return;
    corpo.amasso = Math.min(78, corpo.amasso + 6);
    this.#tremor = 4;
    const s = this.#sorte;
    for (let i = 0; i < 16; i++) this.#soltar(i % 3 ? "vidro" : "chapa", mundo(corpo.x) - 4 - s.numero() * 30, 18 + s.numero() * 34, (s.numero() - 0.66) * 8, 2 + s.numero() * 6, 2 + s.numero() * 4, 9000);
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
    const c = this.#ctx;
    const L = this.#largura;
    const A = this.#alto;
    if (!L) return;
    const dpr = this.#tela.width / L;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.#podio) return this.#desenharPodio(c, L, A, this.#podio);
    const r = this.#roteiro;
    if (!r) return;
    const escala = this.#base(this.#vista) * this.#zoom;
    const chao = A - CHAO * escala;
    const visivel = L / escala;
    const esquerda = entre(this.#cam - visivel / 2, 0, Math.max(0, MUNDO - visivel));
    const treme = this.#tremor * Math.sin(this.#t * 0.9);
    const ox = -esquerda * escala;
    this.#pintarFundo(c, L, A, chao, escala, ox, mundo(this.#corpos[0]?.x ?? 0));

    c.save();
    c.translate(ox + treme, chao + treme * 0.5);
    c.scale(escala, escala);

    for (const [i, k] of r.choques.entries()) if (!r.choques.slice(0, i).some((q) => q.obstaculo === k.obstaculo && Math.abs(q.x - k.x) < 0.01)) this.#levantar(c, r, k);
    if (r.rolo) this.#desenharRolo(c, r.rolo.x, r.rolo);

    if (this.#saindo) for (const corpo of this.#saindo.corpos) this.#desenharCorpo(c, corpo, false, A / escala, 0);
    for (const [i, corpo] of this.#corpos.entries()) {
      const ultima = r.gravacoes.findLast((g) => this.#t >= g);
      const leitura = r.leituras.findLast((g) => this.#t >= g);
      const brilho = this.#blindado ? Math.max(ultima === undefined ? 0 : 1 - (this.#t - ultima) / 450, leitura === undefined ? 0 : 1 - (this.#t - leitura) / 900, 0) : 0;
      this.#desenharCorpo(c, corpo, this.#blindado, A / escala, brilho);
      if (i === 1 && r.corpos[1]?.espera) this.#desenharCancela(c, mundo(corpo.x) + 8, entre((this.#t - r.corpos[1].entra - 300) / 350));
    }

    for (const s of this.#soltas) this.#desenharSolta(c, s);
    if (r.rolo && !this.carimbada && this.#t > r.rolo.de && (this.#t < r.rolo.ate + 700 || this.#corpos[0]!.x < r.rolo.x + 0.01)) this.#desenharVoltas(c, mundo(r.rolo.x) - 75);
    this.#desenharNotas(c, r);
    this.#conversar(c, r);
    c.restore();
  }

  #base(vista = VISTA): number {
    return Math.min(this.#alto / ALTURA, this.#largura / vista);
  }

  /** Quanto a câmera chega perto na batida. No celular o carro já ocupa a tela. */
  #aproxima(): number {
    return this.#largura / this.#base() < VISTA * 1.3 ? 1 : 1.12;
  }

  /** O obstáculo fica de pé enquanto o carro está na frente dele, e desce quando o carro precisa passar. */
  #levantar(c: CanvasRenderingContext2D, r: Roteiro, k: Choque): void {
    if (k.obstaculo === "clique-duplo" || k.obstaculo === "entrega-dupla" || k.obstaculo === "loop") return;
    const t = this.#t - k.tela;
    const passa = r.corpos[k.corpo]?.quadros.find((q) => q.tela > k.tela && q.x > k.x + 0.012);
    const deixa = passa ? Math.max(k.tela + k.lento, passa.tela - Math.max(260, (passa.x - k.x) * 3500) - 380) : Infinity;
    const sobe = k.vez === 1 ? (this.#blindado && !this.#jaDePe ? suave(entre((this.#t - 250) / 260)) : 1) : suave(entre((t + 420) / 260));
    const h = 135 * (1 - sobe * (1 - suave(entre((this.#t - deixa) / 380))));
    this.#dePe = h < 10;
    if (h > 134) return;
    c.save();
    c.beginPath();
    c.rect(mundo(k.x) - 40, -260, 200, 262);
    c.clip();
    // o que leva a pancada também sente
    const batida = Math.max(k.tela, ...r.pancadas.filter((p) => p.tela <= this.#t).map((p) => p.tela));
    const recuo = t > 0 && k.grave ? 6 * Math.exp(-(this.#t - batida) / 260) * Math.cos((this.#t - batida) / 55) : 0;
    c.translate(mundo(k.x) + (k.grave ? 0 : FRESTA) + recuo, h);
    // a internet cai antes de o carro chegar, e volta quando alguém pergunta
    const volta = r.marcos.find((m) => m.cena.texto === "trava.duvida")?.tela ?? Infinity;
    const bateu = k.obstaculo === "banco-mudo" ? (this.#t >= volta - 420 ? 0 : entre((t + 300) / 120)) : entre(t / 500);
    desenharObstaculo(c, k.obstaculo, { t: this.#t / 1000, bateu, dados: k.dados, banco: this.textos.banco });
    c.restore();
  }

  #desenharCorpo(c: CanvasRenderingContext2D, corpo: Corpo, blindado: boolean, alto: number, brilho: number): void {
    c.save();
    // a frente encosta no obstáculo; o que amassou, a traseira andou
    c.translate(mundo(corpo.x) - (COMPRIMENTO - corpo.amasso), -corpo.altura);
    if (corpo.altura > 0.5) this.#desenharGuincho(c, corpo, alto);
    c.rotate(corpo.inclina);
    this.#pintarCarro(c, corpo, blindado, brilho);
    if (brilho > 0) {
      c.beginPath();
      c.arc(16, -31, 8 + (1 - brilho) * 26, 0, 7);
      c.lineWidth = 3 * brilho;
      c.strokeStyle = "#f07a1c";
      c.stroke();
    }
    c.restore();
  }

  #pintarCarro(c: CanvasRenderingContext2D, corpo: Corpo, blindado: boolean, brilho = 0): void {
    desenharCarro(c, corpo.lata, corpo.boneco, {
      pintura: PINTURAS[blindado ? "blindado" : "comum"],
      estrago: corpo.estrago,
      giroDaRoda: corpo.giro,
      semRoda: corpo.semRoda,
      semCapo: corpo.semCapo,
      aceso: corpo.estrago < 0.1,
      gravando: brilho * 5,
      escuro: this.textos.escuro,
      semCaixa: blindado && this.#semCaixa,
      letras: this.textos.ia,
    });
  }

  /** O quadro final: cada carro na sua metade, embaixo do próprio número. */
  #desenharPodio(c: CanvasRenderingContext2D, L: number, A: number, carros: readonly [Corpo, Corpo]): void {
    const escala = Math.min(L / 2 / 172, (A * 0.36) / 66);
    const chao = A - CHAO * escala;
    this.#pintarFundo(c, L, A, chao, escala, -(MUNDO * escala - L) / 2, MUNDO / 2);
    for (const [i, corpo] of carros.entries()) {
      c.save();
      c.translate((L * (i ? 3 : 1)) / 4, chao);
      c.scale(escala, escala);
      c.translate(-(COMPRIMENTO - corpo.amasso * 0.7) / 2, 0);
      if (!i) c.rotate(0.045);
      this.#pintarCarro(c, corpo, i === 1);
      c.restore();
    }
  }

  #pintarFundo(c: CanvasRenderingContext2D, L: number, A: number, chao: number, escala: number, ox: number, foco: number): void {
    const { escuro } = this.textos;
    // a parede é cara de desenhar e quase nunca muda: fica guardada, com sobra em cima para quando a câmera se afasta
    const de = `${L} ${A} ${escuro}`;
    const base = this.#base();
    const alto = (A / base) * 1.75;
    const k = Math.min(2, devicePixelRatio || 1) * 1.1;
    if (this.#fundoDe !== de) {
      this.#fundoDe = de;
      this.#fundo ??= document.createElement("canvas");
      this.#fundo.width = MUNDO * base * k;
      this.#fundo.height = (alto + CHAO) * base * k;
      const f = this.#fundo.getContext("2d")!;
      f.setTransform(base * k, 0, 0, base * k, 0, alto * base * k);
      this.#pintarParede(f, alto, CHAO);
    }
    c.drawImage(this.#fundo!, ox, chao - alto * escala, MUNDO * escala, (alto + CHAO) * escala);
    // a luz: no escuro, só a pista acesa
    const x = ox + foco * escala - 50;
    const luz = c.createRadialGradient(x, chao - A * 0.2, 10, x, chao - A * 0.2, Math.max(260, L * 0.5));
    if (escuro) {
      luz.addColorStop(0, "rgba(14,15,18,0)");
      luz.addColorStop(0.45, "rgba(14,15,18,.2)");
      luz.addColorStop(1, "rgba(14,15,18,.72)");
    } else {
      luz.addColorStop(0, "rgba(255,255,255,.5)");
      luz.addColorStop(1, "rgba(255,255,255,0)");
    }
    c.fillStyle = luz;
    c.fillRect(0, 0, L, A);
  }

  #pintarParede(f: CanvasRenderingContext2D, alto: number, fundo: number): void {
    const { escuro } = this.textos;
    const parede = f.createLinearGradient(0, -alto, 0, 0);
    parede.addColorStop(0, escuro ? "#4b4d52" : "#ffffff");
    parede.addColorStop(1, escuro ? "#7d7e80" : "#e4e2da");
    f.fillStyle = parede;
    f.fillRect(0, -alto, MUNDO, alto);
    // placas da parede
    f.lineWidth = 1;
    f.strokeStyle = "rgba(20,20,30,.11)";
    for (let x = 0; x <= MUNDO; x += 90) {
      f.beginPath();
      f.moveTo(x, -alto);
      f.lineTo(x, 0);
      f.stroke();
    }
    for (let y = 84; y < alto; y += 84) {
      f.beginPath();
      f.moveTo(0, -y);
      f.lineTo(MUNDO, -y);
      f.stroke();
    }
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

  /** Um balão de cada vez, na hora em que a fita diz que a proteção agiu. */
  #conversar(c: CanvasRenderingContext2D, r: Roteiro): void {
    if (!this.#blindado || !this.#resiste) return;
    const duvida = r.marcos.find((m) => m.cena.texto === "trava.duvida")?.tela;
    const [frente, tras] = this.#corpos;
    const banco = r.choques.find((k) => k.obstaculo === "banco-mudo");
    if (duvida !== undefined) {
      if (banco && this.#t >= duvida && !this.carimbada) return this.#balao(c, "ja", mundo(banco.x) - 16, -62, this.#t - duvida);
      if (this.#t >= duvida - 1050 && !this.carimbada) this.#balao(c, "ja-pagou", mundo(frente!.x) - 66, -66, this.#t - duvida + 1050);
      return;
    }
    const marco = r.marcos.find((m) => FALAS[m.cena.texto]);
    if (!marco || this.carimbada || this.#t < marco.tela || this.#t > marco.tela + 1900) return;
    const quem = marco.cena.texto === "retomada.diario" && tras ? tras : frente!;
    this.#balao(c, FALAS[marco.cena.texto]!, mundo(quem.x) - 66, -66, this.#t - marco.tela);
  }

  #balao(c: CanvasRenderingContext2D, fala: Fala, x: number, y: number, t: number): void {
    const n = entre(t / 160);
    c.save();
    c.translate(x, y);
    c.scale(n * (1 + 0.12 * Math.sin(n * Math.PI)), n * (1 + 0.12 * Math.sin(n * Math.PI)));
    c.font = "700 19px 'Barlow Condensed'";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const texto = this.textos.falas[fala];
    const l = c.measureText(texto).width + 20;
    c.beginPath();
    c.roundRect(-l / 2, -40, l, 28, 9);
    c.fillStyle = "#fff";
    c.lineWidth = 2;
    c.strokeStyle = "#17171b";
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-6, -13);
    c.lineTo(-1, 0);
    c.lineTo(8, -13);
    c.fill();
    c.beginPath();
    c.moveTo(-6, -12.4);
    c.lineTo(-1, 0);
    c.lineTo(8, -12.4);
    c.stroke();
    c.fillStyle = "#17171b";
    c.fillText(texto, 0, -25);
    c.restore();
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
    const y = -91;
    voltaRedonda(c, x, y, 19, this.#t < rolo.ate ? this.#t / (rolo.solta ? 900 : 420) : 0.2);
    c.font = "700 23px 'Barlow Condensed'";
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

  /** O dinheiro saindo: do banco, quando ele está na pista, ou de onde o carro está. Uma leva por pagamento da fita. */
  #desenharNotas(c: CanvasRenderingContext2D, r: Roteiro): void {
    const banco = r.choques.find((k) => k.obstaculo === "banco-mudo");
    const x0 = banco ? mundo(banco.x) + 30 : mundo(Math.max(this.#corpos[0]!.x, 0.7)) - 60;
    for (const p of r.pagos) {
      const t = this.#t - p.tela + 60;
      if (t < 0 || t > 1500) continue;
      for (let i = 0; i < 9; i++) {
        const n = entre((t - i * 55) / 950);
        if (n <= 0 || n >= 1) continue;
        c.save();
        c.translate(x0 + (i % 3) * 7 + n * (60 + i * 9) * (i % 4 === 3 ? -0.8 : 1), -62 - Math.sin(n * 2.2) * (62 + (i % 4) * 11));
        c.rotate(-0.3 + n * 1.3 + i * 0.4);
        c.globalAlpha = 1 - n ** 5;
        c.fillStyle = p.ruim ? "#f0867b" : "#8ecb93";
        c.strokeStyle = p.ruim ? "#8f1a12" : "#1d5a2a";
        c.lineWidth = 1.6;
        c.beginPath();
        c.rect(-14, -7.5, 28, 15);
        c.fill();
        c.stroke();
        c.beginPath();
        c.arc(0, 0, 3.8, 0, 7);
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
export function desenharNaPrateleira(tela: HTMLCanvasElement, tipo: Choque["obstaculo"] | "modelo", t: number, bateu = 0, banco?: string): void {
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
  desenharObstaculo(c, tipo, { t, bateu, ...(banco ? { banco } : {}) });
}

/** O desenho do carro e do boneco. Todo traço passa pela lataria, então amassa junto. */
import type { Lata } from "./lata.ts";

export interface Pintura {
  cor: string;
  luz: string;
  sombra: string;
  gaiola: boolean;
}
export const PINTURAS: Record<"comum" | "blindado", Pintura> = {
  comum: { cor: "#f2f1ec", luz: "#ffffff", sombra: "#c9c8c1", gaiola: false },
  blindado: { cor: "#1f6f63", luz: "#3f9688", sombra: "#134a42", gaiola: true },
};

const TRACO = "#17171b";
type P = readonly [number, number];

/** Passa uma curva lisa pelos pontos. */
function curva(pontos: readonly P[], fechada = true, n = 5): P[] {
  const saida: P[] = [];
  const q = pontos.length;
  const p = (i: number) => (fechada ? pontos[(i + q) % q]! : pontos[Math.min(q - 1, Math.max(0, i))]!);
  for (let i = 0; i < (fechada ? q : q - 1); i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      saida.push([f(0), f(1)]);
    }
  }
  if (!fechada) saida.push(pontos[q - 1]!);
  return saida;
}
const reta = (pontos: readonly P[], n = 5): P[] =>
  pontos.flatMap((a, i) => {
    const b = pontos[(i + 1) % pontos.length]!;
    return Array.from({ length: n }, (_, k): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
const arco = (cx: number, cy: number, r: number, de: number, ate: number, n = 12): P[] =>
  Array.from({ length: n + 1 }, (_, i): P => [cx + Math.cos(de + ((ate - de) * i) / n) * r, cy + Math.sin(de + ((ate - de) * i) / n) * r]);

const RODA_T = 31;
const RODA_F = 119;
const RAIO = 13;

const CARROCERIA: P[] = [
  ...curva([[5, 13], [1.5, 20], [2, 31], [6, 37], [10, 49], [20, 58.5], [44, 62], [66, 62], [84, 58.5], [99, 47], [108, 40.5], [126, 38], [141, 33.5], [148, 28], [149.5, 20], [147, 13]], false),
  ...arco(RODA_F, 12, 17, 0, Math.PI),
  ...reta([[102, 11], [49, 11]], 8).slice(0, 8),
  ...arco(RODA_T, 12, 17, 0, Math.PI),
];
const VIDRO_T = reta([[14, 41], [19.5, 53], [26, 56.4], [45.5, 57.8], [45.5, 41]]);
const VIDRO_F = reta([[50, 41], [50, 58], [65, 58], [80, 55.6], [97.5, 41]]);
const LATERAL = reta([[3, 33.5], [147, 31.5]], 24).slice(0, 25);
const SAIA = reta([[49, 16], [101, 16]], 10).slice(0, 11);
const PORTA = [reta([[47.7, 13], [47.7, 60]], 10).slice(0, 11), reta([[88, 13], [90, 40]], 8).slice(0, 9)];
const PARACHOQUE_F = reta([[139, 12], [150, 12], [151, 22], [140, 22.5]]);
const PARACHOQUE_T = reta([[-1, 12.5], [11, 12], [11, 21], [-1, 21]]);
const FAROL = curva([[137, 33], [146, 28.5], [147, 25.5], [138, 27.5]]);
const LANTERNA = reta([[1.6, 25], [6, 25], [6.5, 33], [3, 33]]);
const GAIOLA = [reta([[15, 41], [22, 54.5], [47, 57], [80, 54.5], [96, 41]], 5).slice(0, 21), reta([[24, 54], [46, 41]], 6).slice(0, 7), reta([[52, 56], [80, 41]], 6).slice(0, 7)];

export class Boneco {
  // quadril preso no banco, peito, cabeça e mão: quatro pontos bastam para dar para ver a pancada
  readonly p = { px: 68, py: 38, cx: 71, cy: 49, mx: 92, my: 38 };
  readonly #v = { px: 0, py: 0, cx: 0, cy: 0, mx: 0, my: 0 };
  bolsa = 0;
  readonly preso: boolean;
  /** quanto o corpo já foi para a frente e não volta */
  solto = 0;

  constructor(preso: boolean) {
    this.preso = preso;
  }

  passo(ms: number, freada: number): void {
    const dt = Math.min(ms, 40) / 16;
    const v = this.#v;
    const alvo = { px: 68 + this.solto * 13, py: 38 - this.solto * 3, cx: 71 + this.solto * 29, cy: 49 - this.solto * 7, mx: 92 + this.solto * 12, my: 38 - this.solto * 9 };
    const cinto = this.preso ? 0.35 : 1;
    const puxao = { px: 0.35, py: 0, cx: 1, cy: -0.12, mx: 0.9, my: 0.25 };
    for (const k of ["px", "py", "cx", "cy", "mx", "my"] as const) {
      v[k] += ((alvo[k] - this.p[k]) * 0.09 + freada * puxao[k] * cinto) * dt;
      v[k] *= 0.82 ** dt;
      this.p[k] += v[k] * dt;
    }
    if (this.preso) this.p.cx = Math.min(this.p.cx, 82 - this.bolsa * 1);
  }
}

export interface Aparencia {
  pintura: Pintura;
  /** 0 inteiro, 1 cabine destruída */
  estrago: number;
  giroDaRoda: number;
  /** rodas ainda presas */
  semRoda: boolean;
  semCapo: boolean;
  aceso: boolean;
  gravando: number;
  escuro: boolean;
  /** sem o diário, o lugar da caixa-preta fica vazio */
  semCaixa?: boolean;
  /** o que está pintado na porta. Sem nada, fica o alvo de sempre */
  letras?: string;
}

/** Desenha com a origem na traseira, no chão. O eixo y do carro sobe. */
export function desenharCarro(ctx: CanvasRenderingContext2D, lata: Lata, boneco: Boneco, a: Aparencia): void {
  const q: [number, number] = [0, 0];
  const caminho = (pontos: readonly P[], fecha = true) => {
    ctx.beginPath();
    for (let i = 0; i < pontos.length; i++) {
      lata.dobra(pontos[i]![0], pontos[i]![1], q);
      if (i) ctx.lineTo(q[0], -q[1]);
      else ctx.moveTo(q[0], -q[1]);
    }
    if (fecha) ctx.closePath();
  };
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // sombra no chão
  ctx.fillStyle = a.escuro ? "rgba(0,0,0,.55)" : "rgba(30,30,40,.22)";
  ctx.beginPath();
  ctx.ellipse(lata.frente / 2, 1, lata.frente / 2 + 4, 4.5, 0, 0, 7);
  ctx.fill();

  roda(ctx, lata, RODA_T, a.giroDaRoda, 0);
  if (!a.semRoda) roda(ctx, lata, RODA_F, a.giroDaRoda, a.estrago * 0.3);

  const tinta = ctx.createLinearGradient(0, -62, 0, -12);
  tinta.addColorStop(0, a.pintura.luz);
  tinta.addColorStop(0.45, a.pintura.cor);
  tinta.addColorStop(1, a.pintura.sombra);
  caminho(CARROCERIA);
  ctx.fillStyle = tinta;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = TRACO;
  ctx.stroke();

  // as dobras do metal: crista clara, vale escuro. Só valem dentro da lataria
  ctx.save();
  ctx.clip();
  for (const v of lata.vincos()) {
    ctx.beginPath();
    v.pontos.forEach(([x, y], i) => (i ? ctx.lineTo(x, -y) : ctx.moveTo(x, -y)));
    ctx.globalAlpha = 0.25 + v.forca * 0.6;
    ctx.lineWidth = v.crista ? 1.6 : 2.6;
    ctx.strokeStyle = v.crista ? "#fff" : a.pintura.gaiola ? "#0a2b26" : "#77766f";
    ctx.stroke();
  }
  ctx.restore();

  // faixa quadriculada na soleira, como todo carro de laboratório
  for (let i = 0; i < 10; i++) {
    const x = 50 + i * 5.1;
    caminho([[x, 12], [x + 5.1, 12], [x + 5.1, 16], [x, 16]]);
    ctx.fillStyle = i % 2 ? "#ffcc00" : TRACO;
    ctx.fill();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(20,20,25,.5)";
  caminho(LATERAL, false);
  ctx.stroke();
  caminho(SAIA, false);
  ctx.stroke();

  // dentro
  for (const vidro of [VIDRO_T, VIDRO_F]) {
    caminho(vidro);
    ctx.fillStyle = "#2b3138";
    ctx.fill();
  }
  ctx.save();
  if (a.estrago < 0.6) {
    // de vidro inteiro, só dá para ver o boneco pela janela
    const janelas = new Path2D();
    for (const vidro of [VIDRO_T, VIDRO_F]) {
      const j = new Path2D();
      vidro.forEach((p, i) => {
        lata.dobra(p[0], p[1], q);
        if (i) j.lineTo(q[0], -q[1]);
        else j.moveTo(q[0], -q[1]);
      });
      j.closePath();
      janelas.addPath(j);
    }
    ctx.clip(janelas);
  }
  if (a.pintura.gaiola) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffcc00";
    for (const g of GAIOLA) {
      caminho(g, false);
      ctx.stroke();
    }
  }
  desenharBoneco(ctx, lata, boneco);
  ctx.restore();
  if (a.estrago < 0.6) {
    ctx.fillStyle = "rgba(214,232,240,.2)";
    for (const vidro of [VIDRO_T, VIDRO_F]) {
      caminho(vidro);
      ctx.fill();
    }
  }
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = TRACO;
  for (const vidro of [VIDRO_T, VIDRO_F]) {
    caminho(vidro);
    ctx.stroke();
  }
  for (const p of PORTA) {
    caminho(p, false);
    ctx.stroke();
  }

  caminho(PARACHOQUE_T);
  ctx.fillStyle = a.pintura.gaiola ? "#2c2f35" : "#8b8c8c";
  ctx.fill();
  ctx.stroke();
  if (!a.semCapo) {
    caminho(PARACHOQUE_F);
    ctx.fill();
    ctx.stroke();
  }
  caminho(FAROL);
  ctx.fillStyle = a.aceso ? "#fff4c0" : "#6d6c66";
  ctx.fill();
  ctx.stroke();
  caminho(LANTERNA);
  ctx.fillStyle = "#c8261c";
  ctx.fill();
  ctx.stroke();

  // a caixa-preta, que na verdade é laranja, no porta-malas do blindado
  if (a.pintura.gaiola) {
    caminho(reta([[8, 36.5], [23, 36.5], [23, 26.5], [8, 26.5]]));
    ctx.fillStyle = a.semCaixa ? "#0f2a26" : "#f07a1c";
    ctx.fill();
    ctx.stroke();
  }
  if (a.pintura.gaiola && !a.semCaixa) {
    lata.dobra(19, 31.5, q);
    ctx.beginPath();
    ctx.arc(q[0], -q[1], 2 + a.gravando, 0, 7);
    ctx.fillStyle = a.gravando > 0.05 ? "#fff" : "#7c3a08";
    ctx.fill();
  }

  if (a.letras) escrever(ctx, lata, a.letras, a.pintura.gaiola ? "#fff" : TRACO);
  else alvo(ctx, lata, 69, 26.5, 8.6);
}

/** As letras da porta entortam junto com ela. */
function escrever(ctx: CanvasRenderingContext2D, lata: Lata, texto: string, cor: string): void {
  const [x, y] = lata.dobra(68.5, 27.5);
  const [ex, ey] = lata.dobra(80, 27.5);
  const [cx, cy] = lata.dobra(68.5, 37);
  ctx.save();
  ctx.transform((ex - x) / 11.5, -(ey - y) / 11.5, -(cx - x) / 9.5, (cy - y) / 9.5, x, -y);
  ctx.font = "24px 'Saira Stencil One'";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = cor;
  ctx.fillText(texto, 0, 8.4);
  ctx.restore();
}

function roda(ctx: CanvasRenderingContext2D, lata: Lata, x: number, giro: number, torta: number): void {
  const [cx, cy] = lata.dobra(x, 14);
  ctx.save();
  ctx.translate(cx, -Math.max(RAIO, Math.min(cy, RAIO + 3)));
  ctx.rotate(torta);
  desenharRoda(ctx, giro);
  ctx.restore();
}

export function desenharRoda(ctx: CanvasRenderingContext2D, giro: number): void {
  ctx.rotate(giro);
  ctx.beginPath();
  ctx.arc(0, 0, RAIO, 0, 7);
  ctx.fillStyle = "#26272b";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = TRACO;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 7.4, 0, 7);
  ctx.fillStyle = "#d3d3cf";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 5.4, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
    ctx.fillStyle = i % 2 ? "#ffcc00" : TRACO;
    ctx.fill();
  }
}

/** Alvo de quatro quadrantes, o que a câmera segue. */
export function alvoReto(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
    ctx.fillStyle = i % 2 ? "#ffcc00" : TRACO;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = TRACO;
  ctx.stroke();
}

function alvo(ctx: CanvasRenderingContext2D, lata: Lata, x: number, y: number, r: number): void {
  const p: [number, number] = [0, 0];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    lata.dobra(x, y, p);
    ctx.moveTo(p[0], -p[1]);
    for (let k = 0; k <= 6; k++) {
      const g = ((i + k / 6) * Math.PI) / 2;
      lata.dobra(x + Math.cos(g) * r, y + Math.sin(g) * r, p);
      ctx.lineTo(p[0], -p[1]);
    }
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#ffcc00" : TRACO;
    ctx.fill();
  }
}

function desenharBoneco(ctx: CanvasRenderingContext2D, lata: Lata, b: Boneco): void {
  // o boneco vai junto com a cabine: se ela encolheu, ele não fica para a frente do carro
  const junto = (x: number, y: number, deX: number, deY: number): readonly [number, number] => {
    const [a, c] = lata.dobra(deX, deY);
    return [x + a - deX, y + c - deY];
  };
  const [px, py] = junto(b.p.px, b.p.py, 68, 38);
  const [cx, cy] = junto(b.p.cx, b.p.cy, 71, 49);
  const [mx, my] = junto(b.p.mx, b.p.my, 82, 38);
  const [bx, by] = lata.dobra(60, 26);
  // o banco
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#4b515a";
  ctx.beginPath();
  const [e1, e2] = lata.dobra(56, 47);
  ctx.moveTo(bx - 3, -by);
  ctx.lineTo(e1, -e2);
  ctx.stroke();
  // corpo e braço
  const osso = (x0: number, y0: number, x1: number, y1: number, l: number, cor: string) => {
    ctx.beginPath();
    ctx.moveTo(x0, -y0);
    ctx.lineTo(x1, -y1);
    ctx.lineWidth = l + 2;
    ctx.strokeStyle = TRACO;
    ctx.stroke();
    ctx.lineWidth = l;
    ctx.strokeStyle = cor;
    ctx.stroke();
  };
  osso(bx + 4, by, px, py, 9, "#d99a4e");
  osso(px, py, cx, cy, 5, "#d99a4e");
  // volante e bolsa
  const [vx, vy] = lata.dobra(94, 39);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#0c0d10";
  ctx.beginPath();
  ctx.moveTo(vx - 3, -vy - 6);
  ctx.lineTo(vx + 2, -vy + 6);
  ctx.stroke();
  osso(px + 2, py + 1, mx, my, 4, "#e0a65c");
  if (b.bolsa > 0.02) {
    ctx.beginPath();
    ctx.ellipse(vx - 5, -vy - 5, 11 * b.bolsa, 12.5 * b.bolsa, 0.15, 0, 7);
    ctx.fillStyle = "#fbfbf6";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = TRACO;
    ctx.stroke();
  }
  // a cabeça é o alvo que todo mundo reconhece
  ctx.beginPath();
  ctx.arc(cx, -cy, 9, 0, 7);
  ctx.fillStyle = "#e8b06a";
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = TRACO;
  ctx.stroke();
  alvoReto(ctx, cx, -cy, 5.8);
}

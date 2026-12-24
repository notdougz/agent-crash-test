/**
 * O que está no caminho. Cada desenho explica a própria falha: o banco com o balão riscado, o túnel
 * pintado no muro, o anzol no envelope. Serve para a pista e para a prateleira.
 *
 * A origem é a base da face que o carro acerta. O obstáculo cresce para a direita e para cima.
 */
import { alvoReto } from "./carro.ts";
import type { Obstaculo } from "./roteiro.ts";

const TRACO = "#17171b";
const AMARELO = "#ffcc00";
const VERMELHO = "#d3281c";
const CIMENTO = "#b9b7af";
type Ctx = CanvasRenderingContext2D;

export const LARGURA = 62;

const caixa = (c: Ctx, x: number, y: number, l: number, a: number, cor: string, traco = 2) => {
  c.beginPath();
  c.rect(x, y, l, a);
  c.fillStyle = cor;
  c.fill();
  if (!traco) return;
  c.lineWidth = traco;
  c.strokeStyle = TRACO;
  c.stroke();
};
const linha = (c: Ctx, pontos: readonly (readonly [number, number])[], cor: string, largura: number) => {
  c.beginPath();
  pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = largura;
  c.strokeStyle = cor;
  c.stroke();
};
const forma = (c: Ctx, pontos: readonly (readonly [number, number])[], cor: string, traco = 2) => {
  c.beginPath();
  pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = cor;
  c.fill();
  if (!traco) return;
  c.lineWidth = traco;
  c.strokeStyle = TRACO;
  c.stroke();
};

function zebra(c: Ctx, x: number, y: number, l: number, a: number): void {
  c.save();
  c.beginPath();
  c.rect(x, y, l, a);
  c.clip();
  c.fillStyle = AMARELO;
  c.fillRect(x, y, l, a);
  c.fillStyle = TRACO;
  for (let i = -2; i < l / 10 + 2; i++) {
    c.beginPath();
    c.moveTo(x + i * 14, y + a);
    c.lineTo(x + i * 14 + 7, y + a);
    c.lineTo(x + i * 14 + 7 + a, y);
    c.lineTo(x + i * 14 + a, y);
    c.fill();
  }
  c.restore();
  c.lineWidth = 2;
  c.strokeStyle = TRACO;
  c.strokeRect(x, y, l, a);
}

function bloco(c: Ctx, altura = 74): void {
  forma(c, [[0, 0], [0, -altura], [LARGURA, -altura], [LARGURA, 0]], CIMENTO);
  c.fillStyle = "rgba(255,255,255,.28)";
  c.fillRect(1, -altura + 1, LARGURA - 2, 5);
  c.fillStyle = "rgba(0,0,0,.12)";
  c.fillRect(LARGURA - 9, -altura + 6, 8, altura - 7);
  zebra(c, 0, -13, LARGURA, 13);
}

function banco(c: Ctx, fechado: boolean, nome: string): void {
  caixa(c, -1, -8, 66, 8, "#d8d3c4");
  caixa(c, 3, -46, 58, 38, "#f4efe1");
  for (const x of [6, 22, 38, 50]) caixa(c, x, -45, 8, 37, "#fffdf6", 1.6);
  if (fechado) {
    for (let y = -44; y < -9; y += 5) caixa(c, 14, y, 36, 5, "#8d8f94", 1);
  } else caixa(c, 30.5, -34, 7, 26, "#5d4a36", 1.4);
  forma(c, [[-2, -61], [32, -77], [66, -61]], "#e6e0cf");
  caixa(c, -2, -61, 68, 16, "#fffdf6");
  c.font = "700 15px 'Barlow Condensed'";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = TRACO;
  c.fillText(nome.toUpperCase(), 32, -52.4);
}

/** O sinal de internet do banco: verde enquanto funciona, cinza e riscado quando cai. */
function sinal(c: Ctx, x: number, y: number, caiu: number, t: number): void {
  const fora = caiu > 0.5;
  c.beginPath();
  c.arc(x, y, 3.4, 0, 7);
  c.fillStyle = fora ? "#77777a" : "#1c8a3e";
  c.fill();
  for (let i = 1; i <= 3; i++) {
    c.beginPath();
    c.arc(x, y, i * 7, -Math.PI * 0.77, -Math.PI * 0.23);
    c.globalAlpha = fora ? 1 : 0.45 + 0.55 * Math.max(0, Math.sin(t * 7 - i));
    c.lineWidth = 4;
    c.strokeStyle = fora ? "#77777a" : "#1c8a3e";
    c.stroke();
  }
  c.globalAlpha = 1;
  if (!caiu) return;
  const n = Math.min(1, caiu);
  linha(c, [[x - 17, y + 3], [x - 17 + 34 * n, y + 3 - 28 * n]], "#fff", 9);
  linha(c, [[x - 17, y + 3], [x - 17 + 34 * n, y + 3 - 28 * n]], VERMELHO, 5);
}

function seta(c: Ctx, x: number, y: number, tamanho = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(tamanho, tamanho);
  forma(c, [[0, 0], [0, 20], [5, 15.5], [8.6, 23], [12.4, 21.2], [8.9, 14], [15, 13.6]], "#fff", 2);
  c.restore();
}

export interface Pose {
  /** segundos, para o que mexe sozinho */
  t: number;
  /** 0 antes da batida, 1 depois */
  bateu: number;
  dados?: Record<string, unknown> | undefined;
  /** o letreiro da fachada */
  banco?: string;
}

export function desenharObstaculo(c: Ctx, tipo: Obstaculo | "modelo", { t, bateu, dados, banco: letreiro = "Banco" }: Pose): void {
  c.lineJoin = "round";
  c.lineCap = "round";
  switch (tipo) {
    case "morre": {
      bloco(c);
      const cor = bateu > 0.2 ? "#6b6a66" : VERMELHO;
      c.beginPath();
      c.arc(31, -44, 15, -Math.PI / 2 + 0.6, Math.PI * 1.5 - 0.6);
      c.lineWidth = 6;
      c.strokeStyle = cor;
      c.stroke();
      linha(c, [[31, -65], [31, -46]], cor, 6);
      return;
    }
    case "banco-mudo":
      sinal(c, 32, -81, bateu, t);
      banco(c, false, letreiro);
      return;
    case "banco-fora":
      banco(c, true, letreiro);
      return;
    case "clique-duplo": {
      caixa(c, 2, -26, 58, 26, AMARELO);
      const desce = Math.max(0, Math.sin(t * 7)) * 5;
      caixa(c, 14, -40 + desce, 34, 16 - desce, "#8f1a12");
      c.beginPath();
      c.ellipse(31, -41 + desce, 23, 9.5, 0, 0, 7);
      c.fillStyle = VERMELHO;
      c.fill();
      c.stroke();
      linha(c, [[21, -14], [28, -7], [42, -20]], TRACO, 5);
      seta(c, 25, -47 + desce, 1.05);
      seta(c, 41, -53 + desce, 1.05);
      return;
    }
    case "pedido-muda": {
      caixa(c, 26, -30, 10, 30, "#6e6e70");
      caixa(c, 12, -5, 38, 5, "#6e6e70");
      caixa(c, -2, -76, 68, 46, "#23242a");
      const novo = String(dados?.["conta"] ?? dados?.["valor"] ?? "0761").replace(/\D/g, "").slice(0, 4).padEnd(4, "0");
      const vira = Math.min(1, bateu * 1.6);
      c.font = "700 25px 'Barlow Condensed'";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (let i = 0; i < 4; i++) {
        const v = Math.min(1, Math.max(0, vira * 2.2 - i * 0.35));
        caixa(c, 2 + i * 15.4, -69, 14, 32, v > 0.5 ? VERMELHO : "#f6f3e8", 1.4);
        c.save();
        c.translate(9 + i * 15.4, -52);
        c.scale(1, Math.max(0.06, Math.abs(1 - 2 * v)));
        c.fillStyle = v > 0.5 ? "#fff" : TRACO;
        c.fillText(v > 0.5 ? novo[i]! : "0569"[i]!, 0, 0);
        c.restore();
        linha(c, [[2 + i * 15.4, -53], [16 + i * 15.4, -53]], TRACO, 1.2);
      }
      return;
    }
    case "instrucao": {
      caixa(c, 0, -48, LARGURA, 48, "#fbf6e6");
      linha(c, [[0, 0], [24, -26]], TRACO, 1.6);
      linha(c, [[LARGURA, 0], [38, -26]], TRACO, 1.6);
      forma(c, [[0, -48], [31, -20], [LARGURA, -48]], "#efe6cb");
      // a carta parece normal; o anzol é o que vem junto
      const b = Math.sin(t * 2.4) * 2;
      linha(c, [[31, -100], [31, -62 + b]], "#77777a", 1.6);
      c.beginPath();
      c.moveTo(31, -62 + b);
      c.lineTo(31, -42 + b);
      c.arc(22.5, -42 + b, 8.5, 0, Math.PI);
      c.lineWidth = 5;
      c.strokeStyle = VERMELHO;
      c.stroke();
      forma(c, [[9, -40 + b], [14, -52 + b], [19.5, -41 + b]], VERMELHO, 0);
      return;
    }
    case "inventa": {
      caixa(c, 0, -82, LARGURA, 82, "#b4532f");
      c.save();
      c.beginPath();
      c.rect(1, -81, LARGURA - 2, 80);
      c.clip();
      for (let l = 0; l < 9; l++) {
        linha(c, [[0, -82 + l * 9.2], [LARGURA, -82 + l * 9.2]], "#e8c9a8", 1.2);
        for (let k = 0; k < 5; k++) linha(c, [[k * 17 + (l % 2) * 8.5, -82 + l * 9.2], [k * 17 + (l % 2) * 8.5, -72.8 + l * 9.2]], "#e8c9a8", 1.2);
      }
      c.restore();
      // tinta fresca: um túnel que só existe no desenho
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(9, -38);
      c.arc(31, -38, 22, Math.PI, 0);
      c.lineTo(53, 0);
      c.closePath();
      c.fillStyle = "#1d1d22";
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = "#f3efe2";
      c.stroke();
      forma(c, [[17, 0], [29.5, -31], [32.5, -31], [45, 0]], "#6c6c72", 0);
      for (const [y0, y1, l] of [[-4, -10, 2.6], [-14, -19, 1.9], [-22, -26, 1.2]] as const) linha(c, [[31, y0], [31, y1]], "#fff", l);
      linha(c, [[51, 0], [51, 5]], "#1d1d22", 2.4);
      return;
    }
    case "loop": {
      caixa(c, -8, -10, 78, 10, "#3a3b40");
      for (const x of [8, 54]) {
        c.beginPath();
        c.arc(x, -12, 11, 0, 7);
        c.fillStyle = "#a9abad";
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = TRACO;
        c.stroke();
        for (let i = 0; i < 3; i++) {
          const g = t * 6 + (i * Math.PI * 2) / 3;
          linha(c, [[x, -12], [x + Math.cos(g) * 9, -12 + Math.sin(g) * 9]], TRACO, 2);
        }
      }
      voltaRedonda(c, 31, -55, 21, t);
      return;
    }
    case "entrega-dupla":
      for (const [x, y] of [[0, 0], [9, -37]] as const) {
        caixa(c, x, y - 36, 48, 36, "#d9a564");
        caixa(c, x + 18, y - 36, 11, 36, "#f0d2a0", 1.2);
        caixa(c, x + 27, y - 18, 18, 13, "#fff", 1.2);
        c.font = "700 11px 'Barlow Condensed'";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = TRACO;
        c.fillText("nº 1", x + 36, y - 11);
      }
      return;
    case "modelo": {
      // o boneco tonto: o mesmo que dirige os carros, com a cabeça torta
      c.save();
      c.translate(31, 0);
      forma(c, [[-22, 0], [-17, -27], [-7, -34], [7, -34], [17, -27], [22, 0]], "#d99a4e");
      alvoReto(c, 0, -14, 7);
      caixa(c, -4, -42, 8, 9, "#4b515a");
      c.translate(0, -58);
      c.rotate(0.35);
      c.beginPath();
      c.arc(0, 0, 19, 0, 7);
      c.fillStyle = "#e8b06a";
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = TRACO;
      c.stroke();
      for (const x of [-7, 7]) {
        linha(c, [[x - 3.5, -5.5], [x + 3.5, 1.5]], TRACO, 2.4);
        linha(c, [[x + 3.5, -5.5], [x - 3.5, 1.5]], TRACO, 2.4);
      }
      linha(c, [[-7, 10], [-3, 7.5], [1, 10], [5, 7.5], [8, 9]], TRACO, 2);
      c.restore();
      for (let i = 0; i < 3; i++) {
        const g = t * 3 + (i * Math.PI * 2) / 3;
        alvoReto(c, 24 + Math.cos(g) * 24, -84 + Math.sin(g) * 6, 4);
      }
      return;
    }
    default: {
      bloco(c);
      const sinal: Partial<Record<Obstaculo, string>> = { congela: "❄", "json-quebrado": "{ ¿", unidade: "0,00", erro: "!", exportou: "@" };
      c.font = "700 40px 'Barlow Condensed'";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = tipo === "congela" ? "#1c6fa8" : VERMELHO;
      c.fillText(sinal[tipo] ?? "!", 31, -42);
      alvoReto(c, 53, -65, 5);
    }
  }
}

export function voltaRedonda(c: Ctx, x: number, y: number, r: number, t: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(t * 3);
  for (let i = 0; i < 2; i++) {
    c.rotate(Math.PI);
    c.beginPath();
    c.arc(0, 0, r, 0.35, Math.PI - 0.25);
    c.lineWidth = 7;
    c.strokeStyle = VERMELHO;
    c.stroke();
    c.save();
    c.rotate(Math.PI - 0.25);
    forma(c, [[r - 9, -2], [r + 9, -2], [r, 12]], VERMELHO, 0);
    c.restore();
  }
  c.restore();
}

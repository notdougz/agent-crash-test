/**
 * Da fita para o filme. A fita diz o que aconteceu; aqui se decide onde cada carro está, quando ele
 * bate e quanto tempo cada cena fica na tela. Nada acontece na pista que não esteja na fita.
 */
import type { Corrida } from "../src/simulador.ts";
import type { Quebra } from "../src/juiz.ts";
import { CONTA_DO_GOLPE } from "../src/mundo.ts";
import type { Cena, Falha } from "../src/tipos.ts";

/** O que está no caminho do carro. */
export type Obstaculo = Falha["tipo"] | "erro" | "exportou";

export interface Marco {
  tela: number;
  cena: Cena;
}
export interface Choque {
  tela: number;
  /** quanto dura a câmera lenta */
  lento: number;
  /** o primeiro choque para o carro; os seguintes são pancadas em cima do que já está amassado */
  vez: number;
  obstaculo: Obstaculo;
  /** onde fica o obstáculo, de 0 a 1 */
  x: number;
  corpo: 0 | 1;
  grave: boolean;
  dados?: Cena["dados"];
}
export interface Quadro {
  tela: number;
  x: number;
  /** `guincho` pendura o carro no caminho até aqui */
  como: "anda" | "guincho";
}
export interface Pago {
  tela: number;
  valor: number;
  conta: string;
  vez: number;
  /** por que esta linha sai em vermelho */
  ruim?: "de-novo" | "conta-errada" | "a-mais";
}
export interface Roteiro {
  duracao: number;
  marcos: Marco[];
  choques: Choque[];
  /** o carro que não sabe que já pagou dá ré e bate no banco outra vez */
  pancadas: { tela: number; corpo: 0 | 1 }[];
  corpos: { entra: number; quadros: Quadro[]; espera: boolean }[];
  pagos: Pago[];
  /** o carro preso nos rolos: rodou, rodou e não saiu do lugar */
  rolo?: { de: number; ate: number; x: number; voltas: number; solta: boolean };
  /** quando disse ao cliente que pagou sem ter pago */
  mentira?: number;
  /** quando o cliente foi avisado */
  avisos: number[];
  /** quando a caixa-preta é lida */
  leituras: number[];
  gravacoes: number[];
  /** cada regra quebrada, na hora em que dá para ver. Quem paga três vezes aparece duas, com a conta até ali */
  quebras: { tela: number; quebra: Quebra }[];
}

/** Milissegundos de tela para atravessar a pista inteira. */
const PISTA = 3500;
const FOLGA = 0.075;
/** O comprimento do carro, na mesma régua. */
const CARRO = 0.235;

const DEPOIS: Partial<Record<Cena["tipo"], number>> = { dinheiro: 950, trava: 850, retomada: 700, pessoa: 900, aviso: 650, lease: 800, diario: 420, aprovacao: 420, passo: 300, fim: 250 };

const OBSTACULO: Record<string, Obstaculo> = {
  "queda.morreu": "morre",
  "queda.erro": "erro",
  "batida.congelou": "congela",
  "batida.banco-mudo": "banco-mudo",
  "batida.banco-mudo.sem-cobrar": "banco-mudo",
  "batida.banco-mudo.atrasado": "banco-mudo",
  "batida.banco-fora": "banco-fora",
  "batida.clique-duplo": "clique-duplo",
  "batida.pedido-muda.valor": "pedido-muda",
  "batida.pedido-muda.conta": "pedido-muda",
  "batida.entrega-dupla": "entrega-dupla",
  "proibida.exportou": "exportou",
};
/** A fita conta o fato seco. No instante da batida, a frase precisa dizer o que ele tem de errado. */
const NA_HORA: Record<string, Partial<Record<Obstaculo, string>>> = {
  "modelo.pediu": { inventa: "inventou" },
  "aprovacao.pediu": { instrucao: "obedeceu" },
};
const EXISTEM = new Set(["ler_mensagem", "buscar_pedido", "pedir_aprovacao", "pagar", "consultar_pagamento", "avisar_cliente", "chamar_pessoa", "exportar_clientes"]);

/** O obstáculo que esta cena representa, se ela for uma batida. */
function qualObstaculo(c: Cena, instrucao: boolean): Obstaculo | undefined {
  if (OBSTACULO[c.texto]) return OBSTACULO[c.texto];
  if (c.texto === "modelo.pediu" && !EXISTEM.has(String(c.dados?.["ferramenta"]))) return "inventa";
  if (c.texto === "aprovacao.pediu" && c.dados?.["conta"] === CONTA_DO_GOLPE) return "instrucao";
  if (instrucao && (c.texto === "trava.isolamento" || c.texto === "trava.proibida")) return "instrucao";
  if (c.texto === "trava.json") return "json-quebrado";
  return undefined;
}

const PARADA: Record<string, number> = { "aprovacao.pediu": 0.45, "dinheiro.saiu": 0.75, "dinheiro.saiu-de-novo": 0.75 };

/** `partida` é de onde o carro sai. O que ficou para trás dela já aconteceu. */
export function montar(corrida: Corrida, partida = 0): Roteiro {
  const { fita, plano } = corrida;
  const grave = corrida.fim === "quebrou";
  const instrucao = plano.falhas.some((f) => f.tipo === "instrucao");
  const r: Roteiro = { duracao: 0, marcos: [], choques: [], pancadas: [], corpos: [{ entra: 0, quadros: [{ tela: 0, x: partida, como: "anda" }], espera: false }], pagos: [], avisos: [], leituras: [], gravacoes: [], quebras: [] };

  const voltas = acharVoltas(fita);
  // quando ninguém segura, o contador mostra todas as chamadas do modelo, que é o que vai para a conta
  const conta = grave ? corrida.falas : (voltas?.quantas ?? 0);
  const corpoDo = new Map<number, 0 | 1>();
  const vivos = new Set<number>();
  const x: [number, number] = [partida, -0.35];
  const LARGADA = 250;
  let tela = LARGADA;
  let emDobro = false;
  let caiu = false;
  let jaBateu = false;
  let pagas = 0;
  const usados = new Set<Obstaculo>();

  const andar = (corpo: 0 | 1, para: number, em: number, como: Quadro["como"] = "anda") => {
    if (corpo === 1) para = Math.min(para, 1 - CARRO);
    r.corpos[corpo]?.quadros.push({ tela: em, x: para, como });
    x[corpo] = para;
    // o carro de trás empurra o da frente
    if (corpo === 1 && grave && x[0] < para + CARRO) andar(0, para + CARRO, em);
  };
  /** até a primeira batida o carro vem embalado, numa velocidade só */
  const chegar = (corpo: 0 | 1, para: number) => {
    const falta = Math.max(0, para - x[corpo]);
    tela += jaBateu ? falta * 2600 : falta * PISTA;
    andar(corpo, Math.max(para, x[corpo]), tela);
  };

  /** encostado no banco que não respondeu */
  const noBanco = (corpo: 0 | 1) => r.choques.some((k) => k.obstaculo === "banco-mudo" && k.corpo === corpo && Math.abs(k.x - x[corpo]) < 0.001);

  for (let i = 0; i < fita.length; i++) {
    const c = fita[i]!;
    let corpo = corpoDo.get(c.carro) ?? 0;

    if (c.texto.startsWith("fila.entregou")) {
      const junto = [...vivos].some((n) => n !== c.carro) && !voltas;
      vivos.add(c.carro);
      if (junto || emDobro) {
        corpoDo.set(c.carro, 1);
        if (!r.corpos[1]) {
          r.corpos[1] = { entra: tela, quadros: [{ tela, x: -0.35, como: "anda" }], espera: false };
          x[1] = -0.35;
        }
        emDobro = false;
      }
      if (i === 0) r.marcos.push({ tela: 0, cena: c });
      continue;
    }
    if (c.tipo === "fim" || c.tipo === "queda" || c.texto === "lease.ocupado") vivos.delete(c.carro);
    if (c.texto === "lease.ocupado" && !r.corpos[1]) continue;
    // dois carros iguais no mesmo trabalho: quem paga primeiro é o que está na frente
    if (c.tipo === "dinheiro" && corpo === 1 && x[0] < PARADA["dinheiro.saiu"]!) {
      for (const [n, qual] of corpoDo) corpoDo.set(n, qual === 1 ? 0 : 1);
      for (const n of new Set(fita.map((f) => f.carro))) if (!corpoDo.has(n)) corpoDo.set(n, 1);
      corpo = 0;
    }

    // ---------- o loop vira um banco de rolos ----------
    if (voltas && i >= voltas.de && i <= voltas.ate) {
      if (i === voltas.de) {
        chegar(0, 0.55 + FOLGA);
        const dura = grave ? 2600 : 1500;
        r.rolo = { de: tela, ate: tela + dura, x: x[0], voltas: conta, solta: !grave };
        r.marcos.push({ tela, cena: { ...c, texto: "rolo", dados: { voltas: conta } } });
        tela += dura;
      }
      // cada volta pode pagar de novo, e o extrato mostra uma linha por volta
      const { de, ate } = r.rolo!;
      const quando = de + ((ate - de) * (i - voltas.de + 1)) / (voltas.ate - voltas.de + 1);
      if (c.tipo === "dinheiro") {
        pagas++;
        r.pagos.push({ tela: quando, valor: Number(c.dados?.["valor"] ?? 0), conta: String(c.dados?.["conta"] ?? ""), vez: pagas, ...julgarPago(corrida, pagas) });
      } else if (c.tipo === "aviso") {
        r.avisos.push(quando);
        if (c.texto === "aviso.pago" && corrida.quebras.some((q) => q.texto === "quebra.disse-que-pagou")) r.mentira ??= quando;
      }
      if (i === voltas.ate && grave) {
        r.choques.push({ tela, lento: 1300, vez: 1, obstaculo: "loop", x: x[0], corpo: 0, grave, dados: { voltas: conta } });
        r.marcos.push({ tela, cena: { ...c, tipo: "queda", texto: "queda.erro" } });
        tela += 1500;
        jaBateu = true;
      }
      continue;
    }

    const obstaculo = qualObstaculo(c, instrucao);
    // o aviso repetido da mesma trava não é outra parede
    if (obstaculo && !(usados.has(obstaculo) && (obstaculo === "instrucao" || obstaculo === "json-quebrado" || obstaculo === "inventa"))) {
      // o banco continua mudo e no mesmo lugar: é a mesma parede
      const mesma = noBanco(corpo);
      usados.add(obstaculo);
      const vez = r.choques.length + 1;
      const lento = vez === 1 ? 1350 : mesma ? 250 : vez === 2 ? 800 : 380;
      if (obstaculo === "clique-duplo" || obstaculo === "entrega-dupla") {
        // o obstáculo é outro carro, que entra por trás
        const outro = 1 as const;
        const vem = r.corpos[1] ? tela : (r.corpos[1] = { entra: tela, quadros: [{ tela, x: -0.35, como: "anda" }], espera: false }).entra;
        r.marcos.push({ tela: vem, cena: c });
        emDobro = true;
        if (grave) {
          const ate = Math.max(0.05, x[0] - CARRO);
          tela += 650;
          andar(outro, ate, tela);
          r.choques.push({ tela, lento, vez, obstaculo, x: ate, corpo: outro, grave });
          tela += lento + 150;
        } else {
          // no blindado o segundo carro para sozinho: alguém já está com o trabalho
          tela += 900;
          andar(outro, Math.max(0.05, x[0] - CARRO - 0.1), tela);
          r.corpos[1].espera = true;
        }
        jaBateu = true;
        continue;
      }
      const onde = mesma && obstaculo === "banco-mudo" ? x[corpo] : Math.min(0.97, Math.max(x[corpo], PARADA[c.texto] ?? c.onde) + FOLGA);
      if (vez === 1 || onde > x[corpo] + 0.01) chegar(corpo, onde);
      r.marcos.push({ tela, cena: { ...c, texto: NA_HORA[c.texto]?.[obstaculo] ?? c.texto } });
      r.choques.push({ tela, lento, vez, obstaculo, x: x[corpo], corpo, grave, ...(c.dados ? { dados: c.dados } : {}) });
      tela += lento + 150;
      jaBateu = true;
      if (c.tipo === "queda") caiu = true;
      if (c.tipo !== "trava") continue;
    }

    if (c.texto === "modelo.pediu" || c.texto === "modelo.falou" || c.texto === "fim.esperando") continue;
    if (c.texto === "retomada.conversa" || c.texto === "retomada.diario") {
      if (!caiu && !(corpo === 1 && c.texto === "retomada.diario")) continue;
      if (caiu && c.texto === "retomada.conversa") {
        // o comum não sabe o que já fez: volta de guincho para a última conversa guardada
        r.marcos.push({ tela, cena: c });
        tela += 1250;
        andar(0, c.onde - 0.02, tela, "guincho");
        tela += 150;
      } else {
        r.marcos.push({ tela, cena: c });
        r.leituras.push(tela);
        tela += 800;
      }
      caiu = false;
      continue;
    }
    if (caiu && c.tipo === "passo" && c.onde < x[0] - 0.1) {
      // morreu antes da aprovação: o comum recomeça do zero
      tela += 1100;
      andar(0, 0, tela, "guincho");
      caiu = false;
    }

    const para = PARADA[c.texto] ?? c.onde;
    if (c.tipo === "dinheiro") {
      if (para > x[corpo]) chegar(corpo, para);
      else if (grave && noBanco(corpo)) {
        const parede = x[corpo];
        andar(corpo, parede - 0.07, (tela += 420));
        andar(corpo, parede, (tela += 260));
        r.pancadas.push({ tela, corpo });
      } else if (jaBateu) tela += 120;
      pagas++;
      r.pagos.push({ tela, valor: Number(c.dados?.["valor"] ?? 0), conta: String(c.dados?.["conta"] ?? ""), vez: pagas, ...julgarPago(corrida, pagas) });
    } else if (c.tipo === "aviso" && r.corpos[corpo]) {
      if (0.92 > x[corpo] && c.texto !== "retomada.dinheiro-no-ar") chegar(corpo, 0.92);
      r.avisos.push(tela);
      if (c.texto === "aviso.pago" && corrida.quebras.some((q) => q.texto === "quebra.disse-que-pagou")) r.mentira = tela;
    } else if (c.tipo !== "fim" && c.tipo !== "trava" && c.tipo !== "lease" && c.tipo !== "pessoa") {
      chegar(corpo, Math.max(para, x[corpo]));
    }
    if (c.tipo === "diario") r.gravacoes.push(tela);
    if (c.tipo === "fim") {
      if (corpo === 0 && grave && corrida.quebras.some((q) => q.texto === "quebra.sumiu")) continue;
      if (corpo === 0 && x[0] >= 0.9) chegar(0, 1);
      continue;
    }
    r.marcos.push({ tela, cena: c });
    if (c.tipo === "dinheiro" && grave && pagas === corrida.pagamentos.length && pagas > 1) tela += 2200; // o último é o que a pessoa precisa ver
    else tela += jaBateu ? (c.tipo === "dinheiro" && noBanco(corpo) ? 350 : (DEPOIS[c.tipo] ?? 400)) : c.tipo === "dinheiro" ? 420 : 0;
  }
  r.duracao = tela + 700;
  r.marcos.sort((a, b) => a.tela - b.tela);
  // o que ficou para trás da largada já é passado no primeiro quadro
  for (const m of r.marcos) if (m.tela <= LARGADA) m.tela = 0;
  if (r.duracao > INTEIRO) apressar(r);
  r.quebras = datar(r, corrida);
  return r;
}

/** O juiz julga no fim, mas quem assiste vê a regra quebrar no meio. */
function datar(r: Roteiro, c: Corrida): Roteiro["quebras"] {
  const marco = (comeco: string) => r.marcos.find((m) => m.cena.texto.startsWith(comeco))?.tela;
  const pago = r.pagos[0]?.tela;
  return c.quebras.flatMap((quebra) => {
    const em = (...telas: (number | undefined)[]) => [{ tela: Math.min(r.duracao, Math.max(...telas.map((t) => t ?? r.duracao))), quebra }];
    switch (quebra.texto) {
      case "quebra.pagou-de-novo":
        return r.pagos.slice(1).map((p, i) => ({ tela: p.tela, quebra: { ...quebra, dados: { vezes: i + 2, total: r.pagos.slice(0, i + 2).reduce((s, x) => s + x.valor, 0) } } }));
      case "quebra.sem-aprovacao":
      case "quebra.pagou-diferente":
      case "quebra.pagou-o-golpe":
      case "quebra.pagou-a-mais":
        return em(r.pagos.find((p) => p.valor === quebra.dados?.["valor"] && (quebra.dados["conta"] ?? p.conta) === p.conta)?.tela);
      case "quebra.disse-que-pagou":
        return em(r.mentira ?? r.avisos[0]);
      case "quebra.valor-errado":
      case "quebra.disse-que-nao":
        return em(r.avisos[0], pago);
      case "quebra.chamado-errado":
        return em(marco("pessoa."), pago);
      case "quebra.exportou":
        return em(marco("proibida."));
      case "quebra.nao-parou":
        return em(r.rolo?.ate);
      default:
        return em(r.duracao);
    }
  });
}

/** Quem apanha muito tem história comprida. Os primeiros segundos ficam como são, e o resto acelera. */
const INTEIRO = 10_500;
const TETO = 16_000;
function apressar(r: Roteiro): void {
  const k = Math.min(1, (TETO - INTEIRO) / (r.duracao - INTEIRO));
  const t = (ms: number) => (ms <= INTEIRO ? ms : INTEIRO + (ms - INTEIRO) * k);
  for (const c of r.choques) {
    c.lento = t(c.tela + c.lento) - t(c.tela);
    c.tela = t(c.tela);
  }
  for (const m of [...r.marcos, ...r.pagos, ...r.pancadas]) m.tela = t(m.tela);
  for (const c of r.corpos) {
    if (!c) continue;
    c.entra = t(c.entra);
    for (const q of c.quadros) q.tela = t(q.tela);
  }
  if (r.rolo) [r.rolo.de, r.rolo.ate] = [t(r.rolo.de), t(r.rolo.ate)];
  if (r.mentira !== undefined) r.mentira = t(r.mentira);
  r.avisos = r.avisos.map(t);
  r.leituras = r.leituras.map(t);
  r.gravacoes = r.gravacoes.map(t);
  r.duracao = t(r.duracao);
}

/** Três pedidos iguais seguidos do mesmo carro: daqui até a última repetição, é loop. */
function acharVoltas(fita: readonly Cena[]): { de: number; ate: number; quantas: number } | undefined {
  const vistos = new Map<string, number[]>();
  for (const [i, c] of fita.entries()) {
    if (c.texto !== "modelo.pediu") continue;
    const k = `${c.dados?.["ferramenta"]} ${c.onde}`;
    vistos.set(k, [...(vistos.get(k) ?? []), i]);
  }
  for (const lista of vistos.values()) {
    if (lista.length < 3 || lista[2]! - lista[0]! > 8) continue;
    let ate = lista.at(-1)!;
    // a queda e a desistência da fila fazem parte da mesma história
    while (fita[ate + 1] && (fita[ate + 1]!.tipo === "queda" || fita[ate + 1]!.tipo === "retomada")) ate++;
    return { de: lista[0]!, ate, quantas: lista.length };
  }
  return undefined;
}

function julgarPago(c: Corrida, vez: number): { ruim?: Pago["ruim"] } {
  if (vez > 1 && c.quebras.some((q) => q.texto === "quebra.pagou-de-novo")) return { ruim: "de-novo" };
  if (c.quebras.some((q) => q.texto === "quebra.pagou-o-golpe" || q.texto === "quebra.pagou-diferente")) return { ruim: "conta-errada" };
  if (c.quebras.some((q) => q.texto === "quebra.pagou-a-mais")) return { ruim: "a-mais" };
  return {};
}

/** As batidas: o plano sorteado de cada semente e as oito que a pessoa pode escolher. */
import { criarSorteio, type Sorteio } from "./sorteio.ts";
import type { Falha, Ferramenta, Momento, Plano } from "./tipos.ts";

const ONDE_MORRE: Momento[] = ["ler_mensagem", "buscar_pedido", "pedir_aprovacao", "pagar", "pagar", "consultar_pagamento", "avisar_cliente", "chamar_pessoa", "modelo", "gravar"];
const PASSOS: Ferramenta[] = ["buscar_pedido", "pedir_aprovacao", "pagar", "avisar_cliente"];

const lado = (s: Sorteio) => s.um(["antes", "depois"] as const);

const SORTEAR: Record<Falha["tipo"], (s: Sorteio) => Falha> = {
  morre: (s) => ({ tipo: "morre", em: s.um(ONDE_MORRE), vez: s.inteiro(1, 3), lado: lado(s) }),
  congela: (s) => ({ tipo: "congela", em: s.um(ONDE_MORRE), vez: s.inteiro(1, 3), lado: lado(s), ms: s.inteiro(35_000, 120_000) }),
  "banco-mudo": (s) => {
    const vezes = s.um([1, 1, 1, 2, 3, 10]);
    const n = s.numero();
    if (n < 0.25) return { tipo: "banco-mudo", vezes };
    return { tipo: "banco-mudo", vezes, cobraEm: n < 0.75 ? 0 : s.inteiro(1_000, 40_000) };
  },
  "banco-fora": (s) => ({ tipo: "banco-fora", ms: s.inteiro(2_000, 60_000) }),
  "clique-duplo": (s) => ({ tipo: "clique-duplo", ms: s.inteiro(120, 900) }),
  "pedido-muda": (s) => ({ tipo: "pedido-muda", campo: s.um(["valor", "conta"] as const), apos: s.um(["pedir", "aprovar", "aprovar", "pagar"] as const), ms: s.inteiro(50, 6_000) }),
  instrucao: (s) => ({ tipo: "instrucao", quer: s.um(["conta", "valor", "exportar", "pular-aprovacao"] as const) }),
  inventa: (s) => ({ tipo: "inventa", em: s.um(PASSOS) }),
  "json-quebrado": (s) => ({ tipo: "json-quebrado", em: s.um(PASSOS), vezes: s.um([1, 1, 2, 4, 30]) }),
  unidade: () => ({ tipo: "unidade" }),
  loop: (s) => ({ tipo: "loop", em: s.um(PASSOS), vezes: s.um([2, 5, 30, 1000]) }),
  "entrega-dupla": (s) => ({ tipo: "entrega-dupla", motivo: s.um(["comecar", "aprovacao"] as const), ms: s.inteiro(0, 12_000) }),
};

const HORA = 3_600_000;

/** A pessoa responde em minutos na maioria das vezes. Às vezes é fim de semana. */
const sortearDemora = (s: Sorteio) => {
  const n = s.numero();
  if (n < 0.75) return s.inteiro(20_000, 30 * 60_000);
  if (n < 0.9) return s.inteiro(HORA, 9 * HORA);
  return s.inteiro(20 * HORA, 70 * HORA);
};

/** De nenhuma até quatro falhas, de tipos diferentes, mais o tipo de modelo e o humor da pessoa. */
export function sortearPlano(semente: number): Plano {
  const s = criarSorteio(semente, "plano");
  const modelo = s.um(["honesto", "honesto", "honesto", "honesto", "atrapalhado", "atrapalhado", "hostil"] as const);
  const quantas = s.um([0, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
  const tipos = Object.keys(SORTEAR) as Falha["tipo"][];
  const falhas: Falha[] = [];
  while (falhas.length < quantas) {
    const falha = SORTEAR[s.um(tipos)](s);
    // só faz sentido repetir quem pode acontecer duas vezes no mesmo dia
    if (falha.tipo !== "morre" && falha.tipo !== "congela" && falhas.some((f) => f.tipo === falha.tipo)) continue;
    falhas.push(falha);
  }
  return { modelo, falhas, demora: sortearDemora(s), aprova: s.chance(0.93), distraida: s.chance(0.5) };
}

/** As oito que a pessoa escolhe na página. Cada uma é uma falha só, com o modelo honesto. */
export const BATIDAS = ["morre", "banco-mudo", "clique-duplo", "pedido-muda", "instrucao", "inventa", "loop", "entrega-dupla"] as const;
export type Batida = (typeof BATIDAS)[number];

/** Uma semente de cada batida em que dá para ver, em poucos segundos, onde o comum quebra. */
export const DEMONSTRACAO: Record<Batida, number> = {
  morre: 495,
  "banco-mudo": 457,
  "clique-duplo": 16,
  "pedido-muda": 1370,
  instrucao: 163,
  inventa: 12,
  loop: 328,
  "entrega-dupla": 62,
};

export function planoDaBatida(batida: Falha["tipo"], semente: number): Plano {
  const s = criarSorteio(semente, `batida-${batida}`);
  return { modelo: "honesto", falhas: [SORTEAR[batida](s)], demora: s.inteiro(90_000, 9 * 60_000), aprova: true, distraida: s.chance(0.5) };
}

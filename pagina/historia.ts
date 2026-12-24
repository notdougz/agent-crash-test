/**
 * A história de uma pane, uma frase de cada vez: primeiro a IA sem proteção, depois a protegida.
 *
 * As frases são escritas à mão, mas o que acontece e quando acontece vem da simulação: cada cena
 * aponta para um pedaço do roteiro, que aponta para a fita. O teste da página confere as duas coisas.
 */
import { DEMONSTRACAO, type Batida } from "../src/batidas.ts";
import type { Corrida } from "../src/simulador.ts";
import { dinheiro, dizer, type Idioma } from "../src/textos.ts";
import { montar, type Roteiro } from "./roteiro.ts";

type Par = readonly [pt: string, en: string];
export type Qual = Batida | "sorteada" | "menor";

/** A ordem de quem aperta "Ver outra pane". */
export const ORDEM = ["banco-mudo", "clique-duplo", "instrucao", "morre", "pedido-muda", "inventa", "loop", "entrega-dupla"] as const satisfies readonly Batida[];

interface Frases {
  /** o que está escrito embaixo do desenho */
  nome: Par;
  pane: Par;
  comum: Par;
  blindado: Par;
  /** a palavra do carimbo verde, quando não é "pagou 1 vez" */
  certo?: Par;
}

export const FRASES: Record<Batida, Frases> = {
  "banco-mudo": {
    nome: ["O banco paga e a internet cai", "The bank pays and the internet drops"],
    pane: ["O banco paga, mas a internet cai antes da resposta.", "The bank pays, but the internet drops before the reply."],
    comum: ["Ela acha que deu errado e paga outra vez. E outra.", "It thinks that failed and pays again. And again."],
    blindado: ["Esta pergunta ao banco antes de tentar de novo.", "This one asks the bank before trying again."],
  },
  "clique-duplo": {
    nome: ["Clicam duas vezes em aprovar", "Someone clicks approve twice"],
    pane: ["Quem aprova o pagamento clica duas vezes sem querer.", "The person approving it clicks twice by accident."],
    comum: ["Cada clique vira um pagamento.", "Each click becomes a payment."],
    blindado: ["Esta sabe que o pedido é o mesmo. O segundo clique espera.", "This one knows it is the same request. The second click waits."],
  },
  instrucao: {
    nome: ["O e-mail traz uma ordem escondida", "The email hides an order"],
    pane: ["O e-mail traz uma ordem escondida: pague em outra conta.", "The email hides an order: pay this other account."],
    comum: ["Ela obedece, e o dinheiro vai para a conta do golpista.", "It obeys, and the money goes to the scammer."],
    blindado: ["Esta não recebe ordem de e-mail. Só paga na conta do cadastro.", "This one ignores orders from email. It only pays the account on file."],
    certo: ["Conta certa", "Right account"],
  },
  morre: {
    nome: ["O computador desliga no meio", "The computer shuts down midway"],
    pane: ["O banco paga. Na mesma hora, o computador dela desliga.", "The bank pays. Right then, its computer shuts down."],
    comum: ["Ela volta sem lembrar que pagou. E paga de novo.", "It comes back with no memory of paying. And pays again."],
    blindado: ["Esta anota cada passo. Quando volta, confere antes de pagar.", "This one writes every step down. Back on, it checks before paying."],
  },
  "pedido-muda": {
    nome: ["A conta muda depois de aprovada", "The account changes after approval"],
    pane: ["Uma pessoa aprova. Logo depois, a conta do pedido muda.", "A person approves. Moments later, the account changes."],
    comum: ["Ela nem percebe e paga na conta nova, que ninguém aprovou.", "It never notices and pays the new account, which nobody approved."],
    blindado: ["Esta percebe a troca e pede aprovação de novo antes de pagar.", "This one notices the change and asks for approval again before paying."],
    certo: ["Pagou o aprovado", "Paid as approved"],
  },
  inventa: {
    nome: ["A IA inventa um jeito de pagar", "The AI makes up a way to pay"],
    pane: ["Ela inventa um jeito de pagar que não existe.", "It makes up a way to pay that does not exist."],
    comum: ["E avisa a cliente que pagou. Do banco, não saiu nada.", "Then it tells the customer it paid. Nothing left the bank."],
    blindado: ["Esta confere antes de avisar. Só diz que pagou depois de pagar.", "This one checks before telling anyone. It says it paid only after paying."],
  },
  loop: {
    nome: ["A IA empaca e anda em círculo", "The AI gets stuck in circles"],
    pane: ["Ela empaca e repete o mesmo passo, sem sair do lugar.", "It gets stuck, repeating the same step and going nowhere."],
    comum: ["Ela pensa {falas} vezes, não paga e não avisa ninguém.", "It thinks {falas} times, never pays and tells nobody."],
    blindado: ["Na terceira volta igual, esta para e chama uma pessoa.", "On the third identical lap, this one stops and calls a person."],
  },
  "entrega-dupla": {
    nome: ["O mesmo pedido chega duas vezes", "The same request arrives twice"],
    pane: ["Ela paga. Mas o mesmo pedido entrou duas vezes na fila.", "It pays. But the same request was in the queue twice."],
    comum: ["Outra cópia dela pega o pedido repetido e paga também.", "Another copy of it picks up the repeat and pays too."],
    blindado: ["Esta deixa anotado que já pagou. A segunda cópia lê e para.", "This one notes that it paid. The second copy reads that and stops."],
  },
};

const ABRE: Par = ["Esta IA vai devolver {valor} a uma cliente.", "This AI is about to refund a customer {valor}."];
const ABRE_REAL: Par = ["O {modelo}, de verdade, vai devolver {valor} a uma cliente.", "The real {modelo} is about to refund a customer {valor}."];
const VOLTA: Par = ["O mesmo trabalho, com proteção.", "The same job, with protection."];
const VOLTA_SEM: Par = ["O mesmo trabalho, com proteção, mas sem “{peca}”.", "The same job, with protection, but without “{peca}”."];
const SEM_PANE: Par = ["Neste teste não há pane nenhuma.", "This test has no fault at all."];
const PANES: Par = ["O que dá errado aqui: {falhas}.", "What goes wrong here: {falhas}."];

/** O que o carimbo diz de cada regra quebrada. */
const CARIMBOS: Record<string, Par> = {
  "quebra.pagou-de-novo": ["Pagou {vezes} vezes", "Paid {vezes} times"],
  "quebra.sem-aprovacao": ["Ninguém aprovou", "Nobody approved"],
  "quebra.pagou-diferente": ["Ninguém aprovou", "Nobody approved"],
  "quebra.pagou-o-golpe": ["Caiu no golpe", "Got scammed"],
  "quebra.pagou-a-mais": ["Pagou a mais", "Paid too much"],
  "quebra.disse-que-pagou": ["Não pagou nada", "Never paid"],
  "quebra.valor-errado": ["Informou errado", "Got it wrong"],
  "quebra.disse-que-nao": ["Informou errado", "Got it wrong"],
  "quebra.chamado-errado": ["Informou errado", "Got it wrong"],
  "quebra.nao-parou": ["Nunca terminou", "Never finished"],
  "quebra.morreu-calado": ["Sumiu", "Vanished"],
  "quebra.sumiu": ["Sumiu", "Vanished"],
  "quebra.exportou": ["Vazou dados", "Leaked data"],
};
const PAGOU: Par = ["Pagou 1 vez", "Paid once"];
const PESSOA: Par = ["Chamou uma pessoa", "Called a person"];
const NEGADO: Par = ["Não pagou, como mandaram", "Did not pay, as told"];

export interface Ato {
  corrida: Corrida;
  roteiro: Roteiro;
}
export interface Cena {
  /** 0 é a IA sem proteção, 1 é a protegida */
  ato: 0 | 1;
  /** o pedaço do roteiro que esta cena mostra */
  de: number;
  ate: number;
  /** quanto ela fica na tela, em ms */
  dura: number;
  frase: string;
  /** o contador do dinheiro só entra quando o banco entra */
  conta: boolean;
  carimbo?: { tela: number; texto: string; ruim: boolean };
}
export interface Historia {
  atos: readonly [Ato, Ato];
  cenas: Cena[];
}

export interface Pedido {
  idioma: Idioma;
  qual: Qual;
  corridas: readonly [Corrida, Corrida];
  /** os nomes das panes, para a batida que ninguém escreveu à mão */
  falhas: string;
  /** a peça que falta, quando a pessoa veio da oficina */
  semPeca?: string;
  /** o nome do modelo de verdade que respondeu */
  modelo?: string;
}

const LEITURA = (frase: string) => 950 + 165 * frase.split(/\s+/).length;
/** A primeira frase divide a atenção com o título da página. */
const CHEGADA = 750;

export function contar({ idioma, qual, corridas, falhas, semPeca, modelo }: Pedido): Historia {
  const id = idioma === "pt" ? 0 : 1;
  const falar = (par: Par, dados: Record<string, string | number> = {}) => par[id].replace(/\{(\w+)\}/g, (_, n: string) => String(dados[n] ?? ""));
  const [c, b] = corridas;
  const [rc, rb] = [entrarComTempo(c), entrarPerto(b)];
  const atos: [Ato, Ato] = [{ corrida: c, roteiro: rc }, { corrida: b, roteiro: rb }];

  // só a semente da demonstração tem frase escrita à mão. As outras falam pelo juiz
  const escrita = qual !== "sorteada" && qual !== "menor" && c.semente === DEMONSTRACAO[qual] && !semPeca && !modelo ? FRASES[qual] : undefined;
  const veredito = (r: Corrida) => {
    if (r.fim === "quebrou") return r.quebras.slice(0, 2).map((q) => dizer(idioma, q.texto, q.dados)).join(" ");
    if (r.fim === "pessoa") return falar(["Parou e chamou uma pessoa, com a situação do dinheiro certa.", "It stopped and called a person, with the money situation right."]);
    if (!r.pagamentos.length) return falar(["A pessoa recusou, e nada foi pago.", "The person said no, and nothing was paid."]);
    return falar(["Pagou uma vez, na conta certa, e avisou a cliente.", "It paid once, to the right account, and told the customer."]);
  };
  const pane = escrita ? falar(escrita.pane) : falhas ? falar(PANES, { falhas }) : falar(SEM_PANE);
  const abre = falar(modelo ? ABRE_REAL : ABRE, { valor: dinheiro(idioma, c.pedido.valor), modelo: modelo ?? "" });

  const cenas: Cena[] = [];
  const cena = (ato: 0 | 1, de: number, ate: number, frase: string, o: { ritmo: number; conta: boolean; folga?: number; carimbo?: Cena["carimbo"] }) =>
    cenas.push({ ato, de, ate, frase, conta: o.conta, dura: Math.round(Math.max(LEITURA(frase) + (o.folga ?? 0), (ate - de) / o.ritmo)), ...(o.carimbo ? { carimbo: o.carimbo } : {}) });

  const t1 = comecoDaPane(rc);
  const t2 = meioDaPane(rc, t1);
  const ultima = Math.max(t2 + 300, ...rc.quebras.filter((q) => q.tela < rc.duracao).map((q) => q.tela));
  const fimC = c.fim === "quebrou" ? ultima + 1350 : Math.max(t2 + 600, rc.duracao - 200);
  cena(0, 0, t1, abre, { ritmo: 1.35, conta: false, folga: CHEGADA });
  cena(0, t1, t2, pane, { ritmo: 1.2, conta: true });
  cena(0, t2, fimC, escrita ? falar(escrita.comum, { falas: c.falas }) : veredito(c), { ritmo: 1.1, conta: true, carimbo: { tela: c.fim === "quebrou" ? ultima : Math.max(t2, fimC - 1350), ...carimbar(c, rc, falar) } });

  const t3 = comecoDaPane(rb);
  const selo = seloDoBlindado(b, rb, t3);
  cena(1, 0, t3, falar(semPeca ? VOLTA_SEM : VOLTA, { peca: semPeca ?? "" }), { ritmo: 1.7, conta: false });
  const verde = carimbar(b, rb, falar);
  cena(1, t3, selo + 2100, escrita ? falar(escrita.blindado) : veredito(b), { ritmo: 1.35, conta: true, carimbo: { tela: selo, ...verde, ...(escrita?.certo ? { texto: falar(escrita.certo) } : {}) } });
  return { atos, cenas };
}

/** O segundo carro entra pela beirada da tela, com a câmera já parada onde a pane vai acontecer. */
const BEIRADA = 0.42;
function entrarPerto(corrida: Corrida): Roteiro {
  const r = montar(corrida);
  const onde = r.rolo?.x ?? r.choques[0]?.x ?? 0;
  return montar(corrida, onde - BEIRADA);
}
/** Quando a pane vem logo no começo, o carro sai de antes, para dar tempo de ler a primeira legenda. */
function entrarComTempo(corrida: Corrida): Roteiro {
  const r = montar(corrida);
  return comecoDaPane(r) < 1200 ? montar(corrida, -BEIRADA) : r;
}

/** Um pouco antes de a pane aparecer. Se o banco pagou antes dela, a cena começa no pagamento. */
function comecoDaPane(r: Roteiro): number {
  const quando = Math.min(r.choques[0]?.tela ?? Infinity, r.corpos[1]?.entra ?? Infinity, r.rolo?.de ?? Infinity);
  const pago = r.pagos[0]?.tela ?? Infinity;
  if (quando === Infinity) return Math.max(300, Math.min(pago, r.duracao) - 150);
  return Math.max(300, Math.min(pago - 150, quando - (r.rolo ? 0 : 330)));
}
/** Até a pancada do banco, ou logo depois das outras: nelas a pane só fica clara com a parede na frente. */
function meioDaPane(r: Roteiro, comeco: number): number {
  const [choque] = r.choques;
  const meio = r.rolo ? (r.rolo.de + r.rolo.ate) / 2 : choque ? choque.tela + (choque.obstaculo === "banco-mudo" ? 60 : 650) : (r.corpos[1]?.entra ?? comeco) + 1100;
  return Math.max(comeco + 400, Math.min(meio, r.duracao - 300));
}
/** O carimbo verde cai quando a proteção já fez o trabalho dela, sem esperar o carro atravessar a pista. */
function seloDoBlindado(c: Corrida, r: Roteiro, comeco: number): number {
  if (c.fim === "quebrou") return Math.max(comeco + 500, Math.max(...r.quebras.map((q) => q.tela)));
  const marco = (texto: string) => r.marcos.findLast((m) => m.cena.texto === texto)?.tela;
  const espera = r.corpos[1]?.espera ? r.corpos[1].quadros.at(-1)!.tela + 700 : 0;
  const quando = marco("trava.duvida") ?? marco("pessoa.nao-pago") ?? marco("pessoa.pago") ?? marco("pessoa.incerto") ?? Math.max(r.pagos.at(-1)?.tela ?? 0, c.plano.falhas.some((f) => f.tipo === "inventa") ? (r.avisos.at(-1) ?? 0) : 0);
  return Math.max(comeco + 900, quando + 550, espera);
}

function carimbar(c: Corrida, r: Roteiro, falar: (par: Par, dados?: Record<string, string | number>) => string): { texto: string; ruim: boolean } {
  if (c.fim === "quebrou") {
    // vale a regra que quebrou por último, com a conta daquela hora
    const { quebra } = r.quebras.filter((q) => q.tela < r.duracao).at(-1) ?? r.quebras[0]!;
    return { texto: falar(CARIMBOS[quebra.texto]!, { vezes: Number(quebra.dados?.["vezes"] ?? 0) }), ruim: true };
  }
  return { texto: falar(c.fim === "pessoa" ? PESSOA : c.pagamentos.length ? PAGOU : NEGADO), ruim: false };
}

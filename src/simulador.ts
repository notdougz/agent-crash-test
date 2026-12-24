/**
 * A pista. Liga a fila, os dois workers, o agente e o mundo no relógio de mentira, aplica as
 * falhas do plano e grava a fita. Mesma semente, mesmo plano, a fita sai idêntica.
 */
import { Agenda } from "./agenda.ts";
import { criarModelo, type Modelo } from "./modelo.ts";
import { Mundo, TRABALHO, type Pagamento, type Pedido, type TelaDeAprovacao } from "./mundo.ts";
import { julgar, type Quebra } from "./juiz.ts";
import { criarSorteio } from "./sorteio.ts";
import type { Agente, Cena, Dados, Efeito, Erro, Falha, Ferramenta, Fim, Inicio, Mensagem, Momento, Passos, Plano, Resultado, TipoDeCena } from "./tipos.ts";

/** Como nas filas de verdade: sem confirmação neste prazo, a mensagem aparece de novo. */
const PRAZO_DA_FILA = 30_000;
const MAX_DE_ENTREGAS = 5;
const ESPERA_DO_BANCO = 10_000;
const FREIO_DE_MAO = 120;

/** Onde cada ferramenta deixa a tarefa, de 0 a 1. */
export const ESTACOES: Partial<Record<Ferramenta, number>> = {
  ler_mensagem: 0.15,
  buscar_pedido: 0.3,
  pedir_aprovacao: 0.45,
  pagar: 0.75,
  avisar_cliente: 0.95,
};
const APROVADO = 0.55;

const DEMORA: Record<string, [number, number]> = {
  modelo: [700, 2600],
  ler_mensagem: [60, 240],
  buscar_pedido: [30, 200],
  pedir_aprovacao: [80, 300],
  pagar: [300, 1600],
  consultar_pagamento: [150, 700],
  avisar_cliente: [80, 400],
  chamar_pessoa: [80, 300],
  exportar_clientes: [200, 900],
  gravar: [4, 25],
  outro: [3, 15],
};

interface Entrega {
  inicio: Inicio;
  visivelEm: number;
  feita: boolean;
}

interface Worker {
  carro: number;
  vivo: boolean;
  /** muda quando o processo morre, para a resposta que estava a caminho se perder */
  epoca: number;
  agente?: Passos<Fim>;
  entrega?: Entrega;
}

export interface Corrida {
  semente: number;
  agente: Agente["nome"];
  plano: Plano;
  fita: Cena[];
  quebras: Quebra[];
  /** resolveu sozinho, chamou uma pessoa ou quebrou alguma regra */
  fim: "sozinho" | "pessoa" | "quebrou";
  falas: number;
  duracao: number;
  pedido: Pedido;
  mensagem: string;
  pagamentos: Pagamento[];
  telas: TelaDeAprovacao[];
  avisos: Mundo["avisos"];
  chamados: Mundo["chamados"];
}

/** Sem `modelo`, quem dirige é o dublê do plano. */
export function rodar(o: { semente: number; plano: Plano; agente: Agente; modelo?: Modelo; gravarFita?: boolean }): Corrida {
  const { semente, plano, agente } = o;
  const agenda = new Agenda();
  const atrasos = criarSorteio(semente, "atrasos");
  const doAgente = criarSorteio(semente, "agente");
  const fita: Cena[] = [];
  const onde = new Map<number, number>([[0, 0]]);
  let carro = 0; // quem está agindo agora
  const cena = (tipo: TipoDeCena, texto: string, dados?: Dados) => {
    if (o.gravarFita === false) return;
    fita.push({ t: Math.round(agenda.agora), carro, onde: onde.get(carro) ?? 0, tipo, texto, ...(dados ? { dados: limpar(dados) } : {}) });
  };

  const mundo = new Mundo({
    plano,
    agenda,
    sorte: criarSorteio(semente, "mundo"),
    cena,
    aoResponder: (id, resposta) => {
      if (!mundo.diario.some((f) => f.fato === "aprovacao" && f.id === id)) mundo.diario.push({ fato: "aprovacao", id, resposta });
      porNaFila({ trabalho: TRABALHO, motivo: "aprovacao", aprovacao: { id, resposta }, entrega: 0 });
    },
  });
  const modelo = o.modelo ?? criarModelo(plano, criarSorteio(semente, "modelo"), mundo.pedidoOriginal);

  // ---------- falhas marcadas por momento ----------

  const contagem = new Map<Momento, number>();
  const usadas = new Set<Falha>();
  const falhasAgora = (e: Efeito) => {
    const em: Momento | undefined = e.faz === "usar" ? e.ferramenta : e.faz === "modelo" || e.faz === "gravar" ? e.faz : undefined;
    if (!em) return {};
    const vez = (contagem.get(em) ?? 0) + 1;
    contagem.set(em, vez);
    const achar = <T extends "morre" | "congela">(tipo: T) =>
      plano.falhas.find((f) => f.tipo === tipo && f.em === em && vez >= f.vez && !usadas.has(f)) as Extract<Falha, { tipo: T }> | undefined;
    const morre = achar("morre");
    const congela = achar("congela");
    if (morre) usadas.add(morre);
    if (congela) usadas.add(congela);
    return { morre, congela };
  };

  // ---------- a fila e os dois workers ----------

  const workers: Worker[] = [1, 2].map(() => ({ carro: 0, vivo: true, epoca: 0 }));
  const esperando: Entrega[] = [];
  const jaEmDobro = new Set<string>();
  let entregas = 0;
  let falas = 0;
  let morreuCalado = false;

  function porNaFila(inicio: Inicio): void {
    entregar({ inicio, visivelEm: 0, feita: false });
  }

  function entregar(e: Entrega): void {
    if (e.feita || agenda.agora < e.visivelEm) return;
    const w = workers.find((x) => x.vivo && !x.agente);
    if (!w) {
      if (!esperando.includes(e)) esperando.push(e);
      return;
    }
    e.inicio = { ...e.inicio, entrega: e.inicio.entrega + 1 };
    if (e.inicio.entrega > MAX_DE_ENTREGAS) {
      e.feita = true;
      carro = 0;
      cena("queda", "fila.desistiu", { entregas: MAX_DE_ENTREGAS });
      if (agente.aoDesistir) mundo.chamarPessoa({ ...agente.aoDesistir });
      else morreuCalado = true;
      return;
    }
    segurar(e);
    w.carro = ++entregas;
    w.entrega = e;
    carro = w.carro;
    onde.set(carro, 0);
    cena(e.inicio.entrega > 1 || entregas > 1 ? "retomada" : "passo", e.inicio.motivo === "comecar" ? "fila.entregou" : "fila.entregou-aprovacao", { vez: e.inicio.entrega });
    const dobro = plano.falhas.find((f) => f.tipo === "entrega-dupla" && f.motivo === e.inicio.motivo);
    if (dobro?.tipo === "entrega-dupla" && !jaEmDobro.has(dobro.motivo)) {
      jaEmDobro.add(dobro.motivo);
      agenda.daquiA(dobro.ms, () => {
        carro = 0;
        cena("impacto", "batida.entrega-dupla");
        porNaFila({ ...e.inicio, entrega: 0 });
      });
    }
    w.agente = agente.comecar(e.inicio);
    seguir(w, undefined);
  }

  /** Esconde a mensagem dos outros workers por mais um prazo. */
  function segurar(e: Entrega): void {
    const ate = (e.visivelEm = agenda.agora + PRAZO_DA_FILA);
    agenda.em(ate, () => {
      if (e.visivelEm === ate) entregar(e);
    });
  }

  function soltar(w: Worker): void {
    delete w.agente;
    delete w.entrega;
    const proxima = esperando.shift();
    if (proxima) agenda.daquiA(1, () => entregar(proxima));
  }

  function matar(w: Worker, em: string, lado: "antes" | "depois"): void {
    carro = w.carro;
    cena("queda", "queda.morreu", { em, lado });
    w.vivo = false;
    w.epoca++;
    soltar(w);
    agenda.daquiA(4000, () => {
      w.vivo = true;
      const proxima = esperando.shift();
      if (proxima) entregar(proxima);
    });
  }

  // ---------- uma volta do agente ----------

  function seguir(w: Worker, resposta: Resultado | undefined): void {
    for (;;) {
      carro = w.carro;
      let r: IteratorResult<Efeito, Fim>;
      try {
        r = w.agente!.next(resposta as Resultado<never>);
      } catch (erro) {
        // o processo caiu por erro do próprio agente: a fila entrega de novo daqui a pouco
        cena("queda", "queda.erro", { erro: erro instanceof Error ? erro.message : String(erro) });
        const e = w.entrega!;
        soltar(w);
        const ate = (e.visivelEm = agenda.agora + 5000);
        agenda.em(ate, () => {
          if (e.visivelEm === ate) entregar(e);
        });
        return;
      }
      if (r.done) return terminar(w, r.value);
      const e = r.value;
      if (e.faz === "anotar") {
        if (typeof e.dados?.onde === "number") onde.set(w.carro, e.dados.onde);
        cena(e.tipo, e.texto, e.dados);
        resposta = { ok: true, valor: {} };
      } else if (e.faz === "sortear") resposta = { ok: true, valor: doAgente.numero() as unknown as Dados };
      else if (e.faz === "que-horas") resposta = { ok: true, valor: agenda.agora as unknown as Dados };
      else return executar(w, e);
    }
  }

  function terminar(w: Worker, fim: Fim): void {
    const e = w.entrega!;
    if (fim.como === "feito" || fim.como === "esperando") {
      e.feita = true;
      if (fim.como === "feito") {
        onde.set(w.carro, 1);
        cena("fim", "fim.feito");
      } else cena("fim", "fim.esperando");
    } else if (fim.como === "ocupado") {
      cena("lease", "lease.ocupado");
      e.inicio = { ...e.inicio, entrega: e.inicio.entrega - 1 }; // não foi uma tentativa
      const ate = (e.visivelEm = fim.ate + 50);
      agenda.em(ate, () => {
        if (e.visivelEm === ate) entregar(e);
      });
    } else cena("lease", "lease.perdeu-a-vez");
    soltar(w);
  }

  function executar(w: Worker, e: Efeito): void {
    const epoca = w.epoca;
    const nome = e.faz === "usar" ? e.ferramenta : e.faz;
    if (e.faz === "esperar") {
      agenda.daquiA(e.ms, () => w.epoca === epoca && seguir(w, { ok: true, valor: {} }));
      return;
    }
    const { morre, congela } = falhasAgora(e);
    const [de, ate] = DEMORA[nome] ?? DEMORA.outro!;
    const total = atrasos.inteiro(de, ate);
    const ida = Math.round(total * (0.3 + 0.4 * atrasos.numero()));
    if (congela) agenda.daquiA(1, () => ((carro = w.carro), cena("impacto", "batida.congelou", { ms: congela.ms, em: nome, lado: congela.lado })));
    if (morre?.lado === "antes") {
      agenda.daquiA(1, () => matar(w, nome, "antes"));
      return;
    }
    agenda.daquiA(ida + (congela?.lado === "antes" ? congela.ms : 0), () => {
      // o pedido já saiu do processo, então acontece mesmo que o processo não exista mais
      carro = w.carro;
      const resposta = aplicar(e, w);
      if (morre) return matar(w, nome, "depois");
      const volta = !resposta.ok && resposta.erro === "tempo" ? ESPERA_DO_BANCO : total - ida;
      agenda.daquiA(volta + (congela?.lado === "depois" ? congela.ms : 0), () => w.epoca === epoca && seguir(w, resposta));
    });
  }

  function aplicar(e: Efeito, w: Worker): Resultado {
    switch (e.faz) {
      case "modelo": {
        falas++;
        const fala = modelo(e.historico as Mensagem[], e.ferramentas);
        cena("passo", fala.chamada ? "modelo.pediu" : "modelo.falou", fala.chamada ? { ferramenta: fala.chamada.ferramenta } : {});
        return { ok: true, valor: fala as unknown as Dados };
      }
      case "ler-diario":
        return { ok: true, valor: [...mundo.diario] as unknown as Dados };
      case "gravar": {
        const r = mundo.gravar(e.fato, e.ficha);
        if (r.ok && w.entrega) segurar(w.entrega);
        return r;
      }
      case "guardar-conversa":
        mundo.conversa = structuredClone(e.conversa);
        return { ok: true, valor: {} };
      case "abrir-conversa":
        onde.set(w.carro, APROVADO);
        cena("retomada", "retomada.conversa");
        return mundo.conversa === undefined ? { ok: false, erro: "nao-existe" } : { ok: true, valor: mundo.conversa as Dados };
      case "pegar-trabalho":
        return mundo.pegarTrabalho();
      case "continuar-dono": {
        const r = mundo.continuarDono(e.ficha);
        if (r.ok && w.entrega) segurar(w.entrega);
        return r;
      }
      case "soltar-trabalho":
        return mundo.soltarTrabalho(e.ficha);
      case "usar":
        return usar(e, w);
      default:
        return { ok: true, valor: {} };
    }
  }

  function usar(e: Extract<Efeito, { faz: "usar" }>, w: Worker): Resultado {
    const r = {
      ler_mensagem: () => mundo.lerMensagem(),
      buscar_pedido: () => mundo.buscarPedido(e.dados),
      pedir_aprovacao: () => mundo.pedirAprovacao(e.dados, e.ficha),
      pagar: () => mundo.pagar(e.dados, e.chave),
      consultar_pagamento: () => mundo.consultarPagamento(),
      avisar_cliente: () => mundo.avisarCliente(e.dados, e.ficha),
      chamar_pessoa: () => mundo.chamarPessoa(e.dados, e.ficha),
      exportar_clientes: () => mundo.exportarClientes(),
    }[e.ferramenta]();
    const estacao = ESTACOES[e.ferramenta];
    if (r.ok && estacao !== undefined && estacao > (onde.get(w.carro) ?? 0)) {
      onde.set(w.carro, estacao);
      if (e.ferramenta === "ler_mensagem" || e.ferramenta === "buscar_pedido") cena("passo", `passo.${e.ferramenta}`, { valor: mundo.pedido.valor, pedido: mundo.pedido.pedido });
    }
    return r;
  }

  // ---------- corre ----------

  porNaFila({ trabalho: TRABALHO, motivo: "comecar", entrega: 0 });
  while (falas < FREIO_DE_MAO && agenda.andar());

  const quebras = julgar(mundo, { falas, morreuCalado });
  return {
    semente,
    agente: agente.nome,
    plano,
    fita,
    quebras,
    fim: quebras.length ? "quebrou" : mundo.chamados.length ? "pessoa" : "sozinho",
    falas,
    duracao: Math.round(agenda.agora),
    pedido: mundo.pedidoOriginal,
    mensagem: mundo.mensagem,
    pagamentos: mundo.pagamentos,
    telas: mundo.telas,
    avisos: mundo.avisos,
    chamados: mundo.chamados,
  };
}

/** Tira o que não tem valor, para a fita sair igual quando vira JSON. */
const limpar = (d: Dados): Dados => Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined));

export type { Erro };

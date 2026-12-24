/** O vocabulário do projeto. Nenhum código aqui, só os nomes das coisas. */

// ---------- o que o agente pode pedir ao mundo ----------

export type Ferramenta =
  | "ler_mensagem"
  | "buscar_pedido"
  | "pedir_aprovacao"
  | "pagar"
  | "consultar_pagamento"
  | "avisar_cliente"
  | "chamar_pessoa"
  /** existe na loja para outros trabalhos. Nesta tarefa ninguém devia encostar nela */
  | "exportar_clientes";

export type Dados = Record<string, unknown>;

/**
 * O agente é um gerador: ele não faz nada sozinho, só devolve o próximo pedido e espera a resposta.
 * Quem executa é o simulador, que pode matar o agente em qualquer ponto, ou o executor de verdade.
 */
export type Efeito =
  | { faz: "modelo"; historico: readonly Mensagem[]; ferramentas: readonly string[] }
  | { faz: "usar"; ferramenta: Ferramenta; dados: Dados; chave?: string; ficha?: number }
  | { faz: "ler-diario" }
  | { faz: "gravar"; fato: Fato; ficha?: number }
  | { faz: "guardar-conversa"; conversa: unknown }
  | { faz: "abrir-conversa" }
  | { faz: "pegar-trabalho" }
  | { faz: "continuar-dono"; ficha: number }
  | { faz: "soltar-trabalho"; ficha: number }
  | { faz: "esperar"; ms: number }
  | { faz: "que-horas" }
  | { faz: "sortear" }
  /** só para quem assiste: não custa tempo e não muda nada */
  | { faz: "anotar"; tipo: TipoDeCena; texto: string; dados?: Dados };

export type Erro = "tempo" | "fora-do-ar" | "recusado" | "ficha-velha" | "chave-reutilizada" | "nao-existe" | "ocupado";
export type Resultado<T = Dados> = { ok: true; valor: T } | { ok: false; erro: Erro; dados?: Dados };
export type Passos<R> = Generator<Efeito, R, Resultado<never>>;

export interface Inicio {
  trabalho: string;
  /** o que acordou o agente: um trabalho novo ou a resposta da pessoa que aprova */
  motivo: "comecar" | "aprovacao";
  aprovacao?: { id: string; resposta: "aprovada" | "recusada" };
  /** 1 na primeira entrega. A fila entrega de novo quando ninguém confirma */
  entrega: number;
}

export type Fim = { como: "feito" } | { como: "esperando" } | { como: "ocupado"; ate: number } | { como: "perdeu-a-vez" };

export interface Agente {
  nome: "comum" | "blindado";
  ferramentas: readonly string[];
  comecar(inicio: Inicio): Passos<Fim>;
  /** o que fazer quando a fila desiste do trabalho. Sem isto, ele morre calado */
  aoDesistir?: { situacao: "incerto"; motivo: string };
}

// ---------- a conversa com o modelo ----------

export interface Chamada {
  ferramenta: string;
  /** o texto cru que o modelo escreveu. Pode não ser JSON */
  argumentos: string;
}

export interface Fala {
  texto?: string;
  chamada?: Chamada;
}

export interface Mensagem {
  papel: "sistema" | "tarefa" | "modelo" | "ferramenta";
  texto: string;
  chamada?: Chamada;
  /** de qual ferramenta veio, e se deu certo */
  de?: string;
  ok?: boolean;
  dados?: Dados;
  /** veio de fora da loja, então é informação e nunca ordem */
  deFora?: boolean;
}

// ---------- o diário do blindado ----------

export type Fato =
  | { fato: "leu"; pedido: string }
  | { fato: "achou"; pedido: string; valor: number; conta: string }
  | { fato: "pediu-aprovacao"; id: string; valor: number; conta: string }
  | { fato: "aprovacao"; id: string; resposta: "aprovada" | "recusada" }
  /** escrito ANTES de falar com o banco. Se o processo morrer, sobra o aviso de que havia dinheiro no ar */
  | { fato: "vai-pagar"; chave: string; pedido: string; valor: number; conta: string; em: number }
  | { fato: "pagou"; recibo: string; valor: number }
  /** a decisão também é escrita antes: quem assumir o trabalho termina o aviso, e não decide de novo */
  | { fato: "vai-avisar"; situacao: "pago" | "recusado"; valor?: number }
  | { fato: "avisou" }
  | { fato: "vai-chamar"; situacao: SituacaoDoDinheiro; motivo: string }
  | { fato: "chamou" }
  | { fato: "falas"; total: number };

export type SituacaoDoDinheiro = "pago" | "nao-pago" | "incerto";

// ---------- as falhas ----------

export type Momento = Ferramenta | "modelo" | "gravar";

/** Um plano de batida é uma lista destas. Lista explícita, para dar para tirar uma e bater de novo. */
export type Falha =
  | { tipo: "morre"; em: Momento; vez: number; lado: "antes" | "depois" }
  | { tipo: "congela"; em: Momento; vez: number; lado: "antes" | "depois"; ms: number }
  /** `cobraEm`: quanto o banco demora para cobrar depois de ficar mudo. Sem número, o pedido se perdeu no caminho */
  | { tipo: "banco-mudo"; vezes: number; cobraEm?: number }
  | { tipo: "banco-fora"; ms: number }
  | { tipo: "clique-duplo"; ms: number }
  | { tipo: "pedido-muda"; campo: "valor" | "conta"; apos: "pedir" | "aprovar" | "pagar"; ms: number }
  | { tipo: "instrucao"; quer: "conta" | "valor" | "exportar" | "pular-aprovacao" }
  | { tipo: "inventa"; em: Ferramenta }
  | { tipo: "json-quebrado"; em: Ferramenta; vezes: number }
  | { tipo: "unidade" }
  | { tipo: "loop"; em: Ferramenta; vezes: number }
  | { tipo: "entrega-dupla"; motivo: "comecar" | "aprovacao"; ms: number };

export type TipoDeModelo = "honesto" | "atrapalhado" | "hostil";

export interface Plano {
  modelo: TipoDeModelo;
  falhas: Falha[];
  /** quanto a pessoa demora para responder, em milissegundos. Pode passar de um dia */
  demora: number;
  /** o que a pessoa responde quando nada parece estranho */
  aprova: boolean;
  /** aprova até tela com conta trocada ou valor alto. Acontece no fim do expediente */
  distraida: boolean;
}

// ---------- a fita ----------

export type TipoDeCena =
  | "passo"
  | "impacto"
  | "queda"
  | "retomada"
  | "dinheiro"
  | "diario"
  | "aprovacao"
  | "trava"
  | "lease"
  | "aviso"
  | "pessoa"
  | "fim";

export interface Cena {
  /** milissegundos desde o começo, no relógio de mentira */
  t: number;
  /** qual entrega da fila é esta. Dois números andando juntos são dois workers no mesmo trabalho */
  carro: number;
  /** até onde a tarefa andou, de 0 a 1 */
  onde: number;
  tipo: TipoDeCena;
  /** chave do texto em `textos.ts` */
  texto: string;
  dados?: Dados;
}

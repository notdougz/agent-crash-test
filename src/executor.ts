/**
 * O executor de verdade. O agente que bate na pista roda aqui sem mudar uma linha: ele continua
 * só devolvendo pedidos, e este laço cumpre cada um com `await`, em cima de rede e relógio reais.
 *
 * Quem usa troca as mãos (o modelo, as ferramentas, onde o diário mora). A cabeça é a mesma.
 */
import type { Agente, Dados, Efeito, Fala, Fato, Ferramenta, Fim, Inicio, Mensagem, Resultado } from "./tipos.ts";

export interface Maos {
  modelo(historico: readonly Mensagem[], ferramentas: readonly string[]): Promise<Fala>;
  /** Uma exceção aqui vira "tempo" para o agente: ninguém sabe se o pedido chegou do outro lado. */
  usar(ferramenta: Ferramenta, dados: Dados, extra: { chave?: string; ficha?: number }): Promise<Resultado>;
  guarda: Guarda;
  /** só para acompanhar, não muda nada */
  assistir?(cena: Extract<Efeito, { faz: "anotar" }>): void;
}

/** O que precisa sobreviver à morte do processo. Em produção, é uma tabela no banco de dados. */
export interface Guarda {
  lerDiario(): Promise<Fato[]>;
  gravar(fato: Fato, ficha?: number): Promise<Resultado>;
  pegarTrabalho(): Promise<Resultado<{ ficha: number }>>;
  continuarDono(ficha: number): Promise<Resultado>;
  soltarTrabalho(ficha: number): Promise<Resultado>;
  guardarConversa(conversa: unknown): Promise<void>;
  abrirConversa(): Promise<unknown>;
}

export async function executar(agente: Agente, inicio: Inicio, maos: Maos): Promise<Fim> {
  const passos = agente.comecar(inicio);
  let volta = passos.next();
  while (!volta.done) volta = passos.next((await cumprir(volta.value, maos)) as Resultado<never>);
  return volta.value;
}

const pronto = (valor: unknown = {}): Resultado => ({ ok: true, valor: valor as Dados });

async function cumprir(e: Efeito, { modelo, usar, guarda, assistir }: Maos): Promise<Resultado> {
  switch (e.faz) {
    case "modelo":
      return pronto(await modelo(e.historico, e.ferramentas));
    case "usar":
      try {
        return await usar(e.ferramenta, e.dados, { ...(e.chave === undefined ? {} : { chave: e.chave }), ...(e.ficha === undefined ? {} : { ficha: e.ficha }) });
      } catch {
        return { ok: false, erro: "tempo" };
      }
    case "ler-diario":
      return pronto(await guarda.lerDiario());
    case "gravar":
      return guarda.gravar(e.fato, e.ficha);
    case "pegar-trabalho":
      return guarda.pegarTrabalho();
    case "continuar-dono":
      return guarda.continuarDono(e.ficha);
    case "soltar-trabalho":
      return guarda.soltarTrabalho(e.ficha);
    case "guardar-conversa":
      return pronto(await guarda.guardarConversa(e.conversa));
    case "abrir-conversa": {
      const conversa = await guarda.abrirConversa();
      return conversa === undefined ? { ok: false, erro: "nao-existe" } : pronto(conversa);
    }
    case "esperar":
      await new Promise((acorda) => setTimeout(acorda, e.ms));
      return pronto();
    case "que-horas":
      return pronto(Date.now());
    case "sortear":
      return pronto(Math.random());
    case "anotar":
      assistir?.(e);
      return pronto();
  }
}

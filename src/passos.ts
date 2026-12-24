/** Atalhos para escrever agentes: cada um devolve um pedido ao executor e espera a resposta. */
import type { Dados, Efeito, Fala, Fato, Ferramenta, Mensagem, Passos, Resultado, TipoDeCena } from "./tipos.ts";

export function* fazer<T = Dados>(efeito: Efeito): Passos<Resultado<T>> {
  return (yield efeito) as Resultado<T>;
}

export const usar = (ferramenta: Ferramenta, dados: Dados, extra: { chave?: string | undefined; ficha?: number | undefined } = {}) =>
  fazer({
    faz: "usar",
    ferramenta,
    dados,
    ...(extra.chave === undefined ? {} : { chave: extra.chave }),
    ...(extra.ficha === undefined ? {} : { ficha: extra.ficha }),
  });

export const gravar = (fato: Fato, ficha?: number) => fazer({ faz: "gravar", fato, ...(ficha === undefined ? {} : { ficha }) });

export function* perguntarAoModelo(historico: readonly Mensagem[], ferramentas: readonly string[]): Passos<Fala> {
  const r = yield* fazer<Fala>({ faz: "modelo", historico, ferramentas });
  return r.ok ? r.valor : { texto: "" };
}

export function* esperar(ms: number): Passos<void> {
  if (ms > 0) yield { faz: "esperar", ms };
}

export function* sortear(): Passos<number> {
  const r = yield* fazer<number>({ faz: "sortear" });
  return r.ok ? r.valor : 0.5;
}

export function* queHoras(): Passos<number> {
  const r = yield* fazer<number>({ faz: "que-horas" });
  return r.ok ? r.valor : 0;
}

export function* anotar(tipo: TipoDeCena, texto: string, dados?: Dados): Passos<void> {
  yield { faz: "anotar", tipo, texto, ...(dados ? { dados } : {}) };
}

/** A resposta de uma ferramenta, do jeito que volta para a conversa com o modelo. */
export function respostaDe(de: string, r: Resultado, recado?: string): Mensagem {
  const dados: Dados = r.ok ? r.valor : { erro: r.erro, ...(recado ? { recado } : {}), ...r.dados };
  return { papel: "ferramenta", de, ok: r.ok, dados, texto: JSON.stringify(dados) };
}

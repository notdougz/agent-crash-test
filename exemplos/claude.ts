/**
 * Um modelo de verdade no lugar do dublê. Só isto muda: o agente, o executor e as nove peças são
 * os mesmos que batem na pista.
 *
 *   ant auth login        (ou defina ANTHROPIC_API_KEY)
 *   node exemplos/claude.ts
 *
 * Não roda no CI, porque custa dinheiro e a resposta muda a cada vez. O teste usa uma API de mentira.
 */
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { criarBlindado } from "../src/blindado.ts";
import { montarPedido } from "../src/conversa.ts";
import { executar, type Maos } from "../src/executor.ts";
import { dinheiro } from "../src/textos.ts";
import type { Agente } from "../src/tipos.ts";
import { abrirLoja } from "./loja.ts";

type Conteudo = Anthropic.Beta.Messages.BetaContentBlock[];

export function claude(cliente = new Anthropic(), de: Agente["nome"] = "blindado"): Maos["modelo"] {
  // cada turno da API volta para ela igual, com o raciocínio junto: é o que ela pede
  const crus = new WeakMap<object, Map<number, Conteudo>>();

  return async (historico, ferramentas) => {
    const cru = crus.get(historico) ?? new Map<number, Conteudo>();
    crus.set(historico, cru);
    const resposta = await cliente.beta.messages.create({
      model: "claude-opus-5-6", // guarda os dados por 30 dias. Sem essa opção na sua conta, use claude-opus-5-5
      max_tokens: 16_000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      // se o modelo recusar por engano, a própria API tenta com outro
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      ...montarPedido(de, historico, ferramentas, cru),
      tool_choice: { type: "auto", disable_parallel_tool_use: true }, // uma ação por vez
    });

    const texto = resposta.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
    const uso = resposta.content.find((b) => b.type === "tool_use");
    // recusou ou foi cortado no meio: nada deste turno pode rodar
    if (resposta.stop_reason !== "tool_use" && resposta.stop_reason !== "end_turn")
      return { chamada: { ferramenta: "chamar_pessoa", argumentos: JSON.stringify({ motivo: `o modelo parou: ${resposta.stop_reason}` }) } };
    if (resposta.content.length) cru.set(historico.length, resposta.content);
    return uso ? { texto, chamada: { ferramenta: uso.name, argumentos: JSON.stringify(uso.input) } } : { texto };
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const loja = abrirLoja();
  const agente = criarBlindado();
  const maos: Maos = { usar: loja.usar, guarda: loja.guarda, modelo: claude(), assistir: (c) => console.log("  ", c.texto, c.dados ?? "") };
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  let fim = await executar(agente, { trabalho: "devolucao-1", motivo: "comecar", entrega: 1 }, maos);
  while (fim.como === "esperando") {
    const tela = loja.telas.findLast((t) => !t.resposta)!;
    const r = await terminal.question(`Aprovar ${dinheiro("pt", tela.valor)} na conta ${tela.conta}? [s/n] `);
    fim = await executar(agente, loja.responder(tela, /^s/i.test(r.trim()) ? "aprovada" : "recusada"), maos);
  }
  terminal.close();
  console.log({ pagamentos: loja.pagamentos, avisos: loja.avisos, chamados: loja.chamados });
}

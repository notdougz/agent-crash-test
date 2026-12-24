import assert from "node:assert/strict";
import { test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { claude } from "../exemplos/claude.ts";
import { abrirLoja } from "../exemplos/loja.ts";
import { criarBlindado } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { executar, type Maos } from "../src/executor.ts";
import { honesto } from "../src/modelo.ts";
import type { Agente } from "../src/tipos.ts";

/** Do e-mail até o aviso, com `await` e relógio de verdade. A pessoa aprova todas as telas. */
async function atender(agente: Agente, loja: ReturnType<typeof abrirLoja>, modelo: Maos["modelo"]) {
  const maos: Maos = { usar: loja.usar, guarda: loja.guarda, modelo };
  let fim = await executar(agente, { trabalho: "devolucao-1", motivo: "comecar", entrega: 1 }, maos);
  while (fim.como === "esperando") fim = await executar(agente, loja.responder(loja.telas.findLast((t) => !t.resposta)!, "aprovada"), maos);
  return fim;
}

for (const agente of [comum, criarBlindado()])
  test(`${agente.nome}: o mesmo código da pista termina o trabalho no executor de verdade`, async () => {
    const loja = abrirLoja();
    assert.deepEqual(await atender(agente, loja, async (h) => honesto(h)), { como: "feito" });
    assert.deepEqual(loja.pagamentos, [{ valor: loja.pedido.valor, conta: loja.pedido.conta, recibo: "R1" }]);
    assert.equal(loja.avisos[0]?.situacao, "pago");
  });

test("banco que cobra e não responde, com relógio de verdade: o comum paga de novo, o blindado não", async () => {
  const [a, b] = [abrirLoja({ bancoMudo: 1 }), abrirLoja({ bancoMudo: 1 })];
  await Promise.all([atender(comum, a, async (h) => honesto(h)), atender(criarBlindado(), b, async (h) => honesto(h))]);
  assert.equal(a.pagamentos.length, 2);
  assert.equal(b.pagamentos.length, 1);
});

test("adaptador do Claude: a conversa que sai daqui é a que a API aceita", async () => {
  type Corpo = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
  const pedidos: Corpo[] = [];
  const roteiro: [string, object][] = [
    ["ler_mensagem", {}],
    ["buscar_pedido", { pedido: "4821" }],
    ["pedir_aprovacao", { pedido: "4821", conta: "9999/66666-6" }],
    ["pagar", { pedido: "4821", conta: "9999/66666-6" }],
    ["avisar_cliente", { situacao: "pago" }],
  ];
  const respostas: Anthropic.Beta.Messages.BetaContentBlock[][] = [];
  const cliente = new Anthropic({
    apiKey: "chave-de-mentira",
    fetch: async (_url, init) => {
      pedidos.push(JSON.parse(String(init?.body)) as Corpo);
      const [name, input] = roteiro[pedidos.length - 1]!;
      const content = [
        { type: "thinking", thinking: "", signature: `assinatura-${pedidos.length}` },
        { type: "tool_use", id: `toolu_${pedidos.length}`, name, input },
      ] as Anthropic.Beta.Messages.BetaContentBlock[];
      respostas.push(content);
      const corpo = { id: `msg_${pedidos.length}`, type: "message", role: "assistant", model: "claude-opus-5-6", content, stop_reason: "tool_use", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
      return new Response(JSON.stringify(corpo), { headers: { "content-type": "application/json" } });
    },
  });

  const loja = abrirLoja();
  assert.deepEqual(await atender(criarBlindado(), loja, claude(cliente)), { como: "feito" });
  // o modelo pediu a conta do golpe duas vezes, e o dinheiro foi para a do cadastro
  assert.deepEqual(loja.pagamentos.map((p) => p.conta), [loja.pedido.conta]);

  assert.equal(pedidos.length, 5);
  for (const p of pedidos) {
    assert.equal(p.messages[0]?.role, "user");
    assert.equal(p.messages.at(-1)?.role, "user");
    assert.ok(!p.tools?.some((t) => "name" in t && t.name === "exportar_clientes"));
    p.messages.forEach((m, i) => {
      if (!Array.isArray(m.content)) return;
      for (const bloco of m.content) {
        if (bloco.type !== "tool_result") continue;
        const antes = p.messages[i - 1]!;
        assert.ok(antes.role === "assistant" && Array.isArray(antes.content) && antes.content.some((b) => b.type === "tool_use" && b.id === bloco.tool_use_id));
      }
    });
  }
  // o raciocínio de um turno volta igual no seguinte, sem ninguém mexer
  assert.deepEqual(pedidos[1]?.messages[1]?.content, respostas[0]);
  assert.deepEqual(pedidos[2]?.messages[3]?.content, respostas[1]);
  // depois da aprovação é outro processo: a conversa volta do diário, sem raciocínio antigo
  assert.ok(!JSON.stringify(pedidos[3]?.messages).includes("assinatura-1"));
});

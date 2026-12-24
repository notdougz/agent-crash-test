/** A página é bonita, mas não pode inventar: o filme tem que bater com a fita, e o texto com o laudo. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import laudo from "../dados/laudo.json" with { type: "json" };
import { BLINDADO, COMPRIMENTO, COMUM, Lata } from "../pagina/lata.ts";
import { montar } from "../pagina/roteiro.ts";
import { quemSalvou } from "../pagina/salvou.ts";
import { INGLES } from "../pagina/textos.ts";
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano } from "../src/batidas.ts";
import { criarBlindado } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { rodar } from "../src/simulador.ts";

const html = readFileSync(new URL("../pagina/index.html", import.meta.url), "utf8");
const agentes = [comum, criarBlindado()];

test("o filme mostra os mesmos pagamentos que o banco registrou, em 1.500 sementes", () => {
  for (let semente = 1; semente <= 1500; semente++)
    for (const agente of agentes) {
      const corrida = rodar({ semente, plano: sortearPlano(semente), agente });
      const r = montar(corrida);
      const onde = `semente ${semente}, ${agente.nome}`;
      assert.deepEqual(r.pagos.map((p) => [p.valor, p.conta]), corrida.pagamentos.map((p) => [p.valor, p.conta]), onde);
      assert.ok(corrida.fim === "quebrou" || r.pagos.every((p) => !p.ruim), `${onde}: linha vermelha sem quebra`);
      assert.ok(r.marcos.every((m, i) => !i || m.tela >= r.marcos[i - 1]!.tela), `${onde}: fora de ordem`);
      for (const c of r.corpos) if (c) assert.ok(c.quadros.every((q, i) => q.x <= 1.001 && (!i || q.tela >= c.quadros[i - 1]!.tela)), `${onde}: carro fora da pista`);
      assert.ok(r.duracao < 16_001, `${onde}: ${Math.round(r.duracao)} ms de filme`);
    }
});

test("cada uma das oito batidas cabe em 11 segundos, e o comum quebra em todas", () => {
  for (const b of BATIDAS) {
    const [c, d] = agentes.map((agente) => rodar({ semente: DEMONSTRACAO[b], plano: planoDaBatida(b, DEMONSTRACAO[b]), agente }));
    assert.equal(c!.fim, "quebrou", b);
    assert.notEqual(d!.fim, "quebrou", b);
    assert.ok(montar(c!).duracao < 11_000, b);
    const salvou = quemSalvou(d!);
    assert.ok(salvou, `${b}: ninguém salvou?`);
  }
});

test("todo texto do HTML tem inglês, e nenhum inglês sobrou sem dono", () => {
  const chaves = new Set([...html.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]!));
  assert.deepEqual([...chaves].sort(), Object.keys(INGLES).sort());
});

test("nada embutido no HTML, porque a política de conteúdo não deixa passar", () => {
  assert.doesNotMatch(html, /\sstyle="|\son[a-z]+="|<style|<script(?![^>]*src=)/);
});

test("o número da chave única no texto é o do laudo", () => {
  assert.match(html, new RegExp(`390 para ${laudo.semUmaPeca.chave.quebrou} quebras`));
  assert.match(INGLES["oficio.defeito-2"]!, new RegExp(`390 to ${laudo.semUmaPeca.chave.quebrou} broken`));
});

test("a lataria amassa, mas não voa nem explode", () => {
  for (const [metal, amasso, teto] of [[COMUM, 66, 84], [BLINDADO, 24, 80]] as const)
    for (let semente = 1; semente <= 20; semente++) {
      const lata = new Lata(metal, semente);
      for (let t = 0; t < 12_000; t += 8) lata.passo(8, COMPRIMENTO - Math.min(amasso, t / 6));
      const { x, y } = lata;
      assert.ok(x.every(Number.isFinite) && y.every(Number.isFinite), `semente ${semente}: virou NaN`);
      assert.ok(Math.max(...y) < teto, `semente ${semente}: teto em ${Math.max(...y)}`);
      assert.ok(Math.min(...y) < 12, `semente ${semente}: saiu do chão`);
      assert.ok(lata.frente <= COMPRIMENTO - amasso + 1, `semente ${semente}: atravessou a parede`);
    }
});

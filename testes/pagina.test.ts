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
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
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
  }
});

test("a primeira impressão: em 4 segundos o banco já recebeu o segundo pagamento", () => {
  const semente = DEMONSTRACAO["banco-mudo"];
  const r = montar(rodar({ semente, plano: planoDaBatida("banco-mudo", semente), agente: comum }));
  assert.equal(r.pagos[1]!.ruim, "de-novo");
  assert.ok(r.pagos[1]!.tela < 3_600, `segundo pagamento em ${r.pagos[1]!.tela} ms`);
  assert.equal(r.quebras[0]!.tela, r.pagos[1]!.tela, "o selo bate junto com o pagamento");
});

test("a regra quebra no filme na hora em que dá para ver, e só em quem quebrou, em 1.500 sementes", () => {
  for (let semente = 1; semente <= 1500; semente++)
    for (const agente of agentes) {
      const corrida = rodar({ semente, plano: sortearPlano(semente), agente });
      const { quebras, pagos, duracao } = montar(corrida);
      const onde = `semente ${semente}, ${agente.nome}`;
      assert.equal(quebras.length > 0, corrida.fim === "quebrou", onde);
      assert.deepEqual([...new Set(quebras.map((q) => q.quebra.texto))].sort(), [...new Set(corrida.quebras.map((q) => q.texto))].sort(), onde);
      for (const { tela, quebra } of quebras) {
        assert.ok(tela >= 0 && tela <= duracao, `${onde}: ${quebra.texto} fora do filme`);
        if (quebra.texto !== "quebra.pagou-de-novo") continue;
        // o selo não adianta pagamento que o extrato ainda não mostrou
        const sairam = pagos.filter((p) => p.tela <= tela);
        assert.equal(quebra.dados!["vezes"], sairam.length, onde);
        assert.equal(quebra.dados!["total"], sairam.reduce((soma, p) => soma + p.valor, 0), onde);
      }
    }
});

test("“o que salvou” só dá crédito a quem decide a batida, em 100 sementes de cada e 600 sorteadas", () => {
  const semCredito = new Set<string>();
  for (const b of [...BATIDAS, "sorteada"] as const)
    for (let semente = 1; semente <= (b === "sorteada" ? 600 : 100); semente++) {
      const corrida = rodar({ semente, plano: b === "sorteada" ? sortearPlano(semente) : planoDaBatida(b, semente), agente: agentes[1]! });
      const salvou = quemSalvou(corrida);
      const sem = (fora: readonly Peca[]) => rodar({ semente, plano: corrida.plano, agente: criarBlindado(PECAS.filter((p) => !fora.includes(p))) }).fim;
      const onde = `${b}, semente ${semente}: ${salvou.join(" e ") || "ninguém"}`;
      if (!salvou.length) {
        semCredito.add(b);
        for (const p of PECAS) assert.notEqual(sem([p]), "quebrou", `${onde}, mas ${p} decide sozinha`);
        continue;
      }
      assert.equal(sem(salvou), "quebrou", `${onde}: tirou e não quebrou`);
      // com qualquer uma delas de volta o carro aguenta: nenhuma está ali de enfeite
      if (salvou.length > 1) for (const p of salvou) assert.notEqual(sem(salvou.filter((x) => x !== p)), "quebrou", `${onde}: ${p} sobra`);
    }
  // na demonstração, só a ferramenta inventada não depende de nenhuma das nove
  const demonstra = BATIDAS.filter((b) => !quemSalvou(rodar({ semente: DEMONSTRACAO[b], plano: planoDaBatida(b, DEMONSTRACAO[b]), agente: agentes[1]! })).length);
  assert.deepEqual(demonstra, ["inventa"]);
  assert.ok(semCredito.has("inventa"));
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

test("o placar do topo e a defesa do comum são os do laudo, nos dois idiomas", () => {
  const { comum: c, blindado: b, comumComChave } = laudo;
  assert.ok(html.includes(`Comum <b>${c.quebrou.toLocaleString("pt-BR")}</b>`) && html.includes(`Blindado <b>${b.quebrou}</b>`));
  assert.ok(INGLES["placar"]!.includes(`Ordinary <b>${c.quebrou.toLocaleString("en-US")}</b>`) && INGLES["placar"]!.includes(`Armored <b>${b.quebrou}</b>`));
  assert.ok(html.includes(`acerta 500 de 500`) && html.includes(`ainda quebra ${comumComChave.quebrou.toLocaleString("pt-BR")}`));
  assert.ok(INGLES["parede.justo"]!.includes("500 out of 500") && INGLES["parede.justo"]!.includes(`still breaks ${comumComChave.quebrou.toLocaleString("en-US")}`));
});

test("a página e o README dizem que o blindado é outro agente", () => {
  const leiame = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  for (const texto of [html, leiame]) assert.match(texto, /blindado é outro agente, com nove proteções que dá para tirar/);
  for (const texto of [INGLES["oficina.texto"]!, leiame]) assert.match(texto, /is a different agent, with nine protections you can remove/);
});

test("nenhum travessão nos textos da página", () => {
  assert.doesNotMatch(html + JSON.stringify(INGLES) + readFileSync(new URL("../pagina/textos.ts", import.meta.url), "utf8"), /[—–]/);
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

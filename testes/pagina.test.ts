/** A página é bonita, mas não pode inventar: o filme tem que bater com a fita, e o texto com o laudo. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import laudo from "../dados/laudo.json" with { type: "json" };
import { FRASES, ORDEM, contar, type Historia, type Qual } from "../pagina/historia.ts";
import { BLINDADO, COMPRIMENTO, COMUM, Lata } from "../pagina/lata.ts";
import { montar } from "../pagina/roteiro.ts";
import { quemSalvou } from "../pagina/salvou.ts";
import { INGLES, diz } from "../pagina/textos.ts";
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano } from "../src/batidas.ts";
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { rodar } from "../src/simulador.ts";

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
const pista = ler("pagina/index.html");
const porDentro = ler("pagina/por-dentro/index.html");
const html = pista + porDentro;
const IDIOMAS = ["pt", "en"] as const;
const agentes = [comum, criarBlindado()];

/** A mesma história que a página monta. */
function historia(qual: Qual, semente: number, idioma: "pt" | "en"): Historia {
  const plano = qual === "sorteada" || qual === "menor" ? sortearPlano(semente) : planoDaBatida(qual, semente);
  const [c, b] = agentes.map((agente) => rodar({ semente, plano, agente }));
  return contar({ idioma, qual, corridas: [c!, b!], falhas: "x" });
}
const demonstracao = (b: (typeof BATIDAS)[number], idioma: "pt" | "en" = "pt") => historia(b, DEMONSTRACAO[b], idioma);
const dura = (h: Historia) => h.cenas.reduce((soma, c) => soma + c.dura, 0);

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

test("a história de abertura: cinco cenas, três pagamentos contra um, e os valores do banco", () => {
  const h = demonstracao("banco-mudo");
  assert.deepEqual(h.cenas.map((c) => [c.ato, c.frase.replaceAll("\u00a0", " ")]), [
    [0, "Esta IA vai devolver R$ 546,50 a uma cliente."],
    [0, "O banco paga, mas a internet cai antes da resposta."],
    [0, "Ela acha que deu errado e paga outra vez. E outra."],
    [1, "O mesmo trabalho, com proteção."],
    [1, "Esta pergunta ao banco antes de tentar de novo."],
  ]);
  assert.deepEqual(h.cenas.map((c) => c.carimbo?.texto), [undefined, undefined, "Pagou 3 vezes", undefined, "Pagou 1 vez"]);
  let soma = 0;
  assert.deepEqual(h.atos[0].roteiro.pagos.map((p) => (soma += p.valor)), [54650, 109300, 163950]);
  assert.deepEqual(h.atos[1].roteiro.pagos.map((p) => p.valor), [54650]);
  // o dinheiro sai na cena que fala dele: o primeiro na segunda cena, os outros dois na terceira
  const cenaDo = (tela: number) => h.cenas.findIndex((c) => c.ato === 0 && tela >= c.de && tela < c.ate);
  assert.deepEqual(h.atos[0].roteiro.pagos.map((p) => cenaDo(p.tela)), [1, 2, 2]);
  assert.ok(h.atos[1].roteiro.marcos.some((m) => m.cena.texto === "trava.duvida"), "a protegida perguntou ao banco");
  assert.ok(dura(h) > 13_000 && dura(h) < 17_000, `${dura(h)} ms`);
});

test("a frase de cada pane diz o que aconteceu na simulação", () => {
  assert.deepEqual([...ORDEM].sort(), [...BATIDAS].sort());
  const vezes = (b: (typeof BATIDAS)[number]) => demonstracao(b).atos.map((a) => a.corrida.pagamentos.length);
  for (const [b, esperado] of Object.entries({ "banco-mudo": [3, 1], "clique-duplo": [2, 1], instrucao: [1, 1], morre: [2, 1], "pedido-muda": [1, 1], inventa: [0, 1], loop: [0, 0], "entrega-dupla": [2, 1] })) assert.deepEqual(vezes(b as (typeof BATIDAS)[number]), esperado, b);
  const [golpe, cadastro] = demonstracao("instrucao").atos.map((a) => a.corrida);
  assert.notEqual(golpe!.pagamentos[0]!.conta, golpe!.pedido.conta, "a ordem do e-mail mandou para outra conta");
  assert.equal(cadastro!.pagamentos[0]!.conta, cadastro!.pedido.conta);
  // a conta nova vale para os dois. A diferença é que só a protegida voltou a perguntar
  const telas = demonstracao("pedido-muda").atos.map((a) => a.corrida.telas.length);
  assert.deepEqual(telas, [1, 2]);
  const [voltas, parou] = demonstracao("loop").atos.map((a) => a.corrida);
  assert.equal(voltas!.falas, 88);
  assert.equal(parou!.fim, "pessoa");
  for (const idioma of IDIOMAS)
    for (const b of BATIDAS) {
      const h = demonstracao(b, idioma);
      const i = idioma === "pt" ? 0 : 1;
      assert.equal(h.cenas[1]!.frase, FRASES[b].pane[i], b);
      assert.equal(h.atos[0].corrida.fim, "quebrou", b);
      assert.notEqual(h.atos[1].corrida.fim, "quebrou", b);
      assert.deepEqual(h.cenas.flatMap((c) => (c.carimbo ? [c.carimbo.ruim] : [])), [true, false], b);
      assert.ok(dura(h) > 11_000 && dura(h) < 18_000, `${b}: ${dura(h)} ms`);
    }
});

test("cada cena dá tempo de ler, anda para a frente e segura o carimbo, também nas sorteadas", () => {
  for (const idioma of IDIOMAS)
    for (let semente = 1; semente <= 300; semente++) {
      const h = historia("sorteada", semente, idioma);
      const onde = `semente ${semente}, ${idioma}`;
      h.cenas.forEach((c, i) => {
        const antes = h.cenas[i - 1];
        assert.equal(c.de, antes && antes.ato === c.ato ? antes.ate : 0, `${onde}: pulou um pedaço`);
        assert.ok(c.ate > c.de, `${onde}: cena ${i} vazia`);
        assert.ok(c.dura >= 900 + 160 * c.frase.split(/\s+/).length, `${onde}: “${c.frase}” passou rápido demais`);
        assert.doesNotMatch(c.frase + (c.carimbo?.texto ?? ""), /[{}]|undefined|^$/, onde);
        if (!c.carimbo) return;
        const naTela = ((c.ate - c.carimbo.tela) * c.dura) / (c.ate - c.de);
        assert.ok(c.carimbo.tela >= c.de && naTela > 1000, `${onde}: o carimbo ficou ${Math.round(naTela)} ms`);
        assert.equal(c.carimbo.ruim, h.atos[c.ato].corrida.fim === "quebrou", onde);
      });
    }
});

test("a primeira tela tem no máximo 40 palavras, nos dois idiomas", () => {
  const conta = (texto: string) => texto.trim().split(/\s+/).length;
  const fixas = { pt: conta(pista.match(/<h1[^>]*>([^<]+)/)![1]! + " " + pista.match(/class="tese"[^>]*>([\s\S]+?)<\/p>/)![1]!.replace(/<[^>]+>/g, " ")), en: 2 + conta(INGLES["tese"]!.replace(/<[^>]+>/g, " ")) };
  // o idioma, “Pular”, “Saiu do banco” e o valor
  const resto = 1 + 1 + 3 + 2;
  for (const idioma of IDIOMAS) for (const b of BATIDAS) for (const c of demonstracao(b, idioma).cenas) assert.ok(fixas[idioma] + resto + conta(c.frase) + conta(c.carimbo?.texto ?? "") <= 40, `${b}, ${idioma}: “${c.frase}”`);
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

test("os números do quadro final e da comparação são os do laudo, nos dois idiomas", () => {
  const { comum: c, blindado: b, comumComChave } = laudo;
  const mil = { pt: (n: number) => n.toLocaleString("pt-BR"), en: (n: number) => n.toLocaleString("en-US") };
  assert.equal(b.quebrou, 0);
  assert.match(diz("pt", "fim.leitura"), new RegExp(`errou em ${mil.pt(c.quebrou)}\\. Com proteção, em nenhum`));
  assert.match(diz("en", "fim.leitura"), new RegExp(`wrong in ${mil.en(c.quebrou)}\\. With protection, in none`));
  assert.ok(html.includes("<b>500 de 500</b>") && INGLES["justa.1"]!.includes("<b>500 of 500</b>"));
  assert.ok(html.includes(`<b>${mil.pt(comumComChave.quebrou)}</b>`) && INGLES["justa.2"]!.includes(`<b>${mil.en(comumComChave.quebrou)}</b>`));
  const parte = `<b>${Math.round(c.quebrou / 100)}%</b>`;
  assert.ok(html.includes(parte) && INGLES["justa.3"]!.includes(parte));
});

test("a página e o README dizem que o protegido é outro agente", () => {
  const leiame = ler("README.md");
  assert.match(porDentro, /protegido é outro agente, com nove proteções que dá para tirar/);
  assert.match(leiame, /blindado é outro agente, com nove proteções que dá para tirar/);
  for (const texto of [INGLES["oficina.texto"]!, leiame]) assert.match(texto, /is a different agent, with nine protections you can remove/);
});

test("nenhum travessão nos textos da página", () => {
  assert.doesNotMatch(html + JSON.stringify(INGLES) + ler("pagina/textos.ts") + ler("pagina/historia.ts"), /[—–]/);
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

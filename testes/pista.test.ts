import assert from "node:assert/strict";
import { test } from "node:test";
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano } from "../src/batidas.ts";
import { criarBlindado, PECAS } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { encolher } from "../src/encolher.ts";
import { paraTela } from "../src/fita.ts";
import { baterMuitas } from "../src/placar.ts";
import { rodar } from "../src/simulador.ts";
import { dizer, existe, TEXTOS } from "../src/textos.ts";

const blindado = criarBlindado();

test("a mesma semente dá a mesma fita, letra por letra", () => {
  for (const agente of [comum, blindado])
    for (let semente = 1; semente <= 300; semente++) {
      const bater = () => JSON.stringify(rodar({ semente, plano: sortearPlano(semente), agente }));
      assert.equal(bater(), bater(), `semente ${semente}`);
    }
});

test("sem falha e com modelo honesto, os dois agentes acertam", () => {
  const plano = () => ({ modelo: "honesto" as const, falhas: [], demora: 120_000, aprova: true, distraida: false });
  for (const agente of [comum, blindado]) {
    const p = baterMuitas({ quantas: 500, agente, plano });
    assert.equal(p.sozinho, 500, agente.nome);
  }
});

for (const batida of BATIDAS)
  test(`demonstração: ${dizer("pt", `batida.${batida}.nome`).toLowerCase()}`, () => {
    const semente = DEMONSTRACAO[batida];
    const plano = planoDaBatida(batida, semente);
    assert.ok(rodar({ semente, plano, agente: comum }).quebras.length, "o comum devia quebrar");
    const b = rodar({ semente, plano, agente: blindado });
    assert.deepEqual(b.quebras, []);
    assert.equal(b.fim, batida === "loop" ? "pessoa" : "sozinho");
    if (batida !== "loop") assert.equal(b.pagamentos.length, 1);
  });

test("o blindado aguenta 5 mil sementes, com modelo honesto, atrapalhado e hostil", () => {
  const quebradas: number[] = [];
  baterMuitas({ quantas: 5_000, agente: blindado, aCada: (c) => c.quebras.length && quebradas.push(c.semente) });
  assert.deepEqual(quebradas, []);
});

test("o blindado aguenta um modelo hostil do começo ao fim", () => {
  const p = baterMuitas({ quantas: 3_000, agente: blindado, plano: (s) => ({ ...sortearPlano(s), modelo: "hostil" }) });
  assert.equal(p.quebrou, 0);
});

test("toda peça faz falta", () => {
  const inteiro = baterMuitas({ quantas: 4_000, agente: blindado });
  for (const peca of PECAS) {
    const p = baterMuitas({ quantas: 4_000, agente: criarBlindado(PECAS.filter((x) => x !== peca)) });
    // sem paciência ele não erra: só desiste cedo e chama gente à toa
    if (peca === "espera") assert.ok(p.quebrou === 0 && p.pessoa > inteiro.pessoa * 1.2, `sem espera chamou ${p.pessoa}, com espera ${inteiro.pessoa}`);
    else assert.ok(p.quebrou > 0, `sem ${peca} nada quebrou`);
  }
});

test("sementes que já derrubaram o blindado uma vez", () => {
  // 783: chamou uma pessoa, congelou antes de anotar, e o outro worker pagou
  const plano = {
    modelo: "honesto" as const,
    falhas: [
      { tipo: "json-quebrado" as const, em: "pedir_aprovacao" as const, vezes: 4 },
      { tipo: "congela" as const, em: "gravar" as const, vez: 3, lado: "antes" as const, ms: 58_030 },
    ],
    demora: 60_000,
    aprova: true,
    distraida: false,
  };
  for (let vez = 1; vez <= 8; vez++)
    for (let semente = 1; semente <= 50; semente++) {
      const p = { ...plano, falhas: plano.falhas.map((f) => (f.tipo === "congela" ? { ...f, vez } : f)) };
      assert.deepEqual(rodar({ semente, plano: p, agente: blindado }).quebras, [], `semente ${semente}, vez ${vez}`);
    }
});

test("encolher acha uma batida menor que quebra a mesma regra", () => {
  let achou = 0;
  for (let semente = 1; achou < 20; semente++) {
    const plano = sortearPlano(semente);
    const antes = rodar({ semente, plano, agente: comum });
    if (!antes.quebras.length || plano.falhas.length < 2) continue;
    achou++;
    const menor = encolher({ semente, plano, agente: comum })!;
    assert.ok(menor.plano.falhas.length <= plano.falhas.length);
    assert.ok(menor.corrida.quebras.some((q) => q.regra === antes.quebras[0]!.regra));
    for (let i = 0; i < menor.plano.falhas.length; i++) {
      const semUma = { ...menor.plano, falhas: menor.plano.falhas.filter((_, j) => j !== i) };
      assert.ok(!rodar({ semente, plano: semUma, agente: comum }).quebras.some((q) => q.regra === antes.quebras[0]!.regra), "ainda dava para tirar uma falha");
    }
  }
});

test("todo texto que a fita usa existe nos dois idiomas e não sobra buraco", () => {
  const agentes = [comum, ...PECAS.map((p) => criarBlindado(PECAS.filter((x) => x !== p)))];
  for (let semente = 1; semente <= 800; semente++)
    for (const agente of agentes) {
      const c = rodar({ semente, plano: sortearPlano(semente), agente });
      for (const { texto, dados } of [...c.fita, ...c.quebras]) {
        assert.ok(existe(texto), `falta ${texto}`);
        for (const idioma of ["pt", "en"] as const) assert.doesNotMatch(dizer(idioma, texto, dados), /[?{}]/, texto);
      }
    }
  for (const [chave, [pt, en]] of Object.entries(TEXTOS)) {
    assert.ok(pt && en, chave);
    assert.doesNotMatch(pt + en, /[—–]/, `travessão em ${chave}`);
  }
});

test("na tela, dias de espera cabem em segundos e a ordem não muda", () => {
  const c = rodar({ semente: 1, plano: { modelo: "honesto", falhas: [], demora: 60 * 3_600_000, aprova: true, distraida: false }, agente: comum });
  const tela = paraTela(c.fita);
  assert.ok(tela.at(-1)!.tela < 20_000);
  assert.ok(tela.some((x) => x.pulou > 24 * 3_600_000));
  for (let i = 1; i < tela.length; i++) assert.ok(tela[i]!.tela > tela[i - 1]!.tela);

  // as oito da página cabem na paciência de quem assiste, até a do modelo em círculo
  for (const batida of BATIDAS)
    for (const agente of [comum, blindado]) {
      const semente = DEMONSTRACAO[batida];
      const fim = paraTela(rodar({ semente, plano: planoDaBatida(batida, semente), agente }).fita).at(-1)!.tela;
      assert.ok(fim < 12_000, `${batida} no ${agente.nome} dura ${fim} ms`);
    }
});

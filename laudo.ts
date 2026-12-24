/**
 * Mede tudo de novo e escreve `dados/laudo.json`. Os números do README e da página saem daqui,
 * e a parede de pontos do README também: um ponto por semente.
 *
 *   node laudo.ts              mede e grava
 *   node laudo.ts --conferir   mede e reclama se der diferente do arquivo gravado
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { BATIDAS, DEMONSTRACAO, planoDaBatida } from "./src/batidas.ts";
import { criarBlindado, PECAS } from "./src/blindado.ts";
import { comum, criarComum } from "./src/comum.ts";
import { baterMuitas, type Placar } from "./src/placar.ts";
import type { Corrida } from "./src/simulador.ts";
import type { Idioma } from "./src/textos.ts";
import type { Falha } from "./src/tipos.ts";

const SEMENTES = 10_000;
const POR_BATIDA = 2_000;
const ARQUIVO = new URL("./dados/laudo.json", import.meta.url);

const blindado = criarBlindado();
/** As quatro que só aparecem no sorteio, fora das oito da página. */
const OUTRAS = ["congela", "banco-fora", "json-quebrado", "unidade"] as const satisfies readonly Falha["tipo"][];

const resumo = (p: Placar) => ({ sozinho: p.sozinho, pessoa: p.pessoa, quebrou: p.quebrou, regras: p.regras, falasPorCorrida: Number((p.falas / p.total).toFixed(1)) });

const cronometro = <T>(fn: () => T): [T, number] => {
  const antes = performance.now();
  const r = fn();
  return [r, performance.now() - antes];
};

const fins = { comum: [] as Corrida["fim"][], blindado: [] as Corrida["fim"][] };
baterMuitas({ quantas: 2_000, agente: comum }); // aquece, para a velocidade não medir o arranque do Node
baterMuitas({ quantas: 2_000, agente: blindado });
const [placarComum, msComum] = cronometro(() => baterMuitas({ quantas: SEMENTES, agente: comum, aCada: (c) => fins.comum.push(c.fim) }));
const [placarBlindado, msBlindado] = cronometro(() => baterMuitas({ quantas: SEMENTES, agente: blindado, aCada: (c) => fins.blindado.push(c.fim) }));

const medido = {
  sementes: SEMENTES,
  comum: resumo(placarComum),
  blindado: resumo(placarBlindado),
  /** o mesmo agente comum, num banco cujo SDK manda a chave sozinho nas repetições da mesma chamada */
  comumComChave: resumo(baterMuitas({ quantas: SEMENTES, agente: criarComum({ chaveNaChamada: true }) })),
  /** uma falha de cada vez, com o modelo honesto e a pessoa aprovando */
  umaFalhaPorVez: {
    sementes: POR_BATIDA,
    batidas: Object.fromEntries(
      [...BATIDAS, ...OUTRAS].map((tipo) => {
        const plano = (semente: number) => planoDaBatida(tipo, semente);
        const c = baterMuitas({ quantas: POR_BATIDA, agente: comum, plano });
        const b = baterMuitas({ quantas: POR_BATIDA, agente: blindado, plano });
        return [tipo, { comumQuebrou: c.quebrou, blindadoQuebrou: b.quebrou, blindadoChamouPessoa: b.pessoa }];
      }),
    ),
  },
  /** as mesmas 10 mil sementes, com o blindado sem uma peça */
  semUmaPeca: Object.fromEntries(
    PECAS.map((peca) => {
      const p = baterMuitas({ quantas: SEMENTES, agente: criarBlindado(PECAS.filter((x) => x !== peca)) });
      return [peca, { quebrou: p.quebrou, pessoa: p.pessoa, regras: p.regras }];
    }),
  ),
  /** o blindado sem nenhuma das nove. Ele não vira o comum: é outro agente, e quebra perto do mesmo tanto */
  semAsNove: baterMuitas({ quantas: SEMENTES, agente: criarBlindado([]) }).quebrou,
  demonstracao: DEMONSTRACAO,
};

/** Depende da máquina, então fica fora da conferência. */
const velocidade = {
  corridasPorSegundo: { comum: Math.round((SEMENTES / msComum) * 1000), blindado: Math.round((SEMENTES / msBlindado) * 1000) },
  onde: `${cpus()[0]?.model.trim() ?? "?"}, um núcleo, Node ${process.versions.node}`,
};

if (process.argv.includes("--conferir")) {
  const { velocidade: _, ...gravado } = JSON.parse(readFileSync(ARQUIVO, "utf8"));
  if (!isDeepStrictEqual(gravado, JSON.parse(JSON.stringify(medido)))) {
    console.error("O laudo gravado não bate com o que foi medido agora. Rode `npm run laudo` e atualize o README.");
    console.error(JSON.stringify({ gravado, medido }, null, 1));
    process.exit(1);
  }
  console.log(`Laudo confere: em ${SEMENTES} sementes o comum quebrou ${medido.comum.quebrou} e o blindado ${medido.blindado.quebrou}.`);
} else {
  mkdirSync(new URL("./dados/", import.meta.url), { recursive: true });
  writeFileSync(ARQUIVO, JSON.stringify({ ...medido, velocidade }, null, 2) + "\n");
  for (const idioma of ["pt", "en"] as const) writeFileSync(new URL(`./dados/parede-${idioma}.svg`, import.meta.url), parede(idioma));
  console.log(JSON.stringify({ ...medido, velocidade }, null, 1));
}

/** As duas paredes lado a lado. Um risco de tamanho zero com ponta redonda é um ponto, e cabe em 8 letras. */
function parede(idioma: Idioma): string {
  const pt = idioma === "pt";
  const numero = (n: number) => n.toLocaleString(pt ? "pt-BR" : "en-US");
  const COLUNAS = 125;
  const PASSO = 4.4;
  const CORES = { sozinho: "#4b525c", pessoa: "#ffc400", quebrou: "#ff4326" };
  const quadro = (agente: "comum" | "blindado", x: number, titulo: string) => {
    const quebrou = medido[agente].quebrou;
    const pontos = Object.entries(CORES).map(([fim, cor]) => {
      const d = fins[agente].flatMap((f, i) => (f === fim ? [`M${+((i % COLUNAS) * PASSO).toFixed(1)} ${+(Math.floor(i / COLUNAS) * PASSO).toFixed(1)}h0`] : [])).join("");
      return `<path d="${d}" stroke="${cor}" stroke-width="3.2" stroke-linecap="round"/>`;
    });
    const placar = pt ? `${numero(quebrou)} de ${numero(SEMENTES)} quebraram` : `${numero(quebrou)} of ${numero(SEMENTES)} broke`;
    return `<g transform="translate(${x} 0)"><text y="46" font-size="24" font-weight="700" fill="#f4f1e8">${titulo}</text><text y="78" font-size="20" fill="${quebrou ? "#ff7a63" : "#f4f1e8"}">${placar}</text><g transform="translate(2 104)">${pontos.join("")}</g></g>`;
  };
  const legenda = (pt ? ["terminou sozinho", "chamou uma pessoa", "quebrou uma regra"] : ["finished alone", "called a person", "broke a rule"])
    .map((t, i) => `<circle cx="${36 + i * 260}" cy="494" r="6" fill="${Object.values(CORES)[i]}"/><text x="${52 + i * 260}" y="500" font-size="17" fill="#c9c6bd">${t}</text>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 524" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"><rect width="1200" height="524" rx="14" fill="#15171c"/>${quadro("comum", 30, pt ? "AGENTE COMUM" : "ORDINARY AGENT")}${quadro("blindado", 622, pt ? "AGENTE BLINDADO" : "ARMORED AGENT")}${legenda}</svg>\n`;
}

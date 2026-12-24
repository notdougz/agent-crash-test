/**
 * Mede tudo de novo e escreve `dados/laudo.json`. Os números do README e da página saem daqui.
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

baterMuitas({ quantas: 2_000, agente: comum }); // aquece, para a velocidade não medir o arranque do Node
baterMuitas({ quantas: 2_000, agente: blindado });
const [placarComum, msComum] = cronometro(() => baterMuitas({ quantas: SEMENTES, agente: comum }));
const [placarBlindado, msBlindado] = cronometro(() => baterMuitas({ quantas: SEMENTES, agente: blindado }));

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
  console.log(JSON.stringify({ ...medido, velocidade }, null, 1));
}

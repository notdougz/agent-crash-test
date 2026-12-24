import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import laudo from "../dados/laudo.json" with { type: "json" };
import { PECAS } from "../src/blindado.ts";

const leiame = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const [portugues, ingles] = leiame.split("## In English") as [string, string];

test("os números do README são os do laudo", () => {
  const pt = (n: number) => n.toLocaleString("pt-BR");
  const en = (n: number) => n.toLocaleString("en-US");
  const { comum, blindado, comumComChave, semUmaPeca, semAsNove } = laudo;
  for (const linha of [
    `| Terminou sozinho | ${pt(comum.sozinho)} | ${pt(blindado.sozinho)} |`,
    `| Chamou uma pessoa, com a informação certa | ${pt(comum.pessoa)} | ${pt(blindado.pessoa)} |`,
    `| Quebrou pelo menos uma regra | **${pt(comum.quebrou)}** | **${pt(blindado.quebrou)}** |`,
    `| Pagou o mesmo reembolso mais de uma vez | ${pt(comum.regras["paga-uma-vez"])} | ${pt(blindado.regras["paga-uma-vez"])} |`,
    `Sem as nove, ele quebra em ${pt(semAsNove)} das 10 mil, perto dos ${pt(comum.quebrou)} do comum`,
    `caem de ${pt(comum.quebrou)} para ${pt(comumComChave.quebrou)}`,
    `chama uma pessoa ${pt(semUmaPeca.espera.pessoa)} vezes, e não ${pt(blindado.pessoa)}`,
  ])
    assert.ok(portugues.includes(linha), linha);

  const tabela = [...portugues.matchAll(/\| ([\d.]+) quebras \|/g)].map((m) => m[1]);
  assert.deepEqual(tabela, PECAS.map((p) => pt(semUmaPeca[p].quebrou)));

  for (const n of [semAsNove, comum.quebrou, comum.regras["paga-uma-vez"], blindado.sozinho, blindado.pessoa]) assert.ok(ingles.includes(en(n)), en(n));
});

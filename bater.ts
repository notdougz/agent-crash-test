/**
 * O crash test no terminal.
 *
 *   node bater.ts                      as oito batidas, os dois agentes
 *   node bater.ts morre [semente]      uma batida, passo a passo
 *   node bater.ts 783                  uma semente sorteada, passo a passo
 *   node bater.ts todas [10000]        muitas sementes e o placar
 *   node bater.ts encolher 783         a menor batida que ainda quebra
 *
 *   --so=comum | --so=blindado         mostra só um agente
 *   --sem=diario,chave                 tira peças do blindado
 *   --en                               em inglês
 */
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano, type Batida } from "./src/batidas.ts";
import { criarBlindado, PECAS, type Peca } from "./src/blindado.ts";
import { comum } from "./src/comum.ts";
import { encolher } from "./src/encolher.ts";
import { REGRAS } from "./src/juiz.ts";
import { baterMuitas } from "./src/placar.ts";
import { rodar, type Corrida } from "./src/simulador.ts";
import { dizer, dinheiro, tempo, type Idioma } from "./src/textos.ts";
import type { Agente, Falha, Plano, TipoDeCena } from "./src/tipos.ts";

const args = process.argv.slice(2);
const opcao = (nome: string) => args.find((a) => a.startsWith(`--${nome}=`))?.split("=")[1];
const [comando, valor] = args.filter((a) => !a.startsWith("--"));
const idioma: Idioma = args.includes("--en") ? "en" : "pt";
const pt = idioma === "pt";

const cor = process.stdout.isTTY || process.env.FORCE_COLOR ? (n: string, t: string) => `\x1b[${n}m${t}\x1b[0m` : (_: string, t: string) => t;
const verde = (t: string) => cor("32", t);
const vermelho = (t: string) => cor("31;1", t);
const amarelo = (t: string) => cor("33", t);
const cinza = (t: string) => cor("90", t);
const forte = (t: string) => cor("1", t);
const tarja = (t: string) => cor("30;43", ` ${t} `);

const tiradas = (opcao("sem")?.split(",") ?? []) as Peca[];
for (const p of tiradas) if (!PECAS.includes(p)) sair(`${pt ? "Peça que não existe" : "Unknown part"}: ${p}. ${PECAS.join(", ")}`);
const blindado = criarBlindado(PECAS.filter((p) => !tiradas.includes(p)));
const NOME = { comum: pt ? "AGENTE COMUM" : "ORDINARY AGENT", blindado: pt ? "AGENTE BLINDADO" : "ARMOURED AGENT" };
const agentes: Agente[] = [comum, blindado].filter((a) => !opcao("so") || a.nome === opcao("so"));

const MARCA: Record<TipoDeCena, (t: string) => string> = {
  passo: (t) => `  ${t}`,
  impacto: (t) => amarelo(`▲ ${t}`),
  queda: (t) => vermelho(`✖ ${t}`),
  retomada: (t) => cinza(`↻ ${t}`),
  dinheiro: (t) => forte(`$ ${t}`),
  diario: (t) => cinza(`▪ ${t}`),
  aprovacao: (t) => `◆ ${t}`,
  trava: (t) => verde(`■ ${t}`),
  lease: (t) => cinza(`· ${t}`),
  aviso: (t) => `✉ ${t}`,
  pessoa: (t) => amarelo(`☎ ${t}`),
  fim: (t) => cinza(`  ${t}`),
};

function sair(recado: string): never {
  console.error(recado);
  process.exit(2);
}

function mostrar(c: Corrida): void {
  console.log(`\n${tarja(NOME[c.agente])}${tiradas.length && c.agente === "blindado" ? ` ${pt ? "sem" : "without"} ${tiradas.map((p) => dizer(idioma, `peca.${p}.nome`)).join(", ")}` : ""}`);
  let antes = 0;
  for (const cena of c.fita) {
    const vao = cena.t - antes;
    antes = cena.t;
    if (vao > 60_000) console.log(cinza(`          ⋮ ${tempo(idioma, vao)}`));
    const linha = cena.tipo === "dinheiro" && cena.texto.endsWith("de-novo") ? vermelho(`$ ${dizer(idioma, cena.texto, cena.dados)}`) : MARCA[cena.tipo](dizer(idioma, cena.texto, cena.dados));
    console.log(`${cinza(relogio(cena.t).padStart(9))} ${cena.carro > 1 ? cinza(`#${cena.carro}`) : "  "} ${linha}`);
  }
  if (!c.quebras.length) console.log(`\n  ${verde(pt ? "PASSOU." : "PASSED.")} ${c.fim === "pessoa" ? (pt ? "Uma pessoa foi chamada com a informação certa." : "A person was called with the right information.") : pt ? "Terminou sozinho, sem quebrar nenhuma regra." : "Finished on its own without breaking a rule."}`);
  for (const q of c.quebras) console.log(`\n  ${vermelho(pt ? "QUEBROU:" : "BROKE:")} ${dizer(idioma, `regra.${q.regra}`)}\n  ${dizer(idioma, q.texto, q.dados)}`);
}

const relogio = (ms: number) => {
  const s = ms / 1000;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;
};

const resumo = (f: Falha) => Object.entries(f).map(([k, v]) => (k === "tipo" ? v : `${k}=${v}`)).join(" ");

function bater(semente: number, plano: Plano): void {
  const corridas = agentes.map((agente) => rodar({ semente, plano, agente }));
  const { pedido } = corridas[0]!;
  console.log(`${forte(`${pt ? "Pedido" : "Order"} ${pedido.pedido}`)}, ${pedido.cliente}, ${dinheiro(idioma, pedido.valor)}. ${cinza(`${pt ? "modelo" : "model"} ${plano.modelo}; ${plano.falhas.map(resumo).join("; ") || (pt ? "nenhuma falha" : "no failure")}`)}`);
  corridas.forEach(mostrar);
}

function todas(quantas: number): void {
  let ruim = false;
  for (const agente of agentes) {
    const inicio = performance.now();
    let parede = "";
    const p = baterMuitas({
      quantas,
      agente,
      aCada: ({ semente, fim }) => {
        if (semente > 1000) return;
        parede += fim === "quebrou" ? vermelho("×") : fim === "pessoa" ? amarelo("·") : verde("·");
        if (semente % 100 === 0) parede += "\n  ";
      },
    });
    const ms = performance.now() - inicio;
    const pc = (n: number) => `${((100 * n) / p.total).toFixed(n && n < p.total / 100 ? 2 : 1)}%`;
    console.log(`\n${tarja(NOME[agente.nome])} ${pt ? "as primeiras 1.000 sementes" : "the first 1,000 seeds"}\n\n  ${parede}`);
    console.log(`  ${p.total.toLocaleString(pt ? "pt-BR" : "en-US")} ${pt ? "batidas em" : "crashes in"} ${(ms / 1000).toFixed(1)} s (${Math.round((p.total / ms) * 1000).toLocaleString(pt ? "pt-BR" : "en-US")}/s)`);
    console.log(`  ${verde(`${pt ? "terminou sozinho" : "finished alone"} ${pc(p.sozinho)}`)}   ${amarelo(`${pt ? "chamou uma pessoa" : "called a person"} ${pc(p.pessoa)}`)}   ${(p.quebrou ? vermelho : verde)(`${pt ? "quebrou" : "broke"} ${p.quebrou} (${pc(p.quebrou)})`)}`);
    for (const r of REGRAS) if (p.regras[r]) console.log(`    ${dizer(idioma, `regra.${r}`).padEnd(48)} ${String(p.regras[r]).padStart(6)}  ${pc(p.regras[r])}`);
    if (agente.nome === "blindado" && p.quebrou) ruim = true;
  }
  if (ruim) process.exitCode = 1;
}

if (!comando) {
  for (const batida of BATIDAS) {
    const semente = DEMONSTRACAO[batida];
    const plano = planoDaBatida(batida, semente);
    console.log(`\n${tarja(dizer(idioma, `batida.${batida}.nome`).toUpperCase())} ${cinza(`node bater.ts ${batida}`)}\n${dizer(idioma, `batida.${batida}.frase`)}`);
    for (const agente of agentes) {
      const c = rodar({ semente, plano, agente });
      const q = c.quebras[0];
      console.log(`  ${NOME[agente.nome].padEnd(16)} ${q ? vermelho(`✖ ${dizer(idioma, q.texto, q.dados)}`) : c.fim === "pessoa" ? amarelo(pt ? "☎ Chamou uma pessoa, com a informação certa." : "☎ Called a person, with the right information.") : verde(pt ? "✔ Terminou certo, uma vez só." : "✔ Finished right, just once.")}`);
    }
  }
} else if (comando === "todas") todas(Number(valor ?? 10_000));
else if (comando === "encolher") {
  const semente = Number(valor);
  const agente = agentes.find((a) => rodar({ semente, plano: sortearPlano(semente), agente: a, gravarFita: false }).quebras.length);
  const menor = agente && encolher({ semente, plano: sortearPlano(semente), agente });
  if (!menor) sair(pt ? "Nessa semente ninguém quebra." : "Nobody breaks on that seed.");
  console.log(`${pt ? "Começou com" : "Started with"}: ${sortearPlano(semente).falhas.map(resumo).join("; ")}`);
  console.log(`${pt ? "Ficou com" : "Ended with"}:   ${menor.plano.falhas.map(resumo).join("; ") || (pt ? "nenhuma falha" : "no failure")} ${cinza(`(${menor.tentativas} ${pt ? "batidas para achar" : "crashes to find it"})`)}`);
  mostrar(menor.corrida);
} else if (BATIDAS.includes(comando as Batida)) {
  const batida = comando as Batida;
  const semente = Number(valor ?? DEMONSTRACAO[batida]);
  console.log(`${tarja(dizer(idioma, `batida.${batida}.nome`).toUpperCase())} ${dizer(idioma, `batida.${batida}.frase`)}\n`);
  bater(semente, planoDaBatida(batida, semente));
} else if (/^\d+$/.test(comando)) bater(Number(comando), sortearPlano(Number(comando)));
else sair(`${pt ? "Não entendi" : "Unknown command"}: ${comando}\n${BATIDAS.join(", ")}, todas, encolher`);

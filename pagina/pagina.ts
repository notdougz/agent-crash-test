/** A página principal: a história na pista, as outras panes e a parede dos 10 mil testes. */
import volante from "../dados/volante.json" with { type: "json" };
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano, type Batida } from "../src/batidas.ts";
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { encolher } from "../src/encolher.ts";
import { nomeDoModelo, rodarGravada, type Gravacao } from "../src/gravado.ts";
import { rodar, type Corrida } from "../src/simulador.ts";
import { dizer } from "../src/textos.ts";
import type { Plano } from "../src/tipos.ts";
import { filmar } from "./filme.ts";
import { e, escuro, idiomaDaPagina, ligarChaves, quieto, raiz } from "./galpao.ts";
import { FRASES, ORDEM, contar, type Historia, type Qual } from "./historia.ts";
import { Muro, TOTAL } from "./muro.ts";
import { Palco } from "./palco.ts";
import { Pista, desenharNaPrateleira } from "./pista.ts";
import { diz, type Solto } from "./textos.ts";
import type { Lote, Pedido } from "./trabalhador.ts";

const filme = new URLSearchParams(location.search).has("filme");
if (filme) raiz.classList.add("filme");
const parado = () => quieto.matches && !filme;

// ---------- qual teste ----------

let qual: Qual = "banco-mudo";
let semente = DEMONSTRACAO["banco-mudo"];
/** as proteções que a pessoa tirou na oficina */
let fora: Peca[] = [];
/** o modelo de verdade que respondeu, ou nada quando é o dublê */
let motorista: string | undefined;
const gravadas = volante as Gravacao[];
let corridas: readonly [Corrida, Corrida];

const planoDe = (q: Qual, s: number): Plano =>
  q === "sorteada" ? sortearPlano(s) : q === "menor" ? (encolher({ semente: s, plano: sortearPlano(s), agente: comum })?.plano ?? sortearPlano(s)) : planoDaBatida(q, s);

/** `#banco-mudo/457`, `#sorteada/12`, `#menor/230`, e no fim `/sem-chave+lease` ou `/com-claude-haiku-5-5`. */
function lerEndereco(): void {
  const [q, s, resto] = decodeURIComponent(location.hash.slice(1)).split("/");
  const n = Number(s);
  qual = q === "sorteada" || q === "menor" || BATIDAS.includes(q as Batida) ? (q as Qual) : "banco-mudo";
  semente = Number.isInteger(n) && n > 0 && n <= 1e9 ? n : qual === "sorteada" || qual === "menor" ? 230 : DEMONSTRACAO[qual];
  fora = PECAS.filter((p) => resto?.startsWith("sem-") && resto.slice(4).split("+").includes(p));
  motorista = gravadas.find((g) => resto === `com-${g.modelo}` && g.batida === qual)?.modelo;
  if (motorista) semente = gravadas.find((g) => g.modelo === motorista && g.batida === qual)!.semente;
}

function correr(): void {
  const gravada = (agente: Gravacao["agente"]) => gravadas.find((g) => g.modelo === motorista && g.batida === qual && g.agente === agente);
  const plano = planoDe(qual, semente);
  const [a, b] = [gravada("comum"), gravada("blindado")];
  corridas = [a ? rodarGravada(a) : rodar({ semente, plano, agente: comum }), b ? rodarGravada(b) : rodar({ semente, plano, agente: criarBlindado(PECAS.filter((p) => !fora.includes(p))) })];
}

function escrever(): Historia {
  const idioma = idiomaDaPagina();
  const falhas = [...new Set(corridas[0].plano.falhas.map((f) => diz(idioma, `falha.${f.tipo}` as Solto)))].join(", ");
  const h = contar({
    idioma,
    qual,
    corridas,
    falhas,
    ...(fora.length ? { semPeca: fora.map((p) => dizer(idioma, `peca.${p}.nome`)).join(", ") } : {}),
    ...(motorista ? { modelo: nomeDoModelo(motorista) } : {}),
  });
  // quem não vê a pista ouve a história inteira de uma vez
  e("cena").setAttribute("aria-label", [...h.cenas.map((c) => c.frase), diz(idioma, "fim.leitura")].join(" "));
  for (const b of e("panes").children) b.setAttribute("aria-current", String((b as HTMLElement).dataset.pane === qual));
  return h;
}

// ---------- o palco ----------

const pista = new Pista(e<HTMLCanvasElement>("cena"), palavras());
const palco = new Palco(pista, parado);
let pausado = false;

function palavras(): Pista["textos"] {
  const id = idiomaDaPagina();
  return {
    ia: diz(id, "ia"),
    banco: diz(id, "banco"),
    escuro: escuro(),
    falas: { "ja-pagou": diz(id, "balao.ja-pagou"), ja: diz(id, "balao.ja"), posso: diz(id, "balao.posso"), nao: diz(id, "balao.nao"), "nao-existe": diz(id, "balao.nao-existe"), ajuda: diz(id, "balao.ajuda"), anotado: diz(id, "balao.anotado") },
  };
}

function pausar(sim: boolean): void {
  pausado = sim;
  e("pausar").setAttribute("aria-label", diz(idiomaDaPagina(), sim ? "continuar" : "pausar"));
  e("pausar").classList.toggle("pausado", sim);
}

function tocar(): void {
  pausar(false);
  palco.tocar(escrever(), idiomaDaPagina(), fora.includes("diario"));
  religar();
}

function abrir(q: Qual, s: number): void {
  qual = q;
  semente = s;
  fora = [];
  motorista = undefined;
  history.replaceState(null, "", `${location.pathname}${location.search}#${qual}/${semente}`);
  correr();
  tocar();
  scrollTo({ top: 0, behavior: parado() ? "auto" : "smooth" });
  // o botão que a pessoa apertou some; quem usa teclado continua no palco
  e("pausar").focus({ preventScroll: true });
}

// ---------- o relógio ----------

let antes = 0;
let quadro = 0;
let avista = true;

function rodarQuadro(agora: number): void {
  quadro = 0;
  const ms = Math.min(50, agora - antes);
  antes = agora;
  palco.passo(ms);
  if (!palco.assentou) acordar();
}
function acordar(): void {
  if (quadro || filme || pausado || document.hidden || !avista) return;
  quadro = requestAnimationFrame(rodarQuadro);
}
function religar(): void {
  antes = performance.now();
  acordar();
}

// ---------- as outras panes e a parede ----------

e("panes").replaceChildren(
  ...ORDEM.map((b) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.pane = b;
    botao.innerHTML = "<canvas aria-hidden='true'></canvas><span></span>";
    botao.addEventListener("click", () => abrir(b, DEMONSTRACAO[b]));
    return botao;
  }),
);
function pintarPanes(): void {
  const id = idiomaDaPagina();
  for (const b of e("panes").querySelectorAll<HTMLElement>("button")) {
    const pane = b.dataset.pane as Batida;
    b.querySelector("span")!.textContent = FRASES[pane].nome[id === "pt" ? 0 : 1];
    desenharNaPrateleira(b.querySelector("canvas")!, pane, 0.4, pane === "banco-mudo" ? 1 : 0, diz(id, "banco"));
  }
}

const muro = new Muro(idiomaDaPagina(), (s) => abrir("sorteada", s));
const chegou = new IntersectionObserver(
  (vistos) => {
    if (filme || !vistos.some((v) => v.isIntersecting)) return;
    chegou.disconnect();
    const trabalhador = new Worker(new URL("./trabalhador.ts", import.meta.url), { type: "module" });
    trabalhador.addEventListener("message", (m: MessageEvent<Lote>) => m.data.tipo === "parede" && muro.receber(m.data));
    trabalhador.postMessage({ tipo: "parede", de: 1, ate: TOTAL + 1 } satisfies Pedido);
  },
  { rootMargin: "120px" },
);

// ---------- começa ----------

function medir(): void {
  pista.medir();
  pintarPanes();
  muro.repintar();
  if (corridas) palco.passo(0);
}

lerEndereco();
correr();
pista.medir();
palco.tocar(escrever(), idiomaDaPagina(), fora.includes("diario"));
ligarChaves(
  (idioma) => {
    pista.textos = palavras();
    palco.falar(escrever(), idioma);
    pausar(pausado);
    pintarPanes();
    muro.falar(idioma);
  },
  () => {
    pista.textos = palavras();
    muro.repintar();
    palco.passo(0);
  },
);
medir();
religar();

e("pausar").addEventListener("click", () => {
  pausar(!pausado);
  religar();
});
e("pular").addEventListener("click", () => {
  pausar(false);
  palco.pular();
  religar();
  e("outra").focus({ preventScroll: true });
});
e("de-novo").addEventListener("click", () => {
  tocar();
  e("pausar").focus({ preventScroll: true });
});
e("outra").addEventListener("click", () => {
  const proxima = ORDEM[(ORDEM.indexOf(qual as Batida) + 1) % ORDEM.length]!;
  abrir(proxima, DEMONSTRACAO[proxima]);
});
addEventListener("hashchange", () => {
  lerEndereco();
  correr();
  tocar();
});
document.addEventListener("visibilitychange", religar);
quieto.addEventListener("change", tocar);
new ResizeObserver(medir).observe(e("cena"));
new IntersectionObserver(([v]) => {
  avista = v!.isIntersecting;
  religar();
}).observe(e("cena"));
chegou.observe(e("parede"));
// as letras pintadas no carro e no banco só saem certas depois que a fonte chega
void document.fonts.ready.then(() => Promise.all(["24px 'Saira Stencil One'", "700 15px 'Barlow Condensed'"].map((f) => document.fonts.load(f))).then(medir));

if (filme) filmar({ passo: (ms) => palco.passo(ms), acabou: () => palco.acabou });

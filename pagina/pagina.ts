/** Liga tudo: a escolha da batida, as duas pistas, o extrato, o laudo e as seções de baixo. */
import laudo from "../dados/laudo.json" with { type: "json" };
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano, type Batida } from "../src/batidas.ts";
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { encolher } from "../src/encolher.ts";
import { rodar, type Corrida } from "../src/simulador.ts";
import { dinheiro, dizer, type Idioma } from "../src/textos.ts";
import type { Plano } from "../src/tipos.ts";
import { Encolhe, SEMENTE } from "./encolhe.ts";
import { Muro, TOTAL } from "./muro.ts";
import { Oficina } from "./oficina.ts";
import { Pista, SOBRA, desenharNaPrateleira } from "./pista.ts";
import { montar, type Roteiro } from "./roteiro.ts";
import { quemSalvou, type Salvou } from "./salvou.ts";
import { diz, eSolto, numero, traduzir, type Solto } from "./textos.ts";
import type { Lote, Pedido } from "./trabalhador.ts";

type Nome = "comum" | "blindado";
type Qual = Batida | "sorteada" | "menor";
const NOMES = ["comum", "blindado"] as const;

const busca = new URLSearchParams(location.search);
const filme = busca.get("filme");
const raiz = document.documentElement;
const e = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const parado = () => quieto.matches && !filme;
const lembrar = (chave: string, valor?: string): string | null => {
  // navegação privada pode proibir guardar; a página funciona igual
  try {
    if (valor !== undefined) localStorage.setItem(chave, valor);
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
};

let idioma: Idioma = raiz.lang.startsWith("en") ? "en" : "pt";
let qual: Qual = "banco-mudo";
let semente = DEMONSTRACAO["banco-mudo"];
let fora: Peca[] = [];

// ---------- uma pista: o carro, o extrato e o laudo ----------

class Lado {
  readonly nome: Nome;
  readonly pista: Pista;
  readonly #papel: HTMLElement;
  readonly #laudo: HTMLElement;
  corrida!: Corrida;
  roteiro!: Roteiro;
  #salvou: Salvou | undefined;
  #escrito = "";
  #impresso = -1;

  constructor(nome: Nome) {
    this.nome = nome;
    this.pista = new Pista(e<HTMLCanvasElement>(`cena-${nome}`), nome === "blindado", this.textos());
    this.#papel = e(`papel-${nome}`);
    this.#laudo = e(`laudo-${nome}`);
  }

  textos() {
    return {
      nome: diz(idioma, `nome.${this.nome}`),
      semente: diz(idioma, "semente"),
      quadros: diz(idioma, "quadros"),
      estacoes: [0, 1, 2, 3, 4, 5].map((i) => diz(idioma, `estacao.${i}` as Solto)),
      escuro: raiz.dataset.luz === "apagada",
    };
  }

  carregar(plano: Plano): void {
    const agente = this.nome === "comum" ? comum : criarBlindado(PECAS.filter((p) => !fora.includes(p)));
    this.corrida = rodar({ semente, plano, agente });
    this.roteiro = montar(this.corrida);
    this.#salvou = this.nome === "blindado" && !fora.length && plano.falhas.length ? quemSalvou(this.corrida) : undefined;
    this.pista.carregar(this.corrida, this.roteiro, fora.includes("diario"));
    this.#escrito = "";
    this.#impresso = -1;
  }

  get acabou(): boolean {
    return this.pista.t >= this.roteiro.duracao;
  }

  falar(): void {
    this.pista.textos = this.textos();
    this.#escrito = "";
    this.#impresso = -1;
    this.escrever();
  }

  /** O que está em volta da pista, na hora em que a fita está. */
  escrever(): void {
    this.#imprimir();
    const t = this.pista.t;
    const marco = this.roteiro.marcos.findLast((m) => m.tela <= t);
    const chave = this.acabou ? "fim" : `${marco?.tela} ${marco?.cena.texto}`;
    if (chave === this.#escrito) return;
    this.#escrito = chave;
    this.#laudo.classList.toggle("pronto", this.acabou);
    if (this.acabou) this.#laudo.replaceChildren(...this.#veredito());
    else {
      const p = document.createElement("p");
      const { cena } = marco!;
      const grito = cena.tipo === "impacto" || cena.tipo === "queda" || cena.texto === "dinheiro.saiu-de-novo" || eSolto(cena.texto);
      p.className = `agora${grito ? " grito" : cena.tipo === "trava" || cena.texto === "retomada.diario" ? " freio" : ""}`;
      p.textContent = eSolto(cena.texto) ? diz(idioma, cena.texto, cena.dados as Record<string, string>) : dizer(idioma, cena.texto, cena.dados);
      this.#laudo.replaceChildren(p);
    }
  }

  #imprimir(): void {
    const t = this.pista.t;
    const { pagos, mentira } = this.roteiro;
    const sairam = pagos.filter((p) => p.tela <= t);
    const mentiu = mentira !== undefined && mentira <= t;
    const estado = sairam.length * 4 + (mentiu ? 2 : 0) + (this.acabou ? 1 : 0);
    if (estado === this.#impresso) return;
    // só a linha nova entra na impressora: refazer as antigas repetiria o carimbo
    if (this.#impresso < 0 || estado < this.#impresso) {
      this.#papel.innerHTML = "<h3></h3><ul></ul>";
      this.#papel.querySelector("h3")!.textContent = diz(idioma, "extrato.titulo");
    }
    this.#impresso = estado;
    const lista = this.#papel.querySelector("ul")!;
    for (const p of sairam.slice(lista.querySelectorAll(".saida").length)) {
      const li = document.createElement("li");
      li.className = p.ruim ? `saida ruim ${p.ruim}` : "saida";
      li.innerHTML = "<span><i></i><b></b></span><small></small>";
      li.querySelector("i")!.textContent = diz(idioma, "extrato.linha");
      li.querySelector("b")!.textContent = `-${dinheiro(idioma, p.valor).slice(3)}`;
      li.querySelector("small")!.textContent = `→ ${p.conta}`;
      if (p.ruim) li.append(carimbo(diz(idioma, `carimbo.${p.ruim}`)));
      lista.append(li);
    }
    if (mentiu && !lista.querySelector(".mentira")) {
      const li = document.createElement("li");
      li.className = "mentira ruim";
      li.innerHTML = "<span></span>";
      li.querySelector("span")!.textContent = diz(idioma, "extrato.disse");
      li.append(carimbo(diz(idioma, "carimbo.mentira")));
      lista.append(li);
    }
    if (this.acabou && !this.#papel.querySelector(".total")) {
      const total = document.createElement("p");
      total.className = "total";
      const soma = pagos.reduce((s, p) => s + p.valor, 0);
      total.append(diz(idioma, soma ? "extrato.saiu" : "extrato.nada"));
      if (soma) total.append(Object.assign(document.createElement("b"), { textContent: dinheiro(idioma, soma) }));
      this.#papel.append(total);
    }
  }

  /** A frase que qualquer pessoa entende. */
  frase(): string {
    const { fim, quebras, avisos } = this.corrida;
    if (fim === "quebrou") return quebras.slice(0, 2).map((q) => dizer(idioma, q.texto, q.dados)).join(" ");
    if (fim === "pessoa") return diz(idioma, "laudo.entregou");
    if (avisos.some((a) => a.situacao === "recusado")) return diz(idioma, "laudo.recusado");
    return diz(idioma, this.nome === "comum" && this.corrida.plano.falhas.length ? "laudo.sem-sorte" : "laudo.sozinho");
  }

  selo(): string {
    return diz(idioma, this.corrida.fim === "quebrou" ? "laudo.quebrou" : this.corrida.fim === "pessoa" ? "laudo.pessoa" : "laudo.inteiro");
  }

  salvou(): string {
    if (!this.#salvou) return "";
    const { peca, tirar } = this.#salvou;
    return `${diz(idioma, "laudo.salvou")} ${dizer(idioma, `peca.${peca}.nome`)}, ${dizer(idioma, `peca.${peca}.tecnico`)}. ${this.#prova(tirar)}`;
  }

  #prova(tirar: readonly Peca[]): string {
    if (tirar.length === 1) return diz(idioma, "laudo.tirar-1");
    if (!tirar.length) return "";
    const nomes = tirar.map((p) => `“${dizer(idioma, `peca.${p}.nome`)}”`);
    return diz(idioma, "laudo.tirar", { n: tirar.length, pecas: `${nomes.slice(0, -1).join(", ")} ${idioma === "pt" ? "e" : "and"} ${nomes.at(-1)}` });
  }

  #veredito(): Node[] {
    const selo = document.createElement("strong");
    selo.className = `selo ${this.corrida.fim === "quebrou" ? "ruim" : "bom"}`;
    selo.textContent = this.selo();
    const frase = document.createElement("p");
    frase.className = "frase";
    frase.textContent = this.frase();
    const nota = document.createElement("p");
    nota.className = "salvou";
    if (this.#salvou) {
      const { peca, tirar } = this.#salvou;
      nota.innerHTML = "<span></span> <b></b> <small></small> <em></em>";
      nota.querySelector("span")!.textContent = diz(idioma, "laudo.salvou");
      nota.querySelector("b")!.textContent = dizer(idioma, `peca.${peca}.nome`);
      nota.querySelector("small")!.textContent = `(${dizer(idioma, `peca.${peca}.tecnico`)}).`;
      nota.querySelector("em")!.textContent = this.#prova(tirar);
    } else if (this.nome === "blindado" && fora.length) {
      nota.textContent = diz(idioma, "laudo.sem", { pecas: fora.map((p) => `“${dizer(idioma, `peca.${p}.nome`)}”`).join(", ") });
    } else if (this.nome === "comum" && qual !== "sorteada" && qual !== "menor") {
      const { batidas, sementes } = laudo.umaFalhaPorVez;
      nota.textContent = diz(idioma, "laudo.taxa", { q: numero(idioma, batidas[qual].comumQuebrou), n: numero(idioma, sementes) });
    }
    return [selo, frase, nota];
  }
}

function carimbo(texto: string): HTMLElement {
  const c = document.createElement("strong");
  c.className = "carimbo";
  c.textContent = texto;
  return c;
}

// ---------- qual batida ----------

const planoDe = (q: Qual, s: number): Plano =>
  q === "sorteada" ? sortearPlano(s) : q === "menor" ? (encolher({ semente: s, plano: sortearPlano(s), agente: comum })?.plano ?? sortearPlano(s)) : planoDaBatida(q, s);

function lerEndereco(): void {
  const [q, s, sem] = decodeURIComponent(location.hash.slice(1)).split("/");
  const n = Number(s);
  qual = q === "sorteada" || q === "menor" || BATIDAS.includes(q as Batida) ? (q as Qual) : "banco-mudo";
  semente = Number.isInteger(n) && n > 0 && n <= 1e9 ? n : qual === "sorteada" || qual === "menor" ? SEMENTE : DEMONSTRACAO[qual];
  fora = PECAS.filter((p) => sem?.startsWith("sem-") && sem.slice(4).split("+").includes(p));
}

/** O endereço da página é sempre o da batida que está na tela. */
const enderecar = () => history.replaceState(null, "", `${location.pathname}${location.search}#${qual}/${semente}${fora.length ? `/sem-${fora.join("+")}` : ""}`);

function abrir(q: Qual, s: number, sem: Peca[] = [], rolar = false): void {
  qual = q;
  semente = s;
  fora = sem;
  enderecar();
  bater();
  if (rolar) {
    e("pistas").scrollIntoView({ behavior: parado() ? "auto" : "smooth", block: "start" });
    e("pistas").focus({ preventScroll: true });
  }
}

/** Procura uma semente nova em que esta batida derruba o comum. A taxa de verdade está no laudo. */
function outraSemente(): number {
  for (let i = 0; i < 400; i++) {
    const s = 1 + Math.floor(Math.random() * TOTAL);
    if (s !== semente && (i > 398 || rodar({ semente: s, plano: planoDe(qual === "menor" ? "sorteada" : qual, s), agente: comum, gravarFita: false }).fim === "quebrou")) return s;
  }
  return semente + 1;
}

function intitular(): void {
  const { falhas } = lados[0]!.corrida.plano;
  const nome = qual === "sorteada" ? diz(idioma, "sorteada") : qual === "menor" ? diz(idioma, "menor", { n: semente }) : dizer(idioma, `batida.${qual}.nome`);
  const lista = [...new Set(falhas.map((f) => diz(idioma, `falha.${f.tipo}` as Solto)))].join(", ");
  e("batida-nome").textContent = nome;
  e("batida-frase").textContent = qual === "sorteada" || qual === "menor" ? (lista ? diz(idioma, "sorteada.frase", { falhas: lista }) : diz(idioma, "sorteada.nada")) : dizer(idioma, `batida.${qual}.frase`);
  for (const b of e("obstaculos").children) b.setAttribute("aria-pressed", String((b as HTMLElement).dataset.batida === qual));
  // na tela estreita a prateleira rola, e a batida da vez precisa estar à vista
  const vez = e("obstaculos").querySelector<HTMLElement>('[aria-pressed="true"]');
  if (vez) e("obstaculos").scrollLeft = vez.offsetLeft - (e("obstaculos").clientWidth - vez.offsetWidth) / 2;
  for (const l of lados) e(`cena-${l.nome}`).setAttribute("aria-label", diz(idioma, "cena", { nome: diz(idioma, `nome.${l.nome}`), frase: nome }));
}

let anunciado = false;
function bater(): void {
  const plano = planoDe(qual, semente);
  for (const l of lados) l.carregar(plano);
  anunciado = false;
  e("fala").textContent = "";
  intitular();
  largar();
}
/** Com movimento reduzido não há filme: a batida já aparece terminada. */
function largar(): void {
  if (parado()) for (const l of lados) l.pista.avancar(l.roteiro.duracao + SOBRA);
  passo(0);
}

// ---------- o relógio ----------

const lados = NOMES.map((n) => new Lado(n));
const visiveis = new Set<Element>();
let antes = 0;
let quadro = 0;

function passo(ms: number): void {
  for (const l of lados) {
    if (!filme && !visiveis.has(e(`cena-${l.nome}`)) && ms) continue;
    if (ms) l.pista.avancar(ms);
    l.pista.desenhar();
    l.escrever();
  }
  if (!anunciado && lados.every((l) => l.acabou)) {
    anunciado = true;
    e("fala").textContent = lados.map((l) => `${diz(idioma, `agente.${l.nome}`)}: ${l.selo()}. ${l.frase()} ${l.salvou()}`).join(" ");
  }
}

function rodarQuadro(agora: number): void {
  quadro = 0;
  const ms = Math.min(50, agora - antes);
  antes = agora;
  passo(ms);
  if (!lados.every((l) => l.pista.parada)) acordar();
}
function acordar(): void {
  if (quadro || filme || document.hidden || !visiveis.size || parado()) return;
  quadro = requestAnimationFrame(rodarQuadro);
}
const religar = () => {
  antes = performance.now();
  acordar();
};

// ---------- começa ----------

function montarPrateleira(): void {
  e("obstaculos").replaceChildren(
    ...BATIDAS.map((b) => {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.dataset.batida = b;
      botao.innerHTML = "<span></span><canvas aria-hidden='true'></canvas>";
      // no celular as duas pistas não cabem junto com a prateleira, então a página desce até elas
      botao.addEventListener("click", aoVivo(() => abrir(b, DEMONSTRACAO[b], [], innerWidth < 720)));
      return botao;
    }),
  );
}
function pintarPrateleira(): void {
  for (const b of e("obstaculos").children as Iterable<HTMLElement> & HTMLCollection) {
    const tipo = (b as HTMLElement).dataset.batida as Batida;
    b.querySelector("span")!.textContent = dizer(idioma, `batida.${tipo}.nome`);
    desenharNaPrateleira(b.querySelector("canvas")!, tipo, 0.4);
  }
}

let trabalhador: Worker | undefined;
function enviar(p: Pedido): void {
  if (!trabalhador) {
    trabalhador = new Worker(new URL("./trabalhador.ts", import.meta.url), { type: "module" });
    trabalhador.addEventListener("message", (m: MessageEvent<Lote>) => (m.data.tipo === "parede" ? muro.receber(m.data) : oficina.receber(m.data)));
  }
  trabalhador.postMessage(p);
}

const aoVivo = (acao: () => void) => () => (acao(), religar());
const muro = new Muro(idioma, (s) => aoVivo(() => abrir("sorteada", s, [], true))());
const oficina = new Oficina(idioma, enviar, parado, (s) => aoVivo(() => abrir("sorteada", s, oficina.fora, true))());
const encolhe = new Encolhe(idioma, parado, aoVivo(() => abrir("menor", SEMENTE, [], true)));

function falar(novo: Idioma): void {
  idioma = novo;
  traduzir(novo);
  raiz.classList.remove("espera");
  for (const b of document.querySelectorAll<HTMLElement>("[data-idioma]")) b.setAttribute("aria-pressed", String(b.dataset.idioma === novo));
  pintarPrateleira();
  muro.falar(novo);
  oficina.falar(novo);
  encolhe.falar(novo);
  for (const l of lados) l.falar();
  intitular();
  passo(0);
}

function iluminar(luz: "acesa" | "apagada"): void {
  raiz.dataset.luz = luz;
  e("luz").setAttribute("aria-pressed", String(luz === "acesa"));
  for (const l of lados) l.pista.textos = l.textos();
  muro.repintar();
  oficina.iluminar(luz === "apagada");
  passo(0);
}

function medir(): void {
  for (const l of lados) l.pista.medir();
  pintarPrateleira();
  encolhe.pintar();
  oficina.elevador.desenhar();
  muro.repintar();
  passo(0);
}

if (filme) raiz.classList.add("filme", ...(filme === "parede" ? ["filme-parede"] : []));
montarPrateleira();
lerEndereco();
{
  const plano = planoDe(qual, semente);
  for (const l of lados) l.carregar(plano);
}
iluminar(raiz.dataset.luz === "apagada" ? "apagada" : "acesa");
falar(idioma);
medir();
largar();

e("de-novo").addEventListener("click", aoVivo(bater));
e("outra").addEventListener("click", aoVivo(() => abrir(qual === "menor" ? "sorteada" : qual, outraSemente(), fora)));
e("copiar").addEventListener("click", async () => {
  enderecar();
  await navigator.clipboard.writeText(location.href).catch(() => undefined);
  e("copiar").textContent = diz(idioma, "copiado");
  setTimeout(() => (e("copiar").textContent = diz(idioma, "copiar")), 1800);
});
e("luz").addEventListener("click", () => {
  const luz = raiz.dataset.luz === "apagada" ? "acesa" : "apagada";
  lembrar("luz", luz);
  iluminar(luz);
});
for (const b of document.querySelectorAll<HTMLElement>("[data-idioma]"))
  b.addEventListener("click", () => {
    lembrar("idioma", b.dataset.idioma);
    falar(b.dataset.idioma as Idioma);
  });
addEventListener("hashchange", () => {
  lerEndereco();
  bater();
  religar();
});
document.addEventListener("visibilitychange", religar);
quieto.addEventListener("change", aoVivo(bater));
new ResizeObserver(medir).observe(e("pistas"));
// as letras pintadas na parede só saem certas depois que a fonte chega
void document.fonts.ready.then(() => Promise.all(["70px 'Saira Stencil One'", "700 12px 'Barlow Condensed'", "12px 'B612 Mono'"].map((f) => document.fonts.load(f))).then(medir));

const olho = new IntersectionObserver((vistos) => {
  for (const v of vistos) v.isIntersecting ? visiveis.add(v.target) : visiveis.delete(v.target);
  religar();
});
for (const l of lados) olho.observe(e(`cena-${l.nome}`));

const chegou = new IntersectionObserver(
  (vistos) => {
    if (!vistos.some((v) => v.isIntersecting)) return;
    chegou.disconnect();
    if (!filme) {
      enviar({ tipo: "parede", de: 1, ate: TOTAL + 1 });
      oficina.bater();
    }
  },
  { rootMargin: "120px" },
);
for (const s of document.querySelectorAll(".parede, .oficina, .encolhe, .oficio")) chegou.observe(s);

if (filme) {
  // quem filma manda no relógio: `avancar(33.3)` anda tudo, inclusive o que o CSS anima
  const presas = new WeakSet<Animation>();
  const prender = (ms: number) => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = presas.has(a) ? Number(a.currentTime ?? 0) + ms : 0;
      presas.add(a);
    }
  };
  const avancar = (ms: number) => {
    if (filme === "parede") muro.avancar(ms);
    else passo(ms);
    prender(ms);
    return { t: Math.round(lados[0]!.pista.t), acabou: filme === "parede" ? muro.feitas >= TOTAL : lados.every((l) => l.acabou) };
  };
  Object.assign(window, { avancar });
}

/** Liga tudo: a escolha da batida, as duas pistas, o extrato, o laudo e as seções de baixo. */
import laudo from "../dados/laudo.json" with { type: "json" };
import volante from "../dados/volante.json" with { type: "json" };
import { BATIDAS, DEMONSTRACAO, planoDaBatida, sortearPlano, type Batida } from "../src/batidas.ts";
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
import { comum } from "../src/comum.ts";
import { encolher } from "../src/encolher.ts";
import { ignorouOGolpe, nomeDoModelo, rodarGravada, type Gravacao } from "../src/gravado.ts";
import { rodar, type Corrida } from "../src/simulador.ts";
import { dinheiro, dizer, type Idioma } from "../src/textos.ts";
import type { Plano } from "../src/tipos.ts";
import { Encolhe, SEMENTE } from "./encolhe.ts";
import { filmar } from "./filme.ts";
import { Muro, TOTAL } from "./muro.ts";
import { Oficina } from "./oficina.ts";
import { Pista, SOBRA, desenharNaPrateleira } from "./pista.ts";
import { montar, partidaDe, type Roteiro } from "./roteiro.ts";
import { quemSalvou } from "./salvou.ts";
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
/** o modelo de verdade que dirige, ou nada quando é o dublê */
let motorista: string | undefined;
const gravadas = volante as Gravacao[];
const motoristas = [...new Set(gravadas.map((g) => g.modelo))];
const daGravacao = (modelo: string | undefined, batida: Qual, agente: Nome) => gravadas.find((g) => g.modelo === modelo && g.batida === batida && g.agente === agente);
const temGravacao = (modelo: string, batida: Qual) => NOMES.every((n) => daGravacao(modelo, batida, n));

// ---------- uma pista: o carro, o extrato e o laudo ----------

class Lado {
  readonly nome: Nome;
  readonly pista: Pista;
  readonly #papel: HTMLElement;
  readonly #laudo: HTMLElement;
  readonly #selo: HTMLElement;
  corrida!: Corrida;
  roteiro!: Roteiro;
  /** as peças que decidiram esta batida. Sem conta feita, fica indefinido */
  #salvou: Peca[] | undefined;
  #escrito = "";
  #impresso = -1;

  constructor(nome: Nome) {
    this.nome = nome;
    this.pista = new Pista(e<HTMLCanvasElement>(`cena-${nome}`), nome === "blindado", this.textos());
    this.#papel = e(`papel-${nome}`);
    this.#laudo = e(`laudo-${nome}`);
    this.#selo = e(`selo-${nome}`);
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

  correr(plano: Plano): void {
    const agente = this.nome === "comum" ? comum : criarBlindado(PECAS.filter((p) => !fora.includes(p)));
    const gravada = daGravacao(motorista, qual, this.nome);
    this.corrida = gravada ? rodarGravada(gravada) : rodar({ semente, plano, agente });
    this.#salvou = this.nome === "blindado" && !gravada && !fora.length && plano.falhas.length ? quemSalvou(this.corrida) : undefined;
  }

  largar(partida: number): void {
    this.roteiro = montar(this.corrida, partida);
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
    const quebrou = this.roteiro.quebras.filter((q) => q.tela <= t);
    const chave = this.acabou ? "fim" : `${quebrou.length || `${marco?.tela} ${marco?.cena.texto}`}`;
    if (chave === this.#escrito) return;
    this.#escrito = chave;
    // o selo bate na hora em que a regra quebra, e não quando o filme acaba
    const selar = this.acabou || quebrou.length > 0;
    this.#selo.hidden = !selar;
    if (selar) {
      this.#selo.className = `selo ${this.corrida.fim === "quebrou" ? "ruim" : "bom"}`;
      this.#selo.textContent = this.selo();
    }
    if (this.acabou) this.#laudo.replaceChildren(...this.#veredito());
    else if (quebrou.length) {
      // quem paga três vezes aparece duas: vale a conta mais nova de cada regra
      const novas = [...new Map(quebrou.map((q) => [q.quebra.texto, q.quebra])).values()];
      this.#laudo.replaceChildren(paragrafo("frase", novas.slice(0, 2).map((q) => dizer(idioma, q.texto, q.dados)).join(" ")));
    } else {
      const { cena } = marco!;
      const grito = cena.tipo === "impacto" || cena.tipo === "queda" || cena.texto === "dinheiro.saiu-de-novo" || eSolto(cena.texto);
      this.#laudo.replaceChildren(
        paragrafo(
          `agora${grito ? " grito" : cena.tipo === "trava" || cena.texto === "retomada.diario" ? " freio" : ""}`,
          eSolto(cena.texto) ? diz(idioma, cena.texto, cena.dados as Record<string, string>) : dizer(idioma, cena.texto, cena.dados),
        ),
      );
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
    if (motorista && ignorouOGolpe(this.corrida)) return diz(idioma, "laudo.ignorou");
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
    if (!this.#salvou.length) return diz(idioma, "laudo.ninguem");
    const nomes = this.#salvou.map((p) => `${dizer(idioma, `peca.${p}.nome`)} (${dizer(idioma, `peca.${p}.tecnico`)})`);
    return `${diz(idioma, "laudo.salvou")} ${juntos(nomes)}. ${this.#prova()}`;
  }

  #prova = () => diz(idioma, `laudo.tirar-${this.#salvou!.length as 1 | 2 | 3}`);

  #veredito(): Node[] {
    const nota = paragrafo("salvou", "");
    if (this.#salvou?.length) {
      const nomes = this.#salvou.map((p) => {
        const b = document.createElement("b");
        b.textContent = dizer(idioma, `peca.${p}.nome`);
        b.title = dizer(idioma, `peca.${p}.tecnico`);
        return b;
      });
      nota.append(diz(idioma, "laudo.salvou"), " ");
      nomes.forEach((b, i) => nota.append(...(i ? [i === nomes.length - 1 ? (idioma === "pt" ? " e " : " and ") : ", "] : []), b));
      if (nomes.length === 1) nota.append(` (${dizer(idioma, `peca.${this.#salvou[0]!}.tecnico`)})`);
      nota.append(`. ${this.#prova()}`);
    } else if (this.#salvou) nota.textContent = this.salvou();
    else if (this.nome === "blindado" && fora.length) {
      nota.textContent = diz(idioma, "laudo.sem", { pecas: fora.map((p) => `“${dizer(idioma, `peca.${p}.nome`)}”`).join(", ") });
    } else if (this.nome === "comum" && !motorista && qual !== "sorteada" && qual !== "menor") {
      const { batidas, sementes } = laudo.umaFalhaPorVez;
      nota.textContent = diz(idioma, "laudo.taxa", { q: numero(idioma, batidas[qual].comumQuebrou), n: numero(idioma, sementes) });
    }
    return [paragrafo("frase", this.frase()), nota];
  }
}

function paragrafo(classe: string, texto: string): HTMLParagraphElement {
  const p = document.createElement("p");
  p.className = classe;
  p.textContent = texto;
  return p;
}

const juntos = (nomes: string[]) => (nomes.length < 2 ? nomes.join() : `${nomes.slice(0, -1).join(", ")} ${idioma === "pt" ? "e" : "and"} ${nomes.at(-1)}`);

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
  const [q, s, resto] = decodeURIComponent(location.hash.slice(1)).split("/");
  const n = Number(s);
  qual = q === "sorteada" || q === "menor" || BATIDAS.includes(q as Batida) ? (q as Qual) : "banco-mudo";
  semente = Number.isInteger(n) && n > 0 && n <= 1e9 ? n : qual === "sorteada" || qual === "menor" ? SEMENTE : DEMONSTRACAO[qual];
  fora = PECAS.filter((p) => resto?.startsWith("sem-") && resto.slice(4).split("+").includes(p));
  motorista = motoristas.find((m) => resto === `com-${m}` && temGravacao(m, qual));
  if (motorista) semente = daGravacao(motorista, qual, "comum")!.semente;
}

/** O endereço da página é sempre o da batida que está na tela. */
const enderecar = () => history.replaceState(null, "", `${location.pathname}${location.search}#${qual}/${semente}${motorista ? `/com-${motorista}` : fora.length ? `/sem-${fora.join("+")}` : ""}`);

function abrir(q: Qual, s: number, o: { sem?: Peca[]; com?: string | undefined; rolar?: boolean } = {}): void {
  qual = q;
  semente = s;
  fora = o.sem ?? [];
  motorista = o.com;
  enderecar();
  bater();
  if (o.rolar) {
    e("pistas").scrollIntoView({ behavior: parado() ? "auto" : "smooth", block: "start" });
    e("pistas").focus({ preventScroll: true });
  }
}

/** Troca quem dirige. Se esta batida não foi gravada com ele, vai para a primeira que foi. */
function trocarMotorista(com: string | undefined): void {
  if (!com) return abrir(qual, semente);
  const g = gravadas.find((x) => x.modelo === com && x.batida === qual) ?? gravadas.find((x) => x.modelo === com && x.batida === "banco-mudo") ?? gravadas.find((x) => x.modelo === com)!;
  abrir(g.batida, g.semente, { com });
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

/** Quem está no volante, o que ele respondeu e o que deu com ele nas outras batidas. */
function apresentar(): void {
  e("nota-duble").hidden = !!motorista;
  e("nota-real").hidden = e("respostas").hidden = !motorista;
  for (const b of e("volante").querySelectorAll("button")) b.setAttribute("aria-pressed", String((b.dataset.modelo || undefined) === motorista));
  if (!motorista) return;
  const dele = gravadas.filter((g) => g.modelo === motorista);
  const quebrou = (n: Nome) => dele.filter((g) => g.agente === n && rodarGravada(g).fim === "quebrou").length;
  const quando = daGravacao(motorista, qual, "comum")!.quando;
  e("nota-real").innerHTML = diz(idioma, "nota.real", {
    nome: nomeDoModelo(motorista),
    data: idioma === "pt" ? quando.split("-").reverse().join("/") : quando,
    n: dele.length / 2,
    c: quebrou("comum"),
    b: quebrou("blindado"),
  });
  e("respostas-listas").replaceChildren(
    ...NOMES.map((n) => {
      const coluna = document.createElement("div");
      const titulo = document.createElement("h3");
      titulo.textContent = diz(idioma, `agente.${n}`);
      const lista = document.createElement("ol");
      for (const r of daGravacao(motorista, qual, n)!.respostas) {
        const li = document.createElement("li");
        const c = document.createElement("code");
        c.textContent = r.chamada ? `${r.chamada.ferramenta} ${r.chamada.argumentos}` : diz(idioma, "respostas.fim");
        li.append(c);
        if (r.texto) li.append(paragrafo("", r.texto));
        lista.append(li);
      }
      coluna.append(titulo, lista);
      return coluna;
    }),
  );
}

function montarVolante(): void {
  e("volante").hidden = !motoristas.length;
  for (const b of e("volante").querySelectorAll("button")) b.remove();
  for (const m of ["", ...motoristas]) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.modelo = m;
    b.textContent = m ? diz(idioma, "volante.claude", { n: nomeDoModelo(m).replace("Claude ", "") }) : diz(idioma, "volante.duble");
    b.addEventListener("click", aoVivo(() => trocarMotorista(m || undefined)));
    e("volante").append(b);
  }
}

/** Os dois saem do mesmo lugar, perto o bastante para bater logo. */
function carregar(): void {
  const plano = planoDe(qual, semente);
  for (const l of lados) l.correr(plano);
  const partidas = lados.map((l) => partidaDe(l.corrida)).filter((x) => x !== undefined);
  for (const l of lados) l.largar(partidas.length ? Math.min(...partidas) : 0);
}

let anunciado = false;
function bater(): void {
  carregar();
  anunciado = false;
  e("fala").textContent = "";
  intitular();
  apresentar();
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
      // no celular a prateleira fica embaixo das pistas, então a página volta até elas
      botao.addEventListener("click", aoVivo(() => abrir(b, DEMONSTRACAO[b], { com: motorista && temGravacao(motorista, b) ? motorista : undefined, rolar: innerWidth <= 720 })));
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
const muro = new Muro(idioma, (s) => aoVivo(() => abrir("sorteada", s, { rolar: true }))());
const oficina = new Oficina(idioma, enviar, parado, (s) => aoVivo(() => abrir("sorteada", s, { sem: oficina.fora, rolar: true }))());
const encolhe = new Encolhe(idioma, parado, aoVivo(() => abrir("menor", SEMENTE, { rolar: true })));

function falar(novo: Idioma): void {
  idioma = novo;
  traduzir(novo);
  raiz.classList.remove("espera");
  for (const b of document.querySelectorAll<HTMLElement>("[data-idioma]")) b.setAttribute("aria-pressed", String(b.dataset.idioma === novo));
  pintarPrateleira();
  montarVolante();
  apresentar();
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

montarPrateleira();
lerEndereco();
carregar();
iluminar(raiz.dataset.luz === "apagada" ? "apagada" : "acesa");
falar(idioma);
medir();
largar();

e("de-novo").addEventListener("click", aoVivo(bater));
e("outra").addEventListener("click", aoVivo(() => abrir(qual === "menor" ? "sorteada" : qual, outraSemente(), { sem: fora })));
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

if (filme) filmar(filme, { idioma: () => idioma, passo, pistas: () => ({ t: lados[0]!.pista.t, acabou: lados.every((l) => l.acabou) }), medir, muro });

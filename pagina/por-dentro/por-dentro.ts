/** A página de quem é da área: a oficina das nove proteções, a menor batida e as corridas gravadas. */
import volante from "../../dados/volante.json" with { type: "json" };
import { nomeDoModelo, type Gravacao } from "../../src/gravado.ts";
import { Encolhe, SEMENTE } from "../encolhe.ts";
import { e, escuro, idiomaDaPagina, ligarChaves, quieto } from "../galpao.ts";
import { FRASES } from "../historia.ts";
import { Oficina } from "../oficina.ts";
import { diz } from "../textos.ts";
import type { Lote, Pedido } from "../trabalhador.ts";
import type { Idioma } from "../../src/textos.ts";

const parado = () => quieto.matches;
/** Toda batida é vista na pista da primeira página. */
const verNaPista = (endereco: string) => location.assign(`../#${endereco}`);

let trabalhador: Worker | undefined;
function enviar(p: Pedido): void {
  if (!trabalhador) {
    trabalhador = new Worker(new URL("../trabalhador.ts", import.meta.url), { type: "module" });
    trabalhador.addEventListener("message", (m: MessageEvent<Lote>) => m.data.tipo === "oficina" && oficina.receber(m.data));
  }
  trabalhador.postMessage(p);
}

const oficina = new Oficina(idiomaDaPagina(), enviar, parado, (s) => verNaPista(`sorteada/${s}${oficina.fora.length ? `/sem-${oficina.fora.join("+")}` : ""}`));
const encolhe = new Encolhe(idiomaDaPagina(), parado, () => verNaPista(`menor/${SEMENTE}`));

/** O que um modelo de verdade respondeu, com o link para ver a corrida. Sem gravação, a página diz que não há. */
function listarGravadas(idioma: Idioma): void {
  const gravadas = volante as Gravacao[];
  e("gravadas").hidden = !gravadas.length;
  e("real-falta").hidden = !!gravadas.length;
  e("gravadas").replaceChildren(
    ...gravadas.map((g) => {
      const li = document.createElement("li");
      const ver = document.createElement("a");
      ver.href = `../#${g.batida}/${g.semente}/com-${g.modelo}`;
      ver.textContent = diz(idioma, "gravada.linha", {
        modelo: nomeDoModelo(g.modelo),
        data: idioma === "pt" ? g.quando.split("-").reverse().join("/") : g.quando,
        batida: `${FRASES[g.batida].nome[idioma === "pt" ? 0 : 1]}, ${diz(idioma, `muro.${g.agente}`)}`,
      });
      const linhas = g.respostas.map((r) => Object.assign(document.createElement("code"), { textContent: r.chamada ? `${r.chamada.ferramenta} ${r.chamada.argumentos}` : diz(idioma, "gravada.fim") }));
      li.append(ver, ...linhas);
      return li;
    }),
  );
}

ligarChaves(
  (idioma) => {
    oficina.falar(idioma);
    encolhe.falar(idioma);
    listarGravadas(idioma);
  },
  () => oficina.iluminar(escuro()),
);
new ResizeObserver(() => {
  encolhe.pintar();
  oficina.elevador.desenhar();
}).observe(document.body);
void document.fonts.ready.then(() => {
  encolhe.pintar();
  oficina.elevador.desenhar();
});

const chegou = new IntersectionObserver(
  (vistos) => {
    if (!vistos.some((v) => v.isIntersecting)) return;
    chegou.disconnect();
    oficina.bater();
  },
  { rootMargin: "120px" },
);
chegou.observe(e("elevador"));

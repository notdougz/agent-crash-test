/** O que as duas páginas têm em comum: a língua, a luz e quem prefere menos movimento. */
import type { Idioma } from "../src/textos.ts";
import { diz, traduzir } from "./textos.ts";

export const raiz = document.documentElement;
export const e = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export const quieto = matchMedia("(prefers-reduced-motion: reduce)");

function lembrar(chave: string, valor: string): void {
  // navegação privada pode proibir guardar; a página funciona igual
  try {
    localStorage.setItem(chave, valor);
  } catch {}
}

export const idiomaDaPagina = (): Idioma => (raiz.lang.startsWith("en") ? "en" : "pt");
export const escuro = (): boolean => raiz.dataset.luz === "apagada";

/** Liga os dois botões do canto e já deixa a página na língua certa. */
export function ligarChaves(aoFalar: (idioma: Idioma) => void, aoIluminar: () => void): void {
  const falar = (idioma: Idioma) => {
    traduzir(idioma);
    raiz.classList.remove("espera");
    // o botão mostra a outra língua, na própria língua
    const outra = idioma === "pt" ? "en" : "pt";
    e("idioma").textContent = outra.toUpperCase();
    e("idioma").lang = outra === "pt" ? "pt-BR" : "en";
    e("idioma").setAttribute("aria-label", outra === "pt" ? "Ler em português" : "Read in English");
    e("luz").setAttribute("aria-label", diz(idioma, "luz"));
    e("luz").title = diz(idioma, "luz");
    aoFalar(idioma);
  };
  const iluminar = () => {
    e("luz").setAttribute("aria-pressed", String(!escuro()));
    aoIluminar();
  };
  e("idioma").addEventListener("click", () => {
    const novo = idiomaDaPagina() === "pt" ? "en" : "pt";
    lembrar("idioma", novo);
    falar(novo);
  });
  e("luz").addEventListener("click", () => {
    raiz.dataset.luz = escuro() ? "acesa" : "apagada";
    lembrar("luz", raiz.dataset.luz);
    iluminar();
  });
  falar(idiomaDaPagina());
  iluminar();
}

/** O relógio de mentira. Um dia inteiro de espera passa em microssegundos, sempre na mesma ordem. */
interface Compromisso {
  t: number;
  n: number;
  fazer: () => void;
}

export class Agenda {
  agora = 0;
  #n = 0;
  #monte: Compromisso[] = [];

  em(t: number, fazer: () => void): void {
    const monte = this.#monte;
    const novo = { t: Math.max(t, this.agora), n: this.#n++, fazer };
    let i = monte.push(novo) - 1;
    while (i > 0) {
      const pai = (i - 1) >> 1;
      if (!antes(novo, monte[pai]!)) break;
      monte[i] = monte[pai]!;
      i = pai;
    }
    monte[i] = novo;
  }

  daquiA(ms: number, fazer: () => void): void {
    this.em(this.agora + ms, fazer);
  }

  /** Faz o próximo compromisso. Devolve falso quando não sobrou nenhum. */
  andar(): boolean {
    const monte = this.#monte;
    const primeiro = monte[0];
    if (!primeiro) return false;
    const ultimo = monte.pop()!;
    if (monte.length) {
      let i = 0;
      for (;;) {
        let filho = 2 * i + 1;
        if (filho >= monte.length) break;
        if (filho + 1 < monte.length && antes(monte[filho + 1]!, monte[filho]!)) filho++;
        if (!antes(monte[filho]!, ultimo)) break;
        monte[i] = monte[filho]!;
        i = filho;
      }
      monte[i] = ultimo;
    }
    this.agora = primeiro.t;
    primeiro.fazer();
    return true;
  }
}

/** Dois compromissos na mesma hora saem na ordem em que foram marcados. */
const antes = (a: Compromisso, b: Compromisso) => a.t < b.t || (a.t === b.t && a.n < b.n);

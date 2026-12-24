/**
 * Qual peça evitou o estrago. Não é opinião: a mesma batida roda de novo sem cada peça, e a
 * resposta é o menor conjunto que precisa sair para o blindado quebrar também.
 */
import { PECAS, criarBlindado, type Peca } from "../src/blindado.ts";
import { rodar, type Corrida } from "../src/simulador.ts";

/** A peça que aparece agindo na fita. */
const AGIU: Record<string, Peca> = {
  "trava.duvida": "duvida",
  "trava.chave": "chave",
  "lease.ocupado": "lease",
  "lease.perdeu-a-vez": "lease",
  "trava.ficha-velha": "lease",
  "trava.aprovacao-venceu": "aprovacao",
  "trava.isolamento": "isolamento",
  "trava.proibida": "isolamento",
  "trava.nao-existe": "conferencia",
  "trava.json": "conferencia",
  "trava.conferencia": "conferencia",
  "trava.nao-terminou": "conferencia",
  "trava.em-circulo": "limite",
  "retomada.diario": "diario",
  "trava.ja-pagou": "diario",
};

export interface Salvou {
  /** a peça que se vê trabalhando, quando há uma */
  peca: Peca;
  /** o menor grupo de peças que, tirado, faz este carro quebrar. Vazio quando nem três bastam */
  tirar: Peca[];
}

export function quemSalvou(c: Corrida): Salvou | undefined {
  if (c.fim === "quebrou") return undefined;
  const quebra = (fora: readonly Peca[]) =>
    rodar({ semente: c.semente, plano: c.plano, agente: criarBlindado(PECAS.filter((p) => !fora.includes(p))), gravarFita: false }).fim === "quebrou";
  const tirar = menorGrupo(quebra) ?? [];
  const naFita: Peca[] = [];
  let voltou = false;
  for (const { texto } of c.fita) {
    // reler o diário só conta como socorro quando o trabalho caiu ou foi entregue de novo
    if (texto === "queda.morreu" || texto === "batida.congelou" || texto === "batida.entrega-dupla") voltou = true;
    const p = texto === "retomada.diario" && !voltou ? undefined : AGIU[texto];
    if (p && !naFita.includes(p)) naFita.push(p);
  }
  // sem nada na fita, vale a peça mais específica do grupo: diário e chave ajudam em quase tudo
  const peca = naFita.find((p) => tirar.includes(p)) ?? naFita[0] ?? tirar.find((p) => p !== "diario" && p !== "chave") ?? tirar[0];
  return peca && { peca, tirar };
}

/** Uma peça, depois todas as duplas, depois todos os trios. Mais que isso já não cabe em uma frase. */
function menorGrupo(quebra: (fora: readonly Peca[]) => boolean): Peca[] | undefined {
  const n = PECAS.length;
  for (const a of PECAS) if (quebra([a])) return [a];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (quebra([PECAS[i]!, PECAS[j]!])) return [PECAS[i]!, PECAS[j]!];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) if (quebra([PECAS[i]!, PECAS[j]!, PECAS[k]!])) return [PECAS[i]!, PECAS[j]!, PECAS[k]!];
  return undefined;
}

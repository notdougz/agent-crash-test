/**
 * Sorteio com semente. A mesma semente dá a mesma sequência em qualquer computador, e é isso que
 * permite repetir uma batida: guardar um número é guardar a execução inteira.
 *
 * Cada assunto (falhas, atrasos, modelo, pessoa) tem a própria sequência. Assim, tirar uma falha
 * do plano não muda o sorteio das outras.
 */
export interface Sorteio {
  /** de 0 até quase 1 */
  numero(): number;
  /** número inteiro, com as duas pontas incluídas */
  inteiro(de: number, ate: number): number;
  chance(p: number): boolean;
  um<T>(opcoes: readonly T[]): T;
}

/** Quatro números de 32 bits a partir de um texto (cyrb128). */
function espalhar(texto: string): [number, number, number, number] {
  let a = 1779033703;
  let b = 3144134277;
  let c = 1013904242;
  let d = 2773480762;
  for (let i = 0; i < texto.length; i++) {
    const k = texto.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067);
    b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213);
    d = a ^ Math.imul(d ^ k, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067);
  b = Math.imul(d ^ (b >>> 22), 2869860233);
  c = Math.imul(a ^ (c >>> 17), 951274213);
  d = Math.imul(b ^ (d >>> 19), 2716044179);
  a ^= b ^ c ^ d;
  return [a >>> 0, (b ^ a) >>> 0, (c ^ a) >>> 0, (d ^ a) >>> 0];
}

export function criarSorteio(semente: number, assunto: string): Sorteio {
  let [a, b, c, d] = espalhar(`${assunto}:${semente}`);
  const numero = () => {
    // sfc32
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) numero();
  return {
    numero,
    inteiro: (de, ate) => de + Math.floor(numero() * (ate - de + 1)),
    chance: (p) => numero() < p,
    um: (opcoes) => opcoes[Math.floor(numero() * opcoes.length)]!,
  };
}

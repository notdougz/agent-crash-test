/**
 * SHA-256 sem espera. O navegador só oferece a versão assíncrona, e o simulador precisa da
 * resposta na hora. O teste compara com a do Node.
 */
const K = new Uint32Array(64);
const INICIO = new Uint32Array(8);
{
  // as constantes são os primeiros 32 bits da parte quebrada das raízes dos primeiros 64 primos
  let n = 0;
  for (let p = 2; n < 64; p++) {
    let primo = true;
    for (let q = 2; q * q <= p; q++) if (p % q === 0) primo = false;
    if (!primo) continue;
    const parte = (x: number) => ((x - Math.floor(x)) * 4294967296) >>> 0;
    if (n < 8) INICIO[n] = parte(Math.sqrt(p));
    K[n++] = parte(Math.cbrt(p));
  }
}

const girar = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const blocos = new Uint8Array((((bytes.length + 8) >> 6) + 1) << 6);
  blocos.set(bytes);
  blocos[bytes.length] = 0x80;
  const vista = new DataView(blocos.buffer);
  vista.setUint32(blocos.length - 4, bytes.length * 8);
  const h = Uint32Array.from(INICIO);
  const w = new Uint32Array(64);
  for (let bloco = 0; bloco < blocos.length; bloco += 64) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(bloco + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15]!;
      const y = w[i - 2]!;
      w[i] = (w[i - 16]! + (girar(x, 7) ^ girar(x, 18) ^ (x >>> 3)) + w[i - 7]! + (girar(y, 17) ^ girar(y, 19) ^ (y >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, z] = h as unknown as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (girar(e, 6) ^ girar(e, 11) ^ girar(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
      const t2 = ((girar(a, 2) ^ girar(a, 13) ^ girar(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      z = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    for (const [i, v] of [a, b, c, d, e, f, g, z].entries()) h[i] = h[i]! + v;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, "0")).join("");
}

/** Impressão digital do que vai ser pago. Muda um centavo ou um dígito da conta, muda a digital. */
export const digital = (c: { pedido: string; valor: number; conta: string }) => sha256(JSON.stringify([c.pedido, c.valor, c.conta])).slice(0, 12);

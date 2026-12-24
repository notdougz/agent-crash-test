/**
 * A filmagem: `?filme=1` tira os botões e entrega o relógio para quem grava. `avancar(33.3)` anda tudo,
 * inclusive o que o CSS anima. A história é a mesma da página, um pouco mais devagar, e o quadro
 * final fica parado o tempo de ler.
 */
const DEVAGAR = 1.18;
const LEITURA_DO_FIM = 6500;

interface Set {
  passo: (ms: number) => void;
  acabou: () => boolean;
}

export function filmar({ passo, acabou }: Set): void {
  let total = 0;
  let parada = 0;
  const presas = new WeakSet<Animation>();
  const prender = (ms: number) => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = presas.has(a) ? Number(a.currentTime ?? 0) + ms : 0;
      presas.add(a);
    }
  };
  const avancar = (ms: number) => {
    total += ms;
    if (acabou()) parada += ms;
    passo(ms / DEVAGAR);
    prender(ms);
    return { t: Math.round(total), acabou: parada >= LEITURA_DO_FIM };
  };
  prender(0);
  Object.assign(window, { avancar });
}

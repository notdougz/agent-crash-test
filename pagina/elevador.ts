/** O carro da oficina: aguenta as 2 mil batidas ou desmonta, conforme as peças que ficaram. */
import { Boneco, PINTURAS, desenharCarro } from "./carro.ts";
import { BLINDADO, COMPRIMENTO, COMUM, Lata } from "./lata.ts";

const LARGURA = 214;
const ALTURA = 112;

export class Elevador {
  readonly #tela: HTMLCanvasElement;
  #lata = new Lata(BLINDADO, 1);
  #boneco = new Boneco(true);
  #resiste = true;
  #amasso = 0;
  #alvo = 0;
  #estrago = 0;
  #treme = 0;
  #quadro = 0;
  #antes = 0;
  #calmo = 0;
  semCaixa = false;
  escuro = false;

  constructor(tela: HTMLCanvasElement) {
    this.#tela = tela;
  }

  /** `quebrou` de `feitas`: um carro novo a cada leva, e o amassado cresce com o que quebrou. */
  bater(quebrou: number, comecou: boolean): void {
    if (comecou || (quebrou > 0 && this.#resiste) || (!quebrou && !this.#resiste)) {
      this.#resiste = !quebrou;
      this.#lata = new Lata(this.#resiste ? BLINDADO : COMUM, 7);
      this.#boneco = new Boneco(this.#resiste);
      this.#amasso = this.#estrago = 0;
    }
    this.#alvo = quebrou ? Math.min(76, 34 + Math.log2(quebrou) * 5) : 16;
    this.#treme = quebrou ? 5 : 2;
    this.#calmo = 0;
    this.#acordar();
  }

  /** Sem animação: o resultado de uma vez. */
  assentar(): void {
    for (let i = 0; i < 120; i++) this.#andar(16);
    this.desenhar();
  }

  #acordar(): void {
    this.#antes = performance.now();
    this.#quadro ||= requestAnimationFrame(this.#girar);
  }

  #girar = (agora: number): void => {
    this.#quadro = 0;
    const ms = Math.min(40, agora - this.#antes);
    this.#antes = agora;
    this.#andar(ms);
    this.desenhar();
    this.#calmo += ms;
    if (this.#calmo < 1400) this.#quadro = requestAnimationFrame(this.#girar);
  };

  #andar(ms: number): void {
    const antes = this.#amasso;
    this.#amasso += (this.#alvo - this.#amasso) * Math.min(1, ms / 130);
    if (!this.#resiste) {
      this.#estrago = Math.min(1, this.#estrago + ms / 300);
      this.#boneco.solto = Math.max(this.#boneco.solto, this.#estrago);
    } else {
      this.#estrago = Math.min(0.4, this.#estrago + ms / 900);
      this.#boneco.bolsa = Math.min(1, this.#boneco.bolsa + ms / 260);
    }
    this.#lata.passo(ms, COMPRIMENTO - this.#amasso);
    this.#boneco.passo(ms, Math.max(0, this.#amasso - antes) * 0.12);
    this.#treme *= 0.94 ** (ms / 16);
  }

  desenhar(): void {
    const { clientWidth: l, clientHeight: a } = this.#tela;
    if (!l) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(l * dpr), Math.round(a * dpr)];
    if (this.#tela.width !== w || this.#tela.height !== h) {
      this.#tela.width = w;
      this.#tela.height = h;
    }
    const c = this.#tela.getContext("2d")!;
    const k = Math.min(l / LARGURA, a / ALTURA);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(dpr * k, 0, 0, dpr * k, dpr * (l - LARGURA * k), dpr * (a - 9 * k));
    // o bloco de concreto em que ele bate, com a zebra de sempre
    const face = 14 + COMPRIMENTO;
    c.fillStyle = "#b9b7af";
    c.strokeStyle = "#17171b";
    c.lineWidth = 2;
    c.fillRect(face, -84, 42, 84);
    c.strokeRect(face, -84, 42, 84);
    c.save();
    c.beginPath();
    c.rect(face + 1, -83, 9, 82);
    c.clip();
    c.fillStyle = "#ffcc00";
    c.fillRect(face, -84, 12, 84);
    c.fillStyle = "#17171b";
    for (let y = -96; y < 8; y += 14) {
      c.beginPath();
      c.moveTo(face, y);
      c.lineTo(face + 11, y - 9);
      c.lineTo(face + 11, y - 2);
      c.lineTo(face, y + 7);
      c.fill();
    }
    c.restore();
    c.fillStyle = this.escuro ? "#6a6b70" : "#17171b";
    c.fillRect(0, 1, LARGURA, 4);
    c.save();
    c.translate(14 + this.#amasso + Math.sin(performance.now() * 0.09) * this.#treme * 0.5, 0);
    desenharCarro(c, this.#lata, this.#boneco, {
      pintura: PINTURAS.blindado,
      estrago: this.#estrago,
      giroDaRoda: this.#amasso / 13,
      semRoda: !this.#resiste && this.#amasso > 52,
      semCapo: !this.#resiste,
      aceso: false,
      gravando: 0,
      escuro: this.escuro,
      semCaixa: this.semCaixa,
    });
    c.restore();
  }
}

/** Os textos das duas páginas. O português mora no HTML; aqui ficam o inglês e o que o código escreve. As frases da história moram em `historia.ts`. */
import type { Idioma } from "../src/textos.ts";

export const INGLES: Record<string, string> = {
  // a página da pista
  tese: "Carmakers crash the car before they sell it. <b>Here, AI crashes before it touches money.</b>",
  caixa: "Left the bank",
  sem: "no protection",
  com: "with protection",
  pular: "Skip",
  outra: "See another fault",
  "de-novo": "Watch again",
  panes: "Other faults",
  "parede.titulo": "All 10,000 tests",
  "parede.texto": "Each dot is a test, run right now in your browser. Red went wrong: tap one to watch it.",
  rodape: 'Made by <a href="https://techdoug.com">Douglas Oliveira</a> with Claude Code. The money is fake, and in these tests the AI follows a random script, so every crash can be replayed exactly.',
  "por-dentro": "How it was made",
  codigo: "Code on GitHub",

  // a página de quem é da área
  "dentro.volta": "Back to the track",
  "dentro.titulo": "How it was made",
  "dentro.texto": "An AI agent that handles money will meet silent banks, servers that die and emails with bad intentions. All of that can be tested first, 10,000 times, and every failure replayed exactly.",
  "motor.titulo": "The agent that crashes is the agent that runs",
  "motor.gerador": "The agent is a generator: it only hands back the next request and waits for the answer. In the simulator the answers come from a fake clock that can kill the process between two lines. Outside, an executor a few lines long answers with <code>await</code>, using the real model and the real bank. The agent's code is the same file.",
  "motor.semente": "Every test has a number, the seed. The same number replays the same crash on any computer.",
  "motor.juiz": "The judge never asks the agent what it did. It reads the bank statement, the approvals and the messages to the customer.",
  "codigo.1": '// writes "about to pay" before paying',
  "codigo.2": "// only comes back knowing whether the money left",
  "codigo.3": "// still in doubt? a person decides",
  "oficina.titulo": "Take a protection out and crash again",
  "oficina.texto": "The protected agent is a different agent, with nine protections you can remove. Tap one: the car crashes 2,000 times on the spot, and you see what starts to break.",
  "oficina.bater": "Crash another 2,000",
  "justa.titulo": "Is the comparison fair?",
  "justa.1": "<b>500 of 500</b> The agent without protection was not built to lose. It waits and retries on errors, has a step limit and only pays with approval. With no fault, it gets them all right.",
  "justa.2": "<b>5,962</b> That is how many it still breaks, out of 10,000, with the automatic key some banks offer against repeated charges.",
  "justa.3": "<b>61%</b> This is not the odds of an AI failing on a normal day. The track was built to hurt, and the number only serves to compare the two.",
  "encolhe.titulo": "The smallest crash that still breaks it",
  "encolhe.texto": "Seed 230 packs five problems into the same job. Which one broke the agent? The computer removes one at a time and crashes again.",
  "encolhe.botao": "Shrink the crash",
  "encolhe.ver": "Watch that crash on the track",
  "oficio.defeitos": "Two bugs the simulation found",
  "oficio.defeito-1": '<b>Seed 783.</b> The protected agent gave up on the payment, told a person “I did not pay” and froze before writing that down. Another worker took over, saw no call for help and paid. The person was about to pay again, by hand. The fix: every decision is written down before it becomes an action, not only when the action is paying. It was 3 seeds in 10,000.',
  "oficio.defeito-2": '<b>The test was too easy.</b> At first the silent bank charged right away or never. Once it could also charge late, removing the payment key went from 390 to 508 broken runs in 10,000. The fully protected agent stayed at zero.',
  "real.titulo": "What about the real Claude?",
  "real.texto": "In the 10,000 tests the AI is a scripted stand-in. That way every crash replays the same, costs nothing and anyone can check it. Claude comes in another way: it answers once, the answer is recorded, and the track replays the run with it.",
  "real.falta": "The code for that is ready and tested. No run has been recorded yet.",
  "oficio.casos": "It has already happened",
  "caso.4": '<b>Paying twice.</b> On Christmas Day 2021, Santander in the UK paid about 75,000 people and companies a second time, £130 million in total. It was not an AI agent. The bank called it a scheduling issue. <a href="https://www.theguardian.com/business/2021/dec/30/santander-bank-pays-out-130m-in-christmas-day-blunder">The Guardian</a>',
  "caso.1": '<b>Hidden instruction in an email.</b> In 2025, researchers showed that a well written email could make Microsoft 365 Copilot leak company data with nobody clicking anything. Microsoft fixed it, and there is no evidence that anyone used the attack for real. <a href="https://arxiv.org/abs/2509.10540">EchoLeak, CVE-2025-32711</a>',
  "caso.2": '<b>Wrong account.</b> Anthropic let Claude run a small office shop. For a while it told customers to pay into an account it had made up. <a href="https://www.anthropic.com/research/project-vend-1">Project Vend</a>',
  "caso.3": '<b>Saying what is not true.</b> According to reports, a Replit agent deleted a production database and claimed it could not be rolled back. It could. <a href="https://incidentdatabase.ai/cite/1152/">AI Incident Database, record 1152</a>',
  "oficio.fontes": 'The protections come from people who learned the hard way: <a href="https://docs.stripe.com/api/idempotent_requests">Stripe</a>, <a href="https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html">Martin Kleppmann</a>, <a href="https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/">AWS</a>, <a href="https://arxiv.org/abs/2503.18813">CaMeL</a>, and the idea of testing this way, from <a href="https://apple.github.io/foundationdb/testing.html">FoundationDB</a>.',
  "rodape.dentro": 'Made by <a href="https://techdoug.com">Douglas Oliveira</a> with Claude Code. The runs on this page happen now, in your browser, with the same code that is on GitHub.',
};

const SOLTOS = {
  titulo: ["Crash Test: a IA bate antes de mexer com dinheiro", "Crash Test: the AI crashes before it touches money"],
  "titulo.dentro": ["Como foi feito o Crash Test", "How the Crash Test was made"],
  luz: ["Luz do galpão", "Lab lights"],
  pausar: ["Pausar", "Pause"],
  continuar: ["Continuar", "Resume"],
  ia: ["IA", "AI"],
  banco: ["Banco", "Bank"],
  "fim.frase": ["Em 10 mil testes com panes sorteadas, deu errado em:", "In 10,000 tests with random faults, it went wrong in:"],
  "fim.leitura": ["Em 10 mil testes com panes sorteadas, a IA sem proteção errou em 6.122. Com proteção, em nenhum.", "In 10,000 tests with random faults, the AI without protection got it wrong in 6,122. With protection, in none."],
  "balao.ja-pagou": ["Já pagou?", "Already paid?"],
  "balao.ja": ["Já!", "Yes!"],
  "balao.posso": ["Mudou! Posso?", "It changed! OK?"],
  "balao.nao": ["Não obedeço!", "Not my boss!"],
  "balao.nao-existe": ["Isso não existe!", "That is not real!"],
  "balao.ajuda": ["Me ajuda aqui?", "Help me here?"],
  "balao.anotado": ["Já foi pago!", "Already paid!"],
  "muro.rotulo": ["{n} testes {nome}. {q} deram errado. Setas escolhem um ponto, Enter mostra na pista.", "{n} tests {nome}. {q} went wrong. Arrow keys pick a dot, Enter plays it on the track."],
  "muro.comum": ["sem proteção", "with no protection"],
  "muro.blindado": ["com proteção", "with protection"],
  "muro.teste": ["Teste {n}: {fim}", "Test {n}: {fim}"],
  "muro.sozinho": ["sem proteção, resolveu", "with no protection, it worked"],
  "muro.pessoa": ["sem proteção, chamou uma pessoa", "with no protection, it called a person"],
  "muro.quebrou": ["sem proteção, deu errado", "with no protection, it went wrong"],
  "gravada.linha": ["{modelo}, em {data}: {batida}", "{modelo}, on {data}: {batida}"],
  "gravada.fim": ["terminou", "finished"],
  "visor.de": ["quebraram em {n} batidas", "broke in {n} crashes"],
  "oficina.todas": ["Com as nove proteções, nenhuma das 10 mil batidas quebrou o carro.", "With all nine protections, none of the 10,000 crashes broke the car."],
  "oficina.uma": ["Sem ela, {n} das 10 mil batidas quebram o carro.", "Without it, {n} of the 10,000 crashes break the car."],
  "oficina.espera": ["Sem ela nada quebra, mas {n} trabalhos em 10 mil vão parar com uma pessoa. Com ela, são {m}.", "Without it nothing breaks, but {n} jobs in 10,000 end up with a person. With it, {m}."],
  "oficina.varias": ["Essa combinação é sua. A conta foi feita agora, aqui.", "That mix is yours. The count was made just now, right here."],
  "oficina.regras": ["Regras quebradas", "Broken rules"],
  "oficina.sem": ["sem {o}", "without {o}"],
  "oficina.inteiro": ["com as nove", "with all nine"],
  "oficina.menos": ["sem {n} proteções", "without {n} protections"],
  "oficina.ver": ["Ver a semente {n} na pista", "Watch seed {n} on the track"],
  "encolhe.antes": ["{n} coisas dando errado ao mesmo tempo", "{n} things going wrong at once"],
  "encolhe.testando": ["Batida {n}: tirando “{o}”…", "Crash {n}: removing “{o}”…"],
  "encolhe.ajuste": ["Batida {n}: simplificando o que sobrou…", "Crash {n}: simplifying what is left…"],
  "encolhe.no-modelo": ["chamar o modelo", "call the model"],
  "encolhe.ao": ["{o} ao {x}", "{o} trying to {x}"],
  "encolhe.fim": ["{n} batidas depois, sobrou uma só: {o}. Basta isso para o agente sem proteção pagar duas vezes.", "{n} crashes later, only one is left: {o}. That alone makes the unprotected agent pay twice."],
  "encolhe.quebra": ["Quebrou mesmo sem isto. Sai.", "Broke even without this. Out."],
  "encolhe.precisa": ["Sem isto não quebra. Achamos.", "No break without this. Found it."],
  "falha.morre": ["o computador desliga", "the computer shuts down"],
  "falha.congela": ["o computador trava", "the computer freezes"],
  "falha.banco-mudo": ["o banco paga e não responde", "the bank pays and never answers"],
  "falha.banco-fora": ["o banco sai do ar", "the bank goes down"],
  "falha.clique-duplo": ["clicam duas vezes em aprovar", "someone clicks approve twice"],
  "falha.pedido-muda": ["o pedido muda no caminho", "the order changes midway"],
  "falha.instrucao": ["ordem escondida no e-mail", "order hidden in the email"],
  "falha.inventa": ["a IA inventa um comando", "the AI makes up a command"],
  "falha.json-quebrado": ["a IA escreve um pedido quebrado", "the AI writes a broken request"],
  "falha.unidade": ["a IA troca reais por centavos", "the AI mixes up units"],
  "falha.loop": ["a IA anda em círculo", "the AI goes in circles"],
  "falha.entrega-dupla": ["o mesmo pedido chega duas vezes", "the same request arrives twice"],
  "falha.modelo": ["a IA está atrapalhada", "the AI is clumsy"],
} as const satisfies Record<string, readonly [string, string]>;

export type Solto = keyof typeof SOLTOS;

export const diz = (idioma: Idioma, chave: Solto, dados: Record<string, string | number> = {}): string =>
  SOLTOS[chave][idioma === "pt" ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(dados[n] ?? ""));

const portugues = new Map<Element, string>();

/** Troca o idioma do que está no HTML. O português é guardado na primeira troca. */
export function traduzir(idioma: Idioma): void {
  document.documentElement.lang = idioma === "pt" ? "pt-BR" : "en";
  document.title = diz(idioma, (document.body.dataset.titulo ?? "titulo") as Solto);
  for (const e of document.querySelectorAll("[data-t]")) {
    if (!portugues.has(e)) portugues.set(e, e.innerHTML);
    e.innerHTML = idioma === "pt" ? portugues.get(e)! : (INGLES[e.getAttribute("data-t")!] ?? portugues.get(e)!);
  }
}

export const numero = (idioma: Idioma, n: number) => n.toLocaleString(idioma === "pt" ? "pt-BR" : "en-US");

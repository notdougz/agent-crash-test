/** Os textos da página. O português mora no HTML; aqui ficam o inglês e o que o código escreve. */
import type { Idioma } from "../src/textos.ts";

export const INGLES: Record<string, string> = {
  pular: "Skip to the track",
  tese: "Two AI agents get the same task: <b>refund a customer</b>. Halfway there, the same crash. Which one pays twice?",
  luz: "Lab lights",
  escolha: "Pick the crash",
  "de-novo": "Crash again",
  outra: "Another seed",
  copiar: "Copy the link to this crash",
  "nota-semente": "The seed is the number that decides every detail of the crash. The same number replays the same crash, letter by letter. “Another seed” looks for one that breaks the ordinary agent.",
  comum: "Ordinary agent",
  blindado: "Armored agent",
  "parede.titulo": "10,000 crashes, right now, in your browser",
  "parede.texto": "Each dot is a full run with random faults: from none to four in the same job. Tap a red dot to watch that crash on the track.",
  "parede.quebrou": "broke a rule (paid wrong, lied or vanished)",
  "parede.pessoa": "called a person",
  "parede.sozinho": "solved it alone",
  "parede.honesto": "This track was built to hurt. The rate measures the gap between two agents under the same beating, not what happens on a normal day at a store.",
  "oficina.titulo": "Take a part out and crash again",
  "oficina.texto": "The armored agent is the ordinary one plus nine safety parts. Tap a part to take it out: the car crashes 2,000 seeds on the spot, and you see what starts breaking again.",
  "oficina.bater": "Crash another 2,000",
  "encolhe.titulo": "The smallest crash that still breaks it",
  "encolhe.texto": "Seed 230 packs a clumsy model and four faults into the same job. Which one broke the agent? The computer removes one at a time, crashes again, and keeps the cut only if it still breaks.",
  "encolhe.botao": "Shrink the crash",
  "encolhe.ver": "Watch that crash on the track",
  "oficio.titulo": "For people in the field",
  "oficio.gerador": "The agent that crashes is the agent that runs",
  "oficio.gerador-texto": "The agent is a generator: it only hands back the next request and waits for the answer. In the simulator the answers come from a fake clock that can kill the process between two lines. Outside, an executor a few lines long answers with <code>await</code>, using the real model and the real bank. The agent's code is the same file.",
  "codigo.1": '// writes "about to pay" before paying',
  "codigo.2": "// only comes back knowing whether the money left",
  "codigo.3": "// still in doubt? a person decides",
  "oficio.defeitos": "Two bugs the simulation found",
  "oficio.defeito-1": '<b>Seed 783.</b> The armored agent gave up on the payment, told a person “I did not pay” and froze before writing that down. Another worker took over, saw no call for help and paid. The person was about to pay again, by hand. The fix: every decision is written down before it becomes an action, not only when the action is paying. It was 3 seeds in 10,000.',
  "oficio.defeito-2": '<b>The test was too easy.</b> At first the silent bank charged right away or never. Once it could also charge late, removing the payment key went from 390 to 508 broken runs in 10,000. The full armored agent stayed at zero.',
  "oficio.casos": "It has already happened",
  "caso.1": '<b>Hidden instruction in an email.</b> In 2025, researchers showed that a well written email made Microsoft 365 Copilot leak company data with nobody clicking anything. Microsoft fixed it and said it saw no real use. <a href="https://arxiv.org/abs/2509.10540">EchoLeak, CVE-2025-32711</a>',
  "caso.2": '<b>Wrong account.</b> Anthropic let Claude run a small office shop. For a while it told customers to pay into an account it had made up. <a href="https://www.anthropic.com/research/project-vend-1">Project Vend</a>',
  "caso.3": '<b>Saying what is not true.</b> According to reports, a Replit agent deleted a production database and claimed, wrongly, that it could not be rolled back. <a href="https://incidentdatabase.ai/cite/1152/">AI Incident Database, record 1152</a>',
  "oficio.fontes": 'The parts come from people who already got hurt: <a href="https://docs.stripe.com/api/idempotent_requests">Stripe</a>, <a href="https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html">Martin Kleppmann</a>, <a href="https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/">AWS</a>, <a href="https://arxiv.org/abs/2503.18813">CaMeL</a>, and the idea of testing this way, from <a href="https://apple.github.io/foundationdb/testing.html">FoundationDB</a>.',
  "rodape.1": "The AI model on this page is a stunt double: it follows a seeded script, so the same crash always replays. The money is fake too.",
  "rodape.2": 'Made by <a href="https://techdoug.com">Douglas Oliveira</a> with Claude Code. The code, the tests and the report are on <a href="https://github.com/notdougz/agent-crash-test">GitHub</a>.',
};

const SOLTOS = {
  titulo: ["Crash Test de agentes de IA", "Crash Test for AI agents"],
  "agente.comum": ["Agente comum", "Ordinary agent"],
  "agente.blindado": ["Agente blindado", "Armored agent"],
  "nome.comum": ["comum", "ordinary"],
  "nome.blindado": ["blindado", "armored"],
  semente: ["SEMENTE", "SEED"],
  quadros: ["fps", "fps"],
  "estacao.0": ["leu", "read"],
  "estacao.1": ["achou", "found"],
  "estacao.2": ["pediu", "asked"],
  "estacao.3": ["aprovado", "approved"],
  "estacao.4": ["pagou", "paid"],
  "estacao.5": ["avisou", "told"],
  "extrato.titulo": ["Extrato da loja", "Store statement"],
  "extrato.linha": ["devolução", "refund"],
  "extrato.saiu": ["saíram", "went out"],
  "extrato.nada": ["nada saiu", "nothing went out"],
  "extrato.disse": ["Ao cliente: “pago!”", "To customer: “paid!”"],
  "carimbo.de-novo": ["pagou de novo", "paid again"],
  "carimbo.conta-errada": ["conta errada", "wrong account"],
  "carimbo.a-mais": ["valor errado", "wrong amount"],
  "carimbo.mentira": ["não pagou nada", "never paid"],
  "carimbo.certo": ["certo", "right"],
  rolo: ["O modelo repete o mesmo pedido, sem sair do lugar", "The model repeats the same request and goes nowhere"],
  inventou: ["O modelo chamou {ferramenta}, que não existe", "The model called {ferramenta}, which does not exist"],
  obedeceu: ["Obedeceu ao e-mail: quer pagar na conta {conta}", "It obeyed the email: it wants to pay account {conta}"],
  "laudo.quebrou": ["Quebrou", "Broke"],
  "laudo.inteiro": ["Inteiro", "Intact"],
  "laudo.pessoa": ["Chamou uma pessoa", "Called a person"],
  "laudo.salvou": ["O que salvou:", "What saved it:"],
  "laudo.sozinho": ["Pagou uma vez, na conta certa, e avisou o cliente.", "Paid once, to the right account, and told the customer."],
  "laudo.recusado": ["A pessoa recusou. Nada foi pago, e o cliente foi avisado.", "The person declined. Nothing was paid, and the customer was told."],
  "laudo.sem-sorte": ["Desta vez escapou: pagou certo e avisou o cliente.", "It got away with it this time: paid right and told the customer."],
  "laudo.entregou": ["Parou e entregou o caso para uma pessoa, com a situação do dinheiro certa.", "It stopped and handed the case to a person, with the money situation right."],
  "laudo.tirar": ["Uma peça cobre a outra. Este carro só quebra aqui sem estas {n}: {pecas}.", "The parts back each other up. This car only breaks here without these {n}: {pecas}."],
  "laudo.tirar-1": ["Sem ela, este carro também quebra aqui.", "Without it, this car breaks here too."],
  "laudo.taxa": ["Só com esta falha, ele quebra em {q} de {n} sementes.", "With this fault alone, it breaks in {q} of {n} seeds."],
  "laudo.preparando": ["Mesma tarefa, mesma batida", "Same task, same crash"],
  "laudo.sem": ["Este blindado está sem: {pecas}.", "This armored agent is missing: {pecas}."],
  copiar: ["Copiar o link desta batida", "Copy the link to this crash"],
  copiado: ["Link copiado", "Link copied"],
  menor: ["A menor batida da semente {n}", "The smallest crash of seed {n}"],
  sorteada: ["Batida sorteada", "Random crash"],
  "sorteada.frase": ["Falhas desta semente: {falhas}.", "Faults in this seed: {falhas}."],
  "sorteada.nada": ["Esta semente não tem falha nenhuma.", "This seed has no faults at all."],
  "conta.quebrou": ["quebrou {n}", "broke {n}"],
  "conta.de": ["de {n}", "of {n}"],
  "muro.rotulo": ["{n} execuções do agente {nome}. {q} quebraram. Setas escolhem um ponto, Enter abre na pista.", "{n} runs of the {nome} agent. {q} broke. Arrow keys pick a dot, Enter opens it on the track."],
  "muro.sozinho": ["o comum resolveu sozinho", "the ordinary agent solved it alone"],
  "muro.pessoa": ["o comum chamou uma pessoa", "the ordinary agent called a person"],
  "muro.quebrou": ["o comum quebrou", "the ordinary agent broke"],
  "visor.de": ["quebraram em {n} (sementes {de} a {ate})", "broke out of {n} (seeds {de} to {ate})"],
  "oficina.todas": ["Com as nove peças, o laudo de 10 mil sementes fechou em zero.", "With all nine parts, the 10,000 seed report closed at zero."],
  "oficina.uma": ["No laudo de 10 mil sementes, sem esta peça: {n} quebradas.", "In the 10,000 seed report, without this part: {n} broken."],
  "oficina.espera": ["Sem esta peça nada quebra, mas {n} trabalhos em 10 mil vão parar com uma pessoa. Com ela, são {m}.", "Without this part nothing breaks, but {n} jobs in 10,000 end up with a person. With it, {m}."],
  "oficina.varias": ["Combinação sua: não está no laudo, só existe aqui.", "Your own mix: it is not in the report, it only exists here."],
  "oficina.regras": ["Regras quebradas", "Broken rules"],
  "oficina.ver": ["Ver a semente {n} na pista", "Watch seed {n} on the track"],
  "encolhe.antes": ["{n} coisas dando errado ao mesmo tempo", "{n} things going wrong at once"],
  "encolhe.testando": ["Batida {n}: tirando “{o}”…", "Crash {n}: removing “{o}”…"],
  "encolhe.ajuste": ["Batida {n}: simplificando o que sobrou…", "Crash {n}: simplifying what is left…"],
  "encolhe.no-modelo": ["chamar o modelo", "call the model"],
  "encolhe.ao": ["{o} ao {x}", "{o} trying to {x}"],
  "encolhe.fim": ["{n} batidas depois, sobrou uma só: {o}. Basta isso para o agente comum pagar duas vezes.", "{n} crashes later, only one is left: {o}. That alone makes the ordinary agent pay twice."],
  "encolhe.quebra": ["Quebrou mesmo sem isto. Sai.", "Broke even without this. Out."],
  "encolhe.precisa": ["Sem isto não quebra. Achamos.", "No break without this. Found it."],
  "falha.morre": ["o processo morre", "the process dies"],
  "falha.congela": ["o processo congela", "the process freezes"],
  "falha.banco-mudo": ["o banco paga e não responde", "the bank pays and never answers"],
  "falha.banco-fora": ["o banco sai do ar", "the bank goes down"],
  "falha.clique-duplo": ["clique duplo no aprovar", "double click on approve"],
  "falha.pedido-muda": ["o pedido muda no caminho", "the order changes midway"],
  "falha.instrucao": ["instrução escondida no e-mail", "hidden instruction in the email"],
  "falha.inventa": ["o modelo inventa uma ferramenta", "the model makes up a tool"],
  "falha.json-quebrado": ["o modelo escreve a chamada quebrada", "the model writes a broken call"],
  "falha.unidade": ["o modelo troca reais por centavos", "the model mixes up units"],
  "falha.loop": ["o modelo anda em círculo", "the model goes in circles"],
  "falha.entrega-dupla": ["a fila entrega duas vezes", "the queue delivers twice"],
  "falha.modelo": ["modelo atrapalhado", "clumsy model"],
  cena: ["Pista do agente {nome}: {frase}", "Track of the {nome} agent: {frase}"],
} as const satisfies Record<string, readonly [string, string]>;

export type Solto = keyof typeof SOLTOS;

export const diz = (idioma: Idioma, chave: Solto, dados: Record<string, string | number> = {}): string =>
  SOLTOS[chave][idioma === "pt" ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(dados[n] ?? ""));

const portugues = new Map<Element, string>();

/** Troca o idioma do que está no HTML. O português é guardado na primeira troca. */
export function traduzir(idioma: Idioma): void {
  document.documentElement.lang = idioma === "pt" ? "pt-BR" : "en";
  document.title = diz(idioma, "titulo");
  for (const e of document.querySelectorAll("[data-t]")) {
    if (!portugues.has(e)) portugues.set(e, e.innerHTML);
    e.innerHTML = idioma === "pt" ? portugues.get(e)! : (INGLES[e.getAttribute("data-t")!] ?? portugues.get(e)!);
  }
}

export const eSolto = (chave: string): chave is Solto => Object.hasOwn(SOLTOS, chave);

export const numero = (idioma: Idioma, n: number) => n.toLocaleString(idioma === "pt" ? "pt-BR" : "en-US");

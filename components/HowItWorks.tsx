const steps = [
  { n: '01', title: 'Tap Start', body: 'No sign-up and no profile. Just open the chat page and press Start Chatting.' },
  { n: '02', title: 'Get matched', body: 'The server pairs you with another waiting person at random, in a private room only the two of you are in.' },
  { n: '03', title: 'Talk freely', body: 'Chat in real time. Not feeling it? Press Next for someone new, or End Chat to leave.' },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 md:py-20">
      <span className="eyebrow">How it works</span>
      <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Three steps. No friction.</h2>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="card p-6">
            <span className="font-mono text-sm font-bold text-brand-500">{s.n}</span>
            <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

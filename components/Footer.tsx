export function Footer() {
  return (
    <footer className="border-t border-slate-200/70 dark:border-white/10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className="rounded-md border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] font-bold dark:border-white/20">18+</span>
          <p className="max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            DIU Stranger Chat is an independent, student-built project. It is not an official university service.
          </p>
        </div>
        <div className="flex flex-col gap-1 text-left text-xs md:text-right">
          <p className="font-semibold text-slate-700 dark:text-slate-200">Developed by Riyad Hasan</p>
          <a
            href="https://riyad-hasan-tawhid.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1 font-medium text-brand-600 transition-colors hover:text-brand-700 md:self-end dark:text-brand-300 dark:hover:text-brand-200"
          >
            My Portfolio <span aria-hidden="true">↗</span>
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </footer>
  );
}

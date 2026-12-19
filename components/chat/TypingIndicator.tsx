export function TypingIndicator() {
  return (
    <div className="flex items-center gap-2 px-4 pb-1 text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 w-1.5 animate-dot rounded-full bg-brand-400" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </span>
      Stranger is typing…
    </div>
  );
}

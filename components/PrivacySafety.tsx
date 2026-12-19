import type { ReactNode } from 'react';
import Link from 'next/link';

const privacy = [
  'Messages are relayed live and are never saved to a database.',
  'No chat history page, no backup, nothing to recover after a refresh.',
  'Temporary chat state is destroyed the moment a conversation ends.',
  'Message contents are never written to logs.',
];
const safety = [
  'Never share your name, phone number, address or passwords.',
  'Use Report if someone is abusive. Repeated reports lead to a temporary block.',
  'Press Next or End Chat at any time. You never have to reply.',
  'Spam and flooding are rate-limited automatically.',
];

function Item({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <svg className="mt-0.5 shrink-0 text-brand-500" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>
      <span>{children}</span>
    </li>
  );
}

export function PrivacySafety() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <span className="eyebrow">Privacy</span>
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight">No chat history. By design.</h2>
          <ul className="mt-5 space-y-3">{privacy.map((t) => <Item key={t}>{t}</Item>)}</ul>
          <p className="mt-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Nothing online is perfectly anonymous. Hosting providers and networks may see technical metadata, and the other person can screenshot or remember what you write.{' '}
            <Link href="/privacy" className="font-semibold text-brand-600 underline underline-offset-2 dark:text-brand-300">Read the full policy</Link>.
          </p>
        </div>
        <div className="card p-6 sm:p-8">
          <span className="eyebrow">Safety</span>
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight">Be kind. Stay safe.</h2>
          <ul className="mt-5 space-y-3">{safety.map((t) => <Item key={t}>{t}</Item>)}</ul>
          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
            <Link href="/safety" className="font-semibold text-brand-600 underline underline-offset-2 dark:text-brand-300">Community rules and safety tips</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

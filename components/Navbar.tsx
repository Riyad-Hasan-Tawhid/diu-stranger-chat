import type { ReactNode } from 'react';
import Link from 'next/link';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  minimal?: boolean;
  right?: ReactNode;
}

export function Navbar({ minimal = false, right }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#faf8fc]/85 backdrop-blur dark:border-white/10 dark:bg-[#0d0b14]/85">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/group"
            className="btn btn-ghost !p-2.5"
            aria-label="Public Group Chat"
            title="Public Group Chat"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6" />
            </svg>
            <span className="hidden sm:inline">Group Chat</span>
          </Link>
          {!minimal && (
            <a
              href="https://riyad-hasan-tawhid.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold text-brand-600 transition-colors hover:text-brand-700 sm:px-3 dark:text-brand-300 dark:hover:text-brand-200"
            >
              <span className="hidden sm:inline">My Portfolio</span>
              <span className="sm:hidden">Portfolio</span>
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          {right}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

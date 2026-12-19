import Link from 'next/link';

export function LogoMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b78fb" />
          <stop offset="1" stopColor="#5a31b8" />
        </linearGradient>
      </defs>
      <path d="M10 6h28a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H24l-9 7v-7h-5a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6Z" fill="url(#lg)" />
      <circle cx="16" cy="21" r="2.6" fill="#fff" />
      <circle cx="24" cy="21" r="2.6" fill="#fff" opacity=".85" />
      <circle cx="32" cy="21" r="2.6" fill="#c6ee5a" />
    </svg>
  );
}

export function Logo({ href = '/' }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="DIU Stranger Chat home">
      <LogoMark />
      <span className="text-lg font-extrabold tracking-tight">
        DIU <span className="text-brand-500 dark:text-brand-300">Stranger</span>
      </span>
    </Link>
  );
}

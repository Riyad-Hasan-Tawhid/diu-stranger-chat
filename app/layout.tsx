import './globals.css';
import { SITE_NAME } from '@/lib/constants';
import type { ReactNode } from 'react';

export const metadata = {
  title: { default: `${SITE_NAME} — talk to a random stranger`, template: `%s · ${SITE_NAME}` },
  description:
    'Anonymous random text chat. No sign-up, no login, no chat history. Meet someone new in seconds.',
  robots: { index: true, follow: true },
  openGraph: { title: SITE_NAME, description: 'Anonymous random text chat. No sign-up, no chat history.', images: ['/og.jpg'], type: 'website' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf8fc' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0b14' },
  ],
};

// Runs before first paint so the saved theme never flashes.
const themeScript = `try{var t=localStorage.getItem('dsc_theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

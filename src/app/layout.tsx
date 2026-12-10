import type { Metadata, Viewport } from 'next';
import { B612_Mono, Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

import { NO_FLASH_THEME_SCRIPT } from '@/lib/theme-mode';

import './globals.css';

// Plus Jakarta Sans: the everyday UI typeface, body text and controls.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

// Fraunces: a soft, editorial serif for page titles and big display numbers.
const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
});

// B612 Mono is the open-source typeface designed for aircraft cockpit
// displays: kept for tabular data (altitude, speed, times) as the one
// deliberate aviation accent left in the type system.
const b612Mono = B612_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-b612-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'ARCTIC GLASS: live flight tracking',
    template: '%s | ARCTIC GLASS',
  },
  description:
    'Track aircraft live on an interactive world map. Altitude, speed, heading and position from the OpenSky Network.',
  applicationName: 'ARCTIC GLASS',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ARCTIC GLASS',
  },
  icons: {
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2f7fc' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1420' },
  ],
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${fraunces.variable} ${b612Mono.variable}`}
      suppressHydrationWarning
    >
      {/* suppressHydrationWarning: the inline script below adds the "dark"
          class before React hydrates, based on client-only info (localStorage/
          prefers-color-scheme) the server cannot know — an expected, harmless
          mismatch on this one element. */}
      <head>
        {/* Sets the dark class before paint, so there is no flash of the wrong theme while React hydrates. */}
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

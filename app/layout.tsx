import type { Metadata, Viewport } from 'next';
import '@fontsource/balsamiq-sans/400.css';
import '@fontsource/balsamiq-sans/700.css';
import '@fontsource/shantell-sans/400.css';
import '@fontsource/shantell-sans/600.css';
import '@fontsource/shantell-sans/700.css';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import '@fontsource/caveat/400.css';
import '@fontsource/caveat/600.css';
import '@fontsource/caveat/700.css';
import '@fontsource/nanum-pen-script/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './globals.css';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#1C1C1F' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Koboyo | Infinite Canvas — Tableau blanc infini Offline-First',
  description:
    'Tableau blanc infini dessiné à la main, Offline-First avec rendu RoughJS, IndexedDB et Diagram-as-Code.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Koboyo',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Koboyo | Infinite Canvas',
    description:
      'Tableau blanc infini dessiné à la main, Offline-First avec rendu RoughJS, IndexedDB et Diagram-as-Code.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Koboyo | Infinite Canvas',
    description:
      'Tableau blanc infini dessiné à la main, Offline-First avec rendu RoughJS, IndexedDB et Diagram-as-Code.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className="bg-white dark:bg-[#1C1C1F] text-[#1F2937] dark:text-[#D4D4D8] select-none"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}

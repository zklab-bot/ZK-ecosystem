import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'ZK Lab',
    template: '%s | ZK Lab',
  },
  description: 'AI-Powered Lead Intelligence',
  keywords: ['AI', 'lead generation', 'automation', 'intelligence'],
  authors: [{ name: 'ZK Lab', url: 'https://zklab.com.br' }],
  openGraph: {
    title: 'ZK Lab',
    description: 'AI-Powered Lead Intelligence',
    siteName: 'ZK Lab',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-zk-darker font-sans text-zk-text antialiased">
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import { Alata, Instrument_Sans, Source_Code_Pro } from 'next/font/google';
import './globals.css';

const alata = Alata({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-alata',
  display: 'swap',
});

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-instrument-sans',
  display: 'swap',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-source-code-pro',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#1E3A8A',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'NETS Field CRM — Sales & Institution Management',
  description:
    'Field sales and institutional visit CRM with GPS punch-in, multi-staff territory management, GST quotation builder, and A4 PDF preview.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'NETS CRM',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'NETS Field CRM — Sales & Institution Management',
    description:
      'Field sales and institutional visit CRM with GPS punch-in, multi-staff territory management, GST quotation builder, and A4 PDF preview.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NETS Field CRM — Sales & Institution Management',
    description:
      'Field sales and institutional visit CRM with GPS punch-in, multi-staff territory management, GST quotation builder, and A4 PDF preview.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${alata.variable} ${instrumentSans.variable} ${sourceCodePro.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-surface text-on-surface font-body antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

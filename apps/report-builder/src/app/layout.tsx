import type { Metadata } from "next";
import { Exo } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";

// Exo font configuration with Turkish character support
const exo = Exo({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin', 'latin-ext'], // latin-ext includes Turkish characters
  variable: '--font-exo',
  display: 'swap', // Better performance with font loading
  fallback: ['system-ui', 'sans-serif'],
});

export const metadata: Metadata = {
  title: "Reporter Artsistem - Veri Tabloları",
  description: "Modern React tabanlı veri yönetim sistemi",
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body
        className={`${exo.variable} font-sans antialiased`}
      >
        <QueryProvider>
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}

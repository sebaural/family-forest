import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@/components/analytics/Analytics";
import { TRPCProvider } from "@/components/providers/TRPCProvider";
import { ThemeInit } from "@/components/ui/ThemeInit";
import { env } from "@/env";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),
  title: "FamilyForest",
  description: "Build and share your family tree.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The theme script sets the "dark" class before React hydrates, hence suppressHydrationWarning.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeInit />
        <TRPCProvider>{children}</TRPCProvider>
        {env.NEXT_PUBLIC_GTM_ID && <Analytics gtmId={env.NEXT_PUBLIC_GTM_ID} />}
      </body>
    </html>
  );
}

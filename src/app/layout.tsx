import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";
import "./canva-dynamic.css";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://blueteamdeck.vercel.app"),
  alternates: { canonical: "/" },
  title: "BlueTeamDeck — Security Operations Training Platform",
  description:
    "Hands-on Security Operations Center training desk: live alert triage across 1,135 alert templates, incident response, threat hunting, detection engineering, vulnerability management, and an analyst academy.",
  keywords: [
    "SOC", "security operations center", "alert triage", "incident response",
    "SIEM", "threat intelligence", "cybersecurity training", "blue team",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/blueteamdeck-logo.svg", type: "image/svg+xml" },
      { url: "/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "BlueTeamDeck — Analyst Training Platform",
    description: "Learn the desk. Work the signal. Real-time SOC simulation across 1,135 alert templates: triage, escalate, respond, and level up from Trainee to SOC Architect.",
    url: "/",
    siteName: "BlueTeamDeck",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "BlueTeamDeck — Learn the desk. Work the signal." }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "BlueTeamDeck — Analyst Training Platform",
    description: "Learn the desk. Work the signal. Hands-on SOC training across 1,135 alert templates.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";
import "./canva-dynamic.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BlueTeamDeck — Security Operations Training Platform",
  description:
    "Job-ready Security Operations Center simulator: live alert triage, escalation to incident response, NIST 800-61 lifecycle, threat intel, network monitoring, vulnerability management, playbooks and an analyst academy.",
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
    title: "BlueTeamDeck — SOC Analyst Training Platform",
    description: "Learn the desk. Work the signal. Real-time SOC simulation: triage, escalate, respond, and level up from Trainee to SOC Architect.",
    siteName: "BlueTeamDeck",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "BlueTeamDeck — Learn the desk. Work the signal." }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "BlueTeamDeck — SOC Analyst Training Platform",
    description: "Learn the desk. Work the signal.",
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
        className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BlueTeamDeck SOC — Security Operations Training Platform",
  description:
    "Job-ready Security Operations Center simulator: live alert triage, escalation to incident response, NIST 800-61 lifecycle, threat intel, network monitoring, vulnerability management, playbooks and an analyst academy.",
  keywords: [
    "SOC", "security operations center", "alert triage", "incident response",
    "SIEM", "threat intelligence", "cybersecurity training", "blue team",
  ],
  icons: {
    icon: "/blueteamdeck-logo.svg",
    shortcut: "/blueteamdeck-logo.svg",
    apple: "/blueteamdeck-logo.svg",
  },
  openGraph: {
    title: "BlueTeamDeck SOC — Analyst Training Platform",
    description: "Real-time SOC simulation: triage, escalate, respond, and level up from Trainee to SOC Architect.",
    siteName: "BlueTeamDeck SOC",
    images: ["/blueteamdeck-logo.svg"],
    type: "website",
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
        className={`${inter.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

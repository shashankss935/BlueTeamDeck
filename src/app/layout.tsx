import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CyberRange SOC — Security Operations Training Platform",
  description:
    "Job-ready Security Operations Center simulator: live alert triage, escalation to incident response, NIST 800-61 lifecycle, threat intel, network monitoring, vulnerability management, playbooks and an analyst academy.",
  keywords: [
    "SOC", "security operations center", "alert triage", "incident response",
    "SIEM", "threat intelligence", "cybersecurity training", "blue team",
  ],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "CyberRange SOC — Analyst Training Platform",
    description: "Real-time SOC simulation: triage, escalate, respond, and level up from Trainee to SOC Architect.",
    siteName: "CyberRange SOC",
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
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

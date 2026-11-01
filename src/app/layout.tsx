import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "CyberShield SOC Simulator v3.6 — SOC Academy Edition",
  description:
    "Zero-popup SOC simulator: live alert triage, incidents, threat hunting, forensics, MITRE ATT&CK, threat intel, vulnerabilities, playbooks, SIEM terminal and a 5-track professional SOC Academy (L1/L2/L3).",
  keywords: [
    "SOC", "security operations center", "alert triage", "incident response",
    "SIEM", "threat intelligence", "cybersecurity training", "blue team",
    "MITRE ATT&CK", "SOC analyst L1 L2 L3",
  ],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "CyberShield SOC Simulator v3.6 — SOC Academy Edition",
    description: "Learn the SOC ladder from L1 triage to L3 threat hunting: 22 lessons, 66 quiz questions, 5 certification exams — all inline, zero popups.",
    siteName: "CyberShield SOC Simulator",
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
        {children}
      </body>
    </html>
  );
}

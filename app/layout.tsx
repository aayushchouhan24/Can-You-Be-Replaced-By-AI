import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "AI Replacement Risk Analyzer",
  description:
    "Analyze how likely your skills are to be impacted by AI. Get precise risk probability, time-to-impact estimates, and actionable steps to future-proof your career.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans antialiased min-h-screen bg-[#09090b]`}>
        {children}
      </body>
    </html>
  );
}

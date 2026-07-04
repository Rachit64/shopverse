import type { Metadata } from "next";
import { Suspense } from "react";

import "./globals.css";
import { Providers } from "@/providers/providers";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "Shopverse — Amazon-style store",
  description:
    "A serverless Amazon-style e-commerce demo built with Next.js, FastAPI, DynamoDB and Razorpay.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background antialiased">
        <Providers>
          <Suspense fallback={<div className="h-[52px] bg-amazon-navy" />}>
            <Navbar />
          </Suspense>
          <main className="container min-h-[70vh] py-6">{children}</main>
          <footer className="bg-amazon-navy py-8 text-center text-sm text-white/80">
            <div className="container">
              Shopverse — portfolio demo. Payments run in Razorpay test mode.
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}

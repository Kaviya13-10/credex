import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meterline by Credex — LLM Cost Optimizer",
  description: "See what your LLM workloads should cost. Downgrade, cache, batch, route and commit — with a deterministic, auditable savings model.",
  openGraph: {
    title: "Meterline by Credex — LLM Cost Optimizer",
    description: "Paste your workload in plain English. Get a shareable savings report in seconds.",
    type: "website", siteName: "Meterline by Credex",
  },
  twitter: { card: "summary_large_image", title: "Meterline by Credex", description: "LLM cost optimizer with a deterministic savings model." },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

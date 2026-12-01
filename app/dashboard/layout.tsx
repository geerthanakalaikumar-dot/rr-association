import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | RR ASSOCIATES",
  description: "Secure access for RR ASSOCIATES owners and administrators.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-ink font-body text-bone">{children}</div>;
}

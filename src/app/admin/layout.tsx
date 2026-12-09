import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminLogin from "@/components/admin/admin-login";
import AdminShell from "@/components/admin/admin-shell";
import { relationship } from "@/config/relationship";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Our Space — Admin",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Checked on the server on every load. Nothing below is rendered for anyone who is not signed in.
  if (!(await isAdminAuthenticated())) return <AdminLogin />;
  return <AdminShell initial={relationship.yourName.slice(0, 1)}>{children}</AdminShell>;
}

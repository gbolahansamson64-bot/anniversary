"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Infinity as InfinityIcon, Lock, LogOut, Menu, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { SECTIONS } from "./admin-views";
import "./admin.css";
import "./admin-mobile.css";

const ITEMS = [{ href: "/admin", label: "Dashboard", Icon: Home }, ...SECTIONS.map(({ href, label, Icon }) => ({ href, label, Icon }))];

export default function AdminShell({ children, initial }: { children: ReactNode; initial: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  async function logout() {
    try { await fetch("/api/admin/logout", { method: "POST" }); } finally { router.refresh(); }
  }

  // The sidebar is a slide-in drawer on phones. Close it after choosing a page.
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="ad-root">
      <aside id="ad-sidebar" className={`ad-sidebar${open ? " is-open" : ""}`} aria-label="Admin sidebar">
        <button type="button" className="ad-sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} aria-hidden /></button>
        <Link href="/admin" className="ad-brand" aria-label="Our Space admin home">
          <InfinityIcon size={50} strokeWidth={2.4} aria-hidden />
          <strong>OUR SPACE</strong>
          <em>Forever &amp; Always</em>
        </Link>
        <nav aria-label="Admin">
          {ITEMS.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`ad-navlink${isActive(href) ? " is-active" : ""}`} aria-current={isActive(href) ? "page" : undefined}>
              <Icon size={20} strokeWidth={1.6} aria-hidden /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <button type="button" className="ad-navlink ad-logout" onClick={logout}><LogOut size={20} strokeWidth={1.6} aria-hidden /><span>Logout</span></button>
        <p className="ad-sidebar-foot ad-script">Just us &hearts;</p>
      </aside>

      {open && <button type="button" className="ad-backdrop" aria-label="Close menu" tabIndex={-1} onClick={() => setOpen(false)} />}

      <div className="ad-content">
        <div className="ad-topbar">
          <button type="button" className="ad-menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls="ad-sidebar"><Menu size={22} aria-hidden /></button>
          <span className="ad-pill"><Lock size={15} aria-hidden /> Admin Mode</span>
          <span className="ad-avatar" aria-hidden>{initial}</span>
        </div>
        <main className="ad-main">{children}</main>
      </div>

      {/* Phone only: bottom navigation. "More" opens the same menu as before. */}
      <nav className="ad-tabbar" aria-label="Quick navigation">
        {ITEMS.slice(0, 4).map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={isActive(href) ? "is-active" : ""} aria-current={isActive(href) ? "page" : undefined}>
            <Icon size={21} strokeWidth={1.8} aria-hidden />
            <span>{label === "Dashboard" ? "Home" : label.replace("Daily ", "").replace("Love ", "")}</span>
          </Link>
        ))}
        <button type="button" className={ITEMS.slice(4).some(({ href }) => isActive(href)) ? "is-active" : ""} onClick={() => setOpen(true)} aria-expanded={open} aria-controls="ad-sidebar">
          <Menu size={21} strokeWidth={1.8} aria-hidden />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
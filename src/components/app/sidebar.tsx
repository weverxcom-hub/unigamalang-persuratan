"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileStack,
  Hash,
  BookOpen,
  Building2,
  FileType,
  History,
  Users,
  Menu,
  X,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Settings,
  UserCog,
  LifeBuoy,
  Inbox,
  Send,
  FileBarChart2,
  Archive,
  ListOrdered,
  Activity,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "@/lib/types";
import type { SidebarBadges } from "@/lib/sidebar-badges";
import { ReportIssueDialog } from "@/components/app/report-issue-dialog";
import { ThemeToggle } from "@/components/app/theme-toggle";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Optional notification count rendered as a small red badge. Suppressed
   *  when 0/undefined so the navigation looks clean for empty states. */
  badge?: number;
}

// Reorganized into 3 logical groups (April 2026):
//   1. "Aktivitas" — daily-use surat workflow (paling sering dipakai)
//   2. "Akun" — info pribadi user + panduan
//   3. "Pengaturan" / "Unit Saya" — admin-only management
//
// Panduan dipindah ke grup Akun karena lebih natural sebagai "hal pribadi"
// (referensi user) ketimbang aktivitas operasional.
const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/generate", label: "Buat Nomor Surat", icon: Hash },
  { href: "/dashboard/archives", label: "Pengarsipan", icon: FileStack },
  { href: "/dashboard/arsip-lama", label: "Arsip Lama", icon: Archive },
  { href: "/dashboard/dispositions", label: "Disposisi", icon: Send },
  { href: "/dashboard/reports", label: "Laporan", icon: FileBarChart2 },
];

const ACCOUNT_NAV: NavItem[] = [
  { href: "/dashboard/profile", label: "Profil Saya", icon: UserCog },
  { href: "/dashboard/my-tickets", label: "Laporan Saya", icon: LifeBuoy },
  { href: "/dashboard/panduan", label: "Panduan", icon: BookOpen },
];

// Items shown only to ADMIN_UNIT (not SUPER_ADMIN, who has the full ADMIN_NAV).
const ADMIN_UNIT_NAV: NavItem[] = [
  {
    href: "/dashboard/letter-type-requests",
    label: "Pengajuan Jenis Surat",
    icon: FileType,
  },
];

// Superadmin pengaturan, dipisah lagi jadi 2 sub-grup:
//   - Master Data: Unit, Jenis Surat, Akun Pengguna
//   - Sistem: Audit Log, Tiket Laporan
// Tapi karena SidebarSection cuma 1-level, kita render dengan label yang
// berbeda untuk visual grouping.
const MASTER_DATA_NAV: NavItem[] = [
  { href: "/dashboard/units", label: "Unit", icon: Building2 },
  { href: "/dashboard/letter-types", label: "Jenis Surat", icon: FileType },
  { href: "/dashboard/numbering-rule", label: "Aturan Penomoran", icon: ListOrdered },
  { href: "/dashboard/users", label: "Akun Pengguna", icon: Users },
];

const SYSTEM_NAV: NavItem[] = [
  { href: "/dashboard/tickets", label: "Tiket Laporan", icon: Inbox },
  { href: "/dashboard/audit", label: "Audit Log", icon: History },
  { href: "/dashboard/sistem", label: "Pemantauan Sistem", icon: Activity },
];

// Apply notification badges from server-fetched counters to the nav items by
// matching href. Returns a new array; doesn't mutate the source.
function applyBadges(
  items: NavItem[],
  badges: SidebarBadges,
  session: SessionPayload
): NavItem[] {
  const isSuper = session.role === "SUPER_ADMIN";
  return items.map((it) => {
    switch (it.href) {
      case "/dashboard/archives":
        return { ...it, badge: badges.pendingArchives };
      case "/dashboard/dispositions":
        return { ...it, badge: badges.pendingDispositions };
      case "/dashboard/tickets":
        return isSuper ? { ...it, badge: badges.openTickets } : it;
      case "/dashboard/my-tickets":
        return !isSuper ? { ...it, badge: badges.openTickets } : it;
      default:
        return it;
    }
  });
}

const COLLAPSED_KEY = "uniga.sidebar.collapsed";

function roleLabel(role: SessionPayload["role"]) {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super Admin";
    case "ADMIN_UNIT":
      return "Admin Unit";
    case "USER":
      return "Pengguna";
  }
}

function isItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

export function DashboardShell({
  session,
  badges,
  children,
}: {
  session: SessionPayload;
  badges?: SidebarBadges;
  children: React.ReactNode;
}) {
  const initialBadges: SidebarBadges = badges ?? {
    pendingArchives: 0,
    pendingDispositions: 0,
    openTickets: 0,
  };

  // Poll badge counts every 60 seconds for real-time notifications
  const [liveBadges, setLiveBadges] = useState<SidebarBadges>(initialBadges);
  useEffect(() => {
    let active = true;
    async function pollBadges() {
      try {
        const res = await fetch("/api/badges");
        if (res.ok && active) {
          const data = await res.json();
          setLiveBadges(data);
        }
      } catch {
        // Silently fail — badges are non-critical
      }
    }
    const interval = setInterval(pollBadges, 60_000); // every 60 seconds
    return () => { active = false; clearInterval(interval); };
  }, []);

  const primaryNav = applyBadges(PRIMARY_NAV, liveBadges, session);
  const accountNav = applyBadges(ACCOUNT_NAV, liveBadges, session);
  const adminUnitNav = applyBadges(ADMIN_UNIT_NAV, liveBadges, session);
  const masterDataNav = applyBadges(MASTER_DATA_NAV, liveBadges, session);
  const systemNav = applyBadges(SYSTEM_NAV, liveBadges, session);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();
  const canManage = session.role === "SUPER_ADMIN";
  const isAdminUnit = session.role === "ADMIN_UNIT";

  // Load persisted collapsed state once on mount.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COLLAPSED_KEY);
      if (raw === "1") setCollapsed(true);
    } catch {
      // ignore — non-critical
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarWidth = collapsed ? "lg:w-[68px]" : "lg:w-64";

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-background transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:transition-[width]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          sidebarWidth
        )}
        aria-label="Navigasi utama"
      >
        <SidebarHeader collapsed={collapsed} onClose={() => setMobileOpen(false)} />
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <SidebarSection
            title="Aktivitas"
            collapsed={collapsed}
            items={primaryNav}
            onNavigate={() => setMobileOpen(false)}
          />
          <SidebarSection
            title="Akun"
            icon={UserCog}
            collapsed={collapsed}
            items={accountNav}
            onNavigate={() => setMobileOpen(false)}
          />
          {canManage && (
            <>
              <SidebarSection
                title="Master Data"
                icon={Settings}
                collapsed={collapsed}
                items={masterDataNav}
                onNavigate={() => setMobileOpen(false)}
              />
              <SidebarSection
                title="Sistem"
                icon={Settings}
                collapsed={collapsed}
                items={systemNav}
                onNavigate={() => setMobileOpen(false)}
              />
            </>
          )}
          {isAdminUnit && (
            <SidebarSection
              title="Unit Saya"
              icon={Settings}
              collapsed={collapsed}
              items={adminUnitNav}
              onNavigate={() => setMobileOpen(false)}
            />
          )}
        </nav>
        <SidebarFooter
          session={session}
          collapsed={collapsed}
          onLogout={handleLogout}
          onToggleCollapse={toggleCollapsed}
        />
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6">
          <Button
            variant="outline"
            size="icon"
            className="lg:hidden"
            aria-label="Buka menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="hidden text-sm text-muted-foreground lg:block">
            {/* breadcrumb placeholder; pages can render their own headings */}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight">{session.name}</p>
              <p className="text-xs text-muted-foreground leading-tight">
                {roleLabel(session.role)}
              </p>
            </div>
            {/* PR-E (3.4): "Laporkan Masalah" — present on every page so users
                can submit a bug report from where they hit it. Icon-only on
                mobile/tablet to save the topbar real estate. */}
            <ThemeToggle />
            <ReportIssueDialog session={session} className="hidden sm:inline-flex" />
            <ReportIssueDialog session={session} iconOnly className="sm:hidden" />
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              aria-label="Keluar"
              className="hidden sm:inline-flex"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleLogout}
              aria-label="Keluar"
              className="sm:hidden"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>

        <footer className="border-t bg-muted/30 px-4 py-4 text-center text-xs text-muted-foreground sm:px-6 lg:px-8">
          Made by{" "}
          <a
            href="https://weverx.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground/80 transition-colors hover:text-primary hover:underline"
          >
            weverx.com
          </a>
        </footer>
      </div>
    </div>
  );
}

function NotificationBadge({ count }: { count: number }) {
  return (
    <span
      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold leading-none text-destructive-foreground"
      aria-label={`${count} notifikasi belum diproses`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function SidebarHeader({ collapsed, onClose }: { collapsed: boolean; onClose: () => void }) {
  return (
    <div className="flex h-14 items-center gap-2 border-b px-3">
      <Link
        href="/dashboard"
        className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden"
        aria-label="Beranda Sistem Persuratan Universitas Gajayana"
      >
        <Logo size={32} showWordmark={false} />
        {!collapsed && (
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-semibold tracking-tight">
              Universitas Gajayana
            </span>
            <span className="truncate text-[11px] uppercase tracking-widest text-muted-foreground">
              Sistem Persuratan
            </span>
          </span>
        )}
      </Link>
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label="Tutup menu"
        onClick={onClose}
      >
        <X className="h-5 w-5" />
      </Button>
    </div>
  );
}

function SidebarSection({
  title,
  icon: SectionIcon,
  collapsed,
  items,
  onNavigate,
}: {
  title?: string;
  icon?: React.ComponentType<{ className?: string }>;
  collapsed: boolean;
  items: NavItem[];
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="mb-2">
      {title && !collapsed && (
        <div className="mt-3 flex items-center gap-2 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {SectionIcon && <SectionIcon className="h-3.5 w-3.5" />}
          {title}
        </div>
      )}
      {title && collapsed && (
        <div className="my-2 mx-2 border-t" aria-hidden />
      )}
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const active = isItemActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-2",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                title={collapsed ? item.label : undefined}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {!collapsed && (
                  <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                    <span className="truncate">{item.label}</span>
                    {item.badge != null && item.badge > 0 ? (
                      <NotificationBadge count={item.badge} />
                    ) : null}
                  </span>
                )}
                {collapsed && item.badge != null && item.badge > 0 ? (
                  <span
                    className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground"
                    aria-label={`${item.badge} notifikasi belum diproses`}
                  >
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarFooter({
  session,
  collapsed,
  onLogout,
  onToggleCollapse,
}: {
  session: SessionPayload;
  collapsed: boolean;
  onLogout: () => void;
  onToggleCollapse: () => void;
}) {
  return (
    <div className="mt-auto border-t">
      {!collapsed && (
        <div className="px-3 py-3">
          <p className="truncate text-sm font-semibold leading-tight">{session.name}</p>
          <p className="truncate text-xs text-muted-foreground">{session.email}</p>
          <p className="text-xs text-muted-foreground">{roleLabel(session.role)}</p>
        </div>
      )}
      <div className={cn("flex items-center gap-2 p-2", collapsed && "flex-col")}>
        {!collapsed && (
          <Button variant="outline" size="sm" className="flex-1" onClick={onLogout}>
            <LogOut className="h-4 w-4" />
            Keluar
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
          className="hidden lg:inline-flex"
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  LayoutDashboard,
  Compass,
  Users,
  FolderKanban,
  SquareCheck,
  ClipboardList,
  Bell,
  ChartNoAxesCombined,
  UsersRound,
  Settings,
  ChevronsUpDown,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  Search,
  Command,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { Brand } from "./brand";
import { initial } from "@/lib/domain";
import { signOut } from "@/lib/auth-actions";
import { supabaseKey, supabaseUrl } from "@/lib/config";
import type { Project } from "@/lib/types";

const nav = [
  ["Dashboard", "/", LayoutDashboard],
  ["Discover Teams", "/teams", Compass],
  ["My Team", "/my-team", Users],
  ["Projects", "/projects", FolderKanban],
  ["My Tasks", "/my-tasks", SquareCheck],
  ["Assignments", "/assignments", ClipboardList],
  ["Notifications", "/notifications", Bell],
] as const;
const management = [
  ["Batch Overview", "/mentor", ChartNoAxesCombined],
  ["Team Management", "/mentor/teams", UsersRound],
  ["Assignment Management", "/mentor/assignments", ClipboardList],
  ["Analytics", "/mentor/analytics", ChartNoAxesCombined],
  ["Member Management", "/mentor/members", Users],
  ["Workspace Settings", "/mentor/settings", Settings],
] as const;

export function Shell({
  children,
  name,
  workspaceName,
  mentor,
  unread,
  userId,
  projects,
  ready,
}: {
  children: ReactNode;
  name: string;
  workspaceName: string;
  mentor: boolean;
  unread: number;
  userId?: string;
  projects: Project[];
  ready: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((v) => !v);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (!userId || !supabaseUrl || !supabaseKey) return;
    const client = createBrowserClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("notifications:" + userId)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: "user_id=eq." + userId,
        },
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [router, userId]);
  const entries = [...nav, ...(mentor ? management : [])];
  const exact = entries.find(([, href]) => path === href);
  const section =
    exact ??
    entries
      .filter(([, href]) => href !== "/" && path.startsWith(href + "/"))
      .sort((a, b) => b[1].length - a[1].length)[0];
  const current =
    section?.[0] ?? (path.startsWith("/issues") ? "Issue details" : "Profile");
  function links(items: typeof entries) {
    return items.map(([label, href, Icon]) => (
      <Link
        key={href}
        href={href}
        title={label}
        onClick={() => setMenu(false)}
        className={section?.[1] === href ? "side-link active" : "side-link"}
        aria-current={path === href ? "page" : undefined}
      >
        <Icon size={17} />
        <span>{label}</span>
        {href === "/notifications" && unread > 0 && (
          <b className="nav-count">{unread}</b>
        )}
      </Link>
    ));
  }
  return (
    <div className={narrow ? "shell narrow" : "shell"}>
      {menu && (
        <button
          className="nav-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "sidebar shown" : "sidebar"}>
        <Link href="/" className="brand-link">
          <Brand />
        </Link>
        <Link href="/" className="workspace-switch" title={workspaceName}>
          <span className="workspace-symbol">S</span>
          <span>
            <strong>{workspaceName}</strong>
            <small>Private workspace</small>
          </span>
          <ChevronsUpDown size={14} />
        </Link>
        <nav aria-label="Workspace navigation">
          <div className="nav-label">Workspace</div>
          {links([...nav])}
          {mentor && (
            <>
              <div className="nav-label">Management</div>
              {links([...management])}
            </>
          )}
        </nav>
        <div className="side-footer">
          <Link href="/profile" className="user-link" title="Profile settings">
            <span className="avatar">{initial(name)}</span>
            <span>
              <strong>{name}</strong>
              <small>{mentor ? "Mentor" : "Student"}</small>
            </span>
          </Link>
          {ready && (
            <form action={signOut}>
              <button
                className="icon-button"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={17} />
              </button>
            </form>
          )}
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button desktop-toggle"
              aria-label={narrow ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setNarrow((v) => !v)}
            >
              {narrow ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </button>
            <button
              className="icon-button mobile-toggle"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu size={20} />
            </button>
            <span className="bread-workspace">{workspaceName}</span>
            <ChevronRight size={13} />
            <strong>{current}</strong>
          </div>
          <div className="top-actions">
            <button className="search-trigger" onClick={() => setSearch(true)}>
              <Search size={16} />
              <span>Search workspace</span>
              <kbd>
                <Command size={12} /> K
              </kbd>
            </button>
            <Link
              href="/notifications"
              className="icon-button header-bell"
              aria-label={
                unread ? unread + " unread notifications" : "Notifications"
              }
            >
              <Bell size={19} />
              {unread > 0 && <i />}
            </Link>
            <Link
              className="avatar header-avatar"
              href="/profile"
              aria-label="Profile settings"
            >
              {initial(name)}
            </Link>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
      {search && (
        <dialog
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          className="dialog search-dialog"
          aria-label="Search workspace"
          onClose={() => {
            setSearch(false);
            setQuery("");
          }}
        >
          <div className="search-field">
            <Search size={19} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a page or project…"
              aria-label="Find a page or project"
            />
            <button
              className="icon-button"
              aria-label="Close search"
              onClick={() => setSearch(false)}
            >
              <X size={19} />
            </button>
          </div>
          {[
            ...entries.map(([label, href]) => ({ label, href })),
            ...projects.map((p) => ({
              label: p.key + " · " + p.name,
              href: "/projects/" + p.id,
            })),
          ]
            .filter((v) => v.label.toLowerCase().includes(query.toLowerCase()))
            .map((v) => (
              <Link
                key={v.href}
                onClick={() => {
                  setSearch(false);
                  setQuery("");
                }}
                href={v.href}
                className="search-result"
              >
                {v.label}
                <ChevronRight size={15} />
              </Link>
            ))}
        </dialog>
      )}
    </div>
  );
}

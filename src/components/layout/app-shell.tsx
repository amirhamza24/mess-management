"use client"

import { useQuery } from "@tanstack/react-query"
import { ChevronRight, Crown, Home, LogOut, Mail, Menu, PanelLeftClose, PanelLeftOpen, Settings, UserCircle2, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState, useSyncExternalStore } from "react"
import { Logo } from "@/components/brand/logo"
import { MemberAvatar } from "@/components/common/member-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/components/providers/i18n-provider"
import { useMess } from "@/features/mess/mess-provider"
import { useSignOut } from "@/features/auth/use-sign-out"
import { query } from "@/lib/api"
import { qk } from "@/lib/query-keys"
import { cn } from "@/lib/utils"
import { MonthSwitcher } from "./month-switcher"
import { BOTTOM_NAV, findNavItem, isActive, MAIN_NAV, SECONDARY_NAV, type NavItem } from "./nav-items"
import { LanguageSwitch, ThemeToggle } from "./preferences"

/** Registrations waiting for approval (managers only), shown as a badge. */
function usePendingCount() {
  const { isManager } = useMess()
  const { data } = useQuery({
    queryKey: qk.pendingCount,
    queryFn: () => query("pendingCount"),
    enabled: isManager,
    refetchInterval: 60_000,
  })
  return data ?? 0
}

/**
 * Desktop sidebar collapsed (icon rail) or open, remembered in localStorage.
 * useSyncExternalStore: the server renders it open, the client then applies the saved value.
 */
const SIDEBAR_KEY = "messhisab.sidebar-collapsed"
const sidebarListeners = new Set<() => void>()
function subscribeSidebar(cb: () => void) {
  sidebarListeners.add(cb)
  window.addEventListener("storage", cb)
  return () => {
    sidebarListeners.delete(cb)
    window.removeEventListener("storage", cb)
  }
}
function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    () => localStorage.getItem(SIDEBAR_KEY) === "1",
    () => false
  )
  const setCollapsed = (v: boolean) => {
    localStorage.setItem(SIDEBAR_KEY, v ? "1" : "0")
    sidebarListeners.forEach((l) => l())
  }
  return [collapsed, setCollapsed] as const
}

/** Fades/clips a label when the rail is collapsed (width is animated by the aside). */
const fade = (collapsed?: boolean) => cn("transition-opacity duration-200", collapsed ? "opacity-0" : "opacity-100 delay-100")

/** Smoothly folds a block's height away (grid-rows 1fr → 0fr) when collapsed. */
function Fold({ collapsed, children }: { collapsed?: boolean; children: React.ReactNode }) {
  return (
    <div
      aria-hidden={collapsed || undefined}
      inert={collapsed || undefined}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
        collapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

/** Item width: full when open, a 40px square under the icon when the rail is collapsed. */
const railItem = (collapsed?: boolean) =>
  cn("transition-[width,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]", collapsed ? "w-10" : "w-full")

/** Brand tooltip to the right of a rail item; only active while the sidebar is collapsed. */
function RailTip({ label, collapsed, children }: { label: string; collapsed?: boolean; children: React.ReactElement }) {
  return (
    <Tooltip disabled={!collapsed}>
      <TooltipTrigger render={children} />
      <TooltipContent
        side="right"
        sideOffset={14}
        className="rounded-lg bg-linear-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-[0.8rem] font-medium text-white shadow-lg shadow-violet-500/30"
        arrowClassName="bg-violet-600 fill-violet-600"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function useNavItems() {
  const { isManager } = useMess()
  return MAIN_NAV.filter((item) => !item.managerOnly || isManager)
}

function NavLink({ item, onNavigate, badge, collapsed }: { item: NavItem; onNavigate?: () => void; badge?: number; collapsed?: boolean }) {
  const pathname = usePathname()
  const { t } = useI18n()
  const active = isActive(pathname, item.href)
  return (
    <RailTip label={t(item.label)} collapsed={collapsed}>
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? t(item.label) : undefined}
      className={cn(
        "group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap",
        railItem(collapsed),
        active
          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-primary/25"
          : "text-sidebar-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <item.icon className={cn("size-4 shrink-0", active ? "text-sidebar-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
      <span className={cn("truncate", fade(collapsed))}>{t(item.label)}</span>
      {!!badge && collapsed && <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-sidebar" />}
      {!!badge && (
        <span className={cn(fade(collapsed), "ml-auto min-w-5 rounded-full px-1.5 py-0.5 text-center text-[0.65rem] leading-none font-semibold", active ? "bg-white text-primary" : "bg-primary text-primary-foreground")}>
          {badge}
        </span>
      )}
    </Link>
    </RailTip>
  )
}

function SidebarContent({ onNavigate, collapsed }: { onNavigate?: () => void; collapsed?: boolean }) {
  const { t } = useI18n()
  const { mess, isManager } = useMess()
  const items = useNavItems()
  const logout = useSignOut()
  const pending = usePendingCount()

  return (
    <div className="flex h-full flex-col">
      <div className="overflow-hidden px-3.5 pt-5 pb-4 whitespace-nowrap">
        <Logo tagline={mess.name} className={cn("[&>span:last-child]:transition-opacity [&>span:last-child]:duration-200", collapsed && "[&>span:last-child]:opacity-0")} />
      </div>

      <nav className="scrollbar-thin flex-1 space-y-0.5 overflow-x-hidden overflow-y-auto px-3" aria-label={t("nav.menu")}>
        {items.map((item) => (
          <NavLink key={item.href} item={item} onNavigate={onNavigate} collapsed={collapsed} badge={item.href === "/users" ? pending : undefined} />
        ))}

        <div className="my-3 h-px bg-sidebar-border" />

        <NavLink item={SECONDARY_NAV[0]} onNavigate={onNavigate} collapsed={collapsed} />
        <Fold collapsed={collapsed}>
          <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-sidebar-foreground">
            <span>{t("nav.theme")}</span>
            <ThemeToggle className="size-7" />
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm text-sidebar-foreground">
            <span>{t("nav.language")}</span>
            <LanguageSwitch />
          </div>
        </Fold>

        <div className="my-3 h-px bg-sidebar-border" />

        <NavLink item={SECONDARY_NAV[1]} onNavigate={onNavigate} collapsed={collapsed} />
        <RailTip label={t("nav.logout")} collapsed={collapsed}>
          <button
            type="button"
            onClick={logout}
            aria-label={collapsed ? t("nav.logout") : undefined}
            className={cn(
              "flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-sidebar-foreground hover:bg-danger-soft hover:text-destructive",
              railItem(collapsed)
            )}
          >
            <LogOut className="size-4 shrink-0 text-muted-foreground" />
            <span className={fade(collapsed)}>{t("nav.logout")}</span>
          </button>
        </RailTip>
      </nav>

      <Fold collapsed={collapsed}>
        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs whitespace-nowrap text-muted-foreground">
            <Badge variant="secondary" className={cn(isManager && "bg-accent text-accent-foreground")}>
              {t(isManager ? "roles.manager" : "roles.member")}
            </Badge>
            <span className="truncate">{t("app.tagline")}</span>
          </div>
        </div>
      </Fold>
    </div>
  )
}

function UserMenu() {
  const { t } = useI18n()
  const { displayName, me, mess, isManager } = useMess()
  const logout = useSignOut()
  const router = useRouter()
  const avatar = me.member?.avatar_url
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={t("nav.profile")}
            className="group relative rounded-full p-[2px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span aria-hidden className="absolute inset-0 rounded-full bg-linear-to-tr from-violet-600 via-fuchsia-500 to-indigo-500 transition-transform duration-500 group-hover:rotate-180" />
            <span className="relative block rounded-full bg-background p-[2px]">
              <MemberAvatar name={displayName} src={avatar} />
            </span>
            <span aria-hidden className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
          </button>
        }
      />
      <DropdownMenuContent align="end" sideOffset={8} className="w-76 overflow-hidden p-0">
        {/* Gradient profile header */}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="relative overflow-hidden p-0 font-normal">
            <div className="relative flex flex-col items-center bg-linear-to-br from-violet-600 via-fuchsia-600 to-indigo-600 px-4 pt-4 pb-11 text-white">
              <span aria-hidden className="absolute -top-10 -right-8 size-32 rounded-full border border-white/20" />
              <span aria-hidden className="absolute -top-4 -right-2 size-20 rounded-full border border-white/15" />
              <span aria-hidden className="absolute -bottom-12 -left-6 size-28 rounded-full bg-white/10 blur-xl" />
              <span className="relative inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[0.65rem] font-semibold tracking-wide ring-1 ring-white/25 backdrop-blur">
                {isManager ? <Crown className="size-3 text-amber-300" /> : <UserRound className="size-3" />}
                {t(isManager ? "roles.manager" : "roles.member")}
              </span>
              <p className="relative mt-2 flex items-center gap-1.5 truncate text-xs text-white/80">
                <Home className="size-3.5 shrink-0" />
                <span className="truncate">{mess.name}</span>
              </p>
            </div>
            <div className="relative -mt-9 flex flex-col items-center px-4 text-center">
              <span className="shrink-0 rounded-full bg-linear-to-tr from-violet-600 via-fuchsia-500 to-indigo-500 p-[3px]">
                <span className="block rounded-full bg-popover p-[2px]">
                  <MemberAvatar name={displayName} src={avatar} className="size-14 text-base" />
                </span>
              </span>
              <div className="mt-2 w-full min-w-0">
                <p className="truncate text-base font-semibold text-foreground">{displayName}</p>
                <p className="flex items-center justify-center gap-1 truncate text-xs text-muted-foreground">
                  <Mail className="size-3 shrink-0" />
                  <span className="truncate">{me.user.email}</span>
                </p>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <div className="grid gap-1 p-2 pt-3">
          <MenuRow
            icon={UserCircle2}
            tone="from-violet-500 to-indigo-500"
            label={t("nav.profile")}
            hint={t("nav.profileHint")}
            onClick={() => router.push("/profile")}
          />
          <MenuRow
            icon={Settings}
            tone="from-fuchsia-500 to-violet-500"
            label={t("nav.settings")}
            hint={t("nav.settingsHint")}
            onClick={() => router.push("/settings")}
          />
        </div>

        <div className="mx-2 flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2">
          <LanguageSwitch />
          <ThemeToggle className="size-8" />
        </div>

        <DropdownMenuSeparator className="mx-2 my-2" />
        <div className="p-2 pt-0">
          <MenuRow
            icon={LogOut}
            tone="from-rose-500 to-red-600"
            label={t("nav.logout")}
            hint={t("nav.logoutHint")}
            onClick={logout}
            danger
          />
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MenuRow({
  icon: Icon,
  tone,
  label,
  hint,
  onClick,
  danger,
}: {
  icon: typeof Settings
  tone: string
  label: string
  hint: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <DropdownMenuItem
      onClick={onClick}
      className={cn(
        "group/row cursor-pointer gap-3 rounded-xl px-2 py-2 transition-colors focus:bg-transparent",
        danger
          ? "focus:bg-linear-to-r focus:from-rose-500/10 focus:to-red-500/5"
          : "focus:bg-linear-to-r focus:from-violet-500/10 focus:via-fuchsia-500/10 focus:to-indigo-500/5"
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg bg-linear-to-br text-white shadow-sm transition-transform duration-300 group-focus/row:scale-110 group-focus/row:-rotate-6",
          tone
        )}
      >
        <Icon className="size-4 text-white!" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-medium", danger ? "text-destructive!" : "text-foreground!")}>{label}</span>
        <span className="block truncate text-xs text-muted-foreground!">{hint}</span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground! opacity-0 transition-all duration-300 group-focus/row:translate-x-0.5 group-focus/row:opacity-100" />
    </DropdownMenuItem>
  )
}

function BottomNav({ onMore }: { onMore: () => void }) {
  const pathname = usePathname()
  const { t } = useI18n()
  const items = MAIN_NAV.filter((i) => BOTTOM_NAV.includes(i.href))
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-card/85 lg:hidden"
      aria-label={t("nav.menu")}
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const active = isActive(pathname, item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 px-1 py-2 text-[0.65rem] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <item.icon className="size-5" />
              <span className="max-w-full truncate">{t(item.label)}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={onMore}
          className="flex flex-col items-center gap-1 px-1 py-2 text-[0.65rem] font-medium text-muted-foreground"
        >
          <Menu className="size-5" />
          {t("nav.more")}
        </button>
      </div>
    </nav>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { t } = useI18n()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  // Animate width only after a click, so a saved "collapsed" state doesn't animate on page load.
  const [animate, setAnimate] = useState(false)
  const toggleSidebar = () => {
    setAnimate(true)
    setCollapsed(!collapsed)
  }
  const current = findNavItem(pathname)
  const ease = animate && "duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"

  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width] lg:block",
          collapsed ? "w-16" : "w-64",
          ease
        )}
      >
        <div className="h-full w-64">
          <SidebarContent collapsed={collapsed} />
        </div>
      </aside>

      {/* Mobile drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-72 bg-sidebar p-0 duration-300! ease-[cubic-bezier(0.32,0.72,0,1)]! data-ending-style:-translate-x-full! data-ending-style:opacity-100! data-starting-style:-translate-x-full! data-starting-style:opacity-100!"
        >
          <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>
          <SidebarContent onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className={cn("transition-[padding]", collapsed ? "lg:pl-16" : "lg:pl-64", ease)}>
        <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
          <div className="flex h-14 items-center gap-2 px-4 sm:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2 lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("nav.menu")}
            >
              <Menu />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2 hidden lg:inline-flex"
              onClick={toggleSidebar}
              aria-label={t(collapsed ? "nav.expand" : "nav.collapse")}
              title={t(collapsed ? "nav.expand" : "nav.collapse")}
              aria-expanded={!collapsed}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
            <h2 className="min-w-0 truncate text-sm font-semibold sm:text-base">
              {current ? t(current.label) : ""}
            </h2>
            <div className="ml-auto flex items-center gap-1.5">
              {current?.monthly && <MonthSwitcher className="hidden md:flex" />}
              <LanguageSwitch className="hidden sm:inline-flex" />
              <ThemeToggle />
              <UserMenu />
            </div>
          </div>
          {current?.monthly && (
            <div className="flex justify-center border-t px-2 py-1.5 md:hidden">
              <MonthSwitcher />
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 pt-5 pb-28 sm:px-6 lg:pb-10">{children}</main>
      </div>

      <BottomNav onMore={() => setDrawerOpen(true)} />
    </div>
  )
}

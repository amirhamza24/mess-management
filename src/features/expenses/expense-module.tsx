"use client"

import { Money } from "@/components/common/animated-number"
import { Calculator, Hash, Info, LayoutGrid, MoreHorizontal, Pencil, Plus, ShoppingBasket, Trash2, Users, Wallet } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { DownloadMenu } from "@/components/common/download-menu"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { EmptyState } from "@/components/common/empty-state"
import { ErrorState } from "@/components/common/error-state"
import { FadeIn, Stagger, StaggerItem } from "@/components/common/motion"
import { PageHeader } from "@/components/common/page-header"
import { SimpleSelect } from "@/components/common/simple-select"
import { ColorDecor, ColorIcon, colorCardClass, StatCard, StatGridSkeleton } from "@/components/common/stat-card"
import { CardListSkeleton } from "@/components/common/skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useI18n } from "@/components/providers/i18n-provider"
import { useCycleSummary, useInvalidateCycle } from "@/features/accounts/queries"
import { ClosedMonthBanner, MonthGate } from "@/features/cycles/month-gate"
import { useCycleMembers } from "@/features/members/queries"
import { useMemberNames, useMess } from "@/features/mess/mess-provider"
import type { TKey } from "@/i18n"
import { errorKey } from "@/lib/errors"
import { toNumber } from "@/lib/format"
import { deleteExpense } from "@/actions/records"
import { errOf } from "@/lib/api"
import type { FoodExpense, MonthlyCycle } from "@/lib/types"
import { MESS_FUND } from "@/lib/constants"
import { cn } from "@/lib/utils"
import { EXPENSE_KINDS, type ExpenseKind } from "./config"
import { BazarListReport } from "./bazar-list-report"
import { ExpenseFormDialog } from "./expense-form-dialog"
import { useExpenses, type ExpenseRow } from "./queries"

export function ExpenseModule({ kind }: { kind: ExpenseKind }) {
  const { t } = useI18n()
  const cfg = EXPENSE_KINDS[kind]
  return (
    <FadeIn className="grid grid-cols-1 gap-5">
      <PageHeader title={t(`${cfg.ns}.title` as TKey)} description={t(`${cfg.ns}.subtitle` as TKey)} />
      <ClosedMonthBanner />
      <MonthGate
        fallback={
          <div className="grid grid-cols-1 gap-4">
            <StatGridSkeleton count={3} className="lg:grid-cols-3" />
            <Card className="p-4 shadow-xs">
              <CardListSkeleton count={4} />
            </Card>
          </div>
        }
      >
        {(cycle) => <ExpenseContent key={cycle.id} kind={kind} cycle={cycle} />}
      </MonthGate>
    </FadeIn>
  )
}

/** Rotating soft tones for member tiles and category bars (literal classes for Tailwind). */
const TONES = [
  { tile: "border-violet-100 bg-violet-50/80 dark:border-violet-500/20 dark:bg-violet-500/10", dot: "bg-violet-500", bar: "from-violet-400 to-violet-600" },
  { tile: "border-sky-100 bg-sky-50/80 dark:border-sky-500/20 dark:bg-sky-500/10", dot: "bg-sky-500", bar: "from-sky-400 to-sky-600" },
  { tile: "border-emerald-100 bg-emerald-50/80 dark:border-emerald-500/20 dark:bg-emerald-500/10", dot: "bg-emerald-500", bar: "from-emerald-400 to-emerald-600" },
  { tile: "border-amber-100 bg-amber-50/80 dark:border-amber-500/20 dark:bg-amber-500/10", dot: "bg-amber-500", bar: "from-amber-400 to-orange-500" },
  { tile: "border-rose-100 bg-rose-50/80 dark:border-rose-500/20 dark:bg-rose-500/10", dot: "bg-rose-500", bar: "from-rose-400 to-rose-600" },
  { tile: "border-indigo-100 bg-indigo-50/80 dark:border-indigo-500/20 dark:bg-indigo-500/10", dot: "bg-indigo-500", bar: "from-indigo-400 to-indigo-600" },
  { tile: "border-teal-100 bg-teal-50/80 dark:border-teal-500/20 dark:bg-teal-500/10", dot: "bg-teal-500", bar: "from-teal-400 to-teal-600" },
  { tile: "border-fuchsia-100 bg-fuchsia-50/80 dark:border-fuchsia-500/20 dark:bg-fuchsia-500/10", dot: "bg-fuchsia-500", bar: "from-fuchsia-400 to-fuchsia-600" },
]

function ExpenseContent({ kind, cycle }: { kind: ExpenseKind; cycle: MonthlyCycle }) {
  const { t, money, num, date: fmtDate, weekday, monthName } = useI18n()
  const cfg = EXPENSE_KINDS[kind]
  const { canEdit, isManager, mess } = useMess()
  const nameOf = useMemberNames()
  const invalidate = useInvalidateCycle()
  const query = useExpenses(kind, cycle.id)
  const summary = useCycleSummary(cycle.id)
  const { members } = useCycleMembers(cycle.id)

  const [category, setCategory] = useState("")
  // "" = everyone, MESS_FUND = bazar bought from deposits (paid_by null), else a member id.
  const [buyer, setBuyer] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ExpenseRow | null>(null)
  const [deleting, setDeleting] = useState<ExpenseRow | null>(null)
  const [busy, setBusy] = useState(false)

  const rows = useMemo(() => query.data ?? [], [query.data])
  const filtered = rows.filter(
    (r) =>
      (!category || r.category === category) &&
      (!buyer || (buyer === MESS_FUND ? r.paid_by === null : r.paid_by === buyer))
  )
  const buyerOptions = [
    { value: "", label: t("common.allMembers") },
    ...members.map((m) => ({ value: m.id, label: nameOf(m.id) })),
    ...(kind === "food" ? [{ value: MESS_FUND, label: t("bazar.messFund") }] : []),
  ]
  const total = rows.reduce((s, r) => s + toNumber(r.amount), 0)

  // Group by date (newest first) with daily totals.
  const groups = useMemo(() => {
    const map = new Map<string, ExpenseRow[]>()
    for (const r of filtered) map.set(r.date, [...(map.get(r.date) ?? []), r])
    return [...map.entries()].map(([d, items]) => ({
      date: d,
      items,
      total: items.reduce((s, r) => s + toNumber(r.amount), 0),
    }))
  }, [filtered])

  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of rows) map.set(r.category, (map.get(r.category) ?? 0) + toNumber(r.amount))
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [rows])

  // Food only: what each member of this month bought (members with nothing show ৳0),
  // plus bazar bought from the mess fund (paid_by = null) when there is any.
  const byBuyer = useMemo(() => {
    if (kind !== "food") return []
    const map = new Map<string, number>(members.map((m) => [m.id, 0]))
    let fund = 0
    for (const r of rows) {
      if (r.paid_by) map.set(r.paid_by, (map.get(r.paid_by) ?? 0) + toNumber(r.amount))
      else fund += toNumber(r.amount)
    }
    const list = [...map.entries()]
      .map(([id, amount]) => ({ id, name: nameOf(id), amount }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
    return fund > 0 ? [...list, { id: "", name: t("bazar.messFund"), amount: fund }] : list
  }, [kind, members, rows, nameOf, t])

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const remove = async () => {
    if (!deleting) return
    setBusy(true)
    const error = errOf(await deleteExpense(kind, deleting.id))
    setBusy(false)
    if (error) {
      toast.error(t(errorKey(error)))
      return
    }
    toast.success(t(`${cfg.ns}.deleted` as TKey))
    setDeleting(null)
    await invalidate(cycle.id, [cfg.queryKey])
  }

  // Rows sharing a split_group are one bazar paid by several members.
  const groupOf = (r: ExpenseRow | null) => {
    const g = r && "split_group" in r ? r.split_group : null
    return g ? rows.filter((x) => "split_group" in x && x.split_group === g) : []
  }
  const editingGroup = useMemo(() => groupOf(editing), [editing, rows]) // eslint-disable-line react-hooks/exhaustive-deps
  const deletingGroup = groupOf(deleting)
  const groupPayers = new Set(editingGroup.map((r) => r.paid_by))
  const splitBadge = (r: ExpenseRow) => {
    const n = groupOf(r).length
    return n > 1 ? (
      <span
        title={t("bazar.splitOf", { count: n })}
        className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-violet-100 px-1.5 py-0.5 align-middle text-[0.65rem] font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300"
      >
        <Users className="size-3" />
        {num(n)}
      </span>
    ) : null
  }

  const catLabel = (c: string) => t(`${cfg.categoryPrefix}.${c}` as TKey)
  const filteredTotal = groups.reduce((sum, g) => sum + g.total, 0)

  const rowMenu = (r: ExpenseRow) =>
    canEdit && (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={t("common.actions")}>
              <MoreHorizontal />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => {
              setEditing(r)
              setFormOpen(true)
            }}
          >
            <Pencil /> {t("common.edit")}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(r)}>
            <Trash2 /> {t("common.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  const s = summary.data

  return (
    <div className="grid grid-cols-1 gap-5">
      {query.isPending ? (
        <StatGridSkeleton count={3} className="lg:grid-cols-3" />
      ) : (
        <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StaggerItem className="col-span-2 lg:col-span-1">
            <StatCard icon={Wallet} color="emerald" label={t(cfg.totalLabel)} value={total} format={(n) => money(n)} />
          </StaggerItem>
          <StaggerItem>
            <StatCard icon={Hash} color="indigo" label={t("bazar.entries")} value={rows.length} format={(n) => num(Math.round(n))} />
          </StaggerItem>
          <StaggerItem>
            {kind === "food" ? (
              <StatCard
                icon={Calculator}
                color="violet"
                label={t("bazar.mealRate")}
                value={s?.meal_rate ?? 0}
                format={(n) => money(n, { rate: true })}
              />
            ) : (
              <StatCard
                icon={Users}
                color="amber"
                label={t("expenses.perMember")}
                value={s?.other_share ?? 0}
                format={(n) => money(n)}
              />
            )}
          </StaggerItem>
        </Stagger>
      )}

      {byBuyer.length > 0 && (
        <Card className={cn(colorCardClass("fuchsia", "to-40%"), "gap-3 p-4 shadow-xs")}>
          <ColorDecor color="fuchsia" />
          <div className="relative flex items-center gap-3">
            <ColorIcon color="fuchsia" icon={ShoppingBasket} />
            <h2 className="text-sm font-semibold">{t("bazar.byMember")}</h2>
          </div>
          <div className="relative grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {byBuyer.map((b, i) => {
              const value = b.id || MESS_FUND
              const active = buyer === value
              return (
              <button
                type="button"
                key={value}
                onClick={() => setBuyer(active ? "" : value)}
                aria-pressed={active}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-all hover:shadow-sm",
                  b.amount > 0 ? TONES[i % TONES.length].tile : "border-border bg-card/70",
                  active && "shadow-md ring-2 ring-violet-500 ring-offset-1 ring-offset-background",
                  buyer && !active && "opacity-60"
                )}
              >
                <span className={cn("flex min-w-0 items-center gap-2", !b.id && "text-muted-foreground")}>
                  <span className={cn("size-2 shrink-0 rounded-full", b.amount > 0 ? TONES[i % TONES.length].dot : "bg-muted-foreground/40")} />
                  <span className="truncate">{b.name}</span>
                </span>
                <span className={cn("tabular shrink-0 font-semibold", b.amount === 0 && "text-muted-foreground")}>
                  <Money value={b.amount} />
                </span>
              </button>
              )
            })}
          </div>
        </Card>
      )}

      <div className="flex items-start gap-2 rounded-lg bg-accent/50 px-3.5 py-2.5 text-sm text-accent-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        {t(cfg.ruleLabel)}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_18rem]">
        <Card className="@container gap-0 p-0 shadow-xs">
          {/* Sized by the card, not the screen: the category sidebar makes it narrow on laptops. */}
          <div className="flex flex-col gap-3 border-b p-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
            <div className="grid grid-cols-2 gap-2 @2xl:flex">
              <SimpleSelect
                value={category}
                onChange={setCategory}
                options={[{ value: "", label: t("common.all") }, ...cfg.categories.map((c) => ({ value: c, label: catLabel(c) }))]}
                className="@2xl:w-44"
              />
              <SimpleSelect
                value={buyer}
                onChange={setBuyer}
                options={buyerOptions}
                className="@2xl:w-48"
              />
            </div>
            <div className="flex items-center gap-2 *:flex-1 @2xl:*:flex-none">
              {kind === "food" && filtered.length > 0 && (
                <DownloadMenu
                  size="default"
                  filename={`bazar-${cycle.year}-${String(cycle.month).padStart(2, "0")}`}
                  sheet={(ref) => (
                    <BazarListReport
                      ref={ref}
                      rows={filtered as FoodExpense[]}
                      messName={mess.name}
                      month={monthName(cycle.year, cycle.month)}
                      filter={[category && catLabel(category), buyerOptions.find((o) => o.value === buyer && buyer)?.label].filter(Boolean).join(" · ")}
                      className="w-[1100px]"
                    />
                  )}
                />
              )}
              {canEdit && (
                <Button onClick={openAdd}>
                  <Plus /> {t(`${cfg.ns}.add` as TKey)}
                </Button>
              )}
            </div>
          </div>

          {query.isPending ? (
            <div className="p-4">
              <CardListSkeleton count={4} />
            </div>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : groups.length === 0 ? (
            <EmptyState
              icon={cfg.icon}
              title={t(`${cfg.ns}.empty` as TKey)}
              description={isManager ? t(`${cfg.ns}.emptyManager` as TKey) : undefined}
              action={
                canEdit && (
                  <Button onClick={openAdd}>
                    <Plus /> {t(`${cfg.ns}.add` as TKey)}
                  </Button>
                )
              }
            />
          ) : (
            <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="pl-4">{t("common.date")}</TableHead>
                    <TableHead>{t("common.category")}</TableHead>
                    <TableHead>{t("common.description")}</TableHead>
                    <TableHead>{t(cfg.paidByLabel)}</TableHead>
                    <TableHead>{t(kind === "food" ? "bazar.list" : "common.note")}</TableHead>
                    <TableHead className="text-right">{t("common.amount")}</TableHead>
                    {canEdit && <TableHead className="w-12 pr-4" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {groups.flatMap((g) =>
                    g.items.map((r, i) => (
                      <TableRow key={r.id} className={cn(i === 0 && "border-t-2")}>
                        <TableCell className="pl-4 whitespace-nowrap">
                          {i === 0 ? (
                            <>
                              <span className="font-medium">{fmtDate(g.date)}</span>
                              <span className="block text-xs text-muted-foreground">{weekday(g.date)}</span>
                            </>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-2 font-medium">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                              <cfg.icon className="size-3.5" />
                            </span>
                            {catLabel(r.category)}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-48 truncate text-muted-foreground">{r.description || "—"}</TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {r.paid_by ? nameOf(r.paid_by) : kind === "food" ? t("bazar.messFund") : "—"}
                          {splitBadge(r)}
                        </TableCell>
                        <TableCell className="max-w-56 text-muted-foreground">
                          <span title={r.note ?? undefined} className="line-clamp-2 whitespace-pre-line">{r.note || "—"}</span>
                        </TableCell>
                        <TableCell className="tabular text-right font-semibold"><Money value={r.amount} /></TableCell>
                        {canEdit && <TableCell className="pr-4 text-right">{rowMenu(r)}</TableCell>}
                      </TableRow>
                    ))
                  )}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="pl-4 font-semibold" colSpan={5}>{t("common.total")}</TableCell>
                    <TableCell className="tabular text-right font-semibold"><Money value={filteredTotal} /></TableCell>
                    {canEdit && <TableCell className="pr-4" />}
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            {/* Mobile: grouped by day */}
            <div className="divide-y md:hidden">
              {groups.map((g) => (
                <section key={g.date}>
                  <header className="flex items-center justify-between bg-muted/40 px-4 py-2 text-xs">
                    <span className="font-medium">
                      {fmtDate(g.date, "long")} <span className="text-muted-foreground">· {weekday(g.date)}</span>
                    </span>
                    <span className="tabular font-semibold">
                      {t("bazar.dailyTotal")}: <Money value={g.total} />
                    </span>
                  </header>
                  <ul className="divide-y">
                    {g.items.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                          <cfg.icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {catLabel(r.category)}
                            {r.description && <span className="font-normal text-muted-foreground"> — {r.description}</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {r.paid_by ? `${t(cfg.paidByLabel)}: ${nameOf(r.paid_by)}` : ""}
                            {r.note ? `${r.paid_by ? " · " : ""}${r.note}` : ""}
                            {splitBadge(r)}
                          </p>
                        </div>
                        <span className="tabular text-sm font-semibold"><Money value={r.amount} /></span>
                        {rowMenu(r)}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            </>
          )}
        </Card>

        <Card className={cn(colorCardClass("amber", "to-40%"), "h-fit gap-3 shadow-xs")}>
          <ColorDecor color="amber" />
          <CardHeader className="relative flex flex-row items-center gap-3">
            <ColorIcon color="amber" icon={LayoutGrid} />
            <CardTitle className="text-sm">{t("bazar.byCategory")}</CardTitle>
          </CardHeader>
          <CardContent className="relative grid grid-cols-1 gap-3">
            {byCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("empty.noData")}</p>
            ) : (
              byCategory.map(([c, amount], i) => (
                <div key={c} className="grid gap-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span>{catLabel(c)}</span>
                    <span className="tabular font-medium"><Money value={amount} /></span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted/80">
                    <div className={cn("h-full rounded-full bg-linear-to-r transition-[width] duration-700", TONES[i % TONES.length].bar)} style={{ width: `${total ? (amount / total) * 100 : 0}%` }} />
                  </div>
                </div>
              ))
            )}
            {byCategory.length > 0 && (
              <div className="mt-1 flex items-center justify-between border-t pt-3 text-sm font-semibold">
                <span>{t("common.total")}</span>
                <span className="tabular"><Money value={total} /></span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {canEdit && (
        <ExpenseFormDialog
          kind={kind}
          cycle={cycle}
          members={members.filter((m) => m.status === "active" || groupPayers.has(m.id))}
          open={formOpen}
          onOpenChange={setFormOpen}
          expense={editing}
          group={editingGroup}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t(`${cfg.ns}.deleteConfirmTitle` as TKey)}
        description={
          deletingGroup.length > 1
            ? `${t("bazar.deleteSplit", { count: deletingGroup.length })} ${t(`${cfg.ns}.deleteConfirm` as TKey)}`
            : t(`${cfg.ns}.deleteConfirm` as TKey)
        }
        confirmLabel={t("common.delete")}
        destructive
        pending={busy}
        onConfirm={remove}
      />
    </div>
  )
}

"use client"

import { Money } from "@/components/common/animated-number"
import { Calculator, ShoppingBasket, UtensilsCrossed } from "lucide-react"
import { BalanceAmount, BalanceBadge, balanceKind } from "@/components/common/balance"
import { MemberAvatar } from "@/components/common/member-avatar"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useI18n } from "@/components/providers/i18n-provider"
import type { SettlementRow } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Member Hisab table: Total Meals · Meal Rate · Total Bazar · Expense · Balance.
 * Total Bazar = own bazar (+ any deposit); Expense = meal cost (+ other share);
 * Balance = Total Bazar − Expense.
 */
export function SettlementTable({
  rows,
  mealRate,
  highlightId,
  onSelect,
}: {
  rows: SettlementRow[]
  mealRate: number
  highlightId?: string
  onSelect?: (row: SettlementRow) => void
}) {
  const { localName, t, num } = useI18n()
  const sum = (k: "meals" | "paid" | "total_cost") => rows.reduce((s, r) => s + r[k], 0)
  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/40 hover:bg-muted/40">
          <TableHead className="pl-4">{t("common.member")}</TableHead>
          <TableHead className="text-right">{t("accounts.totalMeals")}</TableHead>
          <TableHead className="text-right">{t("accounts.mealRate")}</TableHead>
          <TableHead className="text-right">{t("accounts.expense")}</TableHead>
          <TableHead className="text-right">{t("accounts.totalBazar")}</TableHead>
          <TableHead className="pr-4 text-right">{t("accounts.balance")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow
            key={r.member_id}
            onClick={onSelect ? () => onSelect(r) : undefined}
            onKeyDown={onSelect ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(r)) : undefined}
            tabIndex={onSelect ? 0 : undefined}
            className={cn(
              r.member_id === highlightId && "bg-accent/40",
              r.status === "removed" && "opacity-70",
              onSelect && "cursor-pointer focus-visible:bg-accent/50 focus-visible:outline-none"
            )}
          >
            <TableCell className="pl-4">
              <span className="flex items-center gap-2 font-medium">
                <MemberAvatar name={localName(r)} src={r.avatar_url} className="size-7" />
                <span className={cn("max-w-40 truncate", onSelect && "hover:text-primary")}>{localName(r)}</span>
              </span>
            </TableCell>
            <TableCell className="tabular text-right">{num(r.meals, 1)}</TableCell>
            <TableCell className="tabular text-right text-muted-foreground"><Money value={mealRate} rate /></TableCell>
            <TableCell className="tabular text-right font-medium"><Money value={r.total_cost} /></TableCell>
            <TableCell className="tabular text-right">
              <TotalBazar row={r} />
            </TableCell>
            <TableCell className="pr-4 text-right">
              <BalanceAmount balance={r.balance} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      {rows.length > 1 && (
        <TableFooter>
          <TableRow>
            <TableCell className="pl-4 font-semibold">{t("accounts.totals")}</TableCell>
            <TableCell className="tabular text-right font-semibold">{num(sum("meals"), 1)}</TableCell>
            <TableCell />
            <TableCell className="tabular text-right font-semibold"><Money value={sum("total_cost")} /></TableCell>
            <TableCell className="tabular text-right font-semibold"><Money value={sum("paid")} /></TableCell>
            <TableCell className="pr-4" />
          </TableRow>
        </TableFooter>
      )}
    </Table>
  )
}

function TotalBazar({ row }: { row: SettlementRow }) {
  const { t, money } = useI18n()
  return (
    <>
      <span className="block"><Money value={row.paid} /></span>
      {row.deposit > 0.005 && (
        <span className="block text-[0.7rem] text-muted-foreground">{t("accounts.inclDeposit", { amount: money(row.deposit) })}</span>
      )}
    </>
  )
}

/** One member's Hisab as a card: meals, meal rate, total bazar, expense and balance. */
export function SettlementCard({
  row,
  mealRate,
  className,
  onSelect,
}: {
  row: SettlementRow
  mealRate: number
  className?: string
  onSelect?: (row: SettlementRow) => void
}) {
  const { localName, t, num } = useI18n()
  const kind = balanceKind(row.balance)
  return (
    <div
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect ? () => onSelect(row) : undefined}
      onKeyDown={onSelect ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(row)) : undefined}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        onSelect && "cursor-pointer transition-shadow hover:shadow-md hover:ring-1 hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <MemberAvatar name={localName(row)} src={row.avatar_url} className="size-9" />
          <span className="truncate font-semibold">{localName(row)}</span>
        </span>
        <BalanceBadge balance={row.balance} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat icon={UtensilsCrossed} label={t("accounts.totalMeals")} value={num(row.meals, 1)} />
        <Stat icon={Calculator} label={t("accounts.mealRate")} value={<Money value={mealRate} rate />} />
        <Stat icon={ShoppingBasket} label={t("accounts.bazar")} value={<Money value={row.paid} />} />
      </div>

      <div className="tabular flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{t("accounts.expense")}</span>
        <span className="font-semibold"><Money value={row.total_cost} /></span>
      </div>

      <div
        className={cn(
          "tabular flex items-center justify-between rounded-lg px-3 py-2.5 font-semibold",
          kind === "due" && "bg-danger-soft text-destructive",
          kind === "advance" && "bg-success-soft text-success",
          kind === "settled" && "bg-muted text-muted-foreground"
        )}
      >
        <span>{t(`accounts.${kind}`)}</span>
        <span className="text-lg"><Money value={Math.abs(row.balance)} /></span>
      </div>
    </div>
  )
}

function Stat({ icon: Icon, label, value }: { icon: typeof Calculator; label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/60 px-2.5 py-2">
      <p className="flex items-center gap-1 text-[0.65rem] text-muted-foreground">
        <Icon className="size-3 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className="tabular truncate text-sm font-semibold">{value}</p>
    </div>
  )
}

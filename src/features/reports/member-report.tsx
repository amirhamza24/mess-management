"use client"

import { Money } from "@/components/common/animated-number"
import { ArrowDownLeft, ArrowUpRight, Calculator, CheckCircle2, ShoppingBasket, UtensilsCrossed } from "lucide-react"
import { forwardRef } from "react"
import { useI18n } from "@/components/providers/i18n-provider"
import { todayISO } from "@/lib/format"
import type { CycleSummary, SettlementRow } from "@/lib/types"
import { cn } from "@/lib/utils"

type Kind = "receive" | "pay" | "settled"
const kindOf = (balance: number): Kind => (Math.abs(balance) <= 0.005 ? "settled" : balance < 0 ? "receive" : "pay")

/**
 * Member report: a simple table (Total Meals · Meal Rate · Total Bazar · Expense ·
 * Balance) followed by one card per member. Fixed colours + container queries, so
 * the same component is shown on screen and saved as PNG / JPG / PDF.
 */
export const MemberReport = forwardRef<
  HTMLDivElement,
  { s: CycleSummary; messName: string; month: string; className?: string }
>(function MemberReport({ s, messName, month, className }, ref) {
  const { localName, t, num, date } = useI18n()
  const rows = s.members
  const total = (k: "meals" | "paid" | "total_cost") => rows.reduce((a, r) => a + r[k], 0)

  return (
    <div ref={ref} className={cn("@container bg-white font-sans text-slate-900", className)}>
      {/* Header */}
      <div className="bg-linear-to-br from-violet-700 via-violet-600 to-indigo-600 px-5 py-6 text-white @3xl:px-8">
        <div className="flex flex-col gap-5 @3xl:flex-row @3xl:items-end @3xl:justify-between">
          <div className="min-w-0">
            <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-violet-200 uppercase">{t("app.name")}</p>
            <h2 className="mt-1 truncate text-2xl font-bold">{messName}</h2>
            <p className="text-sm text-violet-100">
              {t("reports.member")} · {month}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 @3xl:gap-3">
            <HeaderStat label={t("hisabReport.totalBazar")} value={<Money value={s.food_total} />} />
            <HeaderStat label={t("hisabReport.totalMeals")} value={num(s.total_meals, 1)} />
            <HeaderStat label={t("hisabReport.mealRate")} value={<Money value={s.meal_rate} rate />} highlight />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 px-5 py-6 @3xl:px-8">
        {/* Table */}
        <div className="scrollbar-thin overflow-x-auto rounded-2xl ring-1 ring-slate-200">
          <table className="tabular w-full min-w-[38rem] text-sm">
            <thead>
              <tr className="bg-slate-100 text-xs text-slate-600">
                <th className="px-4 py-2.5 text-left font-semibold">{t("common.member")}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.totalMeals")}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.mealRate")}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.expense")}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.totalBazar")}</th>
                <th className="px-4 py-2.5 text-right font-semibold">{t("accounts.balance")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.member_id} className={cn("border-t border-slate-100", i % 2 === 1 && "bg-slate-50/70")}>
                  <td className="px-4 py-2.5 font-medium">{localName(r)}</td>
                  <td className="px-3 py-2.5 text-right">{num(r.meals, 1)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-500"><Money value={s.meal_rate} rate /></td>
                  <td className="px-3 py-2.5 text-right font-medium"><Money value={r.total_cost} /></td>
                  <td className="px-3 py-2.5 text-right"><Money value={r.paid} /></td>
                  <td className="px-4 py-2.5 text-right">
                    <BalancePill balance={r.balance} />
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 1 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-100 font-semibold">
                  <td className="px-4 py-2.5">{t("hisabReport.total")}</td>
                  <td className="px-3 py-2.5 text-right">{num(total("meals"), 1)}</td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5 text-right"><Money value={total("total_cost")} /></td>
                  <td className="px-3 py-2.5 text-right"><Money value={total("paid")} /></td>
                  <td className="px-4 py-2.5" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Cards */}
        <section>
          <h3 className="mb-3 text-base font-semibold">{t("accounts.memberCards")}</h3>
          <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {rows.map((r) => (
              <MemberCard key={r.member_id} row={r} mealRate={s.meal_rate} />
            ))}
          </div>
        </section>

        <p className="text-right text-[0.65rem] text-slate-400">{t("reports.generatedOn", { date: date(todayISO(), "long") })}</p>
      </div>
    </div>
  )
})

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")

const KIND_STYLE: Record<Kind, { strip: string; avatar: string; ring: string; head: string; name: string }> = {
  receive: {
    strip: "bg-emerald-600 text-white",
    avatar: "bg-emerald-600",
    ring: "ring-emerald-200",
    head: "border-emerald-200 bg-linear-to-r from-emerald-100 via-emerald-50 to-emerald-50/40",
    name: "text-emerald-950",
  },
  pay: {
    strip: "bg-rose-600 text-white",
    avatar: "bg-rose-600",
    ring: "ring-rose-200",
    head: "border-rose-200 bg-linear-to-r from-rose-100 via-rose-50 to-rose-50/40",
    name: "text-rose-950",
  },
  settled: {
    strip: "bg-slate-100 text-slate-600",
    avatar: "bg-slate-400",
    ring: "ring-slate-200",
    head: "border-slate-200 bg-linear-to-r from-slate-100 to-slate-50",
    name: "text-slate-900",
  },
}

function MemberCard({ row, mealRate }: { row: SettlementRow; mealRate: number }) {
  const { localName, t, num } = useI18n()
  const kind = kindOf(row.balance)
  const c = KIND_STYLE[kind]
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-white ring-1", c.ring)}>
      <div className={cn("flex items-center gap-3 border-b px-4 py-3", c.head)}>
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm ring-2 ring-white", c.avatar)}>
          {initials(localName(row))}
        </span>
        <p className={cn("min-w-0 flex-1 truncate font-semibold", c.name)}>{localName(row)}</p>
      </div>

      <div className="grid grid-cols-3 gap-2 px-4 pt-3">
        <MiniStat icon={UtensilsCrossed} label={t("accounts.totalMeals")} value={num(row.meals, 1)} />
        <MiniStat icon={Calculator} label={t("accounts.mealRate")} value={<Money value={mealRate} rate />} />
        <MiniStat icon={ShoppingBasket} label={t("accounts.bazar")} value={<Money value={row.paid} />} />
      </div>

      {/* Calculation: Total Bazar − Expense = Balance */}
      <div className="tabular mx-4 mt-3 grid gap-1.5 rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-100">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">{t("accounts.totalBazar")}</span>
          <span className="font-semibold text-sky-700"><Money value={row.paid} /></span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">
            <span className="mr-1 font-bold text-rose-600">−</span>
            {t("accounts.expense")}
            {row.other_share <= 0.005 && (
              <span className="ml-1 text-[0.65rem] text-slate-400">
                ({num(row.meals, 1)} × <Money value={mealRate} rate />)
              </span>
            )}
          </span>
          <span className="font-semibold text-rose-600"><Money value={row.total_cost} /></span>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-dashed border-slate-300 pt-1.5">
          <span className="font-medium text-slate-700">
            <span className="mr-1 font-bold">=</span>
            {t("accounts.balance")}
          </span>
          <span
            className={cn(
              "font-bold",
              kind === "receive" ? "text-emerald-700" : kind === "pay" ? "text-rose-700" : "text-slate-600"
            )}
          >
            {kind === "receive" ? "+" : kind === "pay" ? "−" : ""}
            <Money value={Math.abs(row.balance)} />
          </span>
        </div>
      </div>

      <div className={cn("tabular mt-3 flex items-center justify-between px-4 py-3", c.strip)}>
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          {kind === "receive" ? <ArrowDownLeft className="size-4" /> : kind === "pay" ? <ArrowUpRight className="size-4" /> : <CheckCircle2 className="size-4" />}
          {t(kind === "receive" ? "hisabReport.willReceive" : kind === "pay" ? "hisabReport.willPay" : "hisabReport.settled")}
        </span>
        <span className="text-xl font-bold"><Money value={Math.abs(row.balance)} /></span>
      </div>
    </div>
  )
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Calculator; label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 px-2.5 py-2 ring-1 ring-slate-100">
      <p className="flex items-center gap-1 text-[0.62rem] font-medium text-slate-500">
        <Icon className="size-3 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className="tabular truncate text-sm font-bold text-slate-800">{value}</p>
    </div>
  )
}

function HeaderStat({ label, value, highlight }: { label: string; value: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-xl px-3 py-2.5", highlight ? "bg-white text-violet-800" : "bg-white/15")}>
      <p className={cn("truncate text-[0.65rem] font-medium", highlight ? "text-violet-500" : "text-violet-100")}>{label}</p>
      <p className="tabular truncate text-base font-bold @3xl:text-lg">{value}</p>
    </div>
  )
}

function BalancePill({ balance }: { balance: number }) {
  const { t } = useI18n()
  const kind = kindOf(balance)
  if (kind === "settled")
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">{t("hisabReport.settled")}</span>
  const receive = kind === "receive"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        receive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
      )}
    >
      {receive ? <ArrowDownLeft className="size-3" /> : <ArrowUpRight className="size-3" />}
      <Money value={Math.abs(balance)} /> · {t(receive ? "hisabReport.willReceive" : "hisabReport.willPay")}
    </span>
  )
}

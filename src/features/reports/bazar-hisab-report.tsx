"use client"

import { Money } from "@/components/common/animated-number"
import { ArrowDownLeft, ArrowUpRight, Calculator, CheckCircle2, Divide, Receipt, ShoppingBasket, UtensilsCrossed } from "lucide-react"
import { forwardRef } from "react"
import { useI18n } from "@/components/providers/i18n-provider"
import { todayISO } from "@/lib/format"
import type { CycleSummary, SettlementRow } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Bazar & meal Hisab: who bought how much bazar, how the meal rate is made,
 * each member's calculation and the final "will receive / will pay" list.
 *
 * Uses fixed (non-theme) colours and container queries, so the same component
 * renders on screen (any width) and as the downloaded PNG / JPG / PDF.
 */
export const BazarHisabReport = forwardRef<
  HTMLDivElement,
  { s: CycleSummary; messName: string; month: string; className?: string }
>(function BazarHisabReport({ s, messName, month, className }, ref) {
  const { localName, t, num, date } = useI18n()
  const rows = s.members
  const byBazar = [...rows].sort((a, b) => b.bazar - a.bazar || a.full_name.localeCompare(b.full_name))
  const receive = rows.filter((r) => r.balance < -0.005).sort((a, b) => a.balance - b.balance)
  const pay = rows.filter((r) => r.balance > 0.005).sort((a, b) => b.balance - a.balance)
  const settled = rows.filter((r) => Math.abs(r.balance) <= 0.005)
  const pct = (v: number) => (s.food_total > 0 ? Math.round((v / s.food_total) * 100) : 0)

  return (
    <div ref={ref} className={cn("@container bg-white font-sans text-slate-900", className)}>
      {/* Header */}
      <div className="bg-linear-to-br from-violet-700 via-violet-600 to-indigo-600 px-5 py-6 text-white @3xl:px-8">
        <div className="flex flex-col gap-5 @3xl:flex-row @3xl:items-end @3xl:justify-between">
          <div className="min-w-0">
            <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-violet-200 uppercase">{t("app.name")}</p>
            <h2 className="mt-1 truncate text-2xl font-bold">{messName}</h2>
            <p className="text-sm text-violet-100">
              {t("hisabReport.title")} · {month}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 @3xl:gap-3">
            <HeaderStat icon={ShoppingBasket} label={t("hisabReport.totalBazar")} value={<Money value={s.food_total} />} />
            <HeaderStat icon={UtensilsCrossed} label={t("hisabReport.totalMeals")} value={num(s.total_meals, 1)} />
            <HeaderStat icon={Calculator} label={t("hisabReport.mealRate")} value={<Money value={s.meal_rate} rate />} highlight />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 px-5 py-6 @3xl:px-8">
        {/* 1. Bazar by person */}
        <section>
          <SectionTitle n={1} title={t("hisabReport.bazarByPerson")} desc={t("hisabReport.bazarByPersonDesc")} />
          {s.food_total <= 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-slate-100">
              {t("hisabReport.noBazar")}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
              {byBazar.map((r, i) => (
                <BazarCard key={r.member_id} row={r} tone={i} pct={pct(r.bazar)} label={t("hisabReport.ofTotal", { pct: num(pct(r.bazar)) })} />
              ))}
              {s.bazar_unassigned > 0.005 && (
                <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-500">
                    <ShoppingBasket className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-600">{t("hisabReport.unassigned")}</p>
                    <p className="tabular text-lg font-bold text-slate-700"><Money value={s.bazar_unassigned} /></p>
                    <p className="text-[0.7rem] text-slate-400">{t("hisabReport.unassignedHint")}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. Meal rate + other share */}
        <section>
          <SectionTitle n={2} title={t("hisabReport.rateTitle")} />
          <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-[1fr_auto]">
            <div className="flex flex-wrap items-stretch gap-2 rounded-2xl bg-violet-50 p-3 ring-1 ring-violet-100 @xl:flex-nowrap">
              <FormulaBox label={t("hisabReport.totalBazar")} value={<Money value={s.food_total} />} />
              <Op icon={Divide} />
              <FormulaBox label={t("hisabReport.totalMeals")} value={num(s.total_meals, 1)} />
              <Op text="=" />
              <FormulaBox label={t("hisabReport.mealRate")} value={<Money value={s.meal_rate} rate />} strong />
            </div>
            {s.other_total > 0 && (
              <div className="flex items-center gap-3 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-100">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Receipt className="size-4" />
                </span>
                <div className="tabular text-sm">
                  <p className="font-medium text-amber-900">{t("hisabReport.otherTitle")}</p>
                  <p className="text-amber-800">
                    <Money value={s.other_total} /> ÷ {num(s.member_count)} {t("hisabReport.members")} ={" "}
                    <strong><Money value={s.other_share} /></strong> {t("hisabReport.perMember")}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3. Member-wise calculation */}
        <section>
          <SectionTitle n={3} title={t("hisabReport.calcTitle")} desc={t("hisabReport.calcDesc")} />
          <div className="scrollbar-thin overflow-x-auto rounded-2xl ring-1 ring-slate-200">
            <table className="tabular w-full min-w-[38rem] text-sm">
              <thead>
                <tr className="bg-slate-100 text-xs text-slate-600">
                  <th className="px-3 py-2.5 text-left font-semibold">{t("common.member")}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.totalMeals")}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.mealRate")}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.expense")}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.totalBazar")}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{t("accounts.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.member_id} className={cn("border-t border-slate-100", i % 2 === 1 && "bg-slate-50/70")}>
                    <td className="px-3 py-2.5 font-medium">{localName(r)}</td>
                    <td className="px-3 py-2.5 text-right">{num(r.meals, 1)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-500"><Money value={s.meal_rate} rate /></td>
                    <td className="px-3 py-2.5 text-right font-semibold"><Money value={r.total_cost} /></td>
                    <td className="px-3 py-2.5 text-right text-sky-700"><Money value={r.paid} /></td>
                    <td className="px-3 py-2.5 text-right">
                      <BalancePill balance={r.balance} />
                    </td>
                  </tr>
                ))}
              </tbody>
              {rows.length > 1 && (
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-100 font-semibold">
                    <td className="px-3 py-2.5">{t("hisabReport.total")}</td>
                    <td className="px-3 py-2.5 text-right">{num(sum(rows, "meals"), 1)}</td>
                    <td className="px-3 py-2.5" />
                    <td className="px-3 py-2.5 text-right"><Money value={sum(rows, "total_cost")} /></td>
                    <td className="px-3 py-2.5 text-right"><Money value={sum(rows, "paid")} /></td>
                    <td className="px-3 py-2.5" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>

        {/* 4. Final list */}
        <section>
          <SectionTitle n={4} title={t("hisabReport.finalTitle")} />
          <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-2">
            <FinalList
              tone="receive"
              title={t("hisabReport.willReceive")}
              desc={t("hisabReport.willReceiveDesc")}
              rows={receive}
              empty={t("hisabReport.nobody")}
              totalLabel={t("hisabReport.total")}
            />
            <FinalList
              tone="pay"
              title={t("hisabReport.willPay")}
              desc={t("hisabReport.willPayDesc")}
              rows={pay}
              empty={t("hisabReport.nobody")}
              totalLabel={t("hisabReport.total")}
            />
          </div>
          {settled.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <CheckCircle2 className="size-3.5 text-slate-400" />
              <span className="font-medium">{t("hisabReport.settled")}:</span>
              {settled.map((r) => localName(r)).join(", ")}
            </p>
          )}
        </section>

        <p className="text-right text-[0.65rem] text-slate-400">{t("reports.generatedOn", { date: date(todayISO(), "long") })}</p>
      </div>
    </div>
  )
})

const sum = (rows: SettlementRow[], k: "meals" | "paid" | "total_cost") =>
  rows.reduce((a, r) => a + r[k], 0)

const CARD_TONES = [
  { ring: "ring-violet-100", bg: "bg-violet-50", avatar: "bg-violet-600", bar: "bg-violet-500", text: "text-violet-800" },
  { ring: "ring-sky-100", bg: "bg-sky-50", avatar: "bg-sky-500", bar: "bg-sky-500", text: "text-sky-800" },
  { ring: "ring-emerald-100", bg: "bg-emerald-50", avatar: "bg-emerald-500", bar: "bg-emerald-500", text: "text-emerald-800" },
  { ring: "ring-amber-100", bg: "bg-amber-50", avatar: "bg-amber-500", bar: "bg-amber-500", text: "text-amber-800" },
  { ring: "ring-rose-100", bg: "bg-rose-50", avatar: "bg-rose-500", bar: "bg-rose-500", text: "text-rose-800" },
  { ring: "ring-indigo-100", bg: "bg-indigo-50", avatar: "bg-indigo-500", bar: "bg-indigo-500", text: "text-indigo-800" },
]

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")

function BazarCard({ row, tone, pct, label }: { row: SettlementRow; tone: number; pct: number; label: string }) {
  const { localName } = useI18n()
  const none = row.bazar <= 0
  const c = CARD_TONES[tone % CARD_TONES.length]
  return (
    <div className={cn("rounded-2xl p-4 ring-1", none ? "bg-slate-50 ring-slate-100" : `${c.bg} ${c.ring}`)}>
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white",
            none ? "bg-slate-300" : c.avatar
          )}
        >
          {initials(localName(row))}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-700">{localName(row)}</p>
          <p className={cn("tabular text-xl font-bold", none ? "text-slate-400" : c.text)}><Money value={row.bazar} /></p>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/80 ring-1 ring-slate-100">
        <div className={cn("h-full rounded-full", none ? "bg-slate-200" : c.bar)} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <p className="mt-1.5 text-[0.7rem] text-slate-500">{label}</p>
    </div>
  )
}

function HeaderStat({
  icon: Icon,
  label,
  value,
  highlight,
}: {
  icon: typeof ShoppingBasket
  label: string
  value: React.ReactNode
  highlight?: boolean
}) {
  return (
    <div className={cn("min-w-0 rounded-xl px-3 py-2.5", highlight ? "bg-white text-violet-800" : "bg-white/15")}>
      <p className={cn("flex items-center gap-1 text-[0.65rem] font-medium", highlight ? "text-violet-500" : "text-violet-100")}>
        <Icon className="size-3 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className="tabular truncate text-base font-bold @3xl:text-lg">{value}</p>
    </div>
  )
}

function SectionTitle({ n, title, desc }: { n: number; title: string; desc?: string }) {
  return (
    <div className="mb-3 flex items-start gap-2.5">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
        {n}
      </span>
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        {desc && <p className="text-xs text-slate-500">{desc}</p>}
      </div>
    </div>
  )
}

function FormulaBox({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-28 flex-1 rounded-xl px-3 py-2.5 text-center",
        strong ? "bg-violet-600 text-white" : "bg-white ring-1 ring-violet-100"
      )}
    >
      <p className={cn("text-[0.7rem] font-medium", strong ? "text-violet-100" : "text-slate-500")}>{label}</p>
      <p className="tabular text-lg font-bold">{value}</p>
    </div>
  )
}

function Op({ icon: Icon, text }: { icon?: typeof Divide; text?: string }) {
  return (
    <span className="flex items-center justify-center px-1 text-lg font-bold text-violet-400">
      {Icon ? <Icon className="size-5" /> : text}
    </span>
  )
}

function BalancePill({ balance }: { balance: number }) {
  const { t } = useI18n()
  if (Math.abs(balance) <= 0.005)
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">{t("hisabReport.settled")}</span>
  const receive = balance < 0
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

function FinalList({
  tone,
  title,
  desc,
  rows,
  empty,
  totalLabel,
}: {
  tone: "receive" | "pay"
  title: string
  desc: string
  rows: SettlementRow[]
  empty: string
  totalLabel: string
}) {
  const { localName } = useI18n()
  const receive = tone === "receive"
  const Icon = receive ? ArrowDownLeft : ArrowUpRight
  const total = rows.reduce((a, r) => a + Math.abs(r.balance), 0)
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-2xl ring-1", receive ? "ring-emerald-200" : "ring-rose-200")}>
      <div className={cn("flex items-center gap-3 px-4 py-3 text-white", receive ? "bg-emerald-600" : "bg-rose-600")}>
        <span className="flex size-9 items-center justify-center rounded-full bg-white/20">
          <Icon className="size-4" />
        </span>
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-xs opacity-85">{desc}</p>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="flex flex-1 items-center justify-center px-4 py-5 text-center text-sm text-slate-400">{empty}</p>
      ) : (
        <ul className={cn("flex-1 divide-y", receive ? "divide-emerald-100 bg-emerald-50/40" : "divide-rose-100 bg-rose-50/40")}>
          {rows.map((r) => (
            <li key={r.member_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0 truncate text-sm font-medium">{localName(r)}</span>
              <span className={cn("tabular shrink-0 font-bold", receive ? "text-emerald-700" : "text-rose-700")}><Money value={Math.abs(r.balance)} /></span>
            </li>
          ))}
        </ul>
      )}
      <div
        className={cn(
          "tabular flex items-center justify-between border-t-2 px-4 py-3 font-bold",
          receive ? "border-emerald-300 bg-emerald-100 text-emerald-900" : "border-rose-300 bg-rose-100 text-rose-900"
        )}
      >
        <span className="text-sm uppercase tracking-wide">{totalLabel}</span>
        <span className="text-base"><Money value={total} /></span>
      </div>
    </div>
  )
}

"use client"

import { CheckCircle2, Clock3 } from "lucide-react"
import { forwardRef } from "react"
import { Money } from "@/components/common/animated-number"
import { useI18n } from "@/components/providers/i18n-provider"
import type { SettleLine } from "@/features/accounts/queries"
import { todayISO } from "@/lib/format"
import type { SettlementKind } from "@/lib/settlement"
import { cn } from "@/lib/utils"

const TONE: Record<SettlementKind, { ring: string; head: string; track: string; bar: string; amount: string }> = {
  collect: {
    ring: "ring-rose-200",
    head: "bg-linear-to-r from-rose-100 to-rose-50 text-rose-950",
    track: "bg-rose-200/80",
    bar: "bg-rose-500",
    amount: "text-rose-700",
  },
  payout: {
    ring: "ring-emerald-200",
    head: "bg-linear-to-r from-emerald-100 to-emerald-50 text-emerald-950",
    track: "bg-emerald-200/80",
    bar: "bg-emerald-500",
    amount: "text-emerald-700",
  },
}

const sum = (lines: SettleLine[], key: "target" | "done") => lines.reduce((a, l) => a + l.progress[key], 0)

/**
 * Settle up report: who has paid and who has received their money after the month
 * was closed (read-only; managers record it on Monthly Hisab). Fixed colours +
 * container queries, so the same component is shown on screen and saved as PNG / JPG / PDF.
 */
export const SettleUpReport = forwardRef<
  HTMLDivElement,
  { lines: SettleLine[]; messName: string; month: string; className?: string }
>(function SettleUpReport({ lines, messName, month, className }, ref) {
  const { localName, t, num, date } = useI18n()
  const side = (kind: SettlementKind) =>
    lines.filter((l) => l.progress.kind === kind).sort((a, b) => b.progress.target - a.progress.target)
  const collect = side("collect")
  const payout = side("payout")
  const moving = collect.length + payout.length
  const finished = [...collect, ...payout].filter((l) => l.progress.left === 0).length
  const nothingToSettle = lines.filter((l) => l.progress.kind === null)

  return (
    <div ref={ref} className={cn("@container bg-white font-sans text-slate-900", className)}>
      <div className="bg-linear-to-br from-violet-700 via-violet-600 to-indigo-600 px-5 py-6 text-white @3xl:px-8">
        <div className="flex flex-col gap-5 @3xl:flex-row @3xl:items-end @3xl:justify-between">
          <div className="min-w-0">
            <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-violet-200 uppercase">{t("app.name")}</p>
            <h2 className="mt-1 truncate text-2xl font-bold">{messName}</h2>
            <p className="text-sm text-violet-100">
              {t("settleUp.title")} · {month}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 @3xl:gap-3">
            <HeaderStat label={t("settleUp.collected")} value={<Money value={sum(collect, "done")} />} />
            <HeaderStat label={t("settleUp.given")} value={<Money value={sum(payout, "done")} />} />
            <HeaderStat label={t("settleUp.membersDone")} value={`${num(finished)} / ${num(moving)}`} highlight />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 px-5 py-6 @3xl:px-8">
        {moving > 0 && finished === moving && (
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 className="size-4 shrink-0" /> {t("settleUp.allDone")}
          </p>
        )}
        <div className="grid grid-cols-1 items-start gap-5 @3xl:grid-cols-2">
          <Side kind="collect" lines={collect} />
          <Side kind="payout" lines={payout} />
        </div>
        {nothingToSettle.length > 0 && (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
            <span className="font-semibold text-slate-800">{t("settleUp.nothingToSettle")}:</span>{" "}
            {nothingToSettle.map((l) => localName(l.row)).join(", ")}
          </p>
        )}
        <p className="text-right text-[0.65rem] text-slate-400">{t("reports.generatedOn", { date: date(todayISO(), "long") })}</p>
      </div>
    </div>
  )
})

function Side({ kind, lines }: { kind: SettlementKind; lines: SettleLine[] }) {
  const { t, money } = useI18n()
  const tone = TONE[kind]
  const total = sum(lines, "target")
  const done = sum(lines, "done")
  return (
    <section className={cn("min-w-0 overflow-hidden rounded-2xl bg-white ring-1", tone.ring)}>
      <header className={cn("px-4 py-3", tone.head)}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">{t(kind === "collect" ? "settleUp.willPay" : "settleUp.willReceive")}</h3>
          <span className="tabular text-lg font-bold"><Money value={total} /></span>
        </div>
        {total > 0 && (
          <>
            <div className={cn("mt-2 h-1.5 overflow-hidden rounded-full", tone.track)}>
              <div className={cn("h-full rounded-full", tone.bar)} style={{ width: `${Math.min(100, (done / total) * 100)}%` }} />
            </div>
            <p className="tabular mt-1.5 text-xs">
              {t(kind === "collect" ? "settleUp.collectedOf" : "settleUp.paidOf", { done: money(done), total: money(total) })}
            </p>
          </>
        )}
      </header>
      {lines.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-slate-500">{t(kind === "collect" ? "settleUp.noPay" : "settleUp.noReceive")}</p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {lines.map((l) => (
            <MemberLine key={l.row.member_id} line={l} kind={kind} />
          ))}
        </ul>
      )}
    </section>
  )
}

function MemberLine({ line: { row, entries, progress }, kind }: { line: SettleLine; kind: SettlementKind }) {
  const { localName, t, money, date } = useI18n()
  const settled = progress.left === 0
  return (
    <li className={cn("px-4 py-3", settled && "bg-emerald-50 shadow-[inset_4px_0_0_var(--color-emerald-500)]")}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium break-words">{localName(row)}</p>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={cn("tabular font-bold", TONE[kind].amount)}><Money value={progress.target} /></span>
          <span
            className={cn(
              "tabular inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
              settled ? "bg-emerald-600 text-white" : "bg-amber-50 text-amber-800"
            )}
          >
            {settled ? <CheckCircle2 className="size-3" /> : <Clock3 className="size-3" />}
            {settled ? t(kind === "collect" ? "settleUp.paid" : "settleUp.received") : t("settleUp.left", { amount: money(progress.left) })}
          </span>
        </div>
      </div>
      {entries.length > 0 && (
        <ul className="tabular mt-1.5 grid gap-0.5 text-xs text-slate-500">
          {entries.map((e) => (
            <li key={e.id} className="break-words">
              <span className="font-medium text-slate-700">
                {t(e.kind === "collect" ? "settleUp.paid" : "settleUp.received")} {money(e.amount)}
              </span>
              {" · "}
              {date(e.date)} · {t(`paymentMethods.${e.payment_method}`)}
              {e.note && ` · ${e.note}`}
            </li>
          ))}
        </ul>
      )}
    </li>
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

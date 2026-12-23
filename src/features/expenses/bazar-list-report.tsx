"use client"

import { ShoppingBasket, Users } from "lucide-react"
import { forwardRef } from "react"
import { Money } from "@/components/common/animated-number"
import { useI18n } from "@/components/providers/i18n-provider"
import { useMemberNames } from "@/features/mess/mess-provider"
import type { TKey } from "@/i18n"
import { todayISO, toNumber } from "@/lib/format"
import type { FoodExpense } from "@/lib/types"
import { cn } from "@/lib/utils"

type Entry = { key: string; date: string; category: string; description: string | null; list: string; amount: number; payers: { id: string | null; amount: number }[] }

/** One entry per bazar: the rows of a split (same split_group) are merged back together. */
function toEntries(rows: FoodExpense[]): Entry[] {
  const map = new Map<string, Entry>()
  for (const r of rows) {
    const key = r.split_group || r.id
    const amount = toNumber(r.amount)
    const found = map.get(key)
    if (found) {
      found.amount += amount
      found.payers.push({ id: r.paid_by, amount })
      continue
    }
    map.set(key, { key, date: r.date, category: r.category, description: r.description, list: r.note ?? "", amount, payers: [{ id: r.paid_by, amount }] })
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Bazar list for download (PNG / JPG / PDF): every bazar of the month with who
 * bought it and the items bought, day by day. Fixed colours, fixed width.
 */
export const BazarListReport = forwardRef<
  HTMLDivElement,
  { rows: FoodExpense[]; messName: string; month: string; filter?: string; className?: string }
>(function BazarListReport({ rows, messName, month, filter, className }, ref) {
  const { t, num, date, weekday } = useI18n()
  const nameOf = useMemberNames()
  const entries = toEntries(rows)
  const days = [...new Set(entries.map((e) => e.date))]
  const total = entries.reduce((s, e) => s + e.amount, 0)
  const payerName = (id: string | null) => (id ? nameOf(id) : t("bazar.messFund"))

  return (
    <div ref={ref} className={cn("bg-white font-sans text-slate-900", className)}>
      <div className="flex items-end justify-between gap-6 bg-linear-to-br from-violet-700 via-violet-600 to-indigo-600 px-8 py-6 text-white">
        <div className="min-w-0">
          <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-violet-200 uppercase">{t("app.name")}</p>
          <h2 className="mt-1 truncate text-2xl font-bold">{messName}</h2>
          <p className="text-sm text-violet-100">
            {t("bazar.list")} · {month}
            {filter && ` · ${filter}`}
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/15 px-4 py-2.5">
            <p className="text-[0.65rem] font-medium text-violet-100">{t("bazar.entries")}</p>
            <p className="tabular text-lg font-bold">{num(entries.length)}</p>
          </div>
          <div className="rounded-xl bg-white px-4 py-2.5 text-violet-800">
            <p className="text-[0.65rem] font-medium text-violet-500">{t("bazar.totalFood")}</p>
            <p className="tabular text-lg font-bold"><Money value={total} /></p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 px-8 py-6">
        {days.map((day) => {
          const items = entries.filter((e) => e.date === day)
          return (
            <section key={day} className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
              <header className="flex items-center justify-between bg-slate-100 px-5 py-2.5 text-sm">
                <span className="font-semibold">
                  {date(day, "long")} <span className="font-normal text-slate-500">· {weekday(day)}</span>
                </span>
                <span className="tabular font-semibold text-slate-700">
                  {t("bazar.dailyTotal")}: <Money value={items.reduce((s, e) => s + e.amount, 0)} />
                </span>
              </header>
              <ul className="divide-y divide-slate-100">
                {items.map((e) => (
                  <li key={e.key} className="grid grid-cols-[14rem_1fr_7rem] gap-5 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-semibold text-violet-800">
                        <ShoppingBasket className="size-4 shrink-0" />
                        {t(`foodCategories.${e.category}` as TKey)}
                      </p>
                      {e.description && <p className="mt-0.5 text-xs break-words text-slate-500">{e.description}</p>}
                      <div className="mt-2 grid gap-0.5 text-xs text-slate-600">
                        {e.payers.length > 1 && (
                          <p className="flex items-center gap-1 font-medium text-slate-500">
                            <Users className="size-3" /> {t("bazar.splitOf", { count: e.payers.length })}
                          </p>
                        )}
                        {e.payers.map((p, i) => (
                          <p key={i} className="tabular flex justify-between gap-2">
                            <span className="truncate font-medium text-slate-700">{payerName(p.id)}</span>
                            {e.payers.length > 1 && <Money value={p.amount} />}
                          </p>
                        ))}
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed break-words whitespace-pre-line text-slate-800">
                      {e.list || <span className="text-slate-400">—</span>}
                    </p>
                    <p className="tabular text-right text-base font-bold">
                      <Money value={e.amount} />
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        <div className="flex items-center justify-between rounded-2xl bg-violet-50 px-5 py-3 font-semibold text-violet-900 ring-1 ring-violet-200">
          <span>{t("common.total")}</span>
          <span className="tabular text-lg"><Money value={total} /></span>
        </div>
        <p className="text-right text-[0.65rem] text-slate-400">{t("reports.generatedOn", { date: date(todayISO(), "long") })}</p>
      </div>
    </div>
  )
})

"use client"

import { forwardRef } from "react"
import { DownloadMenu } from "@/components/common/download-menu"
import { useI18n } from "@/components/providers/i18n-provider"
import type { CycleMember } from "@/features/members/queries"
import { daysInMonth, todayISO, toNumber } from "@/lib/format"
import type { Meal, MonthlyCycle } from "@/lib/types"

/**
 * "Download" menu for the month's meal sheet (members × days) as PNG, JPG or PDF.
 * The sheet uses fixed colours, so the file looks the same in light and dark mode.
 */
export function MealSheetDownload({
  cycle,
  members,
  meals,
  messName,
}: {
  cycle: MonthlyCycle
  members: CycleMember[]
  meals: Meal[]
  messName: string
}) {
  return (
    <DownloadMenu
      filename={`meals-${cycle.year}-${String(cycle.month).padStart(2, "0")}`}
      sheet={(ref) => <MealSheet ref={ref} cycle={cycle} members={members} meals={meals} messName={messName} />}
    />
  )
}

/** Printable meal sheet with fixed (non-theme) colours. */
const MealSheet = forwardRef<
  HTMLDivElement,
  { cycle: MonthlyCycle; members: CycleMember[]; meals: Meal[]; messName: string }
>(function MealSheet({ cycle, members, meals, messName }, ref) {
  const { localName, t, num, digits, weekday, monthName, date } = useI18n()
  const days = daysInMonth(cycle.year, cycle.month)
  const dayNumbers = Array.from({ length: days }, (_, i) => i + 1)
  const pad = (n: number) => String(n).padStart(2, "0")
  const isoOf = (d: number) => `${cycle.year}-${pad(cycle.month)}-${pad(d)}`

  const { grid, memberTotals, dayTotals, grand } = (() => {
    const grid = new Map<string, Map<number, number>>()
    const memberTotals = new Map<string, number>()
    const dayTotals = new Array<number>(days + 1).fill(0)
    let grand = 0
    for (const m of meals) {
      const day = Number(m.date.slice(8, 10))
      const total = toNumber(m.total)
      if (!grid.has(m.member_id)) grid.set(m.member_id, new Map())
      grid.get(m.member_id)!.set(day, total)
      memberTotals.set(m.member_id, (memberTotals.get(m.member_id) ?? 0) + total)
      dayTotals[day] += total
      grand += total
    }
    return { grid, memberTotals, dayTotals, grand }
  })()

  return (
    <div ref={ref} className="w-max bg-white p-8 font-sans text-slate-900">
      <div className="mb-5 flex items-end justify-between gap-8 border-b-2 border-violet-600 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-violet-700 uppercase">{t("app.name")}</p>
          <h1 className="text-2xl font-bold">{messName}</h1>
          <p className="text-sm text-slate-500">
            {t("meals.sheetTitle")} · {monthName(cycle.year, cycle.month)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">{t("meals.monthTotal")}</p>
          <p className="tabular text-3xl font-bold text-violet-700">{num(grand, 1)}</p>
        </div>
      </div>

      <table className="tabular border-collapse text-xs">
        <thead>
          <tr className="bg-violet-600 text-white">
            <th className="border border-violet-700 px-3 py-2 text-left font-semibold">{t("meals.member")}</th>
            {dayNumbers.map((d) => {
              const isFriday = new Date(cycle.year, cycle.month - 1, d).getDay() === 5
              return (
                <th
                  key={d}
                  className={`w-8 border border-violet-700 px-1 py-1 text-center font-semibold ${isFriday ? "bg-violet-800" : ""}`}
                >
                  <div>{digits(pad(d))}</div>
                  <div className="text-[0.55rem] font-normal opacity-80">{weekday(isoOf(d))}</div>
                </th>
              )
            })}
            <th className="border border-violet-700 px-3 py-2 text-right font-semibold">{t("meals.total")}</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m, i) => {
            const row = grid.get(m.id)
            return (
              <tr key={m.id} className={i % 2 ? "bg-slate-50" : "bg-white"}>
                <td className="border border-slate-200 px-3 py-1.5 font-medium whitespace-nowrap">{localName(m)}</td>
                {dayNumbers.map((d) => {
                  const v = row?.get(d)
                  return (
                    <td
                      key={d}
                      className={`border border-slate-200 px-1 py-1.5 text-center ${v && v > 3 ? "font-semibold text-violet-700" : ""}`}
                    >
                      {v ? num(v, 1) : <span className="text-slate-300">–</span>}
                    </td>
                  )
                })}
                <td className="border border-slate-200 bg-violet-50 px-3 py-1.5 text-right font-bold text-violet-800">
                  {num(memberTotals.get(m.id) ?? 0, 1)}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="bg-slate-100 font-semibold">
            <td className="border border-slate-300 px-3 py-2">{t("meals.dayTotal")}</td>
            {dayNumbers.map((d) => (
              <td key={d} className="border border-slate-300 px-1 py-2 text-center">
                {dayTotals[d] ? num(dayTotals[d], 1) : <span className="text-slate-300">–</span>}
              </td>
            ))}
            <td className="border border-slate-300 bg-violet-600 px-3 py-2 text-right font-bold text-white">{num(grand, 1)}</td>
          </tr>
        </tfoot>
      </table>

      <p className="mt-4 text-right text-[0.65rem] text-slate-400">{t("meals.generatedOn", { date: date(todayISO(), "long") })}</p>
    </div>
  )
})

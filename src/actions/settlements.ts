"use server"

import type { z } from "zod"
import { settlementEditLimit, settlementProgress } from "@/lib/settlement"
import { settlementSchema } from "@/lib/validation"
import { cycleOfMess, requireMessManager } from "@/server/context"
import { db } from "@/server/db"
import { AppError, run } from "@/server/errors"
import { nullIfEmpty, parse } from "@/server/guards"
import { queries } from "@/server/queries"
import { toDbDate } from "@/server/serialize"

// Settling up: money handed over once a month is closed. These records sit next
// to the accounting and never change a balance, so the month stays locked.

/** Records money collected from, or given to, a member — at most what is still left. */
export async function addSettlement(cycleId: string, values: z.input<typeof settlementSchema>) {
  return run(async () => {
    const ctx = await requireMessManager()
    const data = parse(settlementSchema, values)
    await cycleOfMess(cycleId, ctx.mess.id)
    const { members } = await queries.cycleSummary(cycleId)
    const row = members.find((m) => m.member_id === data.member_id)
    if (!row) throw new AppError("MEMBER_NOT_IN_MONTH")

    await db.$transaction(
      async (tx) => {
        // Locks the month so two clicks cannot both record the same money.
        const [cycle] = await tx.$queryRaw<{ status: string }[]>`SELECT status::text FROM monthly_cycles WHERE id = ${cycleId} FOR UPDATE`
        if (cycle?.status !== "closed") throw new AppError("MONTH_NOT_CLOSED")
        const entries = await tx.settlement.findMany({
          where: { monthly_cycle_id: cycleId, member_id: data.member_id },
          select: { kind: true, amount: true },
        })
        const now = settlementProgress(row.balance, entries.map((e) => ({ kind: e.kind, amount: e.amount.toNumber() })))
        if (now.kind !== data.kind || data.amount > now.left + 0.001) throw new AppError("SETTLEMENT_MISMATCH")
        await tx.settlement.create({
          data: {
            monthly_cycle_id: cycleId,
            member_id: data.member_id,
            kind: data.kind,
            amount: data.amount,
            date: toDbDate(data.date),
            payment_method: data.payment_method,
            note: nullIfEmpty(data.note),
          },
        })
      },
      { timeout: 15000 }
    )
    return null
  })
}

/** Corrects an entry's amount, date, method or note; the member and direction stay as recorded. */
export async function updateSettlement(id: string, values: z.input<typeof settlementSchema>) {
  return run(async () => {
    const ctx = await requireMessManager()
    const data = parse(settlementSchema, values)
    const found = await db.settlement.findFirst({
      where: { id, cycle: { mess_id: ctx.mess.id } },
      select: { monthly_cycle_id: true, member_id: true },
    })
    if (!found) throw new AppError("NOT_FOUND")
    const cycleId = found.monthly_cycle_id
    const { members } = await queries.cycleSummary(cycleId)
    const row = members.find((m) => m.member_id === found.member_id)
    if (!row) throw new AppError("MEMBER_NOT_IN_MONTH")

    await db.$transaction(
      async (tx) => {
        const [cycle] = await tx.$queryRaw<{ status: string }[]>`SELECT status::text FROM monthly_cycles WHERE id = ${cycleId} FOR UPDATE`
        if (cycle?.status !== "closed") throw new AppError("MONTH_NOT_CLOSED")
        const entries = (
          await tx.settlement.findMany({
            where: { monthly_cycle_id: cycleId, member_id: found.member_id },
            select: { id: true, kind: true, amount: true },
          })
        ).map((e) => ({ id: e.id, kind: e.kind, amount: e.amount.toNumber() }))
        const entry = entries.find((e) => e.id === id)
        if (!entry) throw new AppError("NOT_FOUND")
        const limit = settlementEditLimit(row.balance, entries.filter((e) => e.id !== id), entry)
        if (data.amount > limit + 0.001) throw new AppError("SETTLEMENT_MISMATCH")
        await tx.settlement.update({
          where: { id },
          data: {
            amount: data.amount,
            date: toDbDate(data.date),
            payment_method: data.payment_method,
            note: nullIfEmpty(data.note),
          },
        })
      },
      { timeout: 15000 }
    )
    return null
  })
}

export async function deleteSettlement(id: string) {
  return run(async () => {
    const ctx = await requireMessManager()
    const { count } = await db.settlement.deleteMany({ where: { id, cycle: { mess_id: ctx.mess.id } } })
    if (count === 0) throw new AppError("NOT_FOUND")
    return null
  })
}

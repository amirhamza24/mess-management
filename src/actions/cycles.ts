"use server"

import { z } from "zod"
import { db } from "@/server/db"
import { AppError, run } from "@/server/errors"
import { parse } from "@/server/guards"
import { cycleOfMess, requireMessManager } from "@/server/context"

const startSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  memberIds: z.array(z.string()).min(1),
})

/**
 * Starts a monthly cycle with the selected members. Each member's rent row is
 * carried over from their latest previous month (else 0); rent itself is
 * managed on the House Rent page.
 */
export async function startMonth(values: z.input<typeof startSchema>) {
  return run(async () => {
    const ctx = await requireMessManager()
    const messId = ctx.mess.id
    if (!values.memberIds?.length) throw new AppError("NO_MEMBERS")
    const { year, month, memberIds } = parse(startSchema, values)
    if (await db.monthlyCycle.findUnique({ where: { mess_id_year_month: { mess_id: messId, year, month } } }))
      throw new AppError("MONTH_EXISTS")

    // Only members of the caller's own mess can be added.
    const members = await db.member.findMany({ where: { id: { in: memberIds }, mess_id: messId }, select: { id: true } })
    if (members.length === 0) throw new AppError("NO_MEMBERS")

    const ids = members.map((m) => m.id)

    // Latest previous rent per member, read once outside the transaction
    // (rows come newest first, so the first one seen per member wins).
    const previous = await db.houseRent.findMany({
      where: {
        member_id: { in: ids },
        cycle: { mess_id: messId, OR: [{ year: { lt: year } }, { year, month: { lt: month } }] },
      },
      orderBy: [{ cycle: { year: "desc" } }, { cycle: { month: "desc" } }],
      select: { member_id: true, amount: true },
    })
    const lastRent = new Map<string, (typeof previous)[number]["amount"]>()
    for (const r of previous) if (!lastRent.has(r.member_id)) lastRent.set(r.member_id, r.amount)

    const cycle = await db.$transaction(
      async (tx) => {
        const created = await tx.monthlyCycle.create({ data: { mess_id: messId, year, month } })
        await tx.monthlyMember.createMany({
          data: ids.map((id) => ({ monthly_cycle_id: created.id, member_id: id })),
        })
        await tx.houseRent.createMany({
          data: ids.map((id) => ({ monthly_cycle_id: created.id, member_id: id, amount: lastRent.get(id) ?? 0 })),
        })
        await tx.member.updateMany({
          where: { id: { in: ids }, status: { not: "active" } },
          data: { status: "active", left_at: null },
        })
        return created
      },
      { timeout: 15000 },
    )
    return { id: cycle.id }
  })
}

export async function setMonthStatus(cycleId: string, status: "open" | "closed") {
  return run(async () => {
    const ctx = await requireMessManager()
    await cycleOfMess(cycleId, ctx.mess.id)
    await db.monthlyCycle.update({
      where: { id: cycleId },
      data: { status, closed_at: status === "closed" ? new Date() : null },
    })
    return null
  })
}

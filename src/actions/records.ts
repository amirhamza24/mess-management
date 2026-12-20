"use server"

import { MESS_FUND } from "@/lib/constants"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { db } from "@/server/db"
import { AppError, run } from "@/server/errors"
import { assertDateInCycle, assertMembersInCycle, nullIfEmpty, openCycle, parse } from "@/server/guards"
import { toDbDate } from "@/server/serialize"
import { requireMessManager } from "@/server/context"
import {
  foodExpenseSchema,
  isValidMealValue,
  nonNegativeAmountSchema,
  otherExpenseSchema,
  paymentSchema,
  rentSchema,
  bazarEntrySchema,
} from "@/lib/validation"

// Mutations for monthly records. Every action: manager only, month must be
// open, dates inside the month, referenced members part of the month.

// ---- Meals ---------------------------------------------------------------

const mealValue = z.number().refine(isValidMealValue)
const dayMealsSchema = z.object({
  date: z.string(),
  entries: z.array(z.object({ member_id: z.string(), breakfast: mealValue, lunch: mealValue, dinner: mealValue })),
})

/** Saves one day's meals. All-zero entries remove that member's record for the day. */
export async function saveDayMeals(cycleId: string, values: z.input<typeof dayMealsSchema>) {
  return run(async () => {
    const ctx = await requireMessManager()
    const { date, entries } = parse(dayMealsSchema, values)
    const cycle = await openCycle(cycleId, ctx.mess.id)
    assertDateInCycle(cycle, date)
    await assertMembersInCycle(cycleId, entries.map((e) => e.member_id))
    const day = toDbDate(date)

    await db.$transaction(
      entries.map((e) => {
        const key = { monthly_cycle_id_member_id_date: { monthly_cycle_id: cycleId, member_id: e.member_id, date: day } }
        if (e.breakfast + e.lunch + e.dinner === 0) {
          return db.meal.deleteMany({ where: { monthly_cycle_id: cycleId, member_id: e.member_id, date: day } })
        }
        const values = { breakfast: e.breakfast, lunch: e.lunch, dinner: e.dinner }
        return db.meal.upsert({
          where: key,
          create: { monthly_cycle_id: cycleId, member_id: e.member_id, date: day, ...values },
          update: values,
        })
      })
    )
    return null
  })
}

// ---- Food & other expenses ------------------------------------------------

export async function saveExpense(
  kind: "food" | "other",
  cycleId: string,
  values: z.input<typeof foodExpenseSchema> | z.input<typeof otherExpenseSchema>,
  id?: string
) {
  return run(async () => {
    const ctx = await requireMessManager()
    const data = kind === "food" ? parse(foodExpenseSchema, values) : parse(otherExpenseSchema, values)
    const cycle = await openCycle(cycleId, ctx.mess.id)
    assertDateInCycle(cycle, data.date)
    const paidBy = data.paid_by === MESS_FUND ? null : nullIfEmpty(data.paid_by)
    await assertMembersInCycle(cycleId, [paidBy])
    const row = {
      date: toDbDate(data.date),
      paid_by: paidBy,
      description: nullIfEmpty(data.description),
      amount: data.amount,
      note: nullIfEmpty(data.note),
    }
    if (kind === "food") {
      const category = data.category as z.output<typeof foodExpenseSchema>["category"]
      if (id) {
        await openCycle((await db.foodExpense.findUniqueOrThrow({ where: { id } })).monthly_cycle_id, ctx.mess.id)
        await db.foodExpense.update({ where: { id }, data: { ...row, category, monthly_cycle_id: cycleId } })
      } else await db.foodExpense.create({ data: { ...row, category, monthly_cycle_id: cycleId } })
    } else {
      const category = data.category as z.output<typeof otherExpenseSchema>["category"]
      if (id) {
        await openCycle((await db.otherExpense.findUniqueOrThrow({ where: { id } })).monthly_cycle_id, ctx.mess.id)
        await db.otherExpense.update({ where: { id }, data: { ...row, category, monthly_cycle_id: cycleId } })
      } else await db.otherExpense.create({ data: { ...row, category, monthly_cycle_id: cycleId } })
    }
    return null
  })
}

/**
 * Saves one bazar with its payers as one food expense row per payer, linked by
 * split_group. `replace` names what it supersedes when editing: a single row
 * (`id`) or a whole split (`group`); those rows are removed in the same transaction.
 */
export async function saveSplitBazar(
  cycleId: string,
  values: z.input<typeof bazarEntrySchema>,
  replace?: { id?: string; group?: string }
) {
  return run(async () => {
    const ctx = await requireMessManager()
    const data = parse(bazarEntrySchema, values)
    const cycle = await openCycle(cycleId, ctx.mess.id)
    assertDateInCycle(cycle, data.date)
    const payers = data.payers.map((p) => ({ paid_by: p.paid_by === MESS_FUND ? null : p.paid_by, amount: p.amount }))
    await assertMembersInCycle(cycleId, payers.map((p) => p.paid_by))

    let oldIds: string[] = []
    if (replace?.group || replace?.id) {
      const old = await db.foodExpense.findMany({
        where: replace.group ? { split_group: replace.group } : { id: replace.id },
        select: { id: true, monthly_cycle_id: true },
      })
      if (old.length === 0) throw new AppError("NOT_FOUND")
      for (const cid of new Set(old.map((r) => r.monthly_cycle_id))) await openCycle(cid, ctx.mess.id)
      oldIds = old.map((r) => r.id)
    }
    const group = payers.length > 1 ? (replace?.group ?? randomUUID()) : null

    const create = db.foodExpense.createMany({
      data: payers.map((p) => ({
        split_group: group,
        monthly_cycle_id: cycleId,
        date: toDbDate(data.date),
        category: data.category,
        description: nullIfEmpty(data.description),
        note: nullIfEmpty(data.note),
        paid_by: p.paid_by,
        amount: p.amount,
      })),
    })
    if (oldIds.length) await db.$transaction([db.foodExpense.deleteMany({ where: { id: { in: oldIds } } }), create])
    else await create
    return payers.length
  })
}

export async function deleteExpense(kind: "food" | "other", id: string) {
  return run(async () => {
    const ctx = await requireMessManager()
    if (kind === "food") {
      const row = await db.foodExpense.findUniqueOrThrow({ where: { id } })
      await openCycle(row.monthly_cycle_id, ctx.mess.id)
      // A split bazar is one purchase: deleting any of its rows deletes them all.
      if (row.split_group) {
        await db.foodExpense.deleteMany({ where: { split_group: row.split_group, monthly_cycle_id: row.monthly_cycle_id } })
      } else await db.foodExpense.delete({ where: { id } })
    } else {
      const row = await db.otherExpense.findUniqueOrThrow({ where: { id } })
      await openCycle(row.monthly_cycle_id, ctx.mess.id)
      await db.otherExpense.delete({ where: { id } })
    }
    return null
  })
}

// ---- Payments -------------------------------------------------------------

export async function savePayment(cycleId: string, values: z.input<typeof paymentSchema>, id?: string) {
  return run(async () => {
    const ctx = await requireMessManager()
    const data = parse(paymentSchema, values)
    const cycle = await openCycle(cycleId, ctx.mess.id)
    assertDateInCycle(cycle, data.date)
    await assertMembersInCycle(cycleId, [data.member_id])
    const row = {
      member_id: data.member_id,
      date: toDbDate(data.date),
      amount: data.amount,
      payment_method: data.payment_method,
      purpose: data.purpose,
      note: nullIfEmpty(data.note),
    }
    if (id) {
      await openCycle((await db.payment.findUniqueOrThrow({ where: { id } })).monthly_cycle_id, ctx.mess.id)
      await db.payment.update({ where: { id }, data: { ...row, monthly_cycle_id: cycleId } })
    } else {
      await db.payment.create({ data: { ...row, monthly_cycle_id: cycleId } })
    }
    return null
  })
}

export async function deletePayment(id: string) {
  return run(async () => {
    const ctx = await requireMessManager()
    const row = await db.payment.findUniqueOrThrow({ where: { id } })
    await openCycle(row.monthly_cycle_id, ctx.mess.id)
    await db.payment.delete({ where: { id } })
    return null
  })
}

// ---- House rent -----------------------------------------------------------

export async function updateRent(rentId: string, values: z.input<typeof rentSchema>) {
  return run(async () => {
    const ctx = await requireMessManager()
    const data = parse(rentSchema, values)
    const rent = await db.houseRent.findUniqueOrThrow({ where: { id: rentId } })
    await openCycle(rent.monthly_cycle_id, ctx.mess.id)
    await db.houseRent.update({ where: { id: rentId }, data: { amount: data.amount, note: nullIfEmpty(data.note) } })
    return null
  })
}

export async function setAllRent(cycleId: string, amount: number | string) {
  return run(async () => {
    const ctx = await requireMessManager()
    const { a } = parse(z.object({ a: nonNegativeAmountSchema }), { a: amount })
    await openCycle(cycleId, ctx.mess.id)
    await db.houseRent.updateMany({ where: { monthly_cycle_id: cycleId }, data: { amount: a } })
    return null
  })
}


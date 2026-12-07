// Run with: npm test
import assert from "node:assert/strict"
import { test } from "node:test"
import { computeAccounting } from "./accounting.ts"

const member = (id: string, status: "active" | "removed" = "active") => ({
  member_id: id,
  full_name: id,
  avatar_url: null,
  status,
})

test("meal rate uses food expenses only", () => {
  const r = computeAccounting({
    members: [member("a"), member("b")],
    meals: { a: 120, b: 80 },
    rent: { a: 2000, b: 2000 },
    paid: {},
    rentPaid: {},
    foodByCategory: { rice: 20000, fish: 10000 },
    otherByCategory: { electricity: 5000 },
  })
  assert.equal(r.food_total, 30000)
  assert.equal(r.total_meals, 200)
  assert.equal(r.meal_rate, 150) // rent and other expenses are not included
  assert.equal(r.rent_total, 4000)
  assert.equal(r.other_share, 2500)
})

test("member settlement: due and advance", () => {
  const r = computeAccounting({
    members: [member("a"), member("b")],
    meals: { a: 25, b: 25 },
    rent: { a: 2000, b: 2000 },
    paid: { a: 6000, b: 1000 },
    rentPaid: { a: 2000 },
    foodByCategory: { rice: 6631.5 },
    otherByCategory: { gas: 1286 },
  })
  const a = r.members.find((m) => m.member_id === "a")!
  const b = r.members.find((m) => m.member_id === "b")!
  assert.equal(r.meal_rate, 132.6) // 132.63 rounded to 1 decimal
  assert.equal(a.meal_cost, 3315)
  assert.equal(a.other_share, 643)
  assert.equal(a.total_cost, 3958) // rent is not part of the mess hisab
  assert.equal(a.paid, 4000) // rent payment excluded
  assert.equal(a.balance, -42) // advance
  assert.equal(a.rent, 2000)
  assert.equal(a.rent_paid, 2000)
  assert.equal(b.balance, 2958) // due
  assert.equal(r.total_due, 2958)
  assert.equal(r.total_advance, 42)
  assert.equal(r.total_paid, 5000)
})

test("half meals and rounding stay exact", () => {
  const r = computeAccounting({
    members: [member("a"), member("b"), member("c")],
    meals: { a: 3, b: 4, c: 3.5 },
    rent: {},
    paid: {},
    rentPaid: {},
    foodByCategory: { rice: 2000 },
    otherByCategory: {},
  })
  assert.equal(r.total_meals, 10.5)
  assert.equal(r.meal_rate, 190.5) // 190.476… rounded to 1 decimal
  assert.equal(r.members.find((m) => m.member_id === "a")!.meal_cost, 571.5)
})

test("meal rate rounds to 1 decimal, half up", () => {
  const rate = (food: number) =>
    computeAccounting({
      members: [member("a")],
      meals: { a: 100 },
      rent: {},
      paid: {},
      rentPaid: {},
      foodByCategory: { rice: food },
      otherByCategory: {},
    }).meal_rate
  assert.equal(rate(5888), 58.9) // 58.88 → 58.9
  assert.equal(rate(5885), 58.9) // 58.85 → 58.9
  assert.equal(rate(5884), 58.8) // 58.84 → 58.8
  assert.equal(rate(5880), 58.8)
})

test("removed members keep their meals but skip the other-expense share", () => {
  const r = computeAccounting({
    members: [member("a"), member("b", "removed")],
    meals: { a: 10, b: 10 },
    rent: {},
    paid: {},
    rentPaid: {},
    foodByCategory: { rice: 2000 },
    otherByCategory: { internet: 1000 },
  })
  assert.equal(r.member_count, 1)
  assert.equal(r.other_share, 1000)
  const b = r.members.find((m) => m.member_id === "b")!
  assert.equal(b.meal_cost, 1000)
  assert.equal(b.other_share, 0)
})

test("empty month", () => {
  const r = computeAccounting({
    members: [],
    meals: {},
    rent: {},
    paid: {},
    rentPaid: {},
    foodByCategory: {},
    otherByCategory: {},
  })
  assert.equal(r.meal_rate, 0)
  assert.equal(r.other_share, 0)
  assert.deepEqual(r.members, [])
})

test("house rent never changes the mess balance", () => {
  const base = {
    members: [member("a")],
    meals: { a: 10 },
    foodByCategory: { rice: 1000 },
    otherByCategory: {},
  }
  const without = computeAccounting({ ...base, rent: {}, paid: { a: 500 }, rentPaid: {} })
  const withRent = computeAccounting({ ...base, rent: { a: 3000 }, paid: { a: 2500 }, rentPaid: { a: 2000 } })
  assert.equal(withRent.members[0].total_cost, without.members[0].total_cost)
  assert.equal(withRent.members[0].paid, without.members[0].paid)
  assert.equal(withRent.members[0].balance, without.members[0].balance)
  assert.equal(withRent.rent_total, 3000)
})

test("bazar bought by a member is credited to them", () => {
  const r = computeAccounting({
    members: [member("a"), member("b"), member("c")],
    meals: { a: 30, b: 30, c: 40 },
    rent: {},
    paid: { c: 1000 },
    rentPaid: {},
    bazarBy: { a: 5000, b: 2500 },
    foodByCategory: { rice: 7500 },
    otherByCategory: { gas: 300 },
  })
  assert.equal(r.meal_rate, 75)
  const [a, b, c] = ["a", "b", "c"].map((id) => r.members.find((m) => m.member_id === id)!)
  // a: 30 × 75 + 100 = 2350 cost, bazar 5000 → receives 2650
  assert.equal(a.total_cost, 2350)
  assert.equal(a.bazar, 5000)
  assert.equal(a.paid, 5000)
  assert.equal(a.balance, -2650)
  // b: 2350 cost − 2500 bazar → receives 150
  assert.equal(b.balance, -150)
  // c: 40 × 75 + 100 = 3100 cost − 1000 deposit → pays 2100
  assert.equal(c.deposit, 1000)
  assert.equal(c.balance, 2100)
  assert.equal(r.total_bazar, 7500)
  assert.equal(r.total_deposit, 1000)
  assert.equal(r.bazar_unassigned, 0)
  assert.equal(r.total_due, 2100)
  assert.equal(r.total_advance, 2800)
})

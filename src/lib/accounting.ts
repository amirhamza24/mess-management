// Monthly mess accounting. Pure and framework-free so it can be unit tested.
//
//   meal rate   = food expenses ÷ total meals          (food ONLY)
//                 rounded to 1 decimal, half up: 58.88 → 58.9, 58.84 → 58.8
//   meal cost   = member meals × meal rate (the rounded rate)
//   other share = other expenses ÷ members active in the month
//   total cost  = meal cost + other share
//   paid        = bazar bought with own money + mess payments (deposits)
//   balance     = total cost − paid   (positive = due, negative = advance)
//
// Bazar entered under a member (food expense paid_by) is credited to that
// member, so bazar bought with the mess fund must not carry a buyer name.
//
// House rent is a separate account: it never enters the meal rate, the total
// cost, the paid amount or the balance. rent / rent_paid are reported per
// member only for the House Rent page.
// Money is computed in integer paisa and meals in half-meal units, so no
// floating-point drift can creep into the results.

export interface AccountingMember {
  member_id: string
  full_name: string
  full_name_bn?: string | null
  avatar_url: string | null
  /** "removed" members keep their meals/payments but don't share other expenses */
  status: "active" | "removed"
}

export interface AccountingInput {
  members: AccountingMember[]
  /** total meals per member */
  meals: Record<string, number>
  /** rent owed per member */
  rent: Record<string, number>
  /** all payments per member (mess + rent); rent payments are subtracted */
  paid: Record<string, number>
  /** payments with purpose "rent" per member */
  rentPaid: Record<string, number>
  /** food (bazar) bought per member — food expenses grouped by paid_by */
  bazarBy?: Record<string, number>
  foodByCategory: Record<string, number>
  otherByCategory: Record<string, number>
}

export interface SettlementLine {
  member_id: string
  full_name: string
  full_name_bn?: string | null
  avatar_url: string | null
  status: "active" | "removed"
  meals: number
  meal_cost: number
  /** House rent (separate account, not part of total_cost/balance) */
  rent: number
  rent_paid: number
  other_share: number
  total_cost: number
  /** bazar this member bought (credited) */
  bazar: number
  /** mess payments (deposits) */
  deposit: number
  /** bazar + deposit */
  paid: number
  balance: number
}

export interface Accounting {
  food_total: number
  total_meals: number
  meal_rate: number
  rent_total: number
  other_total: number
  other_share: number
  member_count: number
  total_paid: number
  /** bazar credited to members */
  total_bazar: number
  /** mess payments (deposits) */
  total_deposit: number
  /** food expenses without a buyer (not credited to anyone) */
  bazar_unassigned: number
  total_due: number
  total_advance: number
  food_by_category: { category: string; amount: number }[]
  other_by_category: { category: string; amount: number }[]
  members: SettlementLine[]
}

const paisa = (taka: number | undefined) => Math.round((taka ?? 0) * 100)
const halves = (meals: number | undefined) => Math.round((meals ?? 0) * 2)
const taka = (p: number) => p / 100
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

function byCategory(record: Record<string, number>) {
  return Object.entries(record)
    .map(([category, amount]) => ({ category, amount: taka(paisa(amount)) }))
    .filter((c) => c.amount !== 0)
    .sort((a, b) => b.amount - a.amount)
}

export function computeAccounting(input: AccountingInput): Accounting {
  const foodP = sum(Object.values(input.foodByCategory).map(paisa))
  const otherP = sum(Object.values(input.otherByCategory).map(paisa))
  // Meals of everyone in the month count — including removed members.
  const totalHalves = sum(Object.values(input.meals).map(halves))
  const activeCount = input.members.filter((m) => m.status === "active").length
  const otherShareP = activeCount > 0 ? Math.round(otherP / activeCount) : 0

  // Meal rate in paisa, rounded half up to 10 paisa (one decimal in taka).
  // Exact rate (paisa) = foodP / (totalHalves / 2) = 2·foodP / totalHalves.
  const rateP = totalHalves > 0 ? 10 * Math.floor((4 * foodP + 10 * totalHalves) / (20 * totalHalves)) : 0

  const members = [...input.members]
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .map((m): SettlementLine => {
      const mh = halves(input.meals[m.member_id])
      const mealCostP = (mh * rateP) / 2
      const rentP = paisa(input.rent[m.member_id])
      const shareP = m.status === "active" ? otherShareP : 0
      const rentPaidP = paisa(input.rentPaid[m.member_id])
      const depositP = paisa(input.paid[m.member_id]) - rentPaidP
      const bazarP = paisa(input.bazarBy?.[m.member_id])
      const paidP = bazarP + depositP
      const totalP = mealCostP + shareP
      return {
        member_id: m.member_id,
        full_name: m.full_name,
        full_name_bn: m.full_name_bn ?? null,
        avatar_url: m.avatar_url,
        status: m.status,
        meals: mh / 2,
        meal_cost: taka(mealCostP),
        rent: taka(rentP),
        rent_paid: taka(rentPaidP),
        other_share: taka(shareP),
        total_cost: taka(totalP),
        bazar: taka(bazarP),
        deposit: taka(depositP),
        paid: taka(paidP),
        balance: taka(totalP - paidP),
      }
    })

  const balancesP = members.map((m) => paisa(m.balance))
  const bazarCreditedP = sum(members.map((m) => paisa(m.bazar)))
  return {
    food_total: taka(foodP),
    total_meals: totalHalves / 2,
    meal_rate: taka(rateP),
    rent_total: taka(sum(Object.values(input.rent).map(paisa))),
    other_total: taka(otherP),
    other_share: taka(otherShareP),
    member_count: activeCount,
    total_paid: taka(sum(members.map((m) => paisa(m.paid)))),
    total_bazar: taka(bazarCreditedP),
    total_deposit: taka(sum(members.map((m) => paisa(m.deposit)))),
    bazar_unassigned: taka(Math.max(0, foodP - bazarCreditedP)),
    total_due: taka(sum(balancesP.filter((b) => b > 0))),
    total_advance: taka(-sum(balancesP.filter((b) => b < 0))),
    food_by_category: byCategory(input.foodByCategory),
    other_by_category: byCategory(input.otherByCategory),
    members,
  }
}

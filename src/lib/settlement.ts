// Settling up after a month is closed. Pure and framework-free (unit tested).
//
// `balance` comes from computeAccounting: positive = will pay, negative = will
// receive. Handed-over money is tracked separately and never changes the
// accounting. If the month is reopened and a balance changes, the difference
// simply shows up here as still to pay or to receive.

export type SettlementKind = "collect" | "payout"

export interface SettlementEntry {
  kind: SettlementKind
  amount: number
}

export interface SettlementProgress {
  /** Which way money moves for this member; null when there is nothing to settle. */
  kind: SettlementKind | null
  /** Full amount to hand over in that direction. */
  target: number
  /** Already handed over (net of the other direction). */
  done: number
  /** Still to hand over. */
  left: number
}

const paisa = (taka: number) => Math.round(taka * 100)

export function settlementProgress(balance: number, entries: SettlementEntry[]): SettlementProgress {
  const balanceP = paisa(balance)
  const netP = entries.reduce((s, e) => s + (e.kind === "collect" ? paisa(e.amount) : -paisa(e.amount)), 0)
  const leftP = balanceP - netP
  // What is left decides the direction; once nothing is left, the balance does.
  const sign = Math.sign(leftP || balanceP || 0)
  if (sign === 0) return { kind: null, target: 0, done: 0, left: 0 }
  const doneP = Math.max(0, netP * sign)
  const left = Math.abs(leftP)
  return { kind: sign > 0 ? "collect" : "payout", target: (doneP + left) / 100, done: doneP / 100, left: left / 100 }
}

/**
 * Most money an entry can be changed to: what the member's other entries leave open
 * in the same direction. Keeping or lowering the current amount is always allowed,
 * even if a reopened month has since changed the balance.
 */
export function settlementEditLimit(balance: number, others: SettlementEntry[], entry: SettlementEntry): number {
  const open = settlementProgress(balance, others)
  return Math.max(open.kind === entry.kind ? open.left : 0, entry.amount)
}

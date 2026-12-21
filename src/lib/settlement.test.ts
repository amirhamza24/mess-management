// Run with: npm test
import assert from "node:assert/strict"
import { test } from "node:test"
import { settlementEditLimit, settlementProgress } from "./settlement.ts"

test("nothing handed over yet: the balance decides direction and amount", () => {
  assert.deepEqual(settlementProgress(500, []), { kind: "collect", target: 500, done: 0, left: 500 })
  assert.deepEqual(settlementProgress(-320.5, []), { kind: "payout", target: 320.5, done: 0, left: 320.5 })
  assert.deepEqual(settlementProgress(0, []), { kind: null, target: 0, done: 0, left: 0 })
})

test("partial and full hand-over, without floating-point drift", () => {
  assert.deepEqual(settlementProgress(0.3, [{ kind: "collect", amount: 0.1 }]), { kind: "collect", target: 0.3, done: 0.1, left: 0.2 })
  assert.deepEqual(
    settlementProgress(0.3, [{ kind: "collect", amount: 0.1 }, { kind: "collect", amount: 0.2 }]),
    { kind: "collect", target: 0.3, done: 0.3, left: 0 }
  )
  assert.deepEqual(settlementProgress(-200, [{ kind: "payout", amount: 200 }]), { kind: "payout", target: 200, done: 200, left: 0 })
})

test("balance changed after paying: the difference goes back the other way", () => {
  // Paid 500, but after a correction only 350 was owed → give 150 back.
  assert.deepEqual(settlementProgress(350, [{ kind: "collect", amount: 500 }]), { kind: "payout", target: 150, done: 0, left: 150 })
  // Giving it back settles the member again.
  assert.deepEqual(
    settlementProgress(350, [{ kind: "collect", amount: 500 }, { kind: "payout", amount: 150 }]),
    { kind: "collect", target: 350, done: 350, left: 0 }
  )
})

test("editing an entry can use what the other entries leave open", () => {
  const entry = { kind: "collect", amount: 200 } as const
  assert.equal(settlementEditLimit(1477, [], entry), 1477)
  assert.equal(settlementEditLimit(1477, [{ kind: "collect", amount: 1000 }], entry), 477)
  assert.equal(settlementEditLimit(-500, [], { kind: "payout", amount: 100 }), 500)
})

test("an entry can keep its amount after the balance changed", () => {
  const entry = { kind: "collect", amount: 200 } as const
  assert.equal(settlementEditLimit(150, [], entry), 200)
  assert.equal(settlementEditLimit(-300, [], entry), 200)
})

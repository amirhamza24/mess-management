"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { query } from "@/lib/api"
import { toNumber } from "@/lib/format"
import { qk } from "@/lib/query-keys"
import { settlementProgress, type SettlementProgress } from "@/lib/settlement"
import type { MonthlyCycle, Settlement, SettlementRow } from "@/lib/types"

export function fetchCycleSummary(cycleId: string) {
  return query("cycleSummary", cycleId)
}

/**
 * Monthly accounting computed on the server (src/lib/accounting.ts):
 * meal rate uses food expenses only; rent and other expenses are separate.
 */
export function useCycleSummary(cycleId: string | undefined) {
  return useQuery({
    queryKey: qk.summary(cycleId ?? "none"),
    enabled: !!cycleId,
    queryFn: () => fetchCycleSummary(cycleId!),
  })
}

/** Money handed over after the month was closed; only closed months have any. */
export function useSettlements(cycle: MonthlyCycle) {
  return useQuery({
    queryKey: qk.settlements(cycle.id),
    queryFn: () => query("settlements", cycle.id),
    enabled: cycle.status === "closed",
  })
}

export type SettleLine = { row: SettlementRow; entries: Settlement[]; progress: SettlementProgress }

/** Each member's balance matched with the money already handed over. */
export function settleLines(rows: SettlementRow[], settlements: Settlement[]): SettleLine[] {
  return rows.map((row) => {
    const entries = settlements.filter((s) => s.member_id === row.member_id)
    return { row, entries, progress: settlementProgress(row.balance, entries.map((e) => ({ kind: e.kind, amount: toNumber(e.amount) }))) }
  })
}

/** Invalidate a cycle's data after a mutation; the summary is always refreshed. */
export function useInvalidateCycle() {
  const queryClient = useQueryClient()
  return useCallback(
    (cycleId: string, keys: ((id: string) => readonly unknown[])[] = []) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.summary(cycleId) }),
        ...keys.map((k) => queryClient.invalidateQueries({ queryKey: k(cycleId) })),
      ]),
    [queryClient]
  )
}

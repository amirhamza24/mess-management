"use client"

import { useQuery } from "@tanstack/react-query"
import { Loader2, Users } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Field } from "@/components/common/field"
import { MemberAvatar } from "@/components/common/member-avatar"
import { SimpleSelect } from "@/components/common/simple-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useConfirmSave } from "@/components/providers/confirm-provider"
import { useI18n } from "@/components/providers/i18n-provider"
import { useMembers } from "@/features/members/queries"
import { useMess } from "@/features/mess/mess-provider"
import { errorKey } from "@/lib/errors"
import { qk } from "@/lib/query-keys"
import { startMonth } from "@/actions/cycles"
import { errOf, query } from "@/lib/api"

/**
 * Manager starts a monthly cycle: picks a not-yet-started month of the running
 * year and the members staying that month. Rent is set on the House Rent page.
 */
export function StartMonthDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { localName, t, monthName } = useI18n()
  const confirmSave = useConfirmSave()
  const { period, setPeriod, cycles, refreshMess } = useMess()
  const membersQuery = useMembers()

  // Months of the running year that have not been started yet.
  const year = new Date().getFullYear()
  const available = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => i + 1).filter(
        (m) => !cycles.some((c) => c.year === year && c.month === m)
      ),
    [cycles, year]
  )
  const preferred =
    period.year === year && available.includes(period.month)
      ? period.month
      : available.includes(new Date().getMonth() + 1)
        ? new Date().getMonth() + 1
        : (available[0] ?? null)
  const [chosen, setChosen] = useState<number | null>(null)
  const month = chosen !== null && available.includes(chosen) ? chosen : preferred

  // Members of the most recent earlier month are pre-selected ("carry previous members").
  const previousCycle = useMemo(
    () =>
      month === null
        ? null
        : (cycles.find((c) => c.year < year || (c.year === year && c.month < month)) ?? null),
    [cycles, year, month]
  )
  const previousMembers = useQuery({
    queryKey: qk.monthlyMembers(previousCycle?.id ?? "none"),
    enabled: open && !!previousCycle,
    queryFn: () => query("monthlyMembers", previousCycle!.id),
  })

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pending, setPending] = useState(false)
  const loading = membersQuery.isPending || (!!previousCycle && previousMembers.isPending)

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the month choice when the dialog closes
      setChosen(null)
      return
    }
    if (loading) return
    const carried = new Set(
      (previousMembers.data ?? []).filter((m) => m.status === "active").map((m) => m.member_id)
    )
    const initial = members
      .filter((m) => (carried.size ? carried.has(m.id) && m.status === "active" : m.status === "active"))
      .map((m) => m.id)
    setSelected(new Set(initial))
  }, [open, loading, members, previousMembers.data])

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const start = () => {
    if (month === null) return
    if (selected.size === 0) {
      toast.error(t("month.selectAtLeastOne"))
      return
    }
    confirmSave(() => persist(month), {
      title: t("confirm.startMonthTitle", { month: monthName(year, month) }),
      description: t("confirm.startMonthDesc", { count: selected.size }),
      confirmLabel: t("month.start"),
      pendingLabel: t("month.starting"),
    })
  }

  const persist = async (m: number) => {
    setPending(true)
    const error = errOf(await startMonth({ year, month: m, memberIds: [...selected] }))
    setPending(false)
    if (error) {
      toast.error(t(errorKey(error)))
      return
    }
    toast.success(t("month.started", { month: monthName(year, m) }))
    await refreshMess()
    setPeriod({ year, month: m })
    onOpenChange(false)
  }

  const sorted = [...members].sort((a, b) =>
    a.status === b.status ? a.full_name.localeCompare(b.full_name) : a.status === "active" ? -1 : 1
  )

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="flex flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("month.startTitle")}</DialogTitle>
          <DialogDescription>{t("month.startDesc")}</DialogDescription>
        </DialogHeader>

        {month === null ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            {t("month.allMonthsStarted", { year })}
          </p>
        ) : (
          <Field label={t("month.selectMonth")} htmlFor="start-month">
            <SimpleSelect
              id="start-month"
              value={String(month)}
              onChange={(v) => setChosen(Number(v))}
              options={available.map((m) => ({ value: String(m), label: monthName(year, m) }))}
              disabled={pending}
            />
          </Field>
        )}

        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <p className="text-[0.8rem] font-medium">{t("month.startMembers")}</p>
          <div className="scrollbar-thin min-h-24 flex-1 overflow-y-auto overscroll-contain rounded-lg border sm:max-h-80">
            {loading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : sorted.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
                <Users className="size-5" />
                {t("month.noMembersYet")}
              </div>
            ) : (
              sorted.map((m) => (
                <label
                  key={m.id}
                  className="flex cursor-pointer items-center gap-3 border-b px-3 py-2.5 last:border-0 hover:bg-muted/50"
                >
                  <Checkbox checked={selected.has(m.id)} onCheckedChange={(v) => toggle(m.id, v === true)} />
                  <MemberAvatar name={localName(m)} src={m.avatar_url} className="size-7" />
                  <span className="flex-1 truncate text-sm">{localName(m)}</span>
                  {m.status === "inactive" && (
                    <span className="text-xs text-muted-foreground">{t("members.inactive")}</span>
                  )}
                </label>
              ))
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {selected.size} / {members.length}
          </p>
        </div>

        <DialogFooter className="mt-auto">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {t("common.cancel")}
          </Button>
          <Button onClick={start} disabled={pending || loading || members.length === 0 || month === null}>
            {pending && <Loader2 className="animate-spin" />}
            {pending ? t("month.starting") : t("month.start")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import { Check, CheckCheck, HandCoins, Pencil, Undo2 } from "lucide-react"
import { useEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import type { z } from "zod"
import { addSettlement, deleteSettlement, updateSettlement } from "@/actions/settlements"
import { Money } from "@/components/common/animated-number"
import { DatePicker } from "@/components/common/date-picker"
import { ErrorState } from "@/components/common/error-state"
import { Field } from "@/components/common/field"
import { MemberAvatar } from "@/components/common/member-avatar"
import { useConfirm, useConfirmSave } from "@/components/providers/confirm-provider"
import { useI18n } from "@/components/providers/i18n-provider"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useMess } from "@/features/mess/mess-provider"
import { errOf } from "@/lib/api"
import { PAYMENT_METHODS } from "@/lib/constants"
import { errorKey } from "@/lib/errors"
import { monthStartISO, todayISO, toNumber } from "@/lib/format"
import { qk } from "@/lib/query-keys"
import { settlementEditLimit, type SettlementKind } from "@/lib/settlement"
import type { MonthlyCycle, Settlement, SettlementRow } from "@/lib/types"
import { cn } from "@/lib/utils"
import { settlementSchema } from "@/lib/validation"
import { settleLines, useSettlements, type SettleLine } from "./queries"
import { useInvalidToast } from "@/lib/use-invalid-toast"

/** `entry` is set when an existing entry is being edited; `left` is the most that can be entered. */
type Target = { row: SettlementRow; kind: SettlementKind; left: number; entry?: Settlement }

const TONE = {
  collect: {
    head: "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200",
    track: "bg-rose-200/70 dark:bg-rose-500/20",
    bar: "bg-rose-500",
    amount: "text-destructive",
  },
  payout: {
    head: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200",
    track: "bg-emerald-200/70 dark:bg-emerald-500/20",
    bar: "bg-emerald-500",
    amount: "text-success",
  },
} as const

/**
 * Who has handed over their money after the month is closed: members who pay on
 * one side, members who receive on the other. Everyone sees it; managers record it.
 */
export function SettleUpCard({ rows, cycle }: { rows: SettlementRow[]; cycle: MonthlyCycle }) {
  const { t } = useI18n()
  const { isManager } = useMess()
  const closed = cycle.status === "closed"
  const settlements = useSettlements(cycle)
  const [target, setTarget] = useState<Target | null>(null)

  if (!closed) {
    return (
      <div className="flex items-start gap-2 rounded-lg bg-accent/50 px-3.5 py-2.5 text-sm text-accent-foreground">
        <HandCoins className="mt-0.5 size-4 shrink-0" />
        {t("settleUp.notClosed")}
      </div>
    )
  }

  const lines = settleLines(rows, settlements.data ?? [])
  const moving = lines.filter((l) => l.progress.kind !== null)
  const allDone = moving.length > 0 && moving.every((l) => l.progress.left === 0)

  return (
    <Card className="gap-0 p-0 shadow-xs">
      <CardHeader className="border-b py-4">
        <CardTitle className="flex items-center gap-2">
          <HandCoins className="size-4 text-primary" />
          {t("settleUp.title")}
        </CardTitle>
        <CardDescription>{t("settleUp.subtitle")}</CardDescription>
      </CardHeader>
      {settlements.isPending ? (
        <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : settlements.isError ? (
        <ErrorState error={settlements.error} onRetry={() => settlements.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-4 p-4">
          {allDone && (
            <p className="flex items-center gap-2 rounded-lg bg-success-soft px-3.5 py-2.5 text-sm font-medium text-success">
              <CheckCheck className="size-4 shrink-0" /> {t("settleUp.allDone")}
            </p>
          )}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {(["collect", "payout"] as const).map((kind) => (
              <Side
                key={kind}
                kind={kind}
                cycle={cycle}
                lines={moving.filter((l) => l.progress.kind === kind).sort((a, b) => b.progress.left - a.progress.left || b.progress.target - a.progress.target)}
                canRecord={isManager}
                onRecord={setTarget}
              />
            ))}
          </div>
        </div>
      )}
      <SettlementDialog target={target} cycle={cycle} onClose={() => setTarget(null)} refresh={() => settlements.refetch()} />
    </Card>
  )
}

function Side({
  kind,
  cycle,
  lines,
  canRecord,
  onRecord,
}: {
  kind: SettlementKind
  cycle: MonthlyCycle
  lines: SettleLine[]
  canRecord: boolean
  onRecord: (target: Target) => void
}) {
  const { t, money } = useI18n()
  const tone = TONE[kind]
  const total = lines.reduce((s, l) => s + l.progress.target, 0)
  const done = lines.reduce((s, l) => s + l.progress.done, 0)
  const percent = total > 0 ? Math.min(100, (done / total) * 100) : 0

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border">
      <header className={cn("border-b px-4 py-3", tone.head)}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">{t(kind === "collect" ? "settleUp.willPay" : "settleUp.willReceive")}</h3>
          <span className="tabular text-base font-bold"><Money value={total} /></span>
        </div>
        {total > 0 && (
          <>
            <div className={cn("mt-2 h-1.5 overflow-hidden rounded-full", tone.track)}>
              <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", tone.bar)} style={{ width: `${percent}%` }} />
            </div>
            <p className="tabular mt-1.5 text-xs">
              {t(kind === "collect" ? "settleUp.collectedOf" : "settleUp.paidOf", { done: money(done), total: money(total) })}
            </p>
          </>
        )}
      </header>
      {lines.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t(kind === "collect" ? "settleUp.noPay" : "settleUp.noReceive")}</p>
      ) : (
        <ul className="divide-y">
          {lines.map((l) => (
            <MemberLine key={l.row.member_id} line={l} kind={kind} cycle={cycle} canRecord={canRecord} onRecord={onRecord} />
          ))}
        </ul>
      )}
    </section>
  )
}

function MemberLine({
  line: { row, entries, progress },
  kind,
  cycle,
  canRecord,
  onRecord,
}: {
  line: SettleLine
  kind: SettlementKind
  cycle: MonthlyCycle
  canRecord: boolean
  onRecord: (target: Target) => void
}) {
  const { t, localName, money } = useI18n()
  const settled = progress.left === 0
  const partial = !settled && progress.done > 0
  const edit = (entry: Settlement) => {
    const plain = (e: Settlement) => ({ kind: e.kind, amount: toNumber(e.amount) })
    const others = entries.filter((e) => e.id !== entry.id).map(plain)
    onRecord({ row, kind: entry.kind, left: settlementEditLimit(row.balance, others, plain(entry)), entry })
  }

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <MemberAvatar name={localName(row)} src={row.avatar_url} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{localName(row)}</p>
          <p className={cn("tabular text-sm font-semibold", settled ? "text-muted-foreground" : TONE[kind].amount)}>
            {partial ? t("settleUp.left", { amount: money(progress.left) }) : <Money value={progress.target} />}
            {partial && (
              <span className="block text-xs font-normal text-muted-foreground">{t("settleUp.fullAmount", { amount: money(progress.target) })}</span>
            )}
          </p>
        </div>
        {settled ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success">
            <Check className="size-3.5" /> {t(kind === "collect" ? "settleUp.paid" : "settleUp.received")}
          </span>
        ) : (
          canRecord && (
            <Button size="sm" variant="outline" onClick={() => onRecord({ row, kind, left: progress.left })}>
              <HandCoins /> {t(kind === "collect" ? "settleUp.collect" : "settleUp.payout")}
            </Button>
          )
        )}
      </div>
      {entries.length > 0 && (
        <ul className="mt-2 grid grid-cols-1 gap-1 pl-12">
          {entries.map((e) => (
            <EntryLine key={e.id} entry={e} name={localName(row)} cycle={cycle} canChange={canRecord} onEdit={() => edit(e)} />
          ))}
        </ul>
      )}
    </li>
  )
}

function EntryLine({
  entry,
  name,
  cycle,
  canChange,
  onEdit,
}: {
  entry: Settlement
  name: string
  cycle: MonthlyCycle
  canChange: boolean
  onEdit: () => void
}) {
  const { t, money, date } = useI18n()
  const confirm = useConfirm()
  const queryClient = useQueryClient()

  const undo = () =>
    void confirm({
      title: t("settleUp.undoTitle"),
      description: t("settleUp.undoDesc", { amount: money(entry.amount), name }),
      confirmLabel: t("settleUp.undo"),
      destructive: true,
      action: async () => {
        const error = errOf(await deleteSettlement(entry.id))
        if (error) return void toast.error(t(errorKey(error)))
        toast.success(t("settleUp.undone"))
        await queryClient.invalidateQueries({ queryKey: qk.settlements(cycle.id) })
      },
    })

  return (
    <li className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="tabular min-w-0 flex-1 break-words">
        <span className="font-medium text-foreground">
          {t(entry.kind === "collect" ? "settleUp.paid" : "settleUp.received")} {money(entry.amount)}
        </span>
        {" · "}
        {date(entry.date)} · {t(`paymentMethods.${entry.payment_method}`)}
        {entry.note && ` · ${entry.note}`}
      </span>
      {canChange && (
        <span className="flex shrink-0">
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label={t("common.edit")} title={t("common.edit")}>
            <Pencil className="size-3.5" />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={undo} aria-label={t("settleUp.undo")} title={t("settleUp.undo")}>
            <Undo2 className="size-3.5" />
          </Button>
        </span>
      )}
    </li>
  )
}

type Values = z.input<typeof settlementSchema>

function SettlementDialog({
  target,
  cycle,
  onClose,
  refresh,
}: {
  target: Target | null
  cycle: MonthlyCycle
  onClose: () => void
  refresh: () => Promise<unknown>
}) {
  const { t, localName, money, monthName } = useI18n()
  const { onInvalid, toastError } = useInvalidToast()
  const confirmSave = useConfirmSave()
  const form = useForm<Values>({ resolver: zodResolver(settlementSchema) as never })
  const { errors } = form.formState
  // Keeps the last member on screen while the dialog fades out.
  const [shown, setShown] = useState<Target | null>(null)
  if (target && target !== shown) setShown(target)

  useEffect(() => {
    if (!target) return
    form.reset({
      member_id: target.row.member_id,
      kind: target.kind,
      amount: String(target.entry ? toNumber(target.entry.amount) : target.left),
      date: target.entry?.date ?? todayISO(),
      payment_method: target.entry?.payment_method ?? "cash",
      note: target.entry?.note ?? "",
    })
  }, [target, form])

  const titleOf = ({ entry, kind, row }: Target) =>
    t(entry ? "settleUp.editTitle" : kind === "collect" ? "settleUp.collectTitle" : "settleUp.payoutTitle", { name: localName(row) })

  const onSubmit = (values: Values) => {
    if (!target) return
    const { entry } = target
    if (Number(values.amount) > target.left + 0.001) {
      form.setError("amount", { message: "errors.settlementMismatch" })
      toastError("errors.settlementMismatch")
      return
    }
    confirmSave(
      async () => {
        const error = errOf(await (entry ? updateSettlement(entry.id, values) : addSettlement(cycle.id, values)))
        await refresh()
        if (error) return void toast.error(t(errorKey(error)))
        toast.success(t(entry ? "settleUp.updated" : "settleUp.saved"))
        onClose()
      },
      {
        title: titleOf(target),
        description: money(values.amount),
      }
    )
  }

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown && titleOf(shown)}</DialogTitle>
          <DialogDescription>
            {monthName(cycle.year, cycle.month)}
            {shown && ` · ${t(shown.entry ? "settleUp.upTo" : "settleUp.left", { amount: money(shown.left) })}`}
          </DialogDescription>
        </DialogHeader>
        <form id="settlement-form" onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="grid grid-cols-1 gap-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("common.amount")} htmlFor="s-amount" error={errors.amount?.message} hint={t("settleUp.maxHint")}>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">৳</span>
                <Input
                  id="s-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  className="tabular pl-7"
                  aria-invalid={!!errors.amount}
                  {...form.register("amount")}
                />
              </div>
            </Field>
            <Field label={t("common.date")} htmlFor="s-date" error={errors.date?.message}>
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DatePicker
                    id="s-date"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    min={monthStartISO(cycle.year, cycle.month)}
                    max={todayISO()}
                    invalid={!!errors.date}
                  />
                )}
              />
            </Field>
          </div>
          <Field label={t("payments.method")} error={errors.payment_method?.message}>
            <Controller
              control={form.control}
              name="payment_method"
              render={({ field }) => (
                <div role="radiogroup" aria-label={t("payments.method")} className="flex flex-wrap gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={field.value === m}
                      onClick={() => field.onChange(m)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                        field.value === m
                          ? "border-primary bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {t(`paymentMethods.${m}`)}
                    </button>
                  ))}
                </div>
              )}
            />
          </Field>
          <Field label={t("common.note")} htmlFor="s-note" optional error={errors.note?.message}>
            <Input id="s-note" {...form.register("note")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="settlement-form">
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Plus, User, Users, X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { useEffect } from "react"
import { Controller, useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form"
import { toast } from "sonner"
import type { z } from "zod"
import { Field } from "@/components/common/field"
import { SimpleSelect } from "@/components/common/simple-select"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/common/date-picker"
import { MESS_FUND } from "@/lib/constants"
import { Textarea } from "@/components/ui/textarea"
import { useConfirmSave } from "@/components/providers/confirm-provider"
import { useI18n } from "@/components/providers/i18n-provider"
import { useInvalidateCycle } from "@/features/accounts/queries"
import type { CycleMember } from "@/features/members/queries"
import type { TKey } from "@/i18n"
import { errorKey } from "@/lib/errors"
import { defaultDateForMonth, isDateInMonth, monthEndISO, monthStartISO, toNumber } from "@/lib/format"
import { saveExpense, saveSplitBazar } from "@/actions/records"
import { errOf } from "@/lib/api"
import type { MonthlyCycle } from "@/lib/types"
import { cn } from "@/lib/utils"
import { splitBazarSchema } from "@/lib/validation"
import { EXPENSE_KINDS, type ExpenseKind } from "./config"
import type { ExpenseRow } from "./queries"
import { useInvalidToast } from "@/lib/use-invalid-toast"

type Payer = { paid_by: string; amount: string }
type Values = z.input<typeof EXPENSE_KINDS.food.schema> & { split: boolean; payers: Payer[] }

const paisa = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

export function ExpenseFormDialog({
  kind,
  cycle,
  members,
  open,
  onOpenChange,
  expense,
  group,
}: {
  kind: ExpenseKind
  cycle: MonthlyCycle
  members: CycleMember[]
  open: boolean
  onOpenChange: (open: boolean) => void
  expense?: ExpenseRow | null
  /** Every row of the split the edited row belongs to (empty for a single-buyer row). */
  group?: ExpenseRow[]
}) {
  const { localName, t, monthName, money } = useI18n()
  const { onInvalid, toastError } = useInvalidToast()
  const confirmSave = useConfirmSave()
  const cfg = EXPENSE_KINDS[kind]
  const invalidate = useInvalidateCycle()
  const isEdit = !!expense
  // Bazar can be split between payers (each becomes its own row, linked by split_group).
  const canSplit = kind === "food"
  const splitGroup = (expense && "split_group" in expense && expense.split_group) || undefined
  const grouped = !!splitGroup && (group?.length ?? 0) > 1

  const form = useForm<Values>({
    // Both expense schemas share the same shape; only the category enum differs.
    // A split bazar is checked by its own schema (shares must add up to the total).
    resolver: ((values, context, options) =>
      (values.split
        ? zodResolver(splitBazarSchema)
        : zodResolver(cfg.schema as typeof EXPENSE_KINDS.food.schema))(values, context, options as never)) as Resolver<Values>,
    defaultValues: emptyValues(),
  })
  const { errors, isSubmitting } = form.formState
  const payers = useFieldArray({ control: form.control, name: "payers" })
  const split = useWatch({ control: form.control, name: "split" })
  const total = useWatch({ control: form.control, name: "amount" })
  const shares = useWatch({ control: form.control, name: "payers" })
  const assigned = (shares ?? []).reduce((sum, p) => sum + paisa(p.amount), 0)
  const remaining = paisa(total) - assigned

  function setSplit(on: boolean) {
    form.setValue("split", on)
    form.clearErrors()
    if (on && payers.fields.length === 0) {
      const first = form.getValues("paid_by")
      payers.replace([
        { paid_by: first, amount: "" },
        { paid_by: "", amount: "" },
      ])
    }
  }

  function addPayer() {
    payers.append({ paid_by: "", amount: remaining > 0 ? String(remaining / 100) : "" })
  }

  function emptyValues(): Values {
    return {
      date: defaultDateForMonth(cycle.year, cycle.month),
      paid_by: "",
      category: cfg.defaultCategory as Values["category"],
      description: "",
      amount: "",
      note: "",
      split: false,
      payers: [],
    }
  }

  useEffect(() => {
    if (!open) return
    const fundOr = (id: string | null) => id ?? MESS_FUND
    form.reset(
      expense && grouped
        ? {
            date: expense.date,
            paid_by: fundOr(group![0].paid_by),
            category: expense.category as Values["category"],
            description: expense.description ?? "",
            amount: String(group!.reduce((sum, r) => sum + paisa(toNumber(r.amount)), 0) / 100),
            note: expense.note ?? "",
            split: true,
            payers: group!.map((r) => ({ paid_by: fundOr(r.paid_by), amount: String(toNumber(r.amount)) })),
          }
        : expense
        ? {
            date: expense.date,
            paid_by: expense.paid_by ?? (cfg.paidByRequired ? MESS_FUND : ""),
            category: expense.category as Values["category"],
            description: expense.description ?? "",
            amount: String(toNumber(expense.amount)),
            note: expense.note ?? "",
            split: false,
            payers: [],
          }
        : emptyValues()
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense, group])

  const onSubmit = (raw: Values) => {
    if (!isDateInMonth(raw.date, cycle.year, cycle.month)) {
      form.setError("date", { message: "validation.dateInMonth" })
      toastError("validation.dateInMonth")
      return
    }
    // The resolver output drops the "split" flag, so read it from the form.
    const asSplit = form.getValues("split")
    // A split entry saved back as one buyer still has to replace the whole split.
    if (asSplit || grouped) {
      const { date, category, description, amount, note } = raw
      const list = asSplit ? raw.payers : [{ paid_by: raw.paid_by, amount: raw.amount }]
      const replace = grouped ? { group: splitGroup } : expense ? { id: expense.id } : undefined
      confirmSave(async () => {
        const res = await saveSplitBazar(cycle.id, { date, category, description, amount, note, payers: list }, replace)
        const error = errOf(res)
        if (error) {
          toast.error(t(errorKey(error)))
          return
        }
        toast.success(isEdit ? t("bazar.updated") : t("bazar.splitAdded", { count: list.length }))
        await invalidate(cycle.id, [cfg.queryKey])
        onOpenChange(false)
      })
      return
    }
    confirmSave(async () => {
      const error = errOf(await saveExpense(kind, cycle.id, raw, expense?.id))
      if (error) {
        toast.error(t(errorKey(error)))
        return
      }
      toast.success(t(`${cfg.ns}.${isEdit ? "updated" : "added"}` as TKey))
      await invalidate(cycle.id, [cfg.queryKey])
      onOpenChange(false)
    })
  }

  const categoryOptions = cfg.categories.map((c) => ({ value: c, label: t(`${cfg.categoryPrefix}.${c}` as TKey) }))
  // Bazar needs a buyer, so it has no "Not selected" choice.
  const memberOptions = [
    ...(cfg.paidByRequired
      ? [{ value: MESS_FUND, label: t("bazar.messFund") }]
      : [{ value: "", label: t("common.noneSelected") }]),
    ...members.map((m) => ({ value: m.id, label: localName(m) })),
  ]

  return (
    <Dialog open={open} onOpenChange={(o) => !isSubmitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t(`${cfg.ns}.${isEdit ? "edit" : "add"}` as TKey)}</DialogTitle>
          <DialogDescription>{monthName(cycle.year, cycle.month)}</DialogDescription>
        </DialogHeader>
        <form id="expense-form" onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="grid grid-cols-1 gap-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("common.date")} htmlFor="e-date" error={errors.date?.message}>
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DatePicker
                    id="e-date"
                    value={field.value}
                    onChange={field.onChange}
                    min={monthStartISO(cycle.year, cycle.month)}
                    max={monthEndISO(cycle.year, cycle.month)}
                    invalid={!!errors.date}
                  />
                )}
              />
            </Field>
            <Field label={t("common.category")} htmlFor="e-category" error={errors.category?.message}>
              <Controller
                control={form.control}
                name="category"
                render={({ field }) => (
                  <SimpleSelect
                    id="e-category"
                    value={field.value}
                    onChange={field.onChange}
                    options={categoryOptions}
                    invalid={!!errors.category}
                  />
                )}
              />
            </Field>
          </div>
          {canSplit && (
            <div
              className="relative grid grid-cols-2 gap-1 rounded-xl border bg-muted/50 p-1"
              role="radiogroup"
              aria-label={t("bazar.payers")}
              onKeyDown={(e) => {
                // Arrow keys move between the two modes, like a native radio group.
                if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return
                e.preventDefault()
                const next = e.key === "Home" ? false : e.key === "End" ? true : !split
                setSplit(next)
                e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")[next ? 1 : 0]?.focus()
              }}
            >
              {/* Sliding active background */}
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.375rem)] rounded-lg bg-linear-to-r from-violet-600 via-fuchsia-600 to-indigo-600 shadow-md shadow-violet-500/30 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  split ? "translate-x-[calc(100%+0.25rem)]" : "translate-x-0"
                )}
              />
              {[
                { on: false, icon: User, label: t("bazar.splitOff") },
                { on: true, icon: Users, label: t("bazar.split") },
              ].map((o) => (
                <button
                  key={String(o.on)}
                  type="button"
                  role="radio"
                  aria-checked={split === o.on}
                  tabIndex={split === o.on ? 0 : -1}
                  onClick={() => setSplit(o.on)}
                  className={cn(
                    "relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-lg text-[0.8rem] font-medium outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-1",
                    split === o.on ? "text-white" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <o.icon className="size-3.5" />
                  {o.label}
                </button>
              ))}
            </div>
          )}
          <div className={cn("grid grid-cols-1 gap-4", !split && "sm:grid-cols-2")}>
            <Field label={t("common.amount")} htmlFor="e-amount" error={errors.amount?.message}>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">৳</span>
                <Input
                  id="e-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  placeholder="0"
                  className="tabular pl-7"
                  aria-invalid={!!errors.amount}
                  {...form.register("amount")}
                />
              </div>
            </Field>
            <AnimatePresence initial={false} mode="popLayout">
            {!split && (
            <motion.div
              key="buyer"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
            <Field
              label={t(cfg.paidByLabel)}
              htmlFor="e-paid-by"
              optional={!cfg.paidByRequired}
              error={errors.paid_by?.message}
              hint={cfg.paidByRequired ? t("bazar.buyerHint") : undefined}
            >
              <Controller
                control={form.control}
                name="paid_by"
                render={({ field }) => (
                  <SimpleSelect
                    id="e-paid-by"
                    value={field.value}
                    onChange={field.onChange}
                    options={memberOptions}
                    placeholder={t("common.selectMember")}
                    invalid={!!errors.paid_by}
                  />
                )}
              />
            </Field>
            </motion.div>
            )}
            </AnimatePresence>
          </div>
          <AnimatePresence initial={false}>
          {split && (
            <motion.div
              key="payers"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="-m-1 overflow-hidden p-1"
            >
            <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-violet-200/70 bg-violet-50/50 p-3 dark:border-violet-900/60 dark:bg-violet-950/20">
              <div>
                <p className="text-[0.8rem] font-medium text-foreground/90">{t("bazar.payers")}</p>
                <p className="text-xs text-muted-foreground">{t("bazar.splitHint")}</p>
              </div>
              {payers.fields.map((row, i) => {
                const taken = new Set((shares ?? []).filter((_, j) => j !== i).map((p) => p.paid_by))
                const options = memberOptions.filter((o) => !taken.has(o.value))
                const rowErr = errors.payers?.[i]
                return (
                  <div key={row.id} className="flex items-start gap-2">
                    <Field className="min-w-0 flex-1" error={rowErr?.paid_by?.message}>
                      <Controller
                        control={form.control}
                        name={`payers.${i}.paid_by`}
                        render={({ field }) => (
                          <SimpleSelect
                            value={field.value}
                            onChange={field.onChange}
                            options={options}
                            placeholder={t("common.selectMember")}
                            invalid={!!rowErr?.paid_by}
                            className="bg-card"
                          />
                        )}
                      />
                    </Field>
                    <Field className="w-28 shrink-0 sm:w-36" error={rowErr?.amount?.message}>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">৳</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min={0}
                          placeholder="0"
                          className="tabular bg-card pl-7"
                          aria-invalid={!!rowErr?.amount}
                          {...form.register(`payers.${i}.amount`)}
                        />
                      </div>
                    </Field>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-muted-foreground"
                      disabled={payers.fields.length <= 2}
                      onClick={() => payers.remove(i)}
                      aria-label={t("bazar.removePayer")}
                    >
                      <X />
                    </Button>
                  </div>
                )
              })}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-card"
                  onClick={addPayer}
                  disabled={payers.fields.length >= memberOptions.length}
                >
                  <Plus />
                  {t("bazar.addPayer")}
                </Button>
                <p className="tabular text-xs text-muted-foreground">
                  {t("bazar.assigned")}: <span className="font-medium text-foreground">{money(assigned / 100)}</span>
                  {" · "}
                  {t("bazar.remaining")}:{" "}
                  <span
                    className={cn(
                      "font-semibold",
                      remaining === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {money(remaining / 100)}
                  </span>
                </p>
              </div>
            </div>
            </motion.div>
          )}
          </AnimatePresence>
          <Field label={t("common.description")} htmlFor="e-desc" optional error={errors.description?.message}>
            <Input id="e-desc" placeholder={t(cfg.placeholder)} {...form.register("description")} />
          </Field>
          {kind === "food" ? (
            <Field label={t("bazar.list")} htmlFor="e-note" error={errors.note?.message}>
              <Textarea id="e-note" rows={4} placeholder={t("bazar.listPlaceholder")} aria-invalid={!!errors.note} {...form.register("note")} />
            </Field>
          ) : (
            <Field label={t("common.note")} htmlFor="e-note" optional error={errors.note?.message}>
              <Textarea id="e-note" rows={2} {...form.register("note")} />
            </Field>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="expense-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

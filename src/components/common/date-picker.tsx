"use client"

import { CalendarDays } from "lucide-react"
import { useState } from "react"
import { bn as bnLocale, enUS } from "react-day-picker/locale"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useI18n } from "@/components/providers/i18n-provider"
import { parseISODate, todayISO, toISODate } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * Single-date picker (Popover + Calendar) that replaces the native date input.
 * Value is an ISO date string (YYYY-MM-DD); `min`/`max` bound the selectable days.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  id,
  invalid,
  disabled,
  placeholder,
  className,
  "aria-label": ariaLabel,
}: {
  value: string
  onChange: (iso: string) => void
  min?: string
  max?: string
  id?: string
  invalid?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
  "aria-label"?: string
}) {
  const { t, lang, date, weekday } = useI18n()
  const [open, setOpen] = useState(false)
  const selected = value ? parseISODate(value) : undefined
  const minDate = min ? parseISODate(min) : undefined
  const maxDate = max ? parseISODate(max) : undefined
  // A range inside one month needs no month/year dropdowns.
  const singleMonth = !!min && !!max && min.slice(0, 7) === max.slice(0, 7)
  const today = todayISO()
  const todayAllowed = (!min || today >= min) && (!max || today <= max)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-label={ariaLabel}
            aria-invalid={invalid || undefined}
            className={cn(
              "w-full justify-start gap-2 font-normal aria-invalid:border-destructive",
              !value && "text-muted-foreground",
              className
            )}
          >
            <CalendarDays className="text-muted-foreground" />
            <span className="truncate">
              {value ? `${date(value)} · ${weekday(value)}` : (placeholder ?? t("common.pickDate"))}
            </span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          required
          selected={selected}
          defaultMonth={selected ?? minDate}
          onSelect={(d) => {
            if (!d) return
            onChange(toISODate(d))
            setOpen(false)
          }}
          captionLayout={singleMonth ? "label" : "dropdown"}
          startMonth={minDate ?? new Date(2020, 0)}
          endMonth={maxDate ?? new Date(new Date().getFullYear() + 1, 11)}
          hideNavigation={singleMonth}
          disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
          locale={lang === "bn" ? bnLocale : enUS}
          className="[--cell-size:--spacing(9)]"
        />
        {todayAllowed && (
          <div className="flex justify-end border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange(today)
                setOpen(false)
              }}
            >
              {t("common.today")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

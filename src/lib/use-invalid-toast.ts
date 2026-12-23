"use client"

import { useCallback } from "react"
import type { FieldErrors, FieldValues } from "react-hook-form"
import { toast } from "sonner"
import { useI18n } from "@/components/providers/i18n-provider"
import type { TKey } from "@/i18n"

const TOAST_ID = "form-invalid"

/** First error message in form field order, nested fields (split payer rows) included. */
function firstMessage(errors: unknown): string | undefined {
  if (!errors || typeof errors !== "object") return undefined
  const { message } = errors as { message?: unknown }
  if (typeof message === "string" && message) return message
  for (const [key, value] of Object.entries(errors)) {
    if (key === "ref" || key === "type" || key === "types" || key === "message") continue
    const found = firstMessage(value)
    if (found) return found
  }
  return undefined
}

/**
 * Error toasts for form validation, next to the message under the field.
 * `onInvalid` is the second argument of `form.handleSubmit`; `toastError` is for
 * checks made after the schema (e.g. a date outside the month).
 */
export function useInvalidToast() {
  const { t } = useI18n()
  const toastError = useCallback(
    (key: string) => toast.error(t(key as TKey), { id: TOAST_ID }),
    [t]
  )
  const onInvalid = useCallback(
    <T extends FieldValues>(errors: FieldErrors<T>) => toastError(firstMessage(errors) ?? "errors.validation"),
    [toastError]
  )
  return { onInvalid, toastError }
}

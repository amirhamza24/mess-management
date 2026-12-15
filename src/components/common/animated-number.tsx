"use client"

import { animate } from "framer-motion"
import { createContext, useContext, useEffect, useRef, useState } from "react"
import { useI18n } from "@/components/providers/i18n-provider"
import { toNumber } from "@/lib/format"

/**
 * Inside <StaticNumbers> numbers render their final value at once: used for
 * PNG/JPG/PDF export sheets, which would otherwise be captured mid-count.
 */
const StaticContext = createContext(false)

export function StaticNumbers({ children }: { children: React.ReactNode }) {
  return <StaticContext.Provider value>{children}</StaticContext.Provider>
}

/**
 * Counts up to `value` on mount and from the old value when it changes;
 * formatting is delegated. Deliberately ignores prefers-reduced-motion
 * (owner request, same as the auth animations).
 */
export function AnimatedNumber({
  value,
  format,
  step,
}: {
  value: number
  format: (n: number) => string
  /** Rounds in-between frames to this step (e.g. 1 = whole numbers) so decimals don't flicker. */
  step?: number
}) {
  const still = useContext(StaticContext)
  const [display, setDisplay] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    if (still) return
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => setDisplay(step ? Math.round(n / step) * step : n),
      onComplete: () => setDisplay(value),
    })
    from.current = value
    return () => controls.stop()
  }, [value, still, step])

  return <>{format(still ? value : display)}</>
}

/** A ৳ amount with the count-up animation. `rate` = meal rate format (1 decimal). */
export function Money({ value, rate, fixed }: { value: unknown; rate?: boolean; fixed?: boolean }) {
  const { money } = useI18n()
  return <AnimatedNumber value={toNumber(value)} step={rate ? 0.1 : 1} format={(n) => money(n, { rate, fixed })} />
}

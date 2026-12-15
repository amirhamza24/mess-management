"use client"

import { StaticNumbers } from "@/components/common/animated-number"
import { toJpeg, toPng } from "html-to-image"
import { ChevronDown, Download, FileImage, FileText, Loader2 } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/components/providers/i18n-provider"

export type ExportFormat = "png" | "jpg" | "pdf"

/** Saves a DOM node as PNG, JPG or PDF (A4 landscape width; long content makes a taller page). */
export async function exportNode(node: HTMLElement, format: ExportFormat, filename: string) {
  const options = { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true }
  if (format === "png") return save(await toPng(node, options), `${filename}.png`)
  const jpg = await toJpeg(node, { ...options, quality: 0.95 })
  if (format === "jpg") return save(jpg, `${filename}.jpg`)
  const { jsPDF } = await import("jspdf")
  const width = 297
  const imageHeight = (width * node.offsetHeight) / node.offsetWidth
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [width, Math.max(210, imageHeight)] })
  pdf.addImage(jpg, "JPEG", 0, 0, width, imageHeight)
  pdf.save(`${filename}.pdf`)
}

function save(url: string, filename: string) {
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
}

/**
 * "Download" menu (PNG / JPG / PDF). `sheet` is rendered off-screen only while a
 * file is being prepared, so it can use a fixed width and fixed colours.
 */
export function DownloadMenu({
  filename,
  sheet,
  size = "sm",
  variant = "outline",
}: {
  filename: string
  sheet: (ref: RefObject<HTMLDivElement | null>) => ReactNode
  size?: "sm" | "default"
  variant?: "outline" | "default"
}) {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState<ExportFormat | null>(null)

  useEffect(() => {
    if (!busy) return
    let cancelled = false
    const run = async () => {
      await document.fonts?.ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      if (!ref.current || cancelled) return
      try {
        await exportNode(ref.current, busy, filename)
        if (!cancelled) toast.success(t("exporting.downloaded"))
      } catch {
        if (!cancelled) toast.error(t("exporting.failed"))
      } finally {
        if (!cancelled) setBusy(null)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [busy, filename, t])

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!!busy}
          render={
            <Button variant={variant} size={size}>
              {busy ? <Loader2 className="animate-spin" /> : <Download />}
              {busy ? t("exporting.preparing") : t("exporting.download")}
              <ChevronDown className="opacity-60" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => setBusy("png")}>
            <FileImage /> {t("exporting.png")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setBusy("jpg")}>
            <FileImage /> {t("exporting.jpg")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setBusy("pdf")}>
            <FileText /> {t("exporting.pdf")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {busy && (
        <div aria-hidden className="pointer-events-none fixed top-0 -left-[20000px]">
          <StaticNumbers>{sheet(ref)}</StaticNumbers>
        </div>
      )}
    </>
  )
}

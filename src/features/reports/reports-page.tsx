"use client"

import { AnimatePresence, motion, type Variants } from "framer-motion"
import { FileDown, HandCoins, PieChart, Receipt, ShoppingBasket, Users, type LucideIcon } from "lucide-react"
import { useState } from "react"
import { DownloadMenu } from "@/components/common/download-menu"
import { EmptyState } from "@/components/common/empty-state"
import { ErrorState } from "@/components/common/error-state"
import { FadeIn } from "@/components/common/motion"
import { PageHeader } from "@/components/common/page-header"
import { TableSkeleton } from "@/components/common/skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { TKey } from "@/i18n"
import { useI18n } from "@/components/providers/i18n-provider"
import { settleLines, useCycleSummary, useSettlements } from "@/features/accounts/queries"
import { MonthGate } from "@/features/cycles/month-gate"
import { useMess } from "@/features/mess/mess-provider"
import type { MonthlyCycle } from "@/lib/types"
import { BazarHisabReport } from "./bazar-hisab-report"
import { MemberReport } from "./member-report"
import { ExpenseReportTable, MonthlyReportGrid } from "./report-sections"
import { SettleUpReport } from "./settle-up-report"

type Tab = "hisab" | "monthly" | "member" | "settle" | "expense"

const TABS: { value: Tab; icon: LucideIcon; label: TKey }[] = [
  { value: "hisab", icon: ShoppingBasket, label: "hisabReport.tab" },
  { value: "monthly", icon: PieChart, label: "reports.monthly" },
  { value: "member", icon: Users, label: "reports.member" },
  { value: "settle", icon: HandCoins, label: "settleUp.title" },
  { value: "expense", icon: Receipt, label: "reports.expense" },
]

const panel: Variants = {
  enter: (d: number) => ({ opacity: 0, x: 24 * d, filter: "blur(4px)" }),
  center: { opacity: 1, x: 0, filter: "blur(0px)" },
  exit: (d: number) => ({ opacity: 0, x: -24 * d, filter: "blur(4px)" }),
}

export function ReportsPage() {
  const { t } = useI18n()
  return (
    <FadeIn className="grid grid-cols-1 gap-5">
      <MonthGate
        fallback={
          <>
            <PageHeader title={t("reports.title")} description={t("reports.subtitle")} />
            <Card className="p-0 shadow-xs"><TableSkeleton rows={6} cols={4} /></Card>
          </>
        }
      >
        {(cycle) => <ReportsContent key={cycle.id} cycle={cycle} />}
      </MonthGate>
    </FadeIn>
  )
}

function ReportsContent({ cycle }: { cycle: MonthlyCycle }) {
  const { t, monthName } = useI18n()
  const { mess } = useMess()
  const [tab, setTab] = useState<Tab>("hisab")
  // Slide direction: content enters from the side of the tab that was clicked.
  const [dir, setDir] = useState(1)
  const changeTab = (next: Tab) => {
    const order = TABS.map((x) => x.value)
    setDir(order.indexOf(next) >= order.indexOf(tab) ? 1 : -1)
    setTab(next)
  }
  const summary = useCycleSummary(cycle.id)
  const settlements = useSettlements(cycle)
  const month = monthName(cycle.year, cycle.month)

  return (
    <>
      <PageHeader
        title={t("reports.title")}
        description={`${month} · ${t("reports.subtitle")}`}
        actions={
          <Button nativeButton={false} render={<a href={`/print/${cycle.id}`} target="_blank" rel="noopener" />}>
            <FileDown /> {t("reports.downloadPdf")}
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={(v) => changeTab(v as Tab)} className="gap-4">
        <TabsList className="scrollbar-thin relative h-auto! w-full justify-start gap-1 overflow-x-auto rounded-xl border bg-card p-1.5 shadow-xs sm:w-fit">
          <TabsIndicator className="rounded-lg bg-linear-to-r from-violet-600 via-fuchsia-600 to-indigo-600 shadow-[0_6px_16px_-6px_rgb(124_58_237/0.55)]" />
          {TABS.map(({ value, icon: Icon, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="z-10 h-9 flex-none rounded-lg px-3.5 text-muted-foreground transition-colors duration-300 hover:bg-muted/70 data-active:bg-transparent! data-active:text-white! data-active:shadow-none! data-active:hover:bg-transparent dark:data-active:border-transparent!"
            >
              <Icon /> <span className="truncate">{t(label)}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <Card className="gap-0 overflow-hidden p-0 shadow-xs">
          {summary.isPending ? (
            <TableSkeleton rows={6} cols={4} />
          ) : summary.isError ? (
            <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
          ) : (
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div
                key={tab}
                custom={dir}
                variants={panel}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <CardHeader className="flex flex-row items-center justify-between gap-3 border-b py-4">
                  <div className="grid gap-1">
                    <CardTitle>{t(tab === "hisab" ? "hisabReport.title" : tab === "settle" ? "settleUp.title" : `reports.${tab}`)}</CardTitle>
                    <CardDescription>{month}</CardDescription>
                  </div>
                  {tab === "member" && (
                    <DownloadMenu
                      filename={`members-${cycle.year}-${String(cycle.month).padStart(2, "0")}`}
                      sheet={(ref) => <MemberReport ref={ref} s={summary.data} messName={mess.name} month={month} className="w-[1100px]" />}
                    />
                  )}
                  {tab === "hisab" && (
                    <DownloadMenu
                      filename={`hisab-${cycle.year}-${String(cycle.month).padStart(2, "0")}`}
                      sheet={(ref) => <BazarHisabReport ref={ref} s={summary.data} messName={mess.name} month={month} className="w-[1100px]" />}
                    />
                  )}
                  {tab === "settle" && cycle.status === "closed" && settlements.data && (
                    <DownloadMenu
                      filename={`settle-up-${cycle.year}-${String(cycle.month).padStart(2, "0")}`}
                      sheet={(ref) => (
                        <SettleUpReport ref={ref} lines={settleLines(summary.data.members, settlements.data)} messName={mess.name} month={month} className="w-[1100px]" />
                      )}
                    />
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  {tab === "hisab" && (
                    <div className="overflow-hidden rounded-b-xl">
                      <BazarHisabReport s={summary.data} messName={mess.name} month={month} />
                    </div>
                  )}
                  {tab === "monthly" && (
                    <div className="p-4">
                      <MonthlyReportGrid s={summary.data} />
                    </div>
                  )}
                  {tab === "member" && (
                    <div className="overflow-hidden rounded-b-xl">
                      <MemberReport s={summary.data} messName={mess.name} month={month} />
                    </div>
                  )}
                  {tab === "settle" &&
                    (cycle.status !== "closed" ? (
                      <EmptyState icon={HandCoins} title={t("settleUp.reportNotClosed")} />
                    ) : settlements.isPending ? (
                      <TableSkeleton rows={6} cols={3} />
                    ) : settlements.isError ? (
                      <ErrorState error={settlements.error} onRetry={() => settlements.refetch()} />
                    ) : (
                      <div className="overflow-hidden rounded-b-xl">
                        <SettleUpReport lines={settleLines(summary.data.members, settlements.data)} messName={mess.name} month={month} />
                      </div>
                    ))}
                  {tab === "expense" && <ExpenseReportTable s={summary.data} />}
                </CardContent>
              </motion.div>
            </AnimatePresence>
          )}
        </Card>
      </Tabs>
    </>
  )
}

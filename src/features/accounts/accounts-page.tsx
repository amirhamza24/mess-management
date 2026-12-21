"use client"

import { Money } from "@/components/common/animated-number"
import { Calculator, ImageDown, Scale, UtensilsCrossed } from "lucide-react"
import { useState } from "react"
import { ErrorState } from "@/components/common/error-state"
import { EmptyState } from "@/components/common/empty-state"
import { FadeIn, Stagger, StaggerItem } from "@/components/common/motion"
import { PageHeader } from "@/components/common/page-header"
import { TableSkeleton } from "@/components/common/skeletons"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/components/providers/i18n-provider"
import { MonthActions, MonthStatusBadge } from "@/features/cycles/month-actions"
import { MonthGate } from "@/features/cycles/month-gate"
import { useMess } from "@/features/mess/mess-provider"
import type { CycleSummary, MonthlyCycle, SettlementRow } from "@/lib/types"
import { MemberHisabDialog } from "./member-hisab-dialog"
import { useCycleSummary } from "./queries"
import { SettleUpCard } from "./settle-up"
import { SettlementCard, SettlementTable } from "./settlement"

export function AccountsPage() {
  const { t } = useI18n()
  return (
    <FadeIn className="grid grid-cols-1 gap-5">
      <MonthGate
        fallback={
          <>
            <PageHeader title={t("accounts.title")} description={t("accounts.subtitle")} />
            <AccountsSkeleton />
          </>
        }
      >
        {(cycle) => <AccountsContent key={cycle.id} cycle={cycle} />}
      </MonthGate>
    </FadeIn>
  )
}

function AccountsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid grid-cols-1 gap-4">
        {Array.from({ length: 1 }, (_, i) => (
          <Card key={i} className="gap-4 p-5 shadow-xs">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </Card>
        ))}
      </div>
      <Card className="p-0 shadow-xs">
        <TableSkeleton rows={5} cols={8} />
      </Card>
    </div>
  )
}

function AccountsContent({ cycle }: { cycle: MonthlyCycle }) {
  const { t, monthName } = useI18n()
  const summary = useCycleSummary(cycle.id)

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t("accounts.title")} <MonthStatusBadge cycle={cycle} />
          </span>
        }
        description={`${monthName(cycle.year, cycle.month)} · ${t("accounts.subtitle")}`}
        actions={<MonthActions cycle={cycle} />}
      />
      {summary.isPending ? (
        <AccountsSkeleton />
      ) : summary.isError ? (
        <Card className="shadow-xs">
          <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
        </Card>
      ) : (
        <AccountsBody summary={summary.data} cycle={cycle} />
      )}
    </>
  )
}

function Figure({ label, value, primary }: { label: string; value: React.ReactNode; primary?: boolean }) {
  return (
    <div className={primary ? "rounded-lg bg-accent px-4 py-3" : "rounded-lg bg-muted/60 px-4 py-3"}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={primary ? "tabular text-2xl font-semibold tracking-tight text-primary" : "tabular text-2xl font-semibold tracking-tight"}>
        {value}
      </p>
    </div>
  )
}

function AccountsBody({ summary: s, cycle }: { summary: CycleSummary; cycle: MonthlyCycle }) {
  const { t, num } = useI18n()
  const { memberId, mess } = useMess()
  const [selected, setSelected] = useState<SettlementRow | null>(null)

  return (
    <div className="grid grid-cols-1 gap-5">
      <Stagger className="grid grid-cols-1 gap-4">
        {/* MEAL ACCOUNT — food expenses only */}
        <StaggerItem>
          <Card className="h-full gap-4 shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <UtensilsCrossed className="size-4" />
                </span>
                {t("accounts.mealAccount")}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Figure label={t("accounts.totalFood")} value={<Money value={s.food_total} />} />
                <Figure label={t("accounts.totalMeals")} value={num(s.total_meals, 1)} />
                <Figure label={t("accounts.mealRate")} value={<Money value={s.meal_rate} rate />} primary />
              </div>
              <p className="rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">{t("accounts.formula")}</p>
            </CardContent>
          </Card>
        </StaggerItem>
      </Stagger>

      {/* WHO HAS PAID / RECEIVED — once the month is closed */}
      {s.members.length > 0 && <SettleUpCard rows={s.members} cycle={cycle} />}

      {/* MEMBER FINAL SETTLEMENT */}
      <Card className="gap-0 p-0 shadow-xs">
        <CardHeader className="border-b py-4">
          <CardTitle className="flex items-center gap-2">
            <Scale className="size-4 text-primary" />
            {t("accounts.settlement")}
          </CardTitle>
          <CardDescription>{t("accounts.settlementDesc")}</CardDescription>
          {s.members.length > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-primary">
              <ImageDown className="size-3.5" /> {t("hisabCard.clickHint")}
            </p>
          )}
        </CardHeader>
        {s.members.length === 0 ? (
          <EmptyState icon={Calculator} title={t("empty.noData")} className="py-10" />
        ) : (
          <>
            <div className="hidden lg:block">
              <SettlementTable rows={s.members} mealRate={s.meal_rate} highlightId={memberId} onSelect={setSelected} />
            </div>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:hidden">
              {s.members.map((r) => (
                <SettlementCard key={r.member_id} row={r} mealRate={s.meal_rate} onSelect={setSelected} />
              ))}
            </div>
          </>
        )}
      </Card>

      <MemberHisabDialog
        row={selected}
        cycle={cycle}
        messName={mess.name}
        mealRate={s.meal_rate}
        onClose={() => setSelected(null)}
      />
    </div>
  )
}

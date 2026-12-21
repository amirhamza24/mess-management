-- Money handed over after a month is closed: collected from members who owe,
-- paid out to members who receive. Never part of the monthly accounting itself.
CREATE TYPE "SettlementKind" AS ENUM ('collect', 'payout');

CREATE TABLE "settlements" (
    "id" TEXT NOT NULL,
    "monthly_cycle_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "kind" "SettlementKind" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL DEFAULT 'cash',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settlements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "settlements_monthly_cycle_id_member_id_idx" ON "settlements"("monthly_cycle_id", "member_id");
CREATE INDEX "settlements_member_id_idx" ON "settlements"("member_id");

ALTER TABLE "settlements" ADD CONSTRAINT "settlements_monthly_cycle_id_fkey" FOREIGN KEY ("monthly_cycle_id") REFERENCES "monthly_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "settlements" ADD CONSTRAINT "settlements_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

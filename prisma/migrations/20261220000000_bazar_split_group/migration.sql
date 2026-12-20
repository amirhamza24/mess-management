-- Links the rows of one bazar that several members paid for together.
ALTER TABLE "food_expenses" ADD COLUMN "split_group" TEXT;

CREATE INDEX "food_expenses_split_group_idx" ON "food_expenses"("split_group");

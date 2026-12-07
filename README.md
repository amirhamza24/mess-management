# MessHisab

Simple mess management for Bangladesh. Track meals, bazar and house rent, and get a clear monthly hisab: who will pay and who will receive.

## Features

- **Meals**: daily breakfast, lunch and dinner for every member; the monthly sheet downloads as PNG, JPG or PDF.
- **Bazar & Food**: every bazar entry has a buyer (a member or the mess fund).
- **House Rent**: a separate account that is never mixed with the meal hisab.
- **Monthly Hisab**: Total Meals · Meal Rate · Total Bazar · Expense · Balance for every member.
- **Reports**: bazar per person, the meal rate calculation, member cards and the final pay/receive list. All of them download as PNG, JPG or PDF.
- **Many messes**: each mess is separate, and a platform admin approves new messes.
- বাংলা / English (member names too), dark / light mode, works on mobile.

## How the hisab works

| Item        | Formula                                                                     |
| ----------- | --------------------------------------------------------------------------- |
| Meal rate   | Total bazar ÷ Total meals                                                   |
| Expense     | Member's meals × Meal rate                                                  |
| Total bazar | Bazar the member bought (+ any deposit)                                     |
| Balance     | Total bazar − Expense: positive = **will receive**, negative = **will pay** |

House rent is not part of this calculation.

## Tech

Next.js 16 · TypeScript · PostgreSQL + Prisma · Tailwind CSS · shadcn/ui · TanStack Query

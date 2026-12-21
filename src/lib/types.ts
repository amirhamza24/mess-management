// Row shapes returned by the server (src/server/queries.ts). Decimal columns arrive as
// numbers and dates as YYYY-MM-DD strings; still pass amounts through toNumber() for safety.

export type MemberRole = "manager" | "member"
export type MemberStatus = "active" | "inactive"
export type CycleStatus = "open" | "closed"
export type MonthlyMemberStatus = "active" | "removed"
export type PaymentMethod = "cash" | "bkash" | "nagad" | "bank" | "other"
export type PaymentPurpose = "mess" | "rent"
export type FoodCategory =
  | "rice" | "fish" | "meat" | "chicken" | "egg" | "vegetable" | "dal"
  | "oil" | "salt" | "spice" | "onion" | "potato" | "grocery" | "other_food"
export type OtherCategory =
  | "electricity" | "gas" | "water" | "internet" | "cleaning"
  | "repair" | "maid" | "maintenance" | "miscellaneous"

type Num = number | string

export type UserStatus = "pending" | "approved" | "rejected" | "suspended"

export type MessStatus = "pending" | "active" | "inactive" | "rejected"
export type PlatformRole = "super_admin" | "user"

export interface Mess {
  id: string
  name: string
  address: string
  description: string | null
}

/** The signed-in user's mess with its lifecycle details (status pages). */
export interface MyMess extends Mess {
  status: MessStatus
  created_at: string
  rejection_reason: string | null
  rejected_at: string | null
  /** True when the signed-in user created this mess. */
  is_creator: boolean
}

// ---- Platform admin -----------------------------------------------------

export interface AdminStats {
  total: number
  active: number
  inactive: number
  pending: number
  rejected: number
  managers: number
  members: number
}

export interface AdminMessRow {
  id: string
  name: string
  address: string
  status: MessStatus
  created_at: string
  manager: { name: string; email: string | null } | null
  member_count: number
}

export interface AdminPerson {
  id: string
  name: string
  email: string | null
  phone: string | null
  role: MemberRole
  member_status: MemberStatus
  account_status: UserStatus | null
  joined_at: string
}

export interface AdminActivity {
  id: string
  actor_name: string
  action: string
  note: string | null
  created_at: string
}

export interface AdminMessDetails extends Mess {
  status: MessStatus
  slug: string
  created_at: string
  updated_at: string
  approved_at: string | null
  approved_by_name: string | null
  rejected_at: string | null
  rejected_by_name: string | null
  rejection_reason: string | null
  creator: { name: string; email: string }
  managers: AdminPerson[]
  members: AdminPerson[]
  activities: AdminActivity[]
}

export interface AdminMessFilters {
  q?: string
  status?: MessStatus | ""
  /** Inclusive YYYY-MM-DD range on the creation date. */
  from?: string
  to?: string
}

/** App account, as listed on the approvals page (managers only). */
export interface AppUser {
  id: string
  name: string
  email: string
  phone: string | null
  role: MemberRole
  status: UserStatus
  approved_at: string | null
  approved_by: string | null
  created_at: string
  member_id: string | null
}

export interface MessMember {
  id: string
  user_id: string | null
  full_name: string
  full_name_bn?: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
  /** Role of the linked account; members without an account are "member". */
  role: MemberRole
  /** Approval status of the linked account, null when the member has no account. */
  account_status: UserStatus | null
  status: MemberStatus
  joined_at: string
  left_at: string | null
}

/** Public view of a mess member, readable by everyone in the mess. */
export interface RosterMember {
  id: string
  full_name: string
  full_name_bn?: string | null
  avatar_url: string | null
  role: MemberRole
  status: MemberStatus
  joined_at: string
}

export interface MonthlyCycle {
  id: string
  year: number
  month: number
  status: CycleStatus
  started_at: string
  closed_at: string | null
}

export interface MonthlyMember {
  id: string
  monthly_cycle_id: string
  member_id: string
  status: MonthlyMemberStatus
}

export interface Meal {
  id: string
  monthly_cycle_id: string
  member_id: string
  date: string
  breakfast: Num
  lunch: Num
  dinner: Num
  total: Num
}

export interface FoodExpense {
  id: string
  monthly_cycle_id: string
  date: string
  paid_by: string | null
  category: FoodCategory
  description: string | null
  amount: Num
  note: string | null
  /** Same value on every row of a bazar split between several payers. */
  split_group?: string | null
  created_at: string
}

export interface Payment {
  id: string
  monthly_cycle_id: string
  member_id: string
  date: string
  amount: Num
  payment_method: PaymentMethod
  purpose: PaymentPurpose
  note: string | null
  created_at: string
}

/** Money handed over after the month is closed (see lib/settlement.ts). */
export interface Settlement {
  id: string
  monthly_cycle_id: string
  member_id: string
  kind: "collect" | "payout"
  amount: Num
  date: string
  payment_method: PaymentMethod
  note: string | null
  created_at: string
}

export interface HouseRent {
  id: string
  monthly_cycle_id: string
  member_id: string
  amount: Num
  note: string | null
}

export interface OtherExpense {
  id: string
  monthly_cycle_id: string
  date: string
  category: OtherCategory
  description: string | null
  amount: Num
  paid_by: string | null
  note: string | null
  created_at: string
}

export interface SettlementRow {
  member_id: string
  full_name: string
  full_name_bn?: string | null
  avatar_url: string | null
  status: MonthlyMemberStatus
  meals: number
  meal_cost: number
  rent: number
  rent_paid: number
  other_share: number
  total_cost: number
  /** Bazar this member bought with their own money (credited). */
  bazar: number
  /** Mess payments (deposits). */
  deposit: number
  /** bazar + deposit */
  paid: number
  /** total_cost − paid. Positive = due, negative = advance. */
  balance: number
}

export interface CategoryAmount<C extends string> {
  category: C
  amount: number
}

/** Result of the cycleSummary query (src/server/queries.ts). */
export interface CycleSummary {
  cycle_id: string
  is_manager: boolean
  my_member_id: string | null
  food_total: number
  total_meals: number
  meal_rate: number
  rent_total: number
  other_total: number
  other_share: number
  member_count: number
  total_paid: number
  total_bazar: number
  total_deposit: number
  bazar_unassigned: number
  total_due: number
  total_advance: number
  food_by_category: CategoryAmount<FoodCategory>[]
  other_by_category: CategoryAmount<OtherCategory>[]
  /** Every member of the month (visible to all members of the mess). */
  members: SettlementRow[]
}

import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { bigint, check, integer, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export const monthlyTargets = pgTable('monthly_targets', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	year: integer('year').notNull(),
	month: integer('month').notNull(),
	targetAmount: bigint('target_amount', { mode: 'bigint' }).notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	uniqueIndex('monthly_targets_year_month_key').on(t.year, t.month),
	check('monthly_targets_year_check', sql`${t.year} between 1 and 9999`),
	check('monthly_targets_month_check', sql`${t.month} between 1 and 12`),
	check('monthly_targets_target_amount_check', sql`${t.targetAmount} >= 0`),
]);

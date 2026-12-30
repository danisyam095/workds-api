import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { bigint, check, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { ProspectStatusEnum } from './enums';

export const prospects = pgTable('prospects', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	name: text('name').notNull(),
	phoneNumber: text('phone_number').notNull(),
	address: text('address'),
	unitDescription: text('unit_description'),
	plannedLoanAmount: bigint('planned_loan_amount', { mode: 'bigint' }),
	notes: text('notes'),
	status: ProspectStatusEnum('status').notNull().default('ACTIVE'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	check('prospects_phone_number_check', sql`${t.phoneNumber} ~ '^\\+62[1-9][0-9]{0,12}$'`),
	check('prospects_planned_loan_amount_check', sql`${t.plannedLoanAmount} is null or ${t.plannedLoanAmount} >= 0`),
	uniqueIndex('prospects_active_phone_number_key').on(t.phoneNumber).where(sql.raw("(status IN ('ACTIVE'::prospect_status, 'READY_FOR_APPLICATION'::prospect_status, 'AWAITING_DECISION'::prospect_status))")),
]);

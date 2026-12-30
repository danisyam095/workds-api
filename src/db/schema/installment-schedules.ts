import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { bigint, check, date, foreignKey, integer, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { contracts } from './contracts';

export const installmentSchedules = pgTable('installment_schedules', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	contractId: uuid('contract_id').notNull(),
	installmentNumber: integer('installment_number').notNull(),
	dueDate: date('due_date', { mode: 'date' }).notNull(),
	amount: bigint('amount', { mode: 'bigint' }).notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (t) => [
	foreignKey({ name: 'installment_schedules_contract_id_fkey', columns: [t.contractId], foreignColumns: [contracts.id] }).onDelete('restrict').onUpdate('restrict'),
	uniqueIndex('installment_schedules_contract_id_installment_number_key').on(t.contractId, t.installmentNumber),
	check('installment_schedules_installment_number_check', sql`${t.installmentNumber} > 0`),
	check('installment_schedules_amount_check', sql`${t.amount} > 0`),
]);

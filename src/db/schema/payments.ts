import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { bigint, check, date, foreignKey, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { PaymentMethodEnum } from './enums';
import { installmentSchedules } from './installment-schedules';

export const payments = pgTable('payments', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	installmentScheduleId: uuid('installment_schedule_id').notNull(),
	paymentDate: date('payment_date', { mode: 'date' }).notNull(),
	amount: bigint('amount', { mode: 'bigint' }).notNull(),
	paymentMethod: PaymentMethodEnum('payment_method').notNull(),
	notes: text('notes'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	foreignKey({ name: 'payments_installment_schedule_id_fkey', columns: [t.installmentScheduleId], foreignColumns: [installmentSchedules.id] }).onDelete('restrict').onUpdate('restrict'),
	check('payments_amount_check', sql`${t.amount} > 0`),
	index('payments_installment_schedule_id_payment_date_idx').on(t.installmentScheduleId, t.paymentDate),
]);

import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { bigint, check, date, foreignKey, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { DecisionOutcomeEnum } from './enums';
import { applications } from './applications';

export const applicationDecisions = pgTable('application_decisions', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	applicationId: uuid('application_id').notNull().unique('application_decisions_application_id_key'),
	outcome: DecisionOutcomeEnum('outcome').notNull(),
	contractNumber: text('contract_number').unique('application_decisions_contract_number_key'),
	finalLoanAmount: bigint('final_loan_amount', { mode: 'bigint' }),
	finalTenorMonths: integer('final_tenor_months'),
	finalMonthlyInstallmentAmount: bigint('final_monthly_installment_amount', { mode: 'bigint' }),
	firstDueDate: date('first_due_date', { mode: 'date' }),
	notes: text('notes'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	foreignKey({ name: 'application_decisions_application_id_fkey', columns: [t.applicationId], foreignColumns: [applications.id] }).onDelete('restrict').onUpdate('restrict'),
	check(
		'application_decisions_outcome_fields_check',
		sql`((${t.outcome} in ('APPROVED', 'APPROVED_WITH_CHANGES') and ${t.contractNumber} is not null and btrim(${t.contractNumber}) <> '' and ${t.finalLoanAmount} > 0 and ${t.finalTenorMonths} > 0 and ${t.finalMonthlyInstallmentAmount} > 0 and ${t.firstDueDate} is not null) or (${t.outcome} in ('REJECTED', 'CANCELED') and ${t.contractNumber} is null and ${t.finalLoanAmount} is null and ${t.finalTenorMonths} is null and ${t.finalMonthlyInstallmentAmount} is null and ${t.firstDueDate} is null))`
	),
	check('application_decisions_first_due_date_check', sql`${t.firstDueDate} is null or extract(day from ${t.firstDueDate}) between 1 and 24`),
	check('application_decisions_notes_check', sql`${t.outcome} = 'APPROVED' or ${t.notes} is not null`),
	uniqueIndex('application_decisions_id_application_id_key').on(t.id, t.applicationId),
]);

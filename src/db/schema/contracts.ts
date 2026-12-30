import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { ContractClosureSourceEnum, ContractStatusEnum } from './enums';
import { applications } from './applications';
import { applicationDecisions } from './application-decisions';

export const contracts = pgTable('contracts', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	applicationId: uuid('application_id').notNull().unique('contracts_application_id_key'),
	applicationDecisionId: uuid('application_decision_id').notNull(),
	bookingDate: date('booking_date', { mode: 'date' }).notNull(),
	status: ContractStatusEnum('status').notNull().default('ACTIVE'),
	closureSource: ContractClosureSourceEnum('closure_source'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	foreignKey({ name: 'contracts_application_id_fkey', columns: [t.applicationId], foreignColumns: [applications.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'contracts_application_decision_id_application_id_fkey', columns: [t.applicationDecisionId, t.applicationId], foreignColumns: [applicationDecisions.id, applicationDecisions.applicationId] }).onDelete('restrict').onUpdate('restrict'),
	check('contracts_status_closure_source_check', sql`(${t.status} = 'ACTIVE' and ${t.closureSource} is null) or (${t.status} = 'PAID_OFF' and ${t.closureSource} in ('PAYMENT', 'TOP_UP'))`),
	index('contracts_application_decision_id_application_id_idx').on(t.applicationDecisionId, t.applicationId),
]);

import { createUuidV7 } from "../id";
import { date, foreignKey, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { FollowUpMethodEnum, FollowUpOutcomeEnum } from './enums';
import { prospects } from './prospects';

export const followUps = pgTable('follow_ups', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	prospectId: uuid('prospect_id').notNull(),
	followUpDate: date('follow_up_date', { mode: 'date' }).notNull(),
	method: FollowUpMethodEnum('method').notNull(),
	outcome: FollowUpOutcomeEnum('outcome').notNull(),
	notes: text('notes'),
	nextFollowUpDate: date('next_follow_up_date', { mode: 'date' }),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (t) => [
	foreignKey({ name: 'follow_ups_prospect_id_fkey', columns: [t.prospectId], foreignColumns: [prospects.id] }).onDelete('restrict').onUpdate('restrict'),
	index('follow_ups_prospect_created_at_id_idx').on(t.prospectId, t.createdAt.desc(), t.id.desc()),
]);

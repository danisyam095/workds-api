import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const verifications = pgTable('verifications', {
	id: text('id').notNull().primaryKey(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull().unique('verifications_value_key'),
	expiresAt: timestamp('expires_at', { withTimezone: false, mode: 'date' }).notNull(),
	createdAt: timestamp('created_at', { withTimezone: false, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: false, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	index('verifications_identifier_idx').on(t.identifier),
	index('verifications_expires_at_idx').on(t.expiresAt),
]);

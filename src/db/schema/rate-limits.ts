import { bigint, integer, pgTable, text } from 'drizzle-orm/pg-core';

export const rateLimits = pgTable('rate_limits', {
	id: text('id').notNull().primaryKey(),
	key: text('key').notNull().unique('rate_limits_key_key'),
	count: integer('count').notNull(),
	lastRequest: bigint('last_request', { mode: 'number' }).notNull()
});

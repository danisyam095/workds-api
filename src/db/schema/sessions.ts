import { foreignKey, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users';

export const sessions = pgTable('sessions', {
	id: text('id').notNull().primaryKey(),
	expiresAt: timestamp('expires_at', { withTimezone: false, mode: 'date' }).notNull(),
	token: text('token').notNull().unique('sessions_token_key'),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	userId: text('user_id').notNull(),
	createdAt: timestamp('created_at', { withTimezone: false, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: false, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	foreignKey({ name: 'sessions_user_id_fkey', columns: [t.userId], foreignColumns: [users.id] }).onDelete('restrict').onUpdate('restrict'),
	index('sessions_user_id_idx').on(t.userId),
]);

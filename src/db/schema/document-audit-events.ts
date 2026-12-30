import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { check, foreignKey, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { documents } from './documents';
import { users } from './users';

export const documentAuditEvents = pgTable('document_audit_events', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	documentId: uuid('document_id').notNull(),
	eventType: text('event_type').notNull(),
	occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	actorUserId: text('actor_user_id'),
	slotCode: text('slot_code').notNull(),
	sha256: text('sha256'),
	mimeType: text('mime_type'),
	sizeBytes: integer('size_bytes'),
	width: integer('width'),
	height: integer('height'),
}, (t) => [
	foreignKey({ name: 'document_audit_events_document_id_fkey', columns: [t.documentId], foreignColumns: [documents.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_audit_events_actor_user_id_fkey', columns: [t.actorUserId], foreignColumns: [users.id] }).onDelete('restrict').onUpdate('restrict'),
	check('document_audit_events_slot_code_check', sql`btrim(${t.slotCode}) <> ''`),
	check('document_audit_events_dimensions_check', sql`(${t.width} is null and ${t.height} is null) or (${t.width} > 0 and ${t.height} > 0)`),
	check('document_audit_events_size_bytes_check', sql`${t.sizeBytes} is null or ${t.sizeBytes} between 1 and 10485760`),
	check('document_audit_events_sha256_check', sql`${t.sha256} is null or ${t.sha256} ~ '^[0-9A-Fa-f]{64}$'`),
	index('document_audit_events_document_id_occurred_at_idx').on(t.documentId, t.occurredAt),
	index('document_audit_events_actor_user_id_occurred_at_idx').on(t.actorUserId, t.occurredAt),
]);

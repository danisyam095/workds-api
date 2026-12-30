import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { check, foreignKey, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { DocumentStatusEnum } from './enums';

export const documents = pgTable('documents', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	objectKey: text('object_key').notNull().unique('documents_object_key_key'),
	mimeType: text('mime_type'),
	sizeBytes: integer('size_bytes'),
	sha256: text('sha256'),
	width: integer('width'),
	height: integer('height'),
	status: DocumentStatusEnum('status').notNull(),
	replacedByDocumentId: uuid('replaced_by_document_id').unique('documents_replaced_by_document_id_key'),
	uploadedAt: timestamp('uploaded_at', { withTimezone: true, mode: 'date' }),
	deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
	purgeEligibleAt: timestamp('purge_eligible_at', { withTimezone: true, mode: 'date' }),
	purgedAt: timestamp('purged_at', { withTimezone: true, mode: 'date' }),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (t) => [
	foreignKey({ name: 'documents_replaced_by_document_id_fkey', columns: [t.replacedByDocumentId], foreignColumns: [t.id] }).onDelete('restrict').onUpdate('restrict'),
	check('documents_replaced_by_document_id_check', sql`${t.replacedByDocumentId} is null or ${t.replacedByDocumentId} <> ${t.id}`),
	check(
		'documents_active_metadata_check',
		sql`${t.status} <> 'ACTIVE' or (${t.mimeType} = 'image/webp' and ${t.sizeBytes} between 1 and 10485760 and ${t.sha256} ~ '^[0-9A-Fa-f]{64}$' and ${t.width} > 0 and ${t.height} > 0)`
	),
	check(
		'documents_status_timestamps_check',
		sql`(${t.status} = 'PENDING_UPLOAD' and ${t.uploadedAt} is null and ${t.deletedAt} is null and ${t.purgeEligibleAt} is null and ${t.purgedAt} is null) or (${t.status} = 'FAILED' and ${t.uploadedAt} is null and ${t.deletedAt} is null and ${t.purgeEligibleAt} is null) or (${t.status} = 'ACTIVE' and ${t.uploadedAt} is not null and ${t.deletedAt} is null and ${t.purgeEligibleAt} is null and ${t.purgedAt} is null) or (${t.status} in ('DELETED', 'PURGE_PENDING') and ${t.uploadedAt} is not null and ${t.deletedAt} is not null and ${t.purgeEligibleAt} is not null and ${t.purgedAt} is null) or (${t.status} = 'PURGED' and ${t.uploadedAt} is not null and ${t.deletedAt} is not null and ${t.purgeEligibleAt} is not null and ${t.purgedAt} is not null)`
	),
	check('documents_purge_eligible_at_check', sql`${t.purgeEligibleAt} is null or ${t.purgeEligibleAt} = ${t.deletedAt} + interval '30 days'`),
	index('documents_sha256_idx').on(t.sha256),
	index('documents_status_purge_eligible_at_idx').on(t.status, t.purgeEligibleAt),
]);

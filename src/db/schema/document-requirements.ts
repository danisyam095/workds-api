import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { boolean, check, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { DocumentOwnerTypeEnum } from './enums';

export const documentRequirements = pgTable('document_requirements', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	ownerType: DocumentOwnerTypeEnum('owner_type').notNull(),
	category: text('category').notNull(),
	slotCode: text('slot_code').notNull(),
	isRequired: boolean('is_required').generatedAlwaysAs(sql`min_files > 0`),
	minFiles: integer('min_files').notNull(),
	maxFiles: integer('max_files').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (t) => [
	uniqueIndex('document_requirements_owner_type_slot_code_key').on(t.ownerType, t.slotCode),
	check('document_requirements_min_files_check', sql`${t.minFiles} >= 0`),
	check('document_requirements_max_files_check', sql`${t.maxFiles} >= ${t.minFiles}`),
]);

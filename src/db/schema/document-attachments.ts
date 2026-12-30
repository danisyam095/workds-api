import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { applications } from './applications';
import { applicationDecisions } from './application-decisions';
import { documentRequirements } from './document-requirements';
import { documents } from './documents';
import { followUps } from './follow-ups';
import { partners } from './partners';
import { payments } from './payments';
import { prospects } from './prospects';

export const documentAttachments = pgTable('document_attachments', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	documentId: uuid('document_id').notNull().unique('document_attachments_document_id_key'),
	prospectId: uuid('prospect_id'),
	followUpId: uuid('follow_up_id'),
	applicationId: uuid('application_id'),
	applicationDecisionId: uuid('application_decision_id'),
	paymentId: uuid('payment_id'),
	partnerId: uuid('partner_id'),
	requirementId: uuid('requirement_id').notNull(),
	isActive: boolean('is_active').notNull().default(false),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (t) => [
	foreignKey({ name: 'document_attachments_document_id_fkey', columns: [t.documentId], foreignColumns: [documents.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_prospect_id_fkey', columns: [t.prospectId], foreignColumns: [prospects.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_follow_up_id_fkey', columns: [t.followUpId], foreignColumns: [followUps.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_application_id_fkey', columns: [t.applicationId], foreignColumns: [applications.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_application_decision_id_fkey', columns: [t.applicationDecisionId], foreignColumns: [applicationDecisions.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_payment_id_fkey', columns: [t.paymentId], foreignColumns: [payments.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_partner_id_fkey', columns: [t.partnerId], foreignColumns: [partners.id] }).onDelete('restrict').onUpdate('restrict'),
	foreignKey({ name: 'document_attachments_requirement_id_fkey', columns: [t.requirementId], foreignColumns: [documentRequirements.id] }).onDelete('restrict').onUpdate('restrict'),
	check('document_attachments_exactly_one_owner_check', sql`num_nonnulls(${t.prospectId}, ${t.followUpId}, ${t.applicationId}, ${t.applicationDecisionId}, ${t.paymentId}, ${t.partnerId}) = 1`),
	index('document_attachments_prospect_requirement_idx').on(t.prospectId, t.requirementId),
	index('document_attachments_follow_up_requirement_idx').on(t.followUpId, t.requirementId),
	index('document_attachments_application_requirement_idx').on(t.applicationId, t.requirementId),
	index('document_attachments_decision_requirement_idx').on(t.applicationDecisionId, t.requirementId),
	index('document_attachments_payment_requirement_idx').on(t.paymentId, t.requirementId),
	index('document_attachments_partner_requirement_idx').on(t.partnerId, t.requirementId),
	index('document_attachments_requirement_id_idx').on(t.requirementId),
	uniqueIndex('document_attachments_active_prospect_slot_key').on(t.prospectId, t.requirementId).where(sql`${t.prospectId} is not null and ${t.isActive}`),
	uniqueIndex('document_attachments_active_follow_up_slot_key').on(t.followUpId, t.requirementId).where(sql`${t.followUpId} is not null and ${t.isActive}`),
	uniqueIndex('document_attachments_active_application_slot_key').on(t.applicationId, t.requirementId).where(sql`${t.applicationId} is not null and ${t.isActive}`),
	uniqueIndex('document_attachments_active_decision_slot_key').on(t.applicationDecisionId, t.requirementId).where(sql`${t.applicationDecisionId} is not null and ${t.isActive}`),
	uniqueIndex('document_attachments_active_payment_slot_key').on(t.paymentId, t.requirementId).where(sql`${t.paymentId} is not null and ${t.isActive}`),
	uniqueIndex('document_attachments_active_partner_slot_key').on(t.partnerId, t.requirementId).where(sql`${t.partnerId} is not null and ${t.isActive}`),
]);

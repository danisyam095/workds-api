import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { check, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const partners = pgTable('partners', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	nationalId: text('national_id'),
	name: text('name').notNull(),
	addressProvince: text('address_province').notNull(),
	addressCity: text('address_city').notNull(),
	addressDistrict: text('address_district').notNull(),
	addressVillage: text('address_village').notNull(),
	addressNeighborhoodUnit: text('address_neighborhood_unit').notNull(),
	addressCommunityUnit: text('address_community_unit').notNull(),
	addressPostalCode: text('address_postal_code').notNull(),
	addressDetails: text('address_details').notNull(),
	phoneNumber: text('phone_number'),
	whatsAppNumber: text('whats_app_number'),
	bankName: text('bank_name'),
	accountHolderName: text('account_holder_name'),
	bankAccountNumber: text('bank_account_number'),
	notes: text('notes'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	check('partners_national_id_check', sql`${t.nationalId} is null or ${t.nationalId} ~ '^[0-9]{16}$'`),
	check(
		'partners_contact_phone_check',
		sql`(${t.phoneNumber} is null or ${t.phoneNumber} ~ '^\\+62[1-9][0-9]{0,12}$') and (${t.whatsAppNumber} is null or ${t.whatsAppNumber} ~ '^\\+62[1-9][0-9]{0,12}$')`
	),
]);

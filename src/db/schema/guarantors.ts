import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { check, date, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const guarantors = pgTable('guarantors', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	nationalId: text('national_id').notNull().unique('guarantors_national_id_key'),
	name: text('name').notNull(),
	placeOfBirth: text('place_of_birth').notNull(),
	dateOfBirth: date('date_of_birth', { mode: 'date' }).notNull(),
	addressProvince: text('address_province').notNull(),
	addressCity: text('address_city').notNull(),
	addressDistrict: text('address_district').notNull(),
	addressVillage: text('address_village').notNull(),
	addressNeighborhoodUnit: text('address_neighborhood_unit').notNull(),
	addressCommunityUnit: text('address_community_unit').notNull(),
	addressPostalCode: text('address_postal_code').notNull(),
	addressDetails: text('address_details').notNull(),
	occupation: text('occupation').notNull(),
	phoneNumber: text('phone_number'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	check('guarantors_national_id_check', sql`${t.nationalId} ~ '^[0-9]{16}$'`),
	check('guarantors_phone_number_check', sql`${t.phoneNumber} is null or ${t.phoneNumber} ~ '^\\+62[1-9][0-9]{0,12}$'`),
]);

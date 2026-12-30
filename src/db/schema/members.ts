import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { boolean, check, date, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { GenderEnum, MaritalStatusEnum, ReligionEnum } from './enums';

export const members = pgTable('members', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	nationalId: text('national_id').notNull().unique('members_national_id_key'),
	name: text('name').notNull(),
	placeOfBirth: text('place_of_birth').notNull(),
	dateOfBirth: date('date_of_birth', { mode: 'date' }).notNull(),
	gender: GenderEnum('gender').notNull(),
	addressProvince: text('address_province').notNull(),
	addressCity: text('address_city').notNull(),
	addressDistrict: text('address_district').notNull(),
	addressVillage: text('address_village').notNull(),
	addressNeighborhoodUnit: text('address_neighborhood_unit').notNull(),
	addressCommunityUnit: text('address_community_unit').notNull(),
	addressPostalCode: text('address_postal_code').notNull(),
	addressDetails: text('address_details').notNull(),
	religion: ReligionEnum('religion').notNull(),
	maritalStatus: MaritalStatusEnum('marital_status').notNull(),
	occupation: text('occupation').notNull(),
	phoneNumber: text('phone_number').notNull().unique('members_phone_number_key'),
	isBlacklisted: boolean('is_blacklisted').notNull().default(false),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	check('members_national_id_check', sql`${t.nationalId} ~ '^[0-9]{16}$'`),
	check('members_phone_number_check', sql`${t.phoneNumber} ~ '^\\+62[1-9][0-9]{0,12}$'`),
]);

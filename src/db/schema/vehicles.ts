import { createUuidV7 } from "../id";
import { sql } from 'drizzle-orm';
import { check, date, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const vehicles = pgTable('vehicles', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	make: text('make').notNull(),
	model: text('model').notNull(),
	year: integer('year').notNull(),
	taxDueDate: date('tax_due_date', { mode: 'date' }).notNull(),
	licensePlateNumber: text('license_plate_number').notNull().unique('vehicles_license_plate_number_key'),
	engineNumber: text('engine_number').notNull().unique('vehicles_engine_number_key'),
	chassisNumber: text('chassis_number').notNull().unique('vehicles_chassis_number_key'),
	vehicleOwnershipCertificateNumber: text('vehicle_ownership_certificate_number').notNull().unique('vehicles_vehicle_ownership_certificate_number_key'),
	vehicleOwnershipCertificateName: text('vehicle_ownership_certificate_name').notNull(),
	vehicleOwnershipCertificateAddress: text('vehicle_ownership_certificate_address').notNull(),
	invoiceNumber: text('invoice_number'),
	color: text('color'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
}, (t) => [
	check('vehicles_year_check', sql`${t.year} between 1000 and 9999`),
	check('vehicles_tax_due_date_check', sql`extract(month from ${t.taxDueDate}) <> 2 or extract(day from ${t.taxDueDate}) <> 29`),
]);

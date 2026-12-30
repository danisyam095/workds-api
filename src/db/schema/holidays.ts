import { createUuidV7 } from "../id";
import { date, pgTable, uuid } from 'drizzle-orm/pg-core';

export const holidays = pgTable('holidays', {
	id: uuid('id').notNull().primaryKey().$defaultFn(createUuidV7),
	date: date('date', { mode: 'date' }).notNull().unique('holidays_date_key'),
});

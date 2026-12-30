import "dotenv/config";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { documentRequirements } from "../src/db/schema";

const slots: Array<{ ownerType: "PROJECTION" | "FOLLOW_UP" | "APPLICATION" | "DECISION" | "PAYMENT" | "PARTNER"; category: string; slotCode: string; minFiles: number; maxFiles: number }> = [
  ...[1,2,3].map((n) => ({ ownerType: "PROJECTION" as const, category: "PROSPECT_PHOTO", slotCode: "PROJECTION_PHOTO_"+n, minFiles: 0, maxFiles: 1 })),
  ...[1,2].map((n) => ({ ownerType: "FOLLOW_UP" as const, category: "FOLLOW_UP_PHOTO", slotCode: "FOLLOW_UP_PHOTO_"+n, minFiles: 0, maxFiles: 1 })),
  ...[
    ["APPLICANT_KTP",1],["GUARANTOR_KTP",1],["FAMILY_CARD",1],["VEHICLE_REGISTRATION_1",1],
    ["VEHICLE_OWNERSHIP_1",1],["HOUSE_PHOTO",1],["SURVEY_PHOTO",1],["MOTOR_LEFT",1],["MOTOR_FRONT",1],["MOTOR_RIGHT",1],["MOTOR_REAR",1],
    ["DOMICILE_LETTER",0],["MARRIAGE_CERTIFICATE",0],["DIVORCE_CERTIFICATE",0],["VEHICLE_REGISTRATION_2",0],
    ["VEHICLE_OWNERSHIP_2",0],["VEHICLE_OWNERSHIP_3",0],["VEHICLE_OWNERSHIP_4",0],
    ["SUPPORTING_PHOTO_1",0],["SUPPORTING_PHOTO_2",0],["SUPPORTING_PHOTO_3",0],["SUPPORTING_PHOTO_4",0],
    ["RECEIVABLE_CARD_PHOTO",0],["COLLATERAL_PHOTO",0],
  ].map(([slot, required]) => ({
    ownerType: "APPLICATION" as const,
    category: (String(slot).startsWith("MOTOR_") ? "VEHICLE_PHOTO" :
      String(slot).includes("VEHICLE_") ? "VEHICLE_DOCUMENT" :
      String(slot).includes("PHOTO") ? "APPLICATION_PHOTO" : "IDENTITY_DOCUMENT"),
    slotCode: String(slot), minFiles: Number(required), maxFiles: 1,
  })),
  ...[1,2].map((n) => ({ ownerType: "DECISION" as const, category: "APPLICATION_DECISION_PHOTO", slotCode: "DECISION_DOCUMENT_"+n, minFiles: 0, maxFiles: 1 })),
  ...[1,2].map((n) => ({ ownerType: "PAYMENT" as const, category: "PAYMENT_DOCUMENT", slotCode: "PAYMENT_DOCUMENT_"+n, minFiles: 0, maxFiles: 1 })),
  { ownerType: "PARTNER" as const, category: "PARTNER_ID_PHOTO", slotCode: "PARTNER_ID_PHOTO", minFiles: 0, maxFiles: 1 },
];

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must point to the intended environment database.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const db = drizzle({ client: pool });
  for (const slot of slots) {
    await db.insert(documentRequirements).values(slot).onConflictDoUpdate({
      target: [documentRequirements.ownerType, documentRequirements.slotCode],
      set: { category: slot.category, minFiles: slot.minFiles, maxFiles: slot.maxFiles },
    });
  }
  const rows = await db.select({ ownerType: documentRequirements.ownerType }).from(documentRequirements);
  if (rows.length !== 34) throw new Error("Expected exactly 34 document requirement slots; found " + rows.length);
  console.log("Verified " + rows.length + " document requirement slots.");
} finally {
  await pool.end();
}

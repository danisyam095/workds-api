import { Hono } from "hono";
import { count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  applications,
  applicationDecisions,
  contracts,
  guarantors,
  members,
  partners,
  prospects,
  vehicles,
} from "../db/schema";
import type { Bindings } from "../env";
import { withOperator } from "../http/with-operator";
import { createUuidV7 } from "../db/id";

const router = new Hono<{ Bindings: Bindings }>();
const maxBigint = 9_223_372_036_854_775_807n;
const positiveMoney = z.union([
  z.string().regex(/^[1-9]\d{0,18}$/).transform((value) => BigInt(value)),
  z.number().int().positive().safe().transform((value) => BigInt(value)),
]).refine((value) => value <= maxBigint, "Nominal melebihi batas bigint PostgreSQL.");
const nonnegativeMoney = z.union([
  z.string().regex(/^(0|[1-9]\d{0,18})$/).transform((value) => BigInt(value)),
  z.number().int().nonnegative().safe().transform((value) => BigInt(value)),
]).refine((value) => value <= maxBigint, "Nominal melebihi batas bigint PostgreSQL.");
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(value + "T00:00:00.000Z"));
const text = (max = 500) => z.string().trim().min(1).max(max);
const phone = z.string().trim().min(1).max(32).transform((value) => {
  const compact = value.replace(/[\s().-]/g, "");
  if (compact.startsWith("+62")) return compact;
  if (compact.startsWith("62")) return "+" + compact;
  if (compact.startsWith("0")) return "+62" + compact.slice(1);
  if (compact.startsWith("8")) return "+62" + compact;
  return compact;
}).pipe(z.string().regex(/^\+62[1-9][0-9]{0,12}$/));

const addressSchema = z.object({
  province: text(100),
  city: text(100),
  district: text(100),
  village: text(100),
  neighborhoodUnit: text(10),
  communityUnit: text(10),
  postalCode: z.string().trim().regex(/^\d{5}$/),
  details: text(500),
}).strict();

const memberSchema = z.object({
  nationalId: z.string().regex(/^\d{16}$/),
  name: text(200),
  placeOfBirth: text(200),
  dateOfBirth: dateOnly,
  gender: z.enum(["MALE", "FEMALE"]),
  address: addressSchema,
  religion: z.enum(["ISLAM", "PROTESTANT", "CATHOLIC", "HINDU", "BUDDHIST", "CONFUCIAN", "OTHER"]),
  maritalStatus: z.enum(["SINGLE", "MARRIED", "DIVORCED", "WIDOW", "WIDOWER"]),
  occupation: text(200),
  phoneNumber: phone,
}).strict();

const guarantorSchema = z.object({
  nationalId: z.string().regex(/^\d{16}$/),
  name: text(200),
  placeOfBirth: text(200),
  dateOfBirth: dateOnly,
  address: addressSchema,
  occupation: text(200),
  phoneNumber: phone.nullable().optional(),
}).strict();

const vehicleSchema = z.object({
  make: text(100),
  model: text(100),
  year: z.number().int().min(1000).max(9999),
  taxDueDate: dateOnly,
  licensePlateNumber: text(30).transform((value) => value.replace(/\s/g, "").toLocaleUpperCase("id-ID")),
  engineNumber: text(100),
  chassisNumber: text(100),
  vehicleOwnershipCertificateNumber: text(100),
  vehicleOwnershipCertificateName: text(200),
  vehicleOwnershipCertificateAddress: text(500),
  invoiceNumber: z.string().trim().max(100).nullable().optional(),
  color: z.string().trim().max(100).nullable().optional(),
}).strict();

const employmentSchema = z.object({
  occupation: text(200),
  incomeType: z.enum(["FIXED", "VARIABLE"]),
  workplaceName: text(200),
  workplaceAddress: z.string().trim().max(500).nullable().optional(),
  monthlyIncomeAmount: nonnegativeMoney,
  employmentDuration: z.string().trim().max(100).nullable().optional(),
}).strict();

const submitSchema = z.object({
  prospectId: z.string().uuid(),
  applicationType: z.enum(["NEW", "REPEAT_ORDER"]),
  applicationSource: z.enum(["NEW", "PARTNER", "REFERRAL", "REPEAT_ORDER", "TMC", "BLAST"]),
  applicationDate: dateOnly,
  previousContractNumber: z.string().trim().max(100).nullable().optional(),
  partnerId: z.string().uuid().nullable().optional(),
  referredMemberId: z.string().uuid().nullable().optional(),
  member: memberSchema,
  guarantor: guarantorSchema,
  vehicle: vehicleSchema,
  residenceAddress: addressSchema,
  housingStatus: z.enum(["OWNED", "PARENTS", "FAMILY", "RENTED", "EMPLOYER_PROVIDED"]),
  residenceDuration: z.string().trim().max(100).nullable().optional(),
  guarantorRelationship: z.enum(["PARENT", "SPOUSE", "CHILD", "SIBLING", "OTHER_RELATIVE", "OTHER"]),
  marketPrice: positiveMoney,
  requestedLoanAmount: positiveMoney,
  requestedTenorMonths: z.number().int().positive().safe(),
  requestedMonthlyInstallmentAmount: positiveMoney,
  loanPurpose: text(500),
  surveyNotes: text(5000),
  currentEmployment: employmentSchema,
}).strict().superRefine((value, context) => {
  const isNew = value.applicationType === "NEW";
  const sourceValid = isNew
    ? ["NEW", "PARTNER", "REFERRAL"].includes(value.applicationSource)
    : ["REPEAT_ORDER", "TMC", "BLAST"].includes(value.applicationSource);
  if (!sourceValid) context.addIssue({ code: "custom", path: ["applicationSource"], message: "Jenis dan sumber Pengajuan tidak sesuai." });
  if (value.applicationType === "REPEAT_ORDER" && !value.previousContractNumber) {
    context.addIssue({ code: "custom", path: ["previousContractNumber"], message: "Nomor Kontrak sebelumnya wajib untuk repeat order." });
  }
  if (value.applicationSource === "PARTNER" && !value.partnerId) {
    context.addIssue({ code: "custom", path: ["partnerId"], message: "Mitra wajib dipilih." });
  }
  if (value.applicationSource !== "PARTNER" && value.partnerId) {
    context.addIssue({ code: "custom", path: ["partnerId"], message: "Mitra hanya berlaku untuk sumber PARTNER." });
  }
  if (value.applicationSource === "REFERRAL" && !value.referredMemberId) {
    context.addIssue({ code: "custom", path: ["referredMemberId"], message: "Anggota pemberi referral wajib dipilih." });
  }
  if (value.applicationSource !== "REFERRAL" && value.referredMemberId) {
    context.addIssue({ code: "custom", path: ["referredMemberId"], message: "Referral hanya berlaku untuk sumber REFERRAL." });
  }
  if (value.vehicle.taxDueDate.getUTCMonth() === 1 && value.vehicle.taxDueDate.getUTCDate() === 29) {
    context.addIssue({ code: "custom", path: ["vehicle", "taxDueDate"], message: "Tanggal pajak 29 Februari tidak dapat digunakan." });
  }
});

function jakartaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

function calculateAdjustedMarketValue(marketPrice: bigint, taxDueDate: Date, applicationDate: Date) {
  if (applicationDate.getTime() <= taxDueDate.getTime()) return marketPrice;
  let anniversaries = applicationDate.getUTCFullYear() - taxDueDate.getUTCFullYear();
  const anniversary = new Date(Date.UTC(
    taxDueDate.getUTCFullYear() + anniversaries,
    taxDueDate.getUTCMonth(),
    taxDueDate.getUTCDate(),
  ));
  if (applicationDate.getTime() < anniversary.getTime()) anniversaries -= 1;
  const percentage = Math.min(20, (anniversaries + 1) * 4);
  return (marketPrice * BigInt(100 - percentage) + 50n) / 100n;
}

function uniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "23505";
}

function conflict(context: Parameters<typeof withOperator>[0], code: string, message: string) {
  return context.json({ success: false, error: { code, message } }, 409);
}

router.post("/applications", async (context) =>
  withOperator(context, async (database) => {
    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Body harus berupa JSON yang valid." } }, 422);
    }
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return context.json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Data Pengajuan tidak valid.", details: parsed.error.issues },
      }, 422);
    }
    const value = parsed.data;
    if (value.applicationDate.toISOString().slice(0, 10) > jakartaToday()) {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Tanggal Pengajuan tidak boleh di masa depan." } }, 422);
    }

    try {
      const created = await database.transaction(async (transaction) => {
        const [prospect] = await transaction.select({
          id: prospects.id, status: prospects.status,
        }).from(prospects).where(eq(prospects.id, value.prospectId)).for("update").limit(1);
        if (!prospect || prospect.status !== "READY_FOR_APPLICATION") {
          return { kind: "prospect_not_ready" as const };
        }

        const [existingApplication] = await transaction.select({ id: applications.id })
          .from(applications).where(eq(applications.prospectId, value.prospectId)).limit(1);
        if (existingApplication) return { kind: "already_submitted" as const };

        if (value.partnerId) {
          const [partner] = await transaction.select({ id: partners.id }).from(partners)
            .where(eq(partners.id, value.partnerId)).limit(1);
          if (!partner) return { kind: "invalid_partner" as const };
        }
        if (value.referredMemberId) {
          const [referrer] = await transaction.select({ id: members.id }).from(members)
            .where(eq(members.id, value.referredMemberId)).limit(1);
          if (!referrer) return { kind: "invalid_referral" as const };
        }

        const memberData = {
          nationalId: value.member.nationalId,
          name: value.member.name,
          placeOfBirth: value.member.placeOfBirth,
          dateOfBirth: value.member.dateOfBirth,
          gender: value.member.gender,
          addressProvince: value.member.address.province,
          addressCity: value.member.address.city,
          addressDistrict: value.member.address.district,
          addressVillage: value.member.address.village,
          addressNeighborhoodUnit: value.member.address.neighborhoodUnit,
          addressCommunityUnit: value.member.address.communityUnit,
          addressPostalCode: value.member.address.postalCode,
          addressDetails: value.member.address.details,
          religion: value.member.religion,
          maritalStatus: value.member.maritalStatus,
          occupation: value.member.occupation,
          phoneNumber: value.member.phoneNumber,
        };
        const [existingMember] = await transaction.select({ id: members.id })
          .from(members).where(eq(members.nationalId, value.member.nationalId)).for("update").limit(1);
        if (!existingMember && value.applicationType === "REPEAT_ORDER") {
          return { kind: "repeat_member_required" as const };
        }
        let memberId: string;
        if (existingMember) {
          const [updated] = await transaction.update(members).set(memberData)
            .where(eq(members.id, existingMember.id)).returning({ id: members.id });
          memberId = updated.id;
        } else {
          const [inserted] = await transaction.insert(members).values(memberData).returning({ id: members.id });
          memberId = inserted.id;
        }

        const guarantorData = {
          nationalId: value.guarantor.nationalId,
          name: value.guarantor.name,
          placeOfBirth: value.guarantor.placeOfBirth,
          dateOfBirth: value.guarantor.dateOfBirth,
          addressProvince: value.guarantor.address.province,
          addressCity: value.guarantor.address.city,
          addressDistrict: value.guarantor.address.district,
          addressVillage: value.guarantor.address.village,
          addressNeighborhoodUnit: value.guarantor.address.neighborhoodUnit,
          addressCommunityUnit: value.guarantor.address.communityUnit,
          addressPostalCode: value.guarantor.address.postalCode,
          addressDetails: value.guarantor.address.details,
          occupation: value.guarantor.occupation,
          phoneNumber: value.guarantor.phoneNumber ?? null,
        };
        const [existingGuarantor] = await transaction.select({ id: guarantors.id })
          .from(guarantors).where(eq(guarantors.nationalId, value.guarantor.nationalId)).for("update").limit(1);
        let guarantorId: string;
        if (existingGuarantor) {
          const [updated] = await transaction.update(guarantors).set(guarantorData)
            .where(eq(guarantors.id, existingGuarantor.id)).returning({ id: guarantors.id });
          guarantorId = updated.id;
        } else {
          const [inserted] = await transaction.insert(guarantors).values(guarantorData).returning({ id: guarantors.id });
          guarantorId = inserted.id;
        }

        const licensePlate = value.vehicle.licensePlateNumber;
        const vehicleData = {
          make: value.vehicle.make,
          model: value.vehicle.model,
          year: value.vehicle.year,
          taxDueDate: value.vehicle.taxDueDate,
          licensePlateNumber: licensePlate,
          engineNumber: value.vehicle.engineNumber,
          chassisNumber: value.vehicle.chassisNumber,
          vehicleOwnershipCertificateNumber: value.vehicle.vehicleOwnershipCertificateNumber,
          vehicleOwnershipCertificateName: value.vehicle.vehicleOwnershipCertificateName,
          vehicleOwnershipCertificateAddress: value.vehicle.vehicleOwnershipCertificateAddress,
          invoiceNumber: value.vehicle.invoiceNumber || null,
          color: value.vehicle.color || null,
        };
        const [existingVehicle] = await transaction.select({ id: vehicles.id })
          .from(vehicles).where(eq(vehicles.licensePlateNumber, licensePlate)).for("update").limit(1);
        let vehicleId: string;
        if (existingVehicle) {
          const [existingContract] = await transaction.select({ id: contracts.id })
            .from(contracts)
            .innerJoin(applications, eq(applications.id, contracts.applicationId))
            .where(eq(applications.vehicleId, existingVehicle.id)).limit(1);
          if (existingContract) return { kind: "vehicle_contracted" as const };
          const [updated] = await transaction.update(vehicles).set(vehicleData)
            .where(eq(vehicles.id, existingVehicle.id)).returning({ id: vehicles.id });
          vehicleId = updated.id;
        } else {
          const [inserted] = await transaction.insert(vehicles).values(vehicleData)
            .returning({ id: vehicles.id });
          vehicleId = inserted.id;
        }

        const memberAddress = value.member.address;
        const guarantorAddress = value.guarantor.address;
        const residence = value.residenceAddress;
        const currentEmployment = value.currentEmployment;
        const applicationId = createUuidV7();
        const adjustedMarketValue = calculateAdjustedMarketValue(
          value.marketPrice, value.vehicle.taxDueDate, value.applicationDate,
        );
        const [application] = await transaction.insert(applications).values({
          id: applicationId,
          prospectId: value.prospectId,
          memberId,
          guarantorId,
          vehicleId,
          partnerId: value.partnerId ?? null,
          referredMemberId: value.referredMemberId ?? null,
          applicationType: value.applicationType,
          applicationSource: value.applicationSource,
          applicationDate: value.applicationDate,
          previousContractNumber: value.previousContractNumber || null,
          residenceProvince: residence.province,
          residenceCity: residence.city,
          residenceDistrict: residence.district,
          residenceVillage: residence.village,
          residenceNeighborhoodUnit: residence.neighborhoodUnit,
          residenceCommunityUnit: residence.communityUnit,
          residencePostalCode: residence.postalCode,
          residenceAddressDetails: residence.details,
          housingStatus: value.housingStatus,
          residenceDuration: value.residenceDuration || null,
          guarantorRelationship: value.guarantorRelationship,
          marketPrice: value.marketPrice,
          adjustedMarketValue,
          requestedLoanAmount: value.requestedLoanAmount,
          requestedTenorMonths: value.requestedTenorMonths,
          requestedMonthlyInstallmentAmount: value.requestedMonthlyInstallmentAmount,
          loanPurpose: value.loanPurpose,
          surveyNotes: value.surveyNotes,
          currentOccupation: currentEmployment.occupation,
          incomeType: currentEmployment.incomeType,
          workplaceName: currentEmployment.workplaceName,
          workplaceAddress: currentEmployment.workplaceAddress || null,
          monthlyIncomeAmount: currentEmployment.monthlyIncomeAmount,
          employmentDuration: currentEmployment.employmentDuration || null,
          memberSnapshotNationalId: memberData.nationalId,
          memberSnapshotName: memberData.name,
          memberSnapshotPlaceOfBirth: memberData.placeOfBirth,
          memberSnapshotDateOfBirth: memberData.dateOfBirth,
          memberSnapshotGender: memberData.gender,
          memberSnapshotAddressProvince: memberAddress.province,
          memberSnapshotAddressCity: memberAddress.city,
          memberSnapshotAddressDistrict: memberAddress.district,
          memberSnapshotAddressVillage: memberAddress.village,
          memberSnapshotAddressNeighborhoodUnit: memberAddress.neighborhoodUnit,
          memberSnapshotAddressCommunityUnit: memberAddress.communityUnit,
          memberSnapshotAddressPostalCode: memberAddress.postalCode,
          memberSnapshotAddressDetails: memberAddress.details,
          memberSnapshotReligion: memberData.religion,
          memberSnapshotMaritalStatus: memberData.maritalStatus,
          memberSnapshotPhoneNumber: memberData.phoneNumber,
          memberSnapshotIdCardOccupation: memberData.occupation,
          guarantorSnapshotNationalId: guarantorData.nationalId,
          guarantorSnapshotName: guarantorData.name,
          guarantorSnapshotPlaceOfBirth: guarantorData.placeOfBirth,
          guarantorSnapshotDateOfBirth: guarantorData.dateOfBirth,
          guarantorSnapshotAddressProvince: guarantorAddress.province,
          guarantorSnapshotAddressCity: guarantorAddress.city,
          guarantorSnapshotAddressDistrict: guarantorAddress.district,
          guarantorSnapshotAddressVillage: guarantorAddress.village,
          guarantorSnapshotAddressNeighborhoodUnit: guarantorAddress.neighborhoodUnit,
          guarantorSnapshotAddressCommunityUnit: guarantorAddress.communityUnit,
          guarantorSnapshotAddressPostalCode: guarantorAddress.postalCode,
          guarantorSnapshotAddressDetails: guarantorAddress.details,
          guarantorSnapshotPhoneNumber: guarantorData.phoneNumber,
          guarantorSnapshotOccupation: guarantorData.occupation,
          vehicleSnapshotMake: vehicleData.make,
          vehicleSnapshotModel: vehicleData.model,
          vehicleSnapshotYear: vehicleData.year,
          vehicleSnapshotTaxDueDate: vehicleData.taxDueDate,
          vehicleSnapshotLicensePlate: vehicleData.licensePlateNumber,
          vehicleSnapshotEngineNumber: vehicleData.engineNumber,
          vehicleSnapshotChassisNumber: vehicleData.chassisNumber,
          vehicleSnapshotOwnershipCertificateNumber: vehicleData.vehicleOwnershipCertificateNumber,
          vehicleSnapshotOwnershipCertificateName: vehicleData.vehicleOwnershipCertificateName,
          vehicleSnapshotOwnershipCertificateAddress: vehicleData.vehicleOwnershipCertificateAddress,
          vehicleSnapshotInvoiceNumber: vehicleData.invoiceNumber,
          vehicleSnapshotColor: vehicleData.color,
          submittedAt: new Date(),
        }).returning({ id: applications.id, prospectId: applications.prospectId, applicationDate: applications.applicationDate });
        await transaction.update(prospects).set({
          status: "AWAITING_DECISION",
          updatedAt: new Date(),
        }).where(eq(prospects.id, value.prospectId));
        return { kind: "created" as const, application };
      });

      if (created.kind === "prospect_not_ready") {
        return conflict(context, "PROSPECT_NOT_READY", "Proyeksi tidak lagi siap diajukan.");
      }
      if (created.kind === "already_submitted") {
        return conflict(context, "APPLICATION_ALREADY_EXISTS", "Proyeksi sudah memiliki Pengajuan.");
      }
      if (created.kind === "invalid_partner") {
        return context.json({ success: false, error: { code: "INVALID_PARTNER", message: "Mitra tidak ditemukan." } }, 422);
      }
      if (created.kind === "invalid_referral") {
        return context.json({ success: false, error: { code: "INVALID_REFERRAL", message: "Anggota pemberi referral tidak ditemukan." } }, 422);
      }
      if (created.kind === "repeat_member_required") {
        return context.json({ success: false, error: { code: "REPEAT_MEMBER_REQUIRED", message: "Repeat order wajib menggunakan Anggota yang sudah terdaftar berdasarkan NIK." } }, 422);
      }
      if (created.kind === "vehicle_contracted") {
        return conflict(context, "VEHICLE_ALREADY_CONTRACTED", "Kendaraan sudah terikat pada Kontrak dan tidak dapat digunakan untuk Pengajuan baru.");
      }
      return context.json({
        success: true,
        data: {
          id: created.application.id,
          prospectId: created.application.prospectId,
          applicationDate: created.application.applicationDate.toISOString().slice(0, 10),
          status: "AWAITING_DECISION",
        },
      }, 201);
    } catch (error) {
      if (uniqueViolation(error)) {
        return conflict(context, "APPLICATION_DATA_CONFLICT", "NIK, nomor telepon, atau identitas Kendaraan sudah digunakan oleh data lain.");
      }
      throw error;
    }
  }),
);


function serializeRow(row: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key,
    typeof value === "bigint" ? value.toString() : value,
  ]));
}

router.get("/applications", async (context) =>
  withOperator(context, async (database) => {
    const parsed = z.object({
      q: z.string().trim().max(100).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().refine((value) => [20, 50, 100].includes(value)).default(20),
    }).safeParse(context.req.query());
    if (!parsed.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Parameter daftar Pengajuan tidak valid.", details: parsed.error.issues } }, 422);
    const { page, pageSize } = parsed.data;
    const rows = await database.select({
      id: applications.id,
      prospectId: applications.prospectId,
      applicationDate: applications.applicationDate,
      applicationType: applications.applicationType,
      applicationSource: applications.applicationSource,
      memberName: applications.memberSnapshotName,
      memberNationalId: applications.memberSnapshotNationalId,
      vehiclePlate: applications.vehicleSnapshotLicensePlate,
      requestedLoanAmount: applications.requestedLoanAmount,
      requestedTenorMonths: applications.requestedTenorMonths,
      requestedMonthlyInstallmentAmount: applications.requestedMonthlyInstallmentAmount,
      submittedAt: applications.submittedAt,
      decisionOutcome: applicationDecisions.outcome,
      contractId: contracts.id,
      contractNumber: applicationDecisions.contractNumber,
      contractStatus: contracts.status,
    }).from(applications)
      .leftJoin(applicationDecisions, eq(applicationDecisions.applicationId, applications.id))
      .leftJoin(contracts, eq(contracts.applicationId, applications.id))
      .orderBy(desc(applications.applicationDate), desc(applications.createdAt), desc(applications.id))
      .limit(pageSize).offset((page - 1) * pageSize);
    const [totalRow] = await database.select({ total: count() }).from(applications);
    return context.json({
      success: true,
      data: rows.map((row) => serializeRow(row)),
      pagination: { page, pageSize, total: totalRow?.total ?? 0, totalPages: Math.ceil((totalRow?.total ?? 0) / pageSize) },
    });
  }),
);

router.get("/applications/:id", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID Pengajuan tidak valid." } }, 422);
    const [application] = await database.select().from(applications).where(eq(applications.id, id.data)).limit(1);
    if (!application) return context.json({ success: false, error: { code: "NOT_FOUND", message: "Pengajuan tidak ditemukan." } }, 404);
    const [decision] = await database.select().from(applicationDecisions).where(eq(applicationDecisions.applicationId, id.data)).limit(1);
    const [contract] = await database.select().from(contracts).where(eq(contracts.applicationId, id.data)).limit(1);
    return context.json({
      success: true,
      data: {
        application: serializeRow(application),
        decision: decision ? serializeRow(decision) : null,
        contract: contract ? serializeRow(contract) : null,
      },
    });
  }),
);

export default router;

import { AwsClient } from "aws4fetch";
import { Hono } from "hono";
import { and, eq, lt, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { applications, applicationDecisions, documentAttachments, documentAuditEvents, documentRequirements, documents, followUps, partners, payments, prospects } from "../../db/schema";
import { createDb } from "../../db";
import { createUuidV7 } from "../../db/id";
import { withOperator, type RequestDatabase } from "../../http/with-operator";
import type { Bindings } from "../../env";

const router = new Hono<{ Bindings: Bindings }>();
const ownerTypes = ["PROJECTION", "FOLLOW_UP", "APPLICATION", "DECISION", "PAYMENT", "PARTNER"] as const;
type OwnerType = typeof ownerTypes[number];
const fail = (c: Parameters<typeof withOperator>[0], status: 400 | 401 | 404 | 409 | 422 | 503, code: string, message: string, details?: unknown) =>
  c.json({ success: false, error: { code, message, ...(details === undefined ? {} : { details }) } }, status);
const keyFor = (id: string) => "documents/" + id + ".webp";
const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");
function signer(env: Bindings) {
  if (!env.R2_ACCOUNT_ID || !env.R2_BUCKET_NAME || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) throw new Error("R2 credentials missing");
  return new AwsClient({ service: "s3", region: "auto", accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY });
}
async function signedUrl(env: Bindings, key: string, method: "PUT" | "GET", seconds: number) {
  const url = new URL("https://" + env.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com/" + env.R2_BUCKET_NAME + "/" + encodeKey(key) + "?X-Amz-Expires=" + seconds);
  const request = new Request(url, { method, headers: method === "PUT" ? { "Content-Type": "image/webp" } : undefined });
  const signed = await signer(env).sign(request, { aws: { signQuery: true, ...(method === "PUT" ? { allHeaders: true } : {}) } });
  return signed.url.toString();
}
function ownerField(type: OwnerType, id: string) {
  return {
    prospectId: type === "PROJECTION" ? id : null,
    followUpId: type === "FOLLOW_UP" ? id : null,
    applicationId: type === "APPLICATION" ? id : null,
    applicationDecisionId: type === "DECISION" ? id : null,
    paymentId: type === "PAYMENT" ? id : null,
    partnerId: type === "PARTNER" ? id : null,
  };
}
function ownerFilter(type: OwnerType, id: string) {
  switch (type) {
    case "PROJECTION": return eq(documentAttachments.prospectId, id);
    case "FOLLOW_UP": return eq(documentAttachments.followUpId, id);
    case "APPLICATION": return eq(documentAttachments.applicationId, id);
    case "DECISION": return eq(documentAttachments.applicationDecisionId, id);
    case "PAYMENT": return eq(documentAttachments.paymentId, id);
    case "PARTNER": return eq(documentAttachments.partnerId, id);
  }
}
async function ownerExists(db: RequestDatabase, type: OwnerType, id: string) {
  switch (type) {
    case "PROJECTION": return (await db.select({ id: prospects.id }).from(prospects).where(eq(prospects.id, id)).limit(1)).length > 0;
    case "FOLLOW_UP": return (await db.select({ id: followUps.id }).from(followUps).where(eq(followUps.id, id)).limit(1)).length > 0;
    case "APPLICATION": return (await db.select({ id: applications.id }).from(applications).where(eq(applications.id, id)).limit(1)).length > 0;
    case "DECISION": return (await db.select({ id: applicationDecisions.id }).from(applicationDecisions).where(eq(applicationDecisions.id, id)).limit(1)).length > 0;
    case "PAYMENT": return (await db.select({ id: payments.id }).from(payments).where(eq(payments.id, id)).limit(1)).length > 0;
    case "PARTNER": return (await db.select({ id: partners.id }).from(partners).where(eq(partners.id, id)).limit(1)).length > 0;
  }
}
function dimensions(bytes: Uint8Array) {
  if (bytes.length < 30 || String.fromCharCode(...bytes.subarray(0, 4)) !== "RIFF" ||
      String.fromCharCode(...bytes.subarray(8, 12)) !== "WEBP" ||
      new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) + 8 !== bytes.length) return null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const kind = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const size = new DataView(bytes.buffer, bytes.byteOffset + offset + 4, 4).getUint32(0, true);
    const p = offset + 8;
    if (size > bytes.length - p) return null;
    if (kind === "EXIF") return null;
    if (kind === "VP8X" && size >= 10) return { width: 1 + bytes[p+4] + (bytes[p+5]<<8) + (bytes[p+6]<<16), height: 1 + bytes[p+7] + (bytes[p+8]<<8) + (bytes[p+9]<<16) };
    if (kind === "VP8L" && size >= 5 && bytes[p] === 0x2f) {
      const v = bytes[p+1] | (bytes[p+2]<<8) | (bytes[p+3]<<16) | (bytes[p+4]<<24);
      return { width: (v & 0x3fff) + 1, height: ((v >>> 14) & 0x3fff) + 1 };
    }
    if (kind === "VP8 " && size >= 10 && bytes[p+3] === 0x9d && bytes[p+4] === 1 && bytes[p+5] === 0x2a) {
      return { width: (bytes[p+6] | (bytes[p+7]<<8)) & 0x3fff, height: (bytes[p+8] | (bytes[p+9]<<8)) & 0x3fff };
    }
    offset = p + size + (size % 2);
  }
  return null;
}
async function audit(db: RequestDatabase, documentId: string, eventType: string, slotCode: string, actorUserId: string) {
  await db.insert(documentAuditEvents).values({ id: createUuidV7(), documentId, eventType, slotCode, actorUserId });
}

router.post("/documents/uploads", (c) => withOperator(c, async (db, session) => {
  let body: unknown; try { body = await c.req.json(); } catch { return fail(c, 422, "VALIDATION_ERROR", "Body harus JSON."); }
  const parsed = z.object({ ownerType: z.enum(ownerTypes), ownerId: z.string().uuid(), slotCode: z.string().trim().min(1).max(100) }).strict().safeParse(body);
  if (!parsed.success) return fail(c, 422, "VALIDATION_ERROR", "Data upload tidak valid.", parsed.error.issues);
  const { ownerType, ownerId, slotCode } = parsed.data;
  if (!(await ownerExists(db, ownerType, ownerId))) return fail(c, 404, "OWNER_NOT_FOUND", "Pemilik dokumen tidak ditemukan.");
  if (ownerType === "PROJECTION") {
    const [projection] = await db.select({ status: prospects.status }).from(prospects).where(eq(prospects.id, ownerId)).limit(1);
    if (!projection || !["ACTIVE", "READY_FOR_APPLICATION"].includes(projection.status)) {
      return fail(c, 409, "PROJECTION_NOT_EDITABLE", "Dokumen Proyeksi hanya dapat diubah saat Proyeksi aktif atau siap diajukan.");
    }
  }
  const [requirement] = await db.select().from(documentRequirements).where(and(eq(documentRequirements.ownerType, ownerType), eq(documentRequirements.slotCode, slotCode))).limit(1);
  if (!requirement) return fail(c, 422, "DOCUMENT_SLOT_NOT_FOUND", "Slot dokumen tidak tersedia.");
  const [pending] = await db.select({ id: documents.id }).from(documents)
    .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
    .where(and(ownerFilter(ownerType, ownerId), eq(documentAttachments.requirementId, requirement.id), eq(documents.status, "PENDING_UPLOAD")))
    .limit(1);
  if (pending) return fail(c, 409, "UPLOAD_ALREADY_PENDING", "Masih ada unggahan yang menunggu verifikasi pada slot ini.");
  const id = createUuidV7(); const key = keyFor(id);
  await db.transaction(async (tx) => {
    await tx.insert(documents).values({ id, objectKey: key, status: "PENDING_UPLOAD" });
    await tx.insert(documentAttachments).values({ id: createUuidV7(), documentId: id, ...ownerField(ownerType, ownerId), requirementId: requirement.id, isActive: false });
    await audit(tx as unknown as RequestDatabase, id, "UPLOAD_STARTED", slotCode, session.user.id);
  });
  try {
    return c.json({ success: true, data: { documentId: id, uploadUrl: await signedUrl(c.env, key, "PUT", 900), method: "PUT", headers: { "Content-Type": "image/webp" }, expiresInSeconds: 900 } }, 201);
  } catch {
    return fail(c, 503, "DOCUMENT_STORAGE_NOT_CONFIGURED", "Kredensial presigned R2 belum dikonfigurasi.");
  }
}));

router.post("/documents/:id/complete", (c) => withOperator(c, async (db, session) => {
  const id = z.string().uuid().safeParse(c.req.param("id"));
  if (!id.success) return fail(c, 422, "VALIDATION_ERROR", "ID Dokumen tidak valid.");
  if (!c.env.FILES) return fail(c, 503, "DOCUMENT_STORAGE_NOT_CONFIGURED", "Binding R2 belum tersedia.");
  let body: unknown = {}; try { body = await c.req.json(); } catch {}
  const parsed = z.object({ confirmDuplicate: z.boolean().default(false) }).strict().safeParse(body);
  if (!parsed.success) return fail(c, 422, "VALIDATION_ERROR", "Konfirmasi tidak valid.");
  const [row] = await db.select({
    key: documents.objectKey, status: documents.status, reqId: documentAttachments.requirementId,
    slotCode: documentRequirements.slotCode, ownerType: documentRequirements.ownerType,
    ownerId: documentAttachments.prospectId,
    followUpId: documentAttachments.followUpId, applicationId: documentAttachments.applicationId,
    decisionId: documentAttachments.applicationDecisionId, paymentId: documentAttachments.paymentId, partnerId: documentAttachments.partnerId,
  }).from(documents).innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
    .innerJoin(documentRequirements, eq(documentRequirements.id, documentAttachments.requirementId))
    .where(eq(documents.id, id.data)).limit(1);
  if (!row) return fail(c, 404, "NOT_FOUND", "Dokumen tidak ditemukan.");
  if (row.status === "ACTIVE") return fail(c, 409, "DOCUMENT_ALREADY_ACTIVE", "Dokumen sudah aktif.");
  if (row.status !== "PENDING_UPLOAD") return fail(c, 409, "DOCUMENT_NOT_PENDING", "Dokumen tidak menunggu upload.");
  const object = await c.env.FILES.get(row.key);
  if (!object) {
    await db.update(documents).set({ status: "FAILED" }).where(eq(documents.id, id.data));
    return fail(c, 409, "UPLOAD_OBJECT_MISSING", "Objek upload belum ditemukan di R2.");
  }
  const bytes = new Uint8Array(await object.arrayBuffer());
  const size = bytes.length; const dims = dimensions(bytes);
  if (size < 1 || size > 10_485_760 || !dims || dims.width < 1 || dims.height < 1 || dims.width > 2560 || dims.height > 2560) {
    await c.env.FILES.delete(row.key);
    await db.update(documents).set({ status: "FAILED" }).where(eq(documents.id, id.data));
    await audit(db, id.data, "UPLOAD_FAILED", row.slotCode, session.user.id);
    return fail(c, 422, "INVALID_DOCUMENT_CONTENT", "File harus WebP valid, maksimal 10 MB dan 2560 piksel.");
  }
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (v) => v.toString(16).padStart(2, "0")).join("");
  const type = row.ownerType as OwnerType;
  const ownerId = row.ownerId ?? row.followUpId ?? row.applicationId ?? row.decisionId ?? row.paymentId ?? row.partnerId!;
  const duplicates = await db.select({ id: documents.id }).from(documents)
    .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
    .where(and(eq(documents.sha256, hash), eq(documents.status, "ACTIVE"), eq(documentAttachments.isActive, true), ownerFilter(type, ownerId))).limit(1);
  if (duplicates.length && !parsed.data.confirmDuplicate) return fail(c, 409, "DUPLICATE_DOCUMENT", "Dokumen identik sudah ada. Konfirmasi untuk melanjutkan.", { duplicateDocumentId: duplicates[0].id });
  const [requirement] = await db.select().from(documentRequirements).where(eq(documentRequirements.id, row.reqId)).limit(1);
  if (!requirement) return fail(c, 409, "DOCUMENT_REQUIREMENT_MISSING", "Konfigurasi slot tidak tersedia.");
  const result = await db.transaction(async (tx) => {
    const current = await tx.select({ id: documentAttachments.id, documentId: documents.id }).from(documentAttachments)
      .innerJoin(documents, eq(documents.id, documentAttachments.documentId))
      .where(and(ownerFilter(type, ownerId), eq(documentAttachments.requirementId, row.reqId), eq(documentAttachments.isActive, true), eq(documents.status, "ACTIVE"))).for("update");
    const now = new Date();
    for (const old of current) {
      await tx.update(documentAttachments).set({ isActive: false }).where(eq(documentAttachments.id, old.id));
      await tx.update(documents).set({ status: "DELETED", deletedAt: now, purgeEligibleAt: new Date(now.getTime()+2_592_000_000), replacedByDocumentId: id.data }).where(eq(documents.id, old.documentId));
      await audit(tx as unknown as RequestDatabase, old.documentId, "REPLACED", row.slotCode, session.user.id);
    }
    await tx.update(documents).set({ status: "ACTIVE", mimeType: "image/webp", sizeBytes: size, sha256: hash, width: dims.width, height: dims.height, uploadedAt: now }).where(eq(documents.id, id.data));
    await tx.update(documentAttachments).set({ isActive: true }).where(eq(documentAttachments.documentId, id.data));
    await audit(tx as unknown as RequestDatabase, id.data, "UPLOAD_VERIFIED", row.slotCode, session.user.id);
    return true;
  });
  if (!result) return fail(c, 409, "DOCUMENT_SLOT_FULL", "Kuota slot dokumen sudah penuh.");
  return c.json({ success: true, data: { id: id.data, status: "ACTIVE", mimeType: "image/webp", sizeBytes: size, sha256: hash, width: dims.width, height: dims.height } });
}));

router.get("/documents/:id/download", (c) => withOperator(c, async (db) => {
  const id = z.string().uuid().safeParse(c.req.param("id"));
  if (!id.success) return fail(c, 422, "VALIDATION_ERROR", "ID Dokumen tidak valid.");
  const [row] = await db.select({ key: documents.objectKey }).from(documents)
    .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
    .where(and(eq(documents.id, id.data), eq(documents.status, "ACTIVE"), eq(documentAttachments.isActive, true))).limit(1);
  if (!row) return fail(c, 404, "DOCUMENT_NOT_FOUND", "Dokumen aktif tidak ditemukan.");
  try { return c.json({ success: true, data: { downloadUrl: await signedUrl(c.env, row.key, "GET", 300), expiresInSeconds: 300 } }); }
  catch { return fail(c, 503, "DOCUMENT_STORAGE_NOT_CONFIGURED", "Kredensial presigned R2 belum dikonfigurasi."); }
}));

router.delete("/documents/:id", (c) => withOperator(c, async (db, session) => {
  const id = z.string().uuid().safeParse(c.req.param("id"));
  if (!id.success) return fail(c, 422, "VALIDATION_ERROR", "ID Dokumen tidak valid.");
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select({ status: documents.status, slot: documentRequirements.slotCode }).from(documents)
      .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
      .innerJoin(documentRequirements, eq(documentRequirements.id, documentAttachments.requirementId))
      .where(eq(documents.id, id.data)).for("update").limit(1);
    if (!row) return "missing";
    if (row.status !== "ACTIVE") return "inactive";
    const now = new Date();
    await tx.update(documentAttachments).set({ isActive: false }).where(eq(documentAttachments.documentId, id.data));
    await tx.update(documents).set({ status: "DELETED", deletedAt: now, purgeEligibleAt: new Date(now.getTime()+2_592_000_000) }).where(eq(documents.id, id.data));
    await audit(tx as unknown as RequestDatabase, id.data, "DELETED", row.slot, session.user.id);
    return "deleted";
  });
  if (result === "missing") return fail(c, 404, "NOT_FOUND", "Dokumen tidak ditemukan.");
  if (result === "inactive") return fail(c, 409, "DOCUMENT_NOT_ACTIVE", "Dokumen tidak aktif.");
  return c.json({ success: true, data: { id: id.data, status: "DELETED", retentionDays: 30 } });
}));

router.post("/documents/:id/restore", (c) => withOperator(c, async (db, session) => {
  const id = z.string().uuid().safeParse(c.req.param("id"));
  if (!id.success) return fail(c, 422, "VALIDATION_ERROR", "ID Dokumen tidak valid.");
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select({
      status: documents.status, purgeAt: documents.purgeEligibleAt,
      reqId: documentAttachments.requirementId, slot: documentRequirements.slotCode,
      ownerType: documentRequirements.ownerType, ownerId: documentAttachments.prospectId,
      followUpId: documentAttachments.followUpId, applicationId: documentAttachments.applicationId,
      decisionId: documentAttachments.applicationDecisionId, paymentId: documentAttachments.paymentId,
      partnerId: documentAttachments.partnerId,
    }).from(documents)
      .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
      .innerJoin(documentRequirements, eq(documentRequirements.id, documentAttachments.requirementId))
      .where(eq(documents.id, id.data)).for("update").limit(1);
    if (!row) return "missing" as const;
    if (row.status !== "DELETED" || !row.purgeAt || row.purgeAt <= new Date()) return "not_restorable" as const;
    const type = row.ownerType as OwnerType;
    const ownerId = row.ownerId ?? row.followUpId ?? row.applicationId ?? row.decisionId ?? row.paymentId ?? row.partnerId!;
    const [req] = await tx.select().from(documentRequirements).where(eq(documentRequirements.id, row.reqId)).limit(1);
    const active = await tx.select({ id: documentAttachments.id }).from(documentAttachments)
      .innerJoin(documents, eq(documents.id, documentAttachments.documentId))
      .where(and(ownerFilter(type, ownerId), eq(documentAttachments.requirementId, row.reqId),
        eq(documentAttachments.isActive, true), eq(documents.status, "ACTIVE")));
    if (!req || active.length >= req.maxFiles) return "slot_full" as const;
    await tx.update(documents).set({ status: "ACTIVE", deletedAt: null, purgeEligibleAt: null }).where(eq(documents.id, id.data));
    await tx.update(documentAttachments).set({ isActive: true }).where(eq(documentAttachments.documentId, id.data));
    await audit(tx as unknown as RequestDatabase, id.data, "RESTORED", row.slot, session.user.id);
    return "restored" as const;
  });
  if (result === "missing") return fail(c, 404, "NOT_FOUND", "Dokumen tidak ditemukan.");
  if (result === "not_restorable") return fail(c, 409, "DOCUMENT_NOT_RESTORABLE", "Dokumen melewati masa pemulihan.");
  if (result === "slot_full") return fail(c, 409, "DOCUMENT_SLOT_FULL", "Kuota slot sudah penuh.");
  return c.json({ success: true, data: { id: id.data, status: "ACTIVE" } });
}));

router.post("/documents/cleanup", async (c) => {
  if (!c.env.DOCUMENT_CLEANUP_SECRET || c.req.header("authorization") !== "Bearer " + c.env.DOCUMENT_CLEANUP_SECRET) return fail(c, 401, "UNAUTHORIZED", "Otorisasi cleanup tidak valid.");
  if (!c.env.FILES) return fail(c, 503, "DOCUMENT_STORAGE_NOT_CONFIGURED", "Binding R2 belum tersedia.");
  const { db, pool } = createDb(c.env);
  try {
    const now = new Date();
    const stale = await db.select({ id: documents.id, key: documents.objectKey, slotCode: documentRequirements.slotCode }).from(documents)
      .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
      .innerJoin(documentRequirements, eq(documentRequirements.id, documentAttachments.requirementId))
      .where(and(eq(documents.status, "PENDING_UPLOAD"), lt(documents.createdAt, new Date(now.getTime()-86_400_000)))).limit(25);
    for (const row of stale) {
      await c.env.FILES.delete(row.key);
      if (await c.env.FILES.head(row.key)) throw new Error("DOCUMENT_OBJECT_STILL_EXISTS");
      await db.update(documents).set({ status: "FAILED", purgedAt: now }).where(eq(documents.id, row.id));
      await db.insert(documentAuditEvents).values({ id: createUuidV7(), documentId: row.id, eventType: "UPLOAD_EXPIRED", slotCode: row.slotCode });
      await db.insert(documentAuditEvents).values({ id: createUuidV7(), documentId: row.id, eventType: "OBJECT_PURGED", slotCode: row.slotCode });
    }
    const expired = await db.select({ id: documents.id, key: documents.objectKey, slotCode: documentRequirements.slotCode }).from(documents)
      .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
      .innerJoin(documentRequirements, eq(documentRequirements.id, documentAttachments.requirementId))
      .where(and(eq(documents.status, "DELETED"), lt(documents.purgeEligibleAt, now))).limit(Math.max(0,25-stale.length));
    for (const row of expired) {
      await db.update(documents).set({ status: "PURGE_PENDING" }).where(eq(documents.id, row.id));
      await c.env.FILES.delete(row.key);
      if (await c.env.FILES.head(row.key)) throw new Error("DOCUMENT_OBJECT_STILL_EXISTS");
      await db.update(documents).set({ status: "PURGED", purgedAt: now }).where(eq(documents.id, row.id));
      await db.insert(documentAuditEvents).values({ id: createUuidV7(), documentId: row.id, eventType: "OBJECT_PURGED", slotCode: row.slotCode });
    }
    const failed = await db.select({ id: documents.id, key: documents.objectKey, status: documents.status, slotCode: documentRequirements.slotCode }).from(documents)
      .innerJoin(documentAttachments, eq(documentAttachments.documentId, documents.id))
      .innerJoin(documentRequirements, eq(documentRequirements.id, documentAttachments.requirementId))
      .where(and(or(eq(documents.status,"FAILED"),eq(documents.status,"PURGE_PENDING")),isNull(documents.purgedAt))).limit(Math.max(0,25-stale.length-expired.length));
    for (const row of failed) {
      await c.env.FILES.delete(row.key);
      if (await c.env.FILES.head(row.key)) throw new Error("DOCUMENT_OBJECT_STILL_EXISTS");
      await db.update(documents).set({ ...(row.status === "PURGE_PENDING" ? { status: "PURGED" as const } : {}), purgedAt: now }).where(eq(documents.id,row.id));
    }
    return c.json({ success: true, data: { staleUploads: stale.length, expiredPurges: expired.length, failedReconciled: failed.length } });
  } finally { await pool.end(); }
});


router.get("/documents/requirements", (c) => withOperator(c, async (db) => {
  const parsed = z.object({ ownerType: z.enum(ownerTypes) }).safeParse(c.req.query());
  if (!parsed.success) return fail(c, 422, "VALIDATION_ERROR", "ownerType tidak valid.");
  const rows = await db.select().from(documentRequirements).where(eq(documentRequirements.ownerType, parsed.data.ownerType)).orderBy(documentRequirements.slotCode);
  return c.json({ success: true, data: rows });
}));

router.get("/documents/owners/:ownerType/:ownerId", (c) => withOperator(c, async (db) => {
  const parsed = z.object({ ownerType: z.enum(ownerTypes), ownerId: z.string().uuid() }).safeParse({
    ownerType: c.req.param("ownerType"), ownerId: c.req.param("ownerId"),
  });
  if (!parsed.success) return fail(c, 422, "VALIDATION_ERROR", "Pemilik dokumen tidak valid.");
  if (!(await ownerExists(db, parsed.data.ownerType, parsed.data.ownerId))) return fail(c, 404, "OWNER_NOT_FOUND", "Pemilik dokumen tidak ditemukan.");
  const requirements = await db.select().from(documentRequirements).where(eq(documentRequirements.ownerType, parsed.data.ownerType)).orderBy(documentRequirements.slotCode);
  const attachments = await db.select({
    id: documents.id, status: documents.status, mimeType: documents.mimeType, sizeBytes: documents.sizeBytes,
    sha256: documents.sha256, width: documents.width, height: documents.height,
    requirementId: documentAttachments.requirementId, isActive: documentAttachments.isActive,
    createdAt: documents.createdAt, uploadedAt: documents.uploadedAt,
  }).from(documentAttachments).innerJoin(documents, eq(documents.id, documentAttachments.documentId))
    .where(ownerFilter(parsed.data.ownerType, parsed.data.ownerId)).orderBy(documents.createdAt);
  return c.json({ success: true, data: {
    requirements: requirements.map((requirement) => ({
      id: requirement.id, category: requirement.category, slotCode: requirement.slotCode,
      isRequired: requirement.isRequired, minFiles: requirement.minFiles, maxFiles: requirement.maxFiles,
      activeCount: attachments.filter((item) => item.requirementId === requirement.id && item.isActive && item.status === "ACTIVE").length,
    })),
    attachments,
  } });
}));

export default router;

import { Hono } from "hono";
import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { GenderEnum, MaritalStatusEnum, ReligionEnum, members } from "../db/schema";
import type { Bindings } from "../env";
import { withOperator } from "../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();
const phone = z.string().trim().min(1).max(32).transform(normalizePhone).pipe(z.string().regex(/^\+62[1-9][0-9]{0,12}$/));
const address = {
  addressProvince: z.string().trim().min(1),
  addressCity: z.string().trim().min(1),
  addressDistrict: z.string().trim().min(1),
  addressVillage: z.string().trim().min(1),
  addressNeighborhoodUnit: z.string().trim().min(1),
  addressCommunityUnit: z.string().trim().min(1),
  addressPostalCode: z.string().trim().min(1),
  addressDetails: z.string().trim().min(1),
};
const schema = z.object({
  nationalId: z.string().trim().regex(/^\d{16}$/),
  name: z.string().trim().min(1),
  placeOfBirth: z.string().trim().min(1),
  dateOfBirth: dateOnly,
  gender: z.enum(["MALE", "FEMALE"]),
  ...address,
  religion: z.enum(["ISLAM", "PROTESTANT", "CATHOLIC", "HINDU", "BUDDHIST", "CONFUCIAN", "OTHER"]),
  maritalStatus: z.enum(["SINGLE", "MARRIED", "DIVORCED", "WIDOW", "WIDOWER"]),
  occupation: z.string().trim().min(1),
  phoneNumber: phone,
  isBlacklisted: z.boolean().optional(),
}).strict();
const patchSchema = schema.partial().strict().refine(v => Object.keys(v).length > 0);
function normalizePhone(value: string) {
  const s=value.replace(/[\s().-]/g,"");
  if(s.startsWith("+62")) return s;
  if(s.startsWith("62")) return "+"+s;
  if(s.startsWith("0")) return "+62"+s.slice(1);
  if(s.startsWith("8")) return "+62"+s;
  return s;
}
function dateOnly(value: string, ctx: z.RefinementCtx) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(value+"T00:00:00Z").toISOString?.().slice(0,10)!==value) {
    ctx.addIssue({code:"custom",message:"Tanggal harus menggunakan YYYY-MM-DD yang valid."});
  }
  return value;
}
function serialize(row: typeof members.$inferSelect) {
  return {...row,dateOfBirth:row.dateOfBirth.toISOString().slice(0,10),createdAt:row.createdAt.toISOString(),updatedAt:row.updatedAt.toISOString()};
}
function invalid(c: Parameters<typeof withOperator>[0], issues: unknown) {
  return c.json({success:false,error:{code:"VALIDATION_ERROR",message:"Data yang dikirim tidak valid.",details:issues}},422);
}
function conflict(c: Parameters<typeof withOperator>[0]) {
  return c.json({success:false,error:{code:"DUPLICATE_MEMBER_IDENTITY",message:"NIK atau nomor telepon sudah digunakan Anggota lain."}},409);
}
function unique(e: unknown) { return typeof e==="object" && e!==null && "code" in e && (e as {code?:unknown}).code==="23505"; }

router.get("/members", c=>withOperator(c,async db=>{
  const q=c.req.query("q")?.trim(); const page=Math.max(1,Number(c.req.query("page")||1)); const pageSize=[20,50,100].includes(Number(c.req.query("pageSize"))) ? Number(c.req.query("pageSize")) : 20;
  if(!Number.isInteger(page)||page<1) return invalid(c,[{message:"page tidak valid."}]);
  const where=q?or(ilike(members.name,"%"+q+"%"),ilike(members.nationalId,"%"+q+"%"),ilike(members.phoneNumber,"%"+q+"%")):undefined;
  const [rows,total]=await Promise.all([db.select().from(members).where(where).orderBy(desc(members.createdAt),desc(members.id)).limit(pageSize).offset((page-1)*pageSize),db.select({total:count()}).from(members).where(where)]);
  const n=total[0]?.total??0;
  return c.json({success:true,data:rows.map(serialize),pagination:{page,pageSize,total:n,totalPages:Math.ceil(n/pageSize)}});
}));
router.post("/members",c=>withOperator(c,async db=>{
  let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
  const p=schema.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
  try{const [row]=await db.insert(members).values({...p.data,dateOfBirth:new Date(p.data.dateOfBirth+"T00:00:00Z")}).returning();return c.json({success:true,data:serialize(row)},201)}catch(e){if(unique(e))return conflict(c);throw e}
}));
router.get("/members/:id",c=>withOperator(c,async db=>{
  const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
  const [row]=await db.select().from(members).where(eq(members.id,id.data)).limit(1);
  if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Anggota tidak ditemukan."}},404);
  return c.json({success:true,data:serialize(row)});
}));
router.patch("/members/:id",c=>withOperator(c,async db=>{
  const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
  let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
  const p=patchSchema.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
  const values={...p.data,...(p.data.dateOfBirth?{dateOfBirth:new Date(p.data.dateOfBirth+"T00:00:00Z")}:{ }),updatedAt:new Date()};
  try{const [row]=await db.update(members).set(values).where(eq(members.id,id.data)).returning();if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Anggota tidak ditemukan."}},404);return c.json({success:true,data:serialize(row)})}catch(e){if(unique(e))return conflict(c);throw e}
}));
export default router;

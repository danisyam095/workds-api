import { Hono } from "hono";
import { count, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { vehicles } from "../../db/schema";
import type { Bindings } from "../../env";
import { withOperator } from "../../http/with-operator";

const router=new Hono<{Bindings:Bindings}>();
const dateOnly=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&!v.endsWith("-02-29")}).transform(v=>new Date(v+"T00:00:00Z"));
const plate=z.string().trim().min(1).transform(v=>v.toUpperCase().replace(/\s+/g,""));
const schema=z.object({
 make:z.string().trim().min(1),model:z.string().trim().min(1),year:z.number().int().min(1000).max(9999),taxDueDate:dateOnly,
 licensePlateNumber:plate,engineNumber:z.string().trim().min(1),chassisNumber:z.string().trim().min(1),
 vehicleOwnershipCertificateNumber:z.string().trim().min(1),vehicleOwnershipCertificateName:z.string().trim().min(1),
 vehicleOwnershipCertificateAddress:z.string().trim().min(1),invoiceNumber:z.string().trim().nullable().optional(),color:z.string().trim().nullable().optional(),
}).strict();
const patch=schema.partial().strict().refine(v=>Object.keys(v).length>0);
function serialize(r:typeof vehicles.$inferSelect){return {...r,taxDueDate:r.taxDueDate.toISOString().slice(0,10),createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString()}}
function invalid(c:Parameters<typeof withOperator>[0],issues:unknown){return c.json({success:false,error:{code:"VALIDATION_ERROR",message:"Data yang dikirim tidak valid.",details:issues}},422)}
function unique(e:unknown){return typeof e==="object"&&e!==null&&"code" in e&&(e as {code?:unknown}).code==="23505"}
function conflict(c:Parameters<typeof withOperator>[0]){return c.json({success:false,error:{code:"DUPLICATE_VEHICLE_IDENTIFIER",message:"Nomor polisi, mesin, rangka, atau BPKB sudah digunakan kendaraan lain."}},409)}
router.get("/vehicles",c=>withOperator(c,async db=>{
 const q=c.req.query("q")?.trim();const page=Math.max(1,Number(c.req.query("page")||1));const pageSize=[20,50,100].includes(Number(c.req.query("pageSize")))?Number(c.req.query("pageSize")):20;
 if(!Number.isInteger(page)||page<1)return invalid(c,[{message:"page tidak valid."}]);
 const where=q?or(ilike(vehicles.licensePlateNumber,"%"+q+"%"),ilike(vehicles.make,"%"+q+"%"),ilike(vehicles.model,"%"+q+"%"),ilike(vehicles.vehicleOwnershipCertificateName,"%"+q+"%")):undefined;
 const [rows,total]=await Promise.all([db.select().from(vehicles).where(where).orderBy(desc(vehicles.createdAt),desc(vehicles.id)).limit(pageSize).offset((page-1)*pageSize),db.select({total:count()}).from(vehicles).where(where)]);
 const n=total[0]?.total??0;return c.json({success:true,data:rows.map(serialize),pagination:{page,pageSize,total:n,totalPages:Math.ceil(n/pageSize)}});
}));
router.post("/vehicles",c=>withOperator(c,async db=>{
 let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
 const p=schema.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
 try{const [row]=await db.insert(vehicles).values({...p.data,taxDueDate:p.data.taxDueDate}).returning();return c.json({success:true,data:serialize(row)},201)}catch(e){if(unique(e))return conflict(c);throw e}
}));
router.get("/vehicles/:id",c=>withOperator(c,async db=>{
 const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
 const [row]=await db.select().from(vehicles).where(eq(vehicles.id,id.data)).limit(1);if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Kendaraan tidak ditemukan."}},404);
 return c.json({success:true,data:serialize(row)});
}));
router.patch("/vehicles/:id",c=>withOperator(c,async db=>{
 const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
 let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
 const p=patch.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
 const d=p.data;const values={...d,...(d.taxDueDate?{taxDueDate:d.taxDueDate}:{ }),updatedAt:new Date()};
 try{const [row]=await db.update(vehicles).set(values).where(eq(vehicles.id,id.data)).returning();if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Kendaraan tidak ditemukan."}},404);return c.json({success:true,data:serialize(row)})}catch(e){if(unique(e))return conflict(c);throw e}
}));
export default router;

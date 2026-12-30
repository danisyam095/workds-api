import { Hono } from "hono";
import { count, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { guarantors } from "../../db/schema";
import type { Bindings } from "../../env";
import { withOperator } from "../../http/with-operator";

const router=new Hono<{Bindings:Bindings}>();
function normalizePhone(v:string){const s=v.replace(/[\s().-]/g,"");if(s.startsWith("+62"))return s;if(s.startsWith("62"))return "+"+s;if(s.startsWith("0"))return "+62"+s.slice(1);if(s.startsWith("8"))return "+62"+s;return s}
const phone=z.string().trim().max(32).transform(v=>v===""?"":normalizePhone(v)).pipe(z.union([z.literal(""),z.string().regex(/^\+62[1-9][0-9]{0,12}$/)]));
const dateOnly=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v}).transform(v=>new Date(v+"T00:00:00Z"));
const schema=z.object({
 nationalId:z.string().trim().regex(/^\d{16}$/),name:z.string().trim().min(1),placeOfBirth:z.string().trim().min(1),dateOfBirth:dateOnly,
 addressProvince:z.string().trim().min(1),addressCity:z.string().trim().min(1),addressDistrict:z.string().trim().min(1),addressVillage:z.string().trim().min(1),
 addressNeighborhoodUnit:z.string().trim().min(1),addressCommunityUnit:z.string().trim().min(1),addressPostalCode:z.string().trim().min(1),addressDetails:z.string().trim().min(1),
 occupation:z.string().trim().min(1),phoneNumber:phone.nullable().optional(),
}).strict();
const patch=schema.partial().strict().refine(v=>Object.keys(v).length>0);
function serialize(r:typeof guarantors.$inferSelect){return {...r,dateOfBirth:r.dateOfBirth.toISOString().slice(0,10),createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString()}}
function invalid(c:Parameters<typeof withOperator>[0],issues:unknown){return c.json({success:false,error:{code:"VALIDATION_ERROR",message:"Data yang dikirim tidak valid.",details:issues}},422)}
function unique(e:unknown){return typeof e==="object"&&e!==null&&"code" in e&&(e as {code?:unknown}).code==="23505"}
function conflict(c:Parameters<typeof withOperator>[0]){return c.json({success:false,error:{code:"DUPLICATE_GUARANTOR_NIK",message:"NIK sudah digunakan Penjamin lain."}},409)}
router.get("/guarantors",c=>withOperator(c,async db=>{
 const q=c.req.query("q")?.trim();const page=Math.max(1,Number(c.req.query("page")||1));const pageSize=[20,50,100].includes(Number(c.req.query("pageSize")))?Number(c.req.query("pageSize")):20;
 if(!Number.isInteger(page)||page<1)return invalid(c,[{message:"page tidak valid."}]);
 const where=q?or(ilike(guarantors.name,"%"+q+"%"),ilike(guarantors.nationalId,"%"+q+"%"),ilike(guarantors.phoneNumber,"%"+q+"%")):undefined;
 const [rows,total]=await Promise.all([db.select().from(guarantors).where(where).orderBy(desc(guarantors.createdAt),desc(guarantors.id)).limit(pageSize).offset((page-1)*pageSize),db.select({total:count()}).from(guarantors).where(where)]);
 const n=total[0]?.total??0;return c.json({success:true,data:rows.map(serialize),pagination:{page,pageSize,total:n,totalPages:Math.ceil(n/pageSize)}});
}));
router.post("/guarantors",c=>withOperator(c,async db=>{
 let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
 const p=schema.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
 try{const [row]=await db.insert(guarantors).values({...p.data,dateOfBirth:p.data.dateOfBirth,phoneNumber:p.data.phoneNumber||null}).returning();return c.json({success:true,data:serialize(row)},201)}catch(e){if(unique(e))return conflict(c);throw e}
}));
router.get("/guarantors/:id",c=>withOperator(c,async db=>{
 const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
 const [row]=await db.select().from(guarantors).where(eq(guarantors.id,id.data)).limit(1);if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Penjamin tidak ditemukan."}},404);
 return c.json({success:true,data:serialize(row)});
}));
router.patch("/guarantors/:id",c=>withOperator(c,async db=>{
 const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
 let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
 const p=patch.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
 const values={...p.data,...(p.data.dateOfBirth?{dateOfBirth:p.data.dateOfBirth}:{ }),...(p.data.phoneNumber!==undefined?{phoneNumber:p.data.phoneNumber||null}:{}),updatedAt:new Date()};
 try{const [row]=await db.update(guarantors).set(values).where(eq(guarantors.id,id.data)).returning();if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Penjamin tidak ditemukan."}},404);return c.json({success:true,data:serialize(row)})}catch(e){if(unique(e))return conflict(c);throw e}
}));
export default router;

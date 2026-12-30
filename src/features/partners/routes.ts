import { Hono } from "hono";
import { count, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { partners } from "../../db/schema";
import type { Bindings } from "../../env";
import { withOperator } from "../../http/with-operator";

const router=new Hono<{Bindings:Bindings}>();
function normalizePhone(v:string){const s=v.replace(/[\s().-]/g,"");if(s==="")return "";if(s.startsWith("+62"))return s;if(s.startsWith("62"))return "+"+s;if(s.startsWith("0"))return "+62"+s.slice(1);if(s.startsWith("8"))return "+62"+s;return s}
const phone=z.string().trim().max(32).transform(normalizePhone).pipe(z.union([z.literal(""),z.string().regex(/^\+62[1-9][0-9]{0,12}$/)]));
const schema=z.object({
 name:z.string().trim().min(1),nationalId:z.string().trim().regex(/^\d{16}$/).nullable().optional(),
 addressProvince:z.string().trim().min(1),addressCity:z.string().trim().min(1),addressDistrict:z.string().trim().min(1),addressVillage:z.string().trim().min(1),
 addressNeighborhoodUnit:z.string().trim().min(1),addressCommunityUnit:z.string().trim().min(1),addressPostalCode:z.string().trim().min(1),addressDetails:z.string().trim().min(1),
 phoneNumber:phone.nullable().optional(),whatsAppNumber:phone.nullable().optional(),
 bankName:z.string().trim().nullable().optional(),accountHolderName:z.string().trim().nullable().optional(),bankAccountNumber:z.string().trim().nullable().optional(),notes:z.string().trim().nullable().optional(),
}).strict();
const patch=schema.partial().strict().refine(v=>Object.keys(v).length>0);
function serialize(r:typeof partners.$inferSelect){return {...r,createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString()}}
function invalid(c:Parameters<typeof withOperator>[0],issues:unknown){return c.json({success:false,error:{code:"VALIDATION_ERROR",message:"Data yang dikirim tidak valid.",details:issues}},422)}
router.get("/partners",c=>withOperator(c,async db=>{
 const q=c.req.query("q")?.trim();const page=Math.max(1,Number(c.req.query("page")||1));const pageSize=[20,50,100].includes(Number(c.req.query("pageSize")))?Number(c.req.query("pageSize")):20;
 if(!Number.isInteger(page)||page<1)return invalid(c,[{message:"page tidak valid."}]);
 const where=q?or(ilike(partners.name,"%"+q+"%"),ilike(partners.nationalId,"%"+q+"%"),ilike(partners.phoneNumber,"%"+q+"%")):undefined;
 const [rows,total]=await Promise.all([db.select().from(partners).where(where).orderBy(desc(partners.createdAt),desc(partners.id)).limit(pageSize).offset((page-1)*pageSize),db.select({total:count()}).from(partners).where(where)]);
 const n=total[0]?.total??0;return c.json({success:true,data:rows.map(serialize),pagination:{page,pageSize,total:n,totalPages:Math.ceil(n/pageSize)}});
}));
router.post("/partners",c=>withOperator(c,async db=>{
 let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
 const p=schema.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
 const d=p.data;const [row]=await db.insert(partners).values({...d,nationalId:d.nationalId||null,phoneNumber:d.phoneNumber||null,whatsAppNumber:d.whatsAppNumber||null}).returning();
 return c.json({success:true,data:serialize(row)},201);
}));
router.get("/partners/:id",c=>withOperator(c,async db=>{
 const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
 const [row]=await db.select().from(partners).where(eq(partners.id,id.data)).limit(1);if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Mitra tidak ditemukan."}},404);
 return c.json({success:true,data:serialize(row)});
}));
router.patch("/partners/:id",c=>withOperator(c,async db=>{
 const id=z.string().uuid().safeParse(c.req.param("id"));if(!id.success)return invalid(c,id.error.issues);
 let body:unknown;try{body=await c.req.json()}catch{return invalid(c,[{message:"Body harus JSON valid."}])}
 const p=patch.safeParse(body);if(!p.success)return invalid(c,p.error.issues);
 const d=p.data;const values={...d,...(d.nationalId!==undefined?{nationalId:d.nationalId||null}:{}),...(d.phoneNumber!==undefined?{phoneNumber:d.phoneNumber||null}:{}),...(d.whatsAppNumber!==undefined?{whatsAppNumber:d.whatsAppNumber||null}:{}),updatedAt:new Date()};
 const [row]=await db.update(partners).set(values).where(eq(partners.id,id.data)).returning();if(!row)return c.json({success:false,error:{code:"NOT_FOUND",message:"Mitra tidak ditemukan."}},404);
 return c.json({success:true,data:serialize(row)});
}));
export default router;

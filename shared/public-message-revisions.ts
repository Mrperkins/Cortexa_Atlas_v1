import {z} from "zod";
const pin=z.object({sender:z.string().min(1).max(200),identifier:z.string().min(1).max(200),sent:z.string().datetime({offset:true}),recordHash:z.string().regex(/^[a-f0-9]{64}$/),receiptId:z.string().uuid(),transport:z.enum(["public_network","recorded_fixture"]),messageType:z.enum(["Alert","Update","Cancel"])}).strict();
function previewSchema<V extends string>(version:V){return z.object({
 version:z.literal(version),state:z.enum(["available","history_limit"]),scope:z.literal("current_admission_only"),
 components:z.array(z.object({state:z.enum(["resolved","withheld"]),effect:z.enum(["unrevised_report","update_chain","cancel_chain","unknown"]),diagnostics:z.array(z.enum(["conflicting_identity","missing_ancestor","non_earlier","unsupported_reference","revision_after_cancel","competing_revisions","cycle"])).max(7),members:z.array(pin).min(1).max(1000),roots:z.array(pin).max(1000),terminal:pin.nullable()}).strict()).max(1000),
 previewOnly:z.literal(true),correctionsApplied:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false)
 }).strict().superRefine((v,c)=>{
 const key=(p:z.infer<typeof pin>)=>JSON.stringify(p),all=v.components.flatMap(x=>x.members.map(key));
 const invalid=v.components.some(x=>{
  const members=new Set(x.members.map(key));
  if(members.size!==x.members.length||new Set(x.diagnostics).size!==x.diagnostics.length)return true;
  if(x.state==="resolved")return !x.terminal||x.diagnostics.length>0||!x.roots.length||new Set(x.roots.map(key)).size!==x.roots.length||!members.has(key(x.terminal))||x.roots.some(p=>!members.has(key(p)))||x.effect!==(x.terminal.messageType==="Cancel"?"cancel_chain":x.terminal.messageType==="Update"?"update_chain":"unrevised_report");
  return x.effect!=="unknown"||x.terminal!==null||x.roots.length>0||!x.diagnostics.length;
 });
 if(all.length>1000||new Set(all).size!==all.length||v.state==="history_limit"&&v.components.length||invalid)c.addIssue({code:"custom",message:"Revision preview must retain complete bounded pins or withhold the component"});
});
}
export const publicRevisionPreviewSchema=previewSchema("public_revision_preview_v1");
export const publicRevisionPreviewAuditSchema=previewSchema("public_revision_preview_audit_v2");
export type PublicRevisionPreviewAudit=z.infer<typeof publicRevisionPreviewAuditSchema>;
export type PublicRevisionPreview=z.infer<typeof publicRevisionPreviewSchema>;

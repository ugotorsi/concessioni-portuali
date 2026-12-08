import { challenge, config, principal } from "../../../lib/auth";
import { claimMission, completeMission, getMission, listPending, missionStoreEnabled, inspectMissionDatabase, MissionError } from "../../../lib/mission-store";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const capabilities = {
  protocolVersion: "2025-03-26",
  capabilities: { tools: { listChanged: false } },
  serverInfo: { name: "noetra-mcp-clean-rc112", version: "0.2.0" },
  instructions: "Isolated WorkOS OAuth/MCP bridge. Mission tools require a dedicated RC112 database and explicit enablement.",
};
const diagnosticTool = {
  name: "research_capabilities",
  description: "Reports the isolated connector state; no mission data is returned.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false },
};
const dbDiagnosticTool = {
  name: "research_diagnostic_db",
  description: "Checks connectivity and schema of the independent RC112 database without accessing mission records, returning no credentials.",
  inputSchema: { type:"object",properties:{},additionalProperties:false },
  annotations:{readOnlyHint:true,destructiveHint:false},
};
const missionTools = [
  { name: "research_list_pending", description: "List pending RC112 missions assigned to the authenticated WorkOS subject.", inputSchema: { type:"object",properties:{limit:{type:"integer",minimum:1,maximum:50}},additionalProperties:false }, annotations:{readOnlyHint:true,destructiveHint:false} },
  { name: "research_get_mission", description: "Read a mission assigned to the authenticated WorkOS subject.", inputSchema: { type:"object",properties:{missionId:{type:"string",minLength:1,maxLength:128}},required:["missionId"],additionalProperties:false }, annotations:{readOnlyHint:true,destructiveHint:false} },
  { name: "research_claim_mission", description: "Claim one assigned pending mission and obtain a time-limited claim token.", inputSchema: { type:"object",properties:{missionId:{type:"string",minLength:1,maxLength:128}},required:["missionId"],additionalProperties:false }, annotations:{readOnlyHint:false,destructiveHint:false} },
  { name: "research_complete_mission", description: "Complete one assigned claimed mission by storing a bounded source bundle.", inputSchema: { type:"object",properties:{missionId:{type:"string",minLength:1,maxLength:128},claimToken:{type:"string",pattern:"^[0-9a-f]{64}$"},bundle:{type:"object",properties:{sources:{type:"array",maxItems:50,items:{type:"object",properties:{provider:{type:"string",maxLength:100},citation:{type:"string",maxLength:3000}},required:["provider","citation"]}}},required:["sources"]}},required:["missionId","claimToken","bundle"],additionalProperties:false }, annotations:{readOnlyHint:false,destructiveHint:false} },
];
function jsonRpc(id: unknown, result: unknown, status=200) {
  return Response.json({jsonrpc:"2.0",id,result},{status,headers:{"Cache-Control":"no-store"}});
}
function rpcError(id: unknown, code: number, message: string, status=200) {
  return Response.json({jsonrpc:"2.0",id,error:{code,message}},{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request: Request) {
  if (!config()) return Response.json({error:"AUTH_NOT_CONFIGURED"},{status:503});
  const user = await principal(request);
  if (!user) return challenge(request);
  const origin=request.headers.get("origin");
  if (origin && origin!==new URL(request.url).origin && !["https://chatgpt.com","https://chat.openai.com"].includes(origin)) {
    return Response.json({error:"ORIGIN_FORBIDDEN"},{status:403});
  }
  if (!(request.headers.get("content-type")??"").includes("application/json")) return Response.json({error:"UNSUPPORTED_MEDIA_TYPE"},{status:415});
  const body=await request.text();
  if (body.length>32768) return Response.json({error:"REQUEST_TOO_LARGE"},{status:413});
  let message:Record<string,unknown>;
  try {
    const p=JSON.parse(body);
    if (!p || Array.isArray(p) || typeof p!=="object") throw Error("not an object");
    message=p;
  } catch { return rpcError(null,-32700,"Parse error",400); }
  if (message.method==="notifications/initialized") return new Response(null,{status:202});
  if (!Object.prototype.hasOwnProperty.call(message,"id")) return new Response(null,{status:202});
  const id=message.id;
  if (message.jsonrpc!=="2.0" || typeof message.method!=="string") return rpcError(id,-32600,"Invalid request",400);
  if (message.method==="initialize") return jsonRpc(id,capabilities);
  if (message.method==="ping") return jsonRpc(id,{});
  if (message.method==="tools/list") return jsonRpc(id,{tools:[diagnosticTool,dbDiagnosticTool,...(missionStoreEnabled()?missionTools:[])]});
  if (message.method==="tools/call") {
    const args=message.params as {name?:unknown,arguments?:unknown}|undefined;
    if (args?.name==="research_capabilities") {
      const database=await inspectMissionDatabase();
      const status={diagnostic:true,isolated:true,researchEnabled:missionStoreEnabled(),tenantClaimPresent:!!user.tenant,database};
      return jsonRpc(id,{content:[{type:"text",text:JSON.stringify(status)}],structuredContent:status});
    }
    if (args?.name==="research_diagnostic_db") {
      const result=await inspectMissionDatabase();
      return jsonRpc(id,{content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result});
    }
    if (!missionStoreEnabled()) return rpcError(id,-32601,"Tool not found");
    if (!user.tenant) return rpcError(id,-32001,"TENANT_CLAIM_REQUIRED");
    const inputs=args?.arguments;
    if (!inputs || typeof inputs!=="object" || Array.isArray(inputs)) return rpcError(id,-32602,"Invalid params");
    const a=inputs as Record<string,unknown>;
    try {
      let result:unknown;
      switch(args?.name) {
        case "research_list_pending": result=await listPending(user.subject,user.tenant,a.limit??20);break;
        case "research_get_mission": result=await getMission(user.subject,user.tenant,a.missionId);break;
        case "research_claim_mission": result=await claimMission(user.subject,user.tenant,a.missionId);break;
        case "research_complete_mission": result=await completeMission(user.subject,user.tenant,a.missionId,a.claimToken,a.bundle);break;
        default: return rpcError(id,-32601,"Tool not found");
      }
      return jsonRpc(id,{content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result});
    } catch (e) {
      if (e instanceof MissionError) {
        const code = e.code==="NOT_CONFIGURED" || e.code==="STORAGE_UNAVAILABLE" ? -32000 : e.code==="INVALID_INPUT" || e.code==="INVALID_CLAIM" ? -32602 : -32001;
        return rpcError(id,code,e.code);
      }
      return rpcError(id,-32603,"Internal error");
    }
  }
  return rpcError(id,-32601,"Method not found");
}
export async function GET(request: Request) {
  if (!config()) return Response.json({error:"AUTH_NOT_CONFIGURED"},{status:503});
  if (!await principal(request)) return challenge(request);
  return Response.json({error:"METHOD_NOT_SUPPORTED"},{status:405});
}
export async function DELETE(request: Request) {return GET(request);}

import { createClient } from "npm:@supabase/supabase-js@2";

type Json = Record<string, unknown>;
const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("MCP server is not configured.");
const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
const publicUrl = (Deno.env.get("MCP_PUBLIC_URL") ?? "https://api-edu-vps.grupotec.dev.br").replace(/\/$/, "");
const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
  "access-control-allow-methods": "POST, OPTIONS",
};

const scopes = [
  "institutions:read",
  "users:read",
  "users:write",
  "licenses:write",
  "branding:write",
] as const;

function response(body: Json, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function bearer(request: Request): string | null {
  return request.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1] ?? null;
}

async function hashToken(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function rawToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return `mcp_${btoa(String.fromCharCode(...bytes)).replace(/[^a-zA-Z0-9]/g, "")}`;
}

async function requireSuperAdmin(request: Request): Promise<string> {
  const token = bearer(request);
  if (!token) throw new Error("UNAUTHORIZED");
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) throw new Error("UNAUTHORIZED");
  const { data: profile } = await admin.from("profiles").select("platform_role, active").eq("id", user.id).maybeSingle();
  if (profile?.active !== true || profile.platform_role !== "SUPER_ADMIN") throw new Error("SUPER_ADMIN_REQUIRED");
  return user.id;
}

async function authenticateMcpToken(token: string) {
  if (!/^mcp_[a-zA-Z0-9]+$/.test(token)) throw new Error("MCP_TOKEN_INVALID");
  const tokenHash = await hashToken(token);
  const { data, error } = await admin.from("super_admin_mcp_connections")
    .select("id, created_by, scopes, expires_at, revoked_at")
    .eq("token_hash", tokenHash).maybeSingle();
  if (error || !data || data.revoked_at || new Date(data.expires_at).getTime() <= Date.now()) throw new Error("MCP_TOKEN_INVALID");
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("platform_role, active").eq("id", data.created_by).maybeSingle();
  if (profileError || profile?.active !== true || profile.platform_role !== "SUPER_ADMIN") throw new Error("MCP_TOKEN_INVALID");
  await admin.from("super_admin_mcp_connections").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data;
}

async function management(request: Request, body: Json, actorId: string): Promise<Response> {
  const action = body.action;
  if (action === "create_token") {
    const token = rawToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await admin.from("super_admin_mcp_connections").insert({
      name: typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 80) : "Muse",
      token_hash: await hashToken(token), scopes: [...scopes], created_by: actorId, expires_at: expiresAt,
    }).select("id, name, scopes, expires_at, created_at").single();
    if (error) return response({ success: false, code: "TOKEN_CREATE_FAILED", message: error.message }, 500);
    await admin.from("super_admin_mcp_audit_events").insert({ actor_profile_id: actorId, action: "TOKEN_CREATED", connection_id: data.id });
    return response({ success: true, connection: data, token, endpoint: `${publicUrl}/functions/v1/mcp-server` });
  }
  if (action === "list_tokens") {
    const { data, error } = await admin.from("super_admin_mcp_connections").select("id, name, scopes, created_at, expires_at, last_used_at, revoked_at").eq("created_by", actorId).order("created_at", { ascending: false });
    return error ? response({ success: false, code: "TOKEN_LIST_FAILED", message: error.message }, 500) : response({ success: true, connections: data ?? [] });
  }
  if (action === "revoke_token" && typeof body.connectionId === "string") {
    const { error } = await admin.from("super_admin_mcp_connections").update({ revoked_at: new Date().toISOString() }).eq("id", body.connectionId).eq("created_by", actorId);
    return error ? response({ success: false, code: "TOKEN_REVOKE_FAILED", message: error.message }, 500) : response({ success: true });
  }
  return response({ success: false, code: "INVALID_ACTION" }, 400);
}

async function mcp(request: Request, token: string, body: Json): Promise<Response> {
  const connection = await authenticateMcpToken(token);
  const method = body.method;
  if (method === "initialize") return response({ jsonrpc: "2.0", id: body.id ?? null, result: { protocolVersion: "2025-03-26", serverInfo: { name: "TecEscola MCP", version: "1.0.0" }, capabilities: { tools: {} } } });
  if (method === "tools/list") return response({ jsonrpc: "2.0", id: body.id ?? null, result: { tools: [
    { name: "list_institutions", description: "Lista as instituições acessíveis ao Super Admin.", inputSchema: { type: "object", properties: {} } },
    { name: "list_connection_scopes", description: "Mostra os escopos desta conexão MCP.", inputSchema: { type: "object", properties: {} } },
  ] } });
  if (method === "tools/call") {
    const params = (body.params ?? {}) as Json;
    const name = params.name;
    if (name === "list_connection_scopes") return response({ jsonrpc: "2.0", id: body.id ?? null, result: { content: [{ type: "text", text: JSON.stringify(connection.scopes) }] } });
    if (name === "list_institutions") {
      if (!Array.isArray(connection.scopes) || !connection.scopes.includes("institutions:read")) {
        return response({ jsonrpc: "2.0", id: body.id ?? null, error: { code: -32603, message: "Escopo não permitido." } }, 403);
      }
      const { data, error } = await admin.from("institutions").select("id, name, slug, active").order("name");
      if (error) return response({ jsonrpc: "2.0", id: body.id ?? null, error: { code: -32000, message: "Não foi possível consultar instituições." } }, 500);
      await admin.from("super_admin_mcp_audit_events").insert({ connection_id: connection.id, actor_profile_id: connection.created_by, action: "TOOL_CALL", tool_name: "list_institutions" });
      return response({ jsonrpc: "2.0", id: body.id ?? null, result: { content: [{ type: "text", text: JSON.stringify(data ?? []) }] } });
    }
    return response({ jsonrpc: "2.0", id: body.id ?? null, error: { code: -32601, message: "Ferramenta não permitida." } }, 404);
  }
  return response({ jsonrpc: "2.0", id: body.id ?? null, error: { code: -32601, message: "Método não suportado." } }, 404);
}

export default { async fetch(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return response({ success: false, code: "METHOD_NOT_ALLOWED" }, 405);
  let body: Json; try { body = await request.json(); } catch { return response({ success: false, code: "INVALID_JSON" }, 400); }
  try {
    const token = bearer(request);
    if (body.action === "create_token" || body.action === "list_tokens" || body.action === "revoke_token") return await management(request, body, await requireSuperAdmin(request));
    if (!token) return response({ success: false, code: "UNAUTHORIZED" }, 401);
    return await mcp(request, token, body);
  } catch (error) {
    const code = error instanceof Error ? error.message : "MCP_REQUEST_FAILED";
    return response({ success: false, code }, code === "SUPER_ADMIN_REQUIRED" ? 403 : 401);
  }
} };

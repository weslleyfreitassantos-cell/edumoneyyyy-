import { supabase } from '../lib/supabaseClient';

function mcpError(error: unknown, data: unknown, fallback: string): Error {
  const payload = data && typeof data === 'object' ? data as { code?: unknown; message?: unknown } : {};
  if (typeof payload.code === 'string') return new Error(payload.code);
  if (typeof payload.message === 'string') return new Error(payload.message);
  if (error instanceof Error && error.message) return error;
  return new Error(fallback);
}

export interface McpConnection {
  id: string;
  name: string;
  scopes: string[];
  created_at: string;
  expires_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export const mcpService = {
  async listTokens(): Promise<McpConnection[]> {
    const { data, error } = await supabase.functions.invoke('mcp-server', { body: { action: 'list_tokens' } });
    if (error || !data?.success) throw mcpError(error, data, 'MCP_TOKEN_LIST_FAILED');
    return data.connections ?? [];
  },
  async createToken(name = 'Muse'): Promise<{ connection: McpConnection; token: string; endpoint: string }> {
    const { data, error } = await supabase.functions.invoke('mcp-server', { body: { action: 'create_token', name } });
    if (error || !data?.success) throw mcpError(error, data, 'MCP_TOKEN_CREATE_FAILED');
    return data;
  },
  async revokeToken(connectionId: string): Promise<void> {
    const { data, error } = await supabase.functions.invoke('mcp-server', { body: { action: 'revoke_token', connectionId } });
    if (error || !data?.success) throw mcpError(error, data, 'MCP_TOKEN_REVOKE_FAILED');
  },
};

import { supabase } from '../lib/supabaseClient';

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
    if (error || !data?.success) throw error ?? new Error(data?.code ?? 'MCP_TOKEN_LIST_FAILED');
    return data.connections ?? [];
  },
  async createToken(name = 'Muse'): Promise<{ connection: McpConnection; token: string; endpoint: string }> {
    const { data, error } = await supabase.functions.invoke('mcp-server', { body: { action: 'create_token', name } });
    if (error || !data?.success) throw error ?? new Error(data?.code ?? 'MCP_TOKEN_CREATE_FAILED');
    return data;
  },
  async revokeToken(connectionId: string): Promise<void> {
    const { data, error } = await supabase.functions.invoke('mcp-server', { body: { action: 'revoke_token', connectionId } });
    if (error || !data?.success) throw error ?? new Error(data?.code ?? 'MCP_TOKEN_REVOKE_FAILED');
  },
};

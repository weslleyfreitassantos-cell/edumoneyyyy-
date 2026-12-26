import { Copy, KeyRound, Loader2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { mcpService, type McpConnection } from '../../services/mcpService';

export default function McpSettingsPanel() {
  const [connections, setConnections] = useState<McpConnection[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const describeError = (error: unknown, fallback: string) => error instanceof Error && error.message ? `${fallback} (${error.message})` : fallback;
  const load = async () => { try { setConnections(await mcpService.listTokens()); } catch (error) { setError(describeError(error, 'Não foi possível carregar as conexões MCP.')); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  const create = async () => { setBusy(true); setError(null); try { const result = await mcpService.createToken(); setToken(result.token); setEndpoint(result.endpoint); await load(); } catch (error) { setError(describeError(error, 'Não foi possível gerar o token MCP.')); } finally { setBusy(false); } };
  const revoke = async (id: string) => { setBusy(true); try { await mcpService.revokeToken(id); await load(); } catch (error) { setError(describeError(error, 'Não foi possível revogar o token.')); } finally { setBusy(false); } };
  const copy = async (value: string) => { await navigator.clipboard.writeText(value); };

  return <section className="rounded-2xl border border-[#c5c5d3]/60 bg-white p-5 shadow-sm" aria-labelledby="mcp-settings-title">
    <div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-[#075fc4]" /><h2 id="mcp-settings-title" className="text-xl font-semibold">Configuração MCP</h2></div><p className="mt-1 text-sm text-[#5f6673]">Conecte o Muse com permissões controladas do Super Admin.</p></div><button type="button" onClick={() => void create()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#075fc4] px-3 py-2 text-sm font-bold text-white disabled:opacity-60"><Plus className="h-4 w-4" />Gerar token</button></div>
    <div className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><ShieldCheck className="h-5 w-5 shrink-0" />O token aparece somente uma vez. Guarde-o no agente Muse e revogue-o quando não for mais necessário.</div>
    {token && endpoint && <div className="mt-4 space-y-2 rounded-lg border border-green-200 bg-green-50 p-4"><strong className="text-sm text-green-900">Token gerado</strong><div className="flex gap-2"><code className="min-w-0 flex-1 break-all rounded bg-white p-2 text-xs">{endpoint}</code><button title="Copiar endpoint" type="button" onClick={() => void copy(endpoint)}><Copy className="h-4 w-4" /></button></div><div className="flex gap-2"><code className="min-w-0 flex-1 break-all rounded bg-white p-2 text-xs">{token}</code><button title="Copiar token" type="button" onClick={() => void copy(token)}><Copy className="h-4 w-4" /></button></div></div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    <div className="mt-4 divide-y rounded-lg border">{loading ? <div className="p-4 text-sm text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Carregando conexões...</div> : connections.length === 0 ? <div className="p-4 text-sm text-slate-500">Nenhuma conexão criada.</div> : connections.map((connection) => <div key={connection.id} className="flex items-center justify-between gap-4 p-4"><div><p className="font-semibold">{connection.name}</p><p className="text-xs text-slate-500">Expira em {new Date(connection.expires_at).toLocaleDateString('pt-BR')} · {connection.scopes.length} escopos</p></div><button type="button" onClick={() => void revoke(connection.id)} disabled={busy || Boolean(connection.revoked_at)} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"><Trash2 className="h-4 w-4" />{connection.revoked_at ? 'Revogado' : 'Revogar'}</button></div>)}</div>
  </section>;
}

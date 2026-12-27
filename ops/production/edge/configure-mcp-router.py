"""Apply the narrowly scoped MCP exception to the self-hosted edge router."""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("router", type=Path)
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()

original = "  if (req.method !== 'OPTIONS' && VERIFY_JWT) {"
replacement = "  const isMcpServer = new URL(req.url).pathname.split('/')[1] === 'mcp-server'\n  if (req.method !== 'OPTIONS' && VERIFY_JWT && !isMcpServer) {"
source = args.router.read_text(encoding="utf-8")
if source.count("const service_name = path_parts[1]") != 1 or source.count(original) + source.count(replacement) != 1:
    raise SystemExit("Unexpected router layout; no changes made.")
if replacement in source:
    print("MCP router exception already present.")
elif args.apply:
    args.router.write_text(source.replace(original, replacement), encoding="utf-8", newline="\n")
    print("MCP router exception applied.")
else:
    print("Router ready for MCP-only exception.")

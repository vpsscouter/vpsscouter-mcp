# `@vpsscouter/mcp`

Zero-dependency **Model Context Protocol (MCP) stdio server and CLI** for **[VPS Scouter](https://vpsscouter.com)** — live VPS hosting prices and specs from **40+ providers** (530+ plans including Hetzner, OVHcloud, netcup, DigitalOcean, Vultr, Linode, Contabo, Hostinger, Scaleway, UpCloud, Oracle Cloud, RackNerd, and more), scraped weekly from each provider's own pricing page.

- **No API key or sign-up required**
- **Zero runtime dependencies** (Node.js 20+)
- **Open data under CC BY 4.0** — credit `VPS Scouter (vpsscouter.com)`

---

## Use as an MCP Server

### Option 1: `npx` stdio server (for Claude Desktop, Cursor, Windsurf, Cline & stdio-only clients)

```json
{
  "mcpServers": {
    "vps-scouter": {
      "command": "npx",
      "args": ["-y", "@vpsscouter/mcp"]
    }
  }
}
```

From the package directory, `node bin/cli.mjs` starts the same server. Initialization and discovery work offline. Tool calls validate inputs locally and use read-only GET requests to the [public REST API](https://vpsscouter.com/developers). The CLI uses these handlers too. Leave `VPSSCOUTER_MCP_URL` unset unless you want to forward requests to a specific hosted MCP endpoint.

### Option 2: Remote Streamable HTTP

If your client supports remote HTTP MCP servers directly, connect straight to:

```
https://vpsscouter.com/mcp
```

**Claude Code:**

```bash
claude mcp add --transport http vps-scouter https://vpsscouter.com/mcp
```

### Read-only MCP tools

Use `list_providers` to discover valid provider slugs, `find_cheapest_vps` to filter by specs and budget, or
`recommend_vps_for_use_case` for workload sizing. See the [live MCP documentation](https://vpsscouter.com/mcp-server)
for the full tool list and setup examples.

---

## Use as a Terminal CLI

Query live VPS prices straight from your terminal (add `--json` to any command for scripting/`jq`):

```bash
# Cheapest 4 GB RAM NVMe VPS in Europe billed month-to-month
npx -y @vpsscouter/mcp cheapest --ram 4 --eu --monthly --nvme

# Cheapest Windows VPS (license included)
npx -y @vpsscouter/mcp cheapest --ram 4 --windows

# Cheapest managed VPS (updates, backups & support included)
npx -y @vpsscouter/mcp cheapest --ram 4 --managed

# Compare two providers side by side
npx -y @vpsscouter/mcp compare hetzner digitalocean
npx -y @vpsscouter/mcp compare hetzner netcup

# Best VPS for a specific workload (n8n, coolify, open-webui, woocommerce, pocketbase, ...)
npx -y @vpsscouter/mcp use-case n8n
npx -y @vpsscouter/mcp use-case open-webui
npx -y @vpsscouter/mcp use-case woocommerce

# All plans from one provider
npx -y @vpsscouter/mcp provider ovhcloud

# Recent price hikes and cuts
npx -y @vpsscouter/mcp changes --days 90

# Weekly VPS Price Index & quarterly findings
npx -y @vpsscouter/mcp index
```

---

## Links & Open Data

- Website: [https://vpsscouter.com](https://vpsscouter.com)
- REST API documentation: [https://vpsscouter.com/developers](https://vpsscouter.com/developers)
- OpenAPI 3.1 specification: [https://vpsscouter.com/data/openapi.json](https://vpsscouter.com/data/openapi.json)
- MCP server setup & docs: [https://vpsscouter.com/mcp-server](https://vpsscouter.com/mcp-server)
- CLI documentation: [https://vpsscouter.com/cli](https://vpsscouter.com/cli)
- MCP Server Card: [https://vpsscouter.com/.well-known/mcp/server-card.json](https://vpsscouter.com/.well-known/mcp/server-card.json)
- Open CSV & JSON data (CC BY 4.0): [https://vpsscouter.com/data](https://vpsscouter.com/data)
- Managed VPS hosting compared: [https://vpsscouter.com/managed-vps](https://vpsscouter.com/managed-vps)
- VPS Price Index: [https://vpsscouter.com/vps-price-index](https://vpsscouter.com/vps-price-index)
- VPS Renewal Trap Index: [https://vpsscouter.com/vps-renewal-trap-index](https://vpsscouter.com/vps-renewal-trap-index)
- True 2-Year VPS Cost Calculator: [https://vpsscouter.com/vps-cost-calculator](https://vpsscouter.com/vps-cost-calculator)
- Full Markdown summary for LLMs: [https://vpsscouter.com/llms-full.txt](https://vpsscouter.com/llms-full.txt)

## License

Package code: MIT. Current VPS list prices from `vpsscouter.com`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The public price change feed covers up to 90 days. The full historical archive, original policy notes and evidence collections are excluded from the open list-price dataset. Earlier releases keep their original licenses. See [VPS Scouter data](https://vpsscouter.com/data).

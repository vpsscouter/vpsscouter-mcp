# `@vpsscouter/cli`

**Command-line interface** for **[VPS Scouter](https://vpsscouter.com)**. Search live VPS prices and specs from **40+ providers**, including Hetzner, OVHcloud, netcup, DigitalOcean, Vultr, and Contabo. Compare listed prices and two-year average costs, including renewals.

- **No API key or sign-up required**
- **Node.js 20 or later**
- **Tables for reading and JSON for scripts**. Add `--json` to pipe results to tools such as `jq`.
- **Open data under CC BY 4.0**. Credit `VPS Scouter (vpsscouter.com)`.

---

## Install & Quickstart

### Option 1 — Run directly with `npx`

```bash
npx -y @vpsscouter/cli cheapest --ram 4 --eu --monthly --limit 5
```

### Option 2 — Install globally with npm

```bash
npm install -g @vpsscouter/cli
vpsscouter-cli --help
```

---

## Commands

| Command | Description |
| :--- | :--- |
| `cheapest [options]` | Find plans ranked by two-year average monthly cost. Filter by RAM, CPU, storage, maximum price, location, monthly billing, NVMe, unlimited traffic, managed VPS, or Windows support. |
| `provider <slug>` | List a provider's tracked VPS plans with specs, listed prices, and renewal prices. |
| `compare <provider-a> <provider-b>` | Compare providers head to head across RAM sizes. |
| `use-case <slug>` | Find recommended specs, our editorial pick (with active coupon codes), and matching plans for a workload such as `n8n`, `coolify`, `open-webui`, `woocommerce`, or `pocketbase`. |
| `changes [options]` | Look up recent price increases and cuts. Filter with `--provider <slug>` and `--days <n>`. |
| `index` | Read the VPS Price Index, including median monthly cost per GB of RAM and per vCPU. |

---

## Use as a Terminal CLI

```bash
# Find month-to-month NVMe plans in Europe with at least 4 GB of RAM
vpsscouter-cli cheapest --ram 4 --eu --monthly --nvme --limit 5

# Find managed VPS plans with updates, backups and support included
vpsscouter-cli cheapest --ram 4 --managed

# List OVHcloud plans and renewal prices
vpsscouter-cli provider ovhcloud

# Compare Hetzner and DigitalOcean
vpsscouter-cli compare hetzner digitalocean

# Find plans suited to n8n
vpsscouter-cli use-case n8n

# Read the last 30 days of Hetzner price changes as JSON
vpsscouter-cli changes --provider hetzner --days 30 --json

# Read the current VPS Price Index
vpsscouter-cli index
```

Run `vpsscouter-cli --help` for all options or `vpsscouter-cli --version` for the installed version. Set `VPSSCOUTER_MCP_URL` to use a local or staging MCP endpoint.

---

## Also Available on the Remote MCP Server

VPS Scouter hosts a read-only Streamable HTTP Model Context Protocol (MCP) server without an API key.

```text
https://vpsscouter.com/mcp
```

**Claude Code**

```bash
claude mcp add --transport http vps-scouter https://vpsscouter.com/mcp
```

See the [MCP documentation](https://vpsscouter.com/mcp-server) for supported tools and setup. For stdio clients, use [`@vpsscouter/mcp`](https://www.npmjs.com/package/@vpsscouter/mcp).

---

## Links & Open Data

- [VPS Scouter](https://vpsscouter.com)
- [CLI documentation](https://vpsscouter.com/cli)
- [REST API documentation](https://vpsscouter.com/developers)
- [OpenAPI specification](https://vpsscouter.com/data/openapi.json)
- [MCP server card](https://vpsscouter.com/.well-known/mcp/server-card.json)
- [Open VPS price data in CSV and JSON](https://vpsscouter.com/data)
- [Managed VPS hosting compared](https://vpsscouter.com/managed-vps)
- [VPS Price Index](https://vpsscouter.com/vps-price-index)
- [Two-year VPS cost calculator](https://vpsscouter.com/vps-cost-calculator)

## License

Package code is licensed under [MIT](LICENSE). Current VPS list prices from `vpsscouter.com` are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The public price change feed covers up to 90 days. The full historical archive, original policy notes and evidence collections are excluded from the open list-price dataset. Earlier releases keep their original licenses. See [VPS Scouter data](https://vpsscouter.com/data).

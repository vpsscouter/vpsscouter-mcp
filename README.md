# VPS Scouter MCP

[![vpsscouter/vpsscouter-mcp MCP server](https://glama.ai/mcp/servers/vpsscouter/vpsscouter-mcp/badges/score.svg)](https://glama.ai/mcp/servers/vpsscouter/vpsscouter-mcp)

Compare VPS hosting plans by price, specs, and server location. See renewal rates and find a plan that fits your budget.

## Run the local stdio server

From this repository root with Node.js 20 or later, run

```sh
node mcp/bin/cli.mjs
```

No install, build, account or API key is required. The process waits for newline-delimited MCP JSON-RPC on stdin. For an MCP client, use `node` with the absolute path to [the entry point](mcp/bin/cli.mjs), or run `npx -y @vpsscouter/mcp`. For Docker, run `docker build -t vpsscouter-mcp .` and `docker run --rm -i vpsscouter-mcp`.

[The server](mcp/src/server.mjs) handles initialization, ping and [tool discovery](mcp/src/tools.mjs) offline. [Local handlers](mcp/src/rest.mjs) validate arguments and issue one read-only GET per valid call to the [public REST API](https://vpsscouter.com/developers). Only the relevant path and query parameters go to the API. Live results require internet access and are subject to API rate limits. Run the offline suite with `npm --prefix mcp test`.

Clients with Streamable HTTP support can also connect to the hosted server at `https://vpsscouter.com/mcp`. Leave `VPSSCOUTER_MCP_URL` unset for local operation. Setting it explicitly selects legacy MCP forwarding.

## Tools

| Tool | What it returns |
| --- | --- |
| `list_providers` | Tracked providers with canonical slugs, managed flags, plan counts, and provider pages. Use a slug in `get_provider_plans` or `compare_providers`. |
| `find_cheapest_vps` | Self-managed Linux plans by default, or managed (`managed: true`) and Windows (`windows: true`) plans that meet your filters, ranked by average monthly cost over two years. |
| `get_provider_plans` | The tracked VPS lineup, billing terms, renewal prices, specs, and data centers for one provider. |
| `compare_providers` | A side-by-side comparison of two providers, including entry prices, median costs, and cheapest plans by RAM size. |
| `recommend_vps_for_use_case` | Suggested specs and fitting plans for workloads such as WordPress, n8n, Coolify, Open WebUI, WooCommerce, and PocketBase. |
| `price_changes` | Recorded price increases and cuts for individual plans, newest first. |
| `vps_price_index` | Market and provider pricing medians per GB of RAM and per vCPU, with quarterly findings. |

See the [live MCP documentation](https://vpsscouter.com/mcp-server#tools-heading) for tool parameters and setup examples.

## Claude Desktop

Open **Customize → Connectors → Add → Add custom connector**. Name it `VPS Scouter` and enter `https://vpsscouter.com/mcp` as the remote server URL. Continue through the connection dialog, then enable the connector in the conversation. Managed workspaces may require an owner to add it first.

[Claude custom connector documentation](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp)

## Claude Code

```bash
claude mcp add --transport http vpsscouter https://vpsscouter.com/mcp
claude mcp list
```

In an interactive session, `/mcp` shows the configured servers and their status.

[Claude Code MCP documentation](https://code.claude.com/docs/en/mcp)

## Cursor

Merge this server into `.cursor/mcp.json` for the current project or `~/.cursor/mcp.json` for your user.

```json
{
  "mcpServers": {
    "vpsscouter": {
      "url": "https://vpsscouter.com/mcp"
    }
  }
}
```

[Cursor MCP documentation](https://cursor.com/docs/mcp)

## ChatGPT

Open [ChatGPT Plugins](https://chatgpt.com/plugins), select **+ → Add custom MCP server**, and enter `VPS Scouter` for the name and `https://vpsscouter.com/mcp` for the server URL. Select **No authentication**, review the connection prompt, and choose **Create as a plugin**. Select the plugin when composing a chat. Access depends on your plan and workspace permissions.

[ChatGPT custom MCP documentation](https://developers.openai.com/api/docs/guides/custom-mcp-server)

## Windsurf

In versions that use the Windsurf Cascade MCP configuration, open the raw MCP configuration from Cascade settings and merge this entry into `~/.codeium/windsurf/mcp_config.json`.

```json
{
  "mcpServers": {
    "vpsscouter": {
      "serverUrl": "https://vpsscouter.com/mcp"
    }
  }
}
```

For Devin Local, use the Cursor JSON shape above with `url` in `.devin/mcp_config.json` for the project or `~/.config/devin/mcp_config.json` for your user.

[Devin Local MCP configuration](https://docs.devin.ai/cli/extensibility/mcp/configuration)

## npm packages

Use [`@vpsscouter/mcp`](https://www.npmjs.com/package/@vpsscouter/mcp) as a local stdio server for MCP clients that launch a local process. Set the command to `npx` and the arguments to `-y @vpsscouter/mcp`.

Use [`@vpsscouter/cli`](https://www.npmjs.com/package/@vpsscouter/cli) from a terminal with Node.js 20 or later (see the [VPS Scouter CLI documentation](https://vpsscouter.com/cli)).

```bash
npx -y @vpsscouter/cli cheapest --ram 4 --eu --monthly
npx -y @vpsscouter/cli cheapest --ram 4 --managed
npx -y @vpsscouter/cli provider hetzner
npx -y @vpsscouter/cli use-case open-webui
npx -y @vpsscouter/cli use-case woocommerce
npx -y @vpsscouter/cli use-case pocketbase
```

The CLI supports `--managed` and `--windows` filters, displays active discounts and coupon codes when available, and links to VPS Scouter plan pages for editorial picks.

## Try it

> Find VPS plans with at least 4 GB RAM and 2 vCPUs. Include the advertised billing term, renewal price when available, and provider source link.

Check the source date before comparing prices. The [CSV and JSON mirror](https://github.com/vpsscouter/vps-price-data) provides downloadable copies under CC BY 4.0.

## REST API & developer docs

- [VPS Scouter API documentation](https://vpsscouter.com/developers) — free, keyless REST API (`/api/v1`) with JSON endpoints, RFC 9457 problem details and rate limit headers
- [OpenAPI 3.1 specification](https://vpsscouter.com/data/openapi.json)
- [VPS Scouter MCP server docs](https://vpsscouter.com/mcp-server)
- [VPS Scouter CLI docs](https://vpsscouter.com/cli)
- [Managed VPS hosting compared](https://vpsscouter.com/managed-vps)
- [Open VPS price data (CSV & JSON)](https://vpsscouter.com/data)

The public price change feed covers up to 90 days. The full historical archive, original policy notes and evidence collections are excluded from the open list-price dataset. Earlier releases keep their original licenses. See [VPS Scouter data](https://vpsscouter.com/data).

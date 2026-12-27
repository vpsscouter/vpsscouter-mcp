import { createInterface } from "node:readline"
import { handleMessage, PACKAGE_VERSION } from "./server.mjs"
import { readData, toolUrl } from "./rest.mjs"
import { parseArgs } from "node:util"

/**
 * @typedef {{endpoint?: string, fetchImpl?: typeof fetch}} RequestOptions
 * @typedef {{write(text: string): void}} Writer
 * @typedef {RequestOptions & {output?: Writer, error?: Writer}} CliOptions
 */
export const DEFAULT_ENDPOINT = "https://vpsscouter.com/mcp"
export { PACKAGE_VERSION }

/**
 * Forward one raw JSON-RPC 2.0 message to the remote Streamable HTTP MCP endpoint.
 * Returns the parsed JSON response object, or null when the server replied 202 (notification).
 */
export async function forwardRpc(payload, { endpoint = DEFAULT_ENDPOINT, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": `vpsscouter-mcp/${PACKAGE_VERSION}`,
    },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  })
  if (response.status === 202 || response.status === 204) return null
  const text = await response.text()
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`)
  }
  return text ? JSON.parse(text) : null
}

/**
 * @param {CliOptions & {input?: NodeJS.ReadableStream}} [options]
 * Local stdio server with optional legacy HTTP forwarding.
 * Reads newline-delimited JSON-RPC messages from input and writes JSON-RPC responses to output.
 */
export async function runStdioBridge({
  endpoint,
  input = process.stdin,
  output = process.stdout,
  error = process.stderr,
  fetchImpl = fetch,
} = {}) {
  const rl = createInterface({ input, crlfDelay: Number.POSITIVE_INFINITY })
  const pending = new Set()

  const handleLine = async (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    let message
    try {
      message = JSON.parse(trimmed)
    } catch {
      output.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`)
      return
    }
    try {
      const reply = endpoint ? await forwardRpc(message, { endpoint, fetchImpl }) : await handleMessage(message, fetchImpl)
      if (reply !== null) output.write(`${JSON.stringify(reply)}\n`)
    } catch (err) {
      const id = message && typeof message === "object" && "id" in message ? message.id : undefined
      if (id !== undefined) {
        output.write(
          `${JSON.stringify({
            jsonrpc: "2.0",
            id,
            error: { code: -32603, message: err instanceof Error ? err.message : "Upstream MCP request failed" },
          })}\n`
        )
      } else {
        error.write(`[vpsscouter-mcp] ${err instanceof Error ? err.message : String(err)}\n`)
      }
    }
  }

  for await (const line of rl) {
    const task = handleLine(line).finally(() => pending.delete(task))
    pending.add(task)
  }
  await Promise.all(pending)
}

/**
 * Invoke one named tool locally or at an explicit MCP endpoint.
 * @param {string} name
 * @param {object} [args]
 * @param {RequestOptions} [options]
 */
export async function callTool(name, args = {}, { endpoint, fetchImpl = fetch } = {}) {
  if (!endpoint) {
    const defined = Object.fromEntries(Object.entries(args).filter(([, value]) => value !== undefined))
    return readData(toolUrl(name, defined), fetchImpl)
  }
  const reply = await forwardRpc(
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
    { endpoint, fetchImpl }
  )
  if (!reply) throw new Error("Empty response from MCP server")
  if (reply.error) throw new Error(reply.error.message || "MCP error")
  const result = reply.result
  if (result?.structuredContent) return result.structuredContent
  const text = result?.content?.[0]?.text
  return text ? JSON.parse(text) : result
}

const usd = (value) => (typeof value === "number" ? `$${value.toFixed(2)}` : "–")

function formatDeal(plan) {
  const discount = typeof plan?.discount_percent === "number" && plan.discount_percent > 0 ? plan.discount_percent : 0
  const code = typeof plan?.coupon_code === "string" && plan.coupon_code.trim() ? plan.coupon_code.trim() : ""
  if (discount && code) return `${discount}% off (${code})`
  if (discount) return `${discount}% off`
  if (code) return `code ${code}`
  return ""
}

function pad(text, width, right = false) {
  const str = String(text)
  return right ? str.padStart(width) : str.padEnd(width)
}

function renderTable(headers, rows, rightCols = new Set()) {
  const widths = headers.map((header, i) => Math.max(header.length, ...rows.map((row) => String(row[i] ?? "").length)))
  const line = (cells) => cells.map((cell, i) => pad(cell ?? "", widths[i], rightCols.has(i))).join("  ")
  return [line(headers), widths.map((w) => "-".repeat(w)).join("  "), ...rows.map(line)].join("\n")
}

function numArg(opts, flag) {
  const value = opts[flag]
  if (value === undefined) return undefined
  const parsed = Number(value)
  if (!value.trim() || !Number.isFinite(parsed)) throw new Error(`Invalid --${flag}: expected a number`)
  if (flag === "limit" && (!Number.isInteger(parsed) || parsed < 1 || parsed > 25)) {
    throw new Error("Invalid --limit: expected an integer from 1 to 25")
  }
  if (flag === "days" && (!Number.isSafeInteger(parsed) || parsed < 1)) {
    throw new Error("Invalid --days: expected a positive integer")
  }
  return parsed
}

const HELP = `VPS Scouter MCP stdio server & CLI (v${PACKAGE_VERSION})
Live VPS prices from 40+ providers, updated weekly (https://vpsscouter.com)

Usage:
  npx -y @vpsscouter/mcp                     Start MCP stdio server
  npx -y @vpsscouter/mcp cheapest [options]  Find the cheapest VPS plans (by 2-year average cost)
  npx -y @vpsscouter/mcp provider <slug>     List all tracked plans for one provider
  npx -y @vpsscouter/mcp compare <a> <b>     Compare two providers head to head
  npx -y @vpsscouter/mcp use-case <slug>     Best VPS pick for a workload (n8n, coolify, open-webui, woocommerce, ...)
  npx -y @vpsscouter/mcp changes [options]   Recent VPS price increases and cuts
  npx -y @vpsscouter/mcp index               Market median $/GB RAM, $/vCPU & quarterly findings

Options for cheapest:
  --ram <gb>         Minimum RAM in GB (e.g. 4)
  --cpu <cores>      Minimum vCPU cores
  --storage <gb>     Minimum disk space in GB
  --max-price <usd>  Maximum 2-year average monthly price in USD
  --location <loc>   europe, us, or country (germany, netherlands, singapore, ...)
  --eu               Shorthand for --location europe
  --us               Shorthand for --location us
  --monthly          Only month-to-month plans
  --nvme             Only NVMe storage plans
  --unlimited        Only unlimited / unmetered traffic plans
  --windows          Only Windows VPS plans (license included)
  --managed          Only managed VPS plans (updates, backups & support included)
  --limit <n>        Number of results (1-25, default 10)

Options for changes:
  --provider <slug>  Filter by provider slug
  --days <n>         Lookback window in days (default 90)

Global flags:
  --json             Output raw JSON
  -h, --help         Show this help
  -v, --version      Show version

Examples:
  npx -y @vpsscouter/mcp cheapest --ram 4 --eu --monthly --nvme
  npx -y @vpsscouter/mcp compare hetzner digitalocean
  npx -y @vpsscouter/mcp use-case n8n
  npx -y @vpsscouter/mcp index
`

/**
 * @param {string[]} argv
 * @param {CliOptions} [options]
 */
export async function runCli(
  argv,
  { endpoint, output = process.stdout, error = process.stderr, fetchImpl = fetch } = {}
) {
  const [command, ...rest] = argv
  if (!command || command === "-h" || command === "--help" || command === "help") {
    output.write(HELP)
    return 0
  }
  if (command === "-v" || command === "--version") {
    output.write(`${PACKAGE_VERSION}\n`)
    return 0
  }

  let parsed
  try {
    parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        ram: { type: "string" },
        cpu: { type: "string" },
        storage: { type: "string" },
        "max-price": { type: "string" },
        location: { type: "string" },
        eu: { type: "boolean", default: false },
        us: { type: "boolean", default: false },
        monthly: { type: "boolean", default: false },
        nvme: { type: "boolean", default: false },
        unlimited: { type: "boolean", default: false },
        windows: { type: "boolean", default: false },
        managed: { type: "boolean", default: false },
        limit: { type: "string" },
        provider: { type: "string" },
        days: { type: "string" },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    })
  } catch (err) {
    error.write(`${err instanceof Error ? err.message : String(err)}\nRun with --help for usage.\n`)
    return 1
  }

  if (parsed.values.help) {
    output.write(HELP)
    return 0
  }

  const opts = parsed.values
  const pos = parsed.positionals
  const callOpts = { endpoint, fetchImpl }

  function printJsonOrError(data) {
    if (opts.json) output.write(`${JSON.stringify(data, null, 2)}\n`)
    else error.write(`${data.error}\n`)
    return data.error ? 1 : 0
  }

  try {
    let data
    switch (command) {
      case "cheapest": {
        const location = opts.location ?? (opts.eu ? "europe" : opts.us ? "us" : undefined)
        const args = {
          min_ram_gb: numArg(opts, "ram"),
          min_vcpu: numArg(opts, "cpu"),
          min_storage_gb: numArg(opts, "storage"),
          max_price_usd_month: numArg(opts, "max-price"),
          ...(location && { location }),
          ...(opts.monthly && { billed_monthly: true }),
          ...(opts.nvme && { nvme: true }),
          ...(opts.unlimited && { unlimited_bandwidth: true }),
          ...(opts.windows && { windows: true }),
          ...(opts.managed && { managed: true }),
          limit: numArg(opts, "limit"),
        }
        data = await callTool("find_cheapest_vps", args, callOpts)
        if (opts.json || data.error) return printJsonOrError(data)
        const plans = data.plans ?? []
        const hasDeals = plans.some((p) => formatDeal(p))
        const headers = hasDeals
          ? ["Provider & Plan", "RAM", "CPU", "Disk", "Listed", "2-Yr Avg", "Term", "Deal"]
          : ["Provider & Plan", "RAM", "CPU", "Disk", "Listed", "2-Yr Avg", "Term"]
        const rows = plans.map((p) => {
          const base = [
            `${p.provider} ${p.plan}`,
            `${p.ram_gb} GB`,
            `${p.vcpu} vCPU`,
            `${p.storage_gb} GB ${String(p.storage_type ?? "").toUpperCase()}`.trim(),
            `${usd(p.price_usd_month)}/mo`,
            `${usd(p.two_year_avg_usd_month)}/mo`,
            p.term_months === 1 ? "monthly" : p.term_months ? `${p.term_months} mo` : "–",
          ]
          return hasDeals ? [...base, formatDeal(p) || "–"] : base
        })
        output.write(`${renderTable(headers, rows, new Set([1, 2, 4, 5]))}\n\n`)
        output.write(`Matched ${data.matching_plans} plans · Source: ${data.source}\n`)
        return 0
      }

      case "provider": {
        const slug = pos[0] ?? opts.provider
        if (!slug) {
          error.write("Usage: vpsscouter provider <slug> (e.g. hetzner, ovhcloud, netcup)\n")
          return 1
        }
        data = await callTool("get_provider_plans", { provider: slug }, callOpts)
        if (opts.json || data.error) return printJsonOrError(data)
        const plans = data.plans ?? []
        const rows = plans.map((p) => [
          p.plan,
          `${p.ram_gb} GB`,
          `${p.vcpu} vCPU`,
          `${p.storage_gb} GB ${String(p.storage_type ?? "").toUpperCase()}`,
          `${usd(p.price_usd_month)}/mo`,
          typeof p.renewal_usd_month === "number" ? `${usd(p.renewal_usd_month)}/mo` : "unknown",
        ])
        output.write(`${data.provider} (${plans.length} plans)\n\n`)
        output.write(
          `${renderTable(["Plan", "RAM", "CPU", "Disk", "Price", "Renewal"], rows, new Set([1, 2, 4, 5]))}\n`
        )
        const deal = plans.map(formatDeal).find(Boolean)
        if (deal) output.write(`\nActive deal: ${deal}\n`)
        output.write(`\nSource: ${data.provider_page}\n`)
        return 0
      }

      case "compare": {
        const [a, b] = pos
        if (!a || !b) {
          error.write("Usage: vpsscouter compare <provider-a> <provider-b> (e.g. hetzner digitalocean)\n")
          return 1
        }
        data = await callTool("compare_providers", { provider_a: a, provider_b: b }, callOpts)
        if (opts.json || data.error) return printJsonOrError(data)
        output.write(`${(data.verdict ?? []).join("\n")}\n\n`)
        const [left, right] = data.providers ?? []
        if (left && right) {
          const rows = (data.by_ram_gb ?? []).map((r) => [
            `${r.min_ram_gb} GB+`,
            r[left.slug] ? `${usd(r[left.slug].price_usd_month)}/mo (${r[left.slug].plan})` : "–",
            r[right.slug] ? `${usd(r[right.slug].price_usd_month)}/mo (${r[right.slug].plan})` : "–",
          ])
          output.write(`${renderTable(["RAM", left.provider, right.provider], rows)}\n`)
        }
        if (data.comparison_page) output.write(`\nFull comparison: ${data.comparison_page}\n`)
        return 0
      }

      case "use-case": {
        const slug = pos[0]
        if (!slug) {
          error.write("Usage: vpsscouter use-case <slug> (e.g. wordpress, docker, n8n, coolify, openclaw)\n")
          return 1
        }
        const args = {
          use_case: slug,
          limit: numArg(opts, "limit"),
        }
        data = await callTool("recommend_vps_for_use_case", args, callOpts)
        if (opts.json || data.error) return printJsonOrError(data)
        output.write(`VPS for ${data.use_case}\n`)
        output.write(
          `Recommended: ${data.recommended_specs.vcpu} vCPU, ${data.recommended_specs.ram_gb} GB RAM, ${data.recommended_specs.storage_gb} GB disk${data.recommended_specs.nvme_required ? " (NVMe)" : ""}\n`
        )
        if (data.our_pick) {
          const p = data.our_pick
          const deal = formatDeal(p)
          output.write(
            `Our pick: ${p.provider} ${p.plan} — ${usd(p.price_usd_month)}/mo (2-yr avg ${usd(p.two_year_avg_usd_month)}/mo${deal ? `, ${deal}` : ""})\n`
          )
          if (p.provider_page) output.write(`Details & deal: ${p.provider_page}\n`)
          output.write("\n")
        }
        const fitting = data.top_fitting_plans ?? []
        const hasDeals = fitting.some((p) => formatDeal(p))
        const headers = hasDeals
          ? ["Plan", "RAM", "CPU", "Listed", "2-Yr Avg", "Deal"]
          : ["Plan", "RAM", "CPU", "Listed", "2-Yr Avg"]
        const rows = fitting.map((p) => {
          const base = [
            `${p.provider} ${p.plan}`,
            `${p.ram_gb} GB`,
            `${p.vcpu} vCPU`,
            `${usd(p.price_usd_month)}/mo`,
            `${usd(p.two_year_avg_usd_month)}/mo`,
          ]
          return hasDeals ? [...base, formatDeal(p) || "–"] : base
        })
        output.write(`${renderTable(headers, rows, new Set([1, 2, 3, 4]))}\n`)
        output.write(`\nSource: ${data.source}\n`)
        return 0
      }

      case "changes": {
        const args = {
          ...(opts.provider && { provider: opts.provider }),
          days: numArg(opts, "days"),
        }
        data = await callTool("price_changes", args, callOpts)
        if (opts.json || data.error) return printJsonOrError(data)
        const rows = (data.changes ?? []).slice(0, 20).map((c) => {
          const delta =
            c.before_usd_month > 0
              ? Math.round(((c.after_usd_month - c.before_usd_month) / c.before_usd_month) * 100)
              : 0
          return [
            c.day,
            `${c.provider} ${c.plan}`,
            usd(c.before_usd_month),
            usd(c.after_usd_month),
            `${delta > 0 ? "+" : ""}${delta}%`,
          ]
        })
        output.write(`${renderTable(["Date", "Plan", "Before", "After", "Change"], rows, new Set([2, 3, 4]))}\n`)
        output.write(`\nSource: ${data.source}\n`)
        return 0
      }

      case "index": {
        data = await callTool("vps_price_index", {}, callOpts)
        if (opts.json || data.error) return printJsonOrError(data)
        output.write(
          `VPS Scouter Price Index (${data.plans} plans across ${data.providers} providers)\n` +
            `Median per GB RAM: ${usd(data.median_usd_per_gb_ram)}/mo · Median per vCPU: ${usd(data.median_usd_per_vcpu)}/mo\n\n`
        )
        for (const finding of data.findings ?? []) {
          output.write(`- ${finding}\n`)
        }
        output.write(`\nSources: ${(data.sources ?? []).join(", ")}\n`)
        return 0
      }

      default:
        error.write(`Unknown command "${command}". Run with --help for usage.\n`)
        return 1
    }
  } catch (err) {
    error.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`)
    return 1
  }
}

import { tools } from "./tools.mjs"

const handlers = {
  find_cheapest_vps(args) {
    if (args.managed && args.windows) throw new Error("Choose either Windows or managed VPS plans.")
    if (args.unlimited_bandwidth && (args.windows || args.managed)) {
      throw new Error("Unlimited bandwidth filtering requires a self-managed Linux plan.")
    }
    return ["plans", args]
  },
  list_providers: (args) => ["providers", args],
  get_provider_plans: ({ provider, ...query }) => [`providers/${segment(provider)}`, query],
  compare_providers: (args) => ["compare", args],
  recommend_vps_for_use_case: ({ use_case, ...query }) => [`use-cases/${segment(use_case)}`, query],
  price_changes: (args) => ["price-changes", args],
  vps_price_index: () => ["price-index", {}],
}

function segment(value) {
  if (value === "." || value === ".." || /[/\\]/.test(value)) throw new Error("Expected a name or slug")
  return encodeURIComponent(value)
}

export function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function validate(schema, args) {
  if (!isObject(args)) throw new Error("Expected a tool arguments object")
  for (const key of schema.required ?? []) {
    if (!Object.hasOwn(args, key)) throw new Error(`Missing argument: ${key}`)
  }
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(schema.properties, key)) throw new Error(`Unknown argument: ${key}`)
    const { type, minimum, maximum } = schema.properties[key]
    const valid =
      type === "integer"
        ? Number.isSafeInteger(value) && value >= minimum && value <= maximum
        : type === "number"
          ? Number.isFinite(value)
          : type === "string"
            ? typeof value === "string" && value.trim().length > 0
            : type === "boolean" && typeof value === "boolean"
    if (!valid)
      throw new Error(
        `Invalid ${key}: expected ${type}${minimum === undefined ? "" : ` between ${minimum} and ${maximum}`}`,
      )
  }
}

export function toolUrl(name, args) {
  const tool = tools.find((t) => t.name === name)
  if (!tool) throw new Error(`Unknown tool: ${name}`)
  validate(tool.inputSchema, args)
  const [route, query] = handlers[name](args)
  const url = new URL(`https://vpsscouter.com/api/v1/${route}`)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
  return url
}

export async function readData(url, fetchImpl) {
  const response = await fetchImpl(url.href, {
    method: "GET",
    headers: { Accept: "application/json, application/problem+json" },
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  })
  const data = await response.json().catch(() => null)
  if (!response.ok)
    return { error: data?.detail || data?.title || `HTTP ${response.status}`, code: data?.code ?? response.status }
  if (!isObject(data)) throw new Error("Invalid JSON object from VPS Scouter")
  return data
}

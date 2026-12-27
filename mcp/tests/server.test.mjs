import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { runCli } from "../src/bridge.mjs"
import { handleMessage } from "../src/server.mjs"

const routes = [
  ["find_cheapest_vps", { min_ram_gb: 4, managed: false, limit: 2 }, "plans?min_ram_gb=4&managed=false&limit=2"],
  ["list_providers", { cursor: "a+b/=" }, "providers?cursor=a%2Bb%2F%3D"],
  ["get_provider_plans", { provider: "Oracle Cloud", limit: 3 }, "providers/Oracle%20Cloud?limit=3"],
  ["compare_providers", { provider_a: "a", provider_b: "b" }, "compare?provider_a=a&provider_b=b"],
  ["recommend_vps_for_use_case", { use_case: "n8n", limit: 1 }, "use-cases/n8n?limit=1"],
  ["price_changes", { days: 30, provider: "hetzner" }, "price-changes?days=30&provider=hetzner"],
  ["vps_price_index", {}, "price-index"],
]
const call = (name, args, fetchImpl) =>
  handleMessage({ jsonrpc: "2.0", id: "a", method: "tools/call", params: { name, arguments: args } }, fetchImpl)

test("default binary initializes, discovers tools and pings offline", () => {
  const input = [
    "{",
    ...["initialize", "notifications/initialized", "tools/list", "ping", "unknown"].map((method, id) =>
      JSON.stringify({
        jsonrpc: "2.0",
        method,
        id: id === 1 ? undefined : id,
        params: { protocolVersion: "2025-03-26" },
      }),
    ),
  ].join("\n")
  const proc = spawnSync(process.execPath, [fileURLToPath(new URL("../bin/cli.mjs", import.meta.url))], {
    input,
    encoding: "utf8",
    timeout: 5000,
    env: { ...process.env, VPSSCOUTER_MCP_URL: "" },
  })
  assert.equal(proc.status, 0, proc.stderr)
  const replies = proc.stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
  assert.equal(replies.length, 5)
  const byId = (id) => replies.find((r) => r.id === id)
  assert.equal(byId(null).error.code, -32700)
  assert.equal(byId(0).result.protocolVersion, "2025-03-26")
  assert.deepEqual(byId(0).result.capabilities, { tools: {} })
  assert.deepEqual(
    byId(2).result.tools.map((t) => t.name),
    routes.map(([name]) => name),
  )
  assert.deepEqual(byId(3).result, {})
  assert.equal(byId(4).error.code, -32601)
})
for (const [name, args, route] of routes) {
  test(`${name} issues one public GET and preserves the payload`, async () => {
    let calls = 0
    const data = { next_cursor: "next", items: [1] }
    const result = await call(name, args, async (url, init) => {
      calls++
      assert.equal(url, `https://vpsscouter.com/api/v1/${route}`)
      assert.equal(init.method, "GET")
      assert.equal(init.body, undefined)
      return Response.json(data)
    })
    assert.equal(calls, 1)
    assert.deepEqual(result.result.structuredContent, data)
    assert.deepEqual(JSON.parse(result.result.content[0].text), data)
  })
}
test("invalid arguments fail before network access", async () => {
  let requests = 0
  for (const [name, args] of [
    ["constructor", {}],
    ["list_providers", { toString: "no" }],
    ["get_provider_plans", { provider: ".." }],
    ["compare_providers", { provider_a: "a" }],
    ["price_changes", { days: 36501 }],
    ["list_providers", { limit: 1.5 }],
    ["find_cheapest_vps", { limit: 26 }],
    ["find_cheapest_vps", { nvme: "true" }],
    ["find_cheapest_vps", { managed: true, windows: true }],
    ["vps_price_index", null],
    ["recommend_vps_for_use_case", { use_case: " " }],
  ]) {
    const result = await call(name, args, () => {
      requests++
    })
    assert.equal(result.error.code, -32602)
  }
  assert.equal(requests, 0)
})
test("REST problems, invalid responses and connection failures are tool errors", async () => {
  for (const fetchImpl of [
    async () => Response.json({ detail: "Slow down" }, { status: 429 }),
    async () => new Response("oops"),
    async () => {
      throw new Error("offline")
    },
  ]) {
    const { result } = await call("list_providers", {}, fetchImpl)
    assert.equal(result.isError, true)
    assert.ok(result.structuredContent.error)
  }
})
test("CLI uses REST by default and keeps JSON errors scriptable", async () => {
  let output = ""
  const code = await runCli(["cheapest", "--eu", "--limit", "1", "--json"], {
    fetchImpl: async (url) => {
      assert.equal(url, "https://vpsscouter.com/api/v1/plans?location=europe&limit=1")
      return Response.json({ detail: "Retry later", code: "busy" }, { status: 503 })
    },
    output: {
      write: (s) => {
        output += s
      },
    },
  })
  assert.equal(code, 1)
  assert.deepEqual(JSON.parse(output), { error: "Retry later", code: "busy" })
})

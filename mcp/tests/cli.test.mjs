import assert from "node:assert/strict"
import { PassThrough } from "node:stream"
import test from "node:test"
import { DEFAULT_ENDPOINT, runCli as cli, runStdioBridge as bridge } from "../src/bridge.mjs"

// Exercise the explicit HTTP endpoint compatibility mode.
const runCli = (args, options) => cli(args, {endpoint: DEFAULT_ENDPOINT, ...options})
const runStdioBridge = options => bridge({endpoint: DEFAULT_ENDPOINT, ...options})

function mockFetch(handler) {
  return async (_url, init) => {
    const body = JSON.parse(init.body)
    const res = handler(body)
    if (res === null) return new Response(null, { status: 202 })
    return new Response(JSON.stringify(res), { status: 200, headers: { "Content-Type": "application/json" } })
  }
}

test("stdio bridge forwards JSON-RPC requests and skips 202 notifications", async () => {
  const input = new PassThrough()
  const output = new PassThrough()
  const chunks = []
  output.on("data", (chunk) => chunks.push(chunk.toString()))

  const fetchImpl = mockFetch((msg) => {
    if (msg.method === "notifications/initialized") return null
    if (msg.method === "initialize") {
      return { jsonrpc: "2.0", id: msg.id, result: { serverInfo: { name: "vps-scouter" } } }
    }
    return { jsonrpc: "2.0", id: msg.id, result: { ok: true } }
  })

  const bridgeDone = runStdioBridge({ input, output, fetchImpl })
  input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" })}\n`)
  input.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`)
  input.end()
  await bridgeDone

  const lines = chunks
    .join("")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
  assert.equal(lines.length, 1)
  assert.equal(lines[0].id, 1)
  assert.equal(lines[0].result.serverInfo.name, "vps-scouter")
})

test("stdio bridge returns JSON-RPC error when upstream fails", async () => {
  const input = new PassThrough()
  const output = new PassThrough()
  const chunks = []
  output.on("data", (chunk) => chunks.push(chunk.toString()))

  const fetchImpl = async () => new Response("Service unavailable", { status: 503 })

  const bridgeDone = runStdioBridge({ input, output, fetchImpl })
  input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list" })}\n`)
  input.end()
  await bridgeDone

  const reply = JSON.parse(chunks.join("").trim())
  assert.equal(reply.id, 9)
  assert.equal(reply.error.code, -32603)
  assert.equal(reply.error.message.includes("503"), true)
})

test("CLI cheapest parses flags and renders formatted table", async () => {
  let receivedArgs
  const fetchImpl = mockFetch((msg) => {
    receivedArgs = msg.params.arguments
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        structuredContent: {
          matching_plans: 1,
          source: "https://vpsscouter.com/cheapest-vps",
          plans: [
            {
              provider: "OVHcloud",
              plan: "VPS-1",
              ram_gb: 4,
              vcpu: 2,
              storage_gb: 40,
              storage_type: "nvme",
              price_usd_month: 5.35,
              two_year_avg_usd_month: 5.35,
              term_months: 1,
            },
          ],
        },
      },
    }
  })

  const out = []
  const code = await runCli(["cheapest", "--ram", "4", "--eu", "--monthly", "--nvme"], {
    fetchImpl,
    output: { write: (s) => out.push(s) },
    error: { write: () => {} },
  })
  assert.equal(code, 0)
  assert.deepEqual(receivedArgs, {
    min_ram_gb: 4,
    location: "europe",
    billed_monthly: true,
    nvme: true,
  })
  const text = out.join("")
  assert.equal(text.includes("OVHcloud VPS-1"), true)
  assert.equal(text.includes("$5.35/mo"), true)
})

test("CLI compare supports --json output", async () => {
  const fetchImpl = mockFetch((msg) => ({
    jsonrpc: "2.0",
    id: msg.id,
    result: {
      structuredContent: {
        verdict: ["Hetzner is cheaper."],
        comparison_page: "https://vpsscouter.com/compare/digitalocean-vs-hetzner",
      },
    },
  }))

  const out = []
  const code = await runCli(["compare", "hetzner", "digitalocean", "--json"], {
    fetchImpl,
    output: { write: (s) => out.push(s) },
    error: { write: () => {} },
  })
  assert.equal(code, 0)
  const parsed = JSON.parse(out.join(""))
  assert.equal(parsed.comparison_page, "https://vpsscouter.com/compare/digitalocean-vs-hetzner")
})

test("CLI use-case and cheapest display active discount and coupon codes", async () => {
  const fetchImpl = mockFetch((msg) => {
    if (msg.params.name === "recommend_vps_for_use_case") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          structuredContent: {
            use_case: "n8n",
            source: "https://vpsscouter.com/best-vps-for/n8n",
            recommended_specs: { vcpu: 2, ram_gb: 4, storage_gb: 20, nvme_required: false },
            our_pick: {
              provider: "Hostinger",
              plan: "KVM 2",
              ram_gb: 8,
              vcpu: 2,
              price_usd_month: 8.79,
              two_year_avg_usd_month: 8.79,
              discount_percent: 10,
              coupon_code: "VPSSCOUTER",
              provider_page: "https://vpsscouter.com/vps/hostinger",
            },
            top_fitting_plans: [
              {
                provider: "Hostinger",
                plan: "KVM 2",
                ram_gb: 8,
                vcpu: 2,
                price_usd_month: 8.79,
                two_year_avg_usd_month: 8.79,
                discount_percent: 10,
                coupon_code: "VPSSCOUTER",
                provider_page: "https://vpsscouter.com/vps/hostinger",
              },
            ],
          },
        },
      }
    }
    return { jsonrpc: "2.0", id: msg.id, result: { structuredContent: {} } }
  })

  const out = []
  const code = await runCli(["use-case", "n8n"], {
    fetchImpl,
    output: { write: (s) => out.push(s) },
    error: { write: () => {} },
  })
  assert.equal(code, 0)
  const text = out.join("")
  assert.equal(text.includes("10% off (VPSSCOUTER)"), true)
  assert.equal(text.includes("https://vpsscouter.com/vps/hostinger"), true)
})

test("CLI cheapest --managed forwards managed flag", async () => {
  let receivedArgs
  const fetchImpl = mockFetch((msg) => {
    receivedArgs = msg.params.arguments
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        structuredContent: {
          management: "managed",
          matching_plans: 1,
          source: "https://vpsscouter.com/managed-vps",
          plans: [
            {
              provider: "ScalaHosting",
              plan: "Build #1",
              ram_gb: 4,
              vcpu: 2,
              storage_gb: 50,
              storage_type: "nvme",
              price_usd_month: 29.95,
              two_year_avg_usd_month: 42.45,
              term_months: 12,
            },
          ],
        },
      },
    }
  })

  const out = []
  const code = await runCli(["cheapest", "--ram", "4", "--managed"], {
    fetchImpl,
    output: { write: (s) => out.push(s) },
    error: { write: () => {} },
  })
  assert.equal(code, 0)
  assert.deepEqual(receivedArgs, { min_ram_gb: 4, managed: true })
  const text = out.join("")
  assert.equal(text.includes("ScalaHosting Build #1"), true)
  assert.equal(text.includes("https://vpsscouter.com/managed-vps"), true)
})

test("CLI rejects invalid numbers before sending a broader request", async () => {
  for (const [command, flag, value] of [
    [["cheapest"], "--ram", " "],
    [["cheapest"], "--cpu", "two"],
    [["cheapest"], "--storage", "Infinity"],
    [["cheapest"], "--max-price", "abc"],
    [["cheapest"], "--limit", "26"],
    [["use-case", "n8n"], "--limit", "1.5"],
    [["changes"], "--days", ""],
  ]) {
    let calls = 0
    const errors = []
    const code = await runCli([...command, flag, value], {
      fetchImpl: mockFetch(() => {
        calls++
        return null
      }),
      error: { write: (s) => errors.push(s) },
      output: { write: () => assert.fail("Unexpected CLI output") },
    })
    assert.equal(calls, 0, flag)
    assert.equal(code, 1)
    assert.ok(errors.join("").includes(flag))
  }
})

test("CLI provider distinguishes missing and zero renewal prices", async () => {
  const plans = [
    { plan: "Missing", renewal_usd_month: null },
    { plan: "Zero", renewal_usd_month: 0 },
    { plan: "Published", renewal_usd_month: 9.5 },
  ]
  const out = []
  const code = await runCli(["provider", "example"], {
    fetchImpl: mockFetch(() => ({ result: { structuredContent: { plans } } })),
    output: { write: (s) => out.push(s) },
  })
  assert.equal(code, 0)
  assert.match(out.join(""), /^Missing.*unknown$/m)
  assert.match(out.join(""), /^Zero.*\$0\.00\/mo$/m)
  assert.match(out.join(""), /^Published.*\$9\.50\/mo$/m)
})

for (const command of ["changes", "index"]) {
  test(`CLI ${command} propagates structured errors in text and JSON modes`, async () => {
    const data = { error: "No data available", code: "unavailable" }
    for (const json of [false, true]) {
      const out = []
      const errors = []
      const code = await runCli(json ? [command, "--json"] : [command], {
        fetchImpl: mockFetch(() => ({ result: { structuredContent: data } })),
        output: { write: (s) => out.push(s) },
        error: { write: (s) => errors.push(s) },
      })
      assert.equal(code, 1)
      if (json) assert.deepEqual(JSON.parse(out.join("")), data)
      else assert.equal(out.join(""), "")
      assert.equal(errors.join(""), json ? "" : `${data.error}\n`)
    }
  })
}

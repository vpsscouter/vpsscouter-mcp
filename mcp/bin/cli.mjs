#!/usr/bin/env node
import { runCli, runStdioBridge } from "../src/bridge.mjs"

const args = process.argv.slice(2)
const endpoint = process.env.VPSSCOUTER_MCP_URL || "https://vpsscouter.com/mcp"

if (args.length === 0 || args[0] === "stdio") {
  await runStdioBridge({ endpoint })
} else {
  const code = await runCli(args, { endpoint })
  if (code !== 0) process.exitCode = code
}

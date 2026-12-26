#!/usr/bin/env node
import { createRequire } from "node:module"
import { runCli } from "@vpsscouter/mcp"

const HELP_TITLE = /^.*\n/
const STDIO_USAGE = /^.*Start MCP stdio bridge.*\n/m

const require = createRequire(import.meta.url)
const args = process.argv.slice(2)
const [command] = args

if (command === "-v" || command === "--version") {
  const { version } = require("../package.json")
  process.stdout.write(`${version}\n`)
} else if (!command || command === "-h" || command === "--help" || command === "help") {
  process.exitCode = await runCli(["--help"], {
    output: {
      write: (help) =>
        process.stdout.write(
          help
            .replace(HELP_TITLE, "VPS Scouter CLI\n")
            .replace(STDIO_USAGE, "")
            .replaceAll("npx -y @vpsscouter/mcp", "npx -y @vpsscouter/cli")
        ),
    },
  })
} else {
  process.exitCode = await runCli(args, { endpoint: process.env.VPSSCOUTER_MCP_URL || undefined })
}

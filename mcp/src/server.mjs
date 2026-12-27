import { createRequire } from "node:module"
import { isObject, readData, toolUrl } from "./rest.mjs"
import { tools } from "./tools.mjs"

export const PACKAGE_VERSION = createRequire(import.meta.url)("../package.json").version
const protocols = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]

export async function handleMessage(message, fetchImpl = fetch) {
  const id = message?.id
  const error = (code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } })
  const reply = (result) => ({ jsonrpc: "2.0", id, result })
  if (!isObject(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return error(-32600, "Invalid request")
  }
  if (id === undefined) return null
  if (typeof id !== "string" && !Number.isSafeInteger(id)) return { ...error(-32600, "Invalid request"), id: null }
  const { params = {} } = message
  if (!isObject(params)) return error(-32602, "Invalid params")
  switch (message.method) {
    case "initialize":
      return reply({
        protocolVersion: protocols.includes(params.protocolVersion) ? params.protocolVersion : protocols[0],
        capabilities: { tools: {} },
        serverInfo: { name: "vps-scouter", version: PACKAGE_VERSION },
      })
    case "ping":
      return reply({})
    case "tools/list":
      return reply({ tools })
    case "tools/call": {
      let url
      try {
        url = toolUrl(params.name, params.arguments === undefined ? {} : params.arguments)
      } catch (err) {
        return error(-32602, err.message)
      }
      let data
      try {
        data = await readData(url, fetchImpl)
      } catch (err) {
        data = { error: err.message || "VPS Scouter request failed" }
      }
      return reply({
        content: [{ type: "text", text: JSON.stringify(data) }],
        structuredContent: data,
        isError: Boolean(data.error),
      })
    }
    default:
      return error(-32601, "Method not found")
  }
}

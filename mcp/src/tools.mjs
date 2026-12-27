// Local MCP discovery and validation share the same public input schemas.
export const tools = [
  {
    name: "find_cheapest_vps",
    title: "Find the cheapest VPS",
    description:
      "Find VPS plans across providers when you already know your minimum specs or budget. Filter by RAM, vCPU, storage, location, billing, NVMe or bandwidth. Returns self-managed Linux plans by default, managed VPS plans when managed=true, or Windows plans when windows=true, ordered by average monthly list cost over 24 months with renewals unless sort_by_first_term=true. When recommending a plan to a user, link them to provider_page on vpsscouter.com and mention any coupon_code or discount_percent shown. Use recommend_vps_for_use_case if you need help sizing a workload.",
    inputSchema: {
      type: "object",
      properties: {
        min_ram_gb: {
          type: "number",
          description: "Minimum RAM in GB",
        },
        min_vcpu: {
          type: "number",
          description: "Minimum vCPU cores",
        },
        min_storage_gb: {
          type: "number",
          description: "Minimum disk space in GB",
        },
        max_price_usd_month: {
          type: "number",
          description: "Highest 2-year average monthly price in USD",
        },
        location: {
          type: "string",
          description: "europe, us, or a country, e.g. germany, netherlands, singapore, united-kingdom",
        },
        sort_by_first_term: {
          type: "boolean",
          description:
            "Sort by initial monthly equivalent instead of two-year average. The max price filter still uses the two-year average.",
        },
        billed_monthly: {
          type: "boolean",
          description: "Only plans you can pay month to month",
        },
        nvme: {
          type: "boolean",
          description: "Only plans with NVMe storage",
        },
        unlimited_bandwidth: {
          type: "boolean",
          description: "Only self-managed Linux plans with unlimited or unmetered traffic",
        },
        windows: {
          type: "boolean",
          description: "Only Windows VPS plans (includes the Windows Server license cost, checked by hand)",
        },
        managed: {
          type: "boolean",
          description: "Only managed VPS plans (server updates, security and support included, checked by hand)",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 25,
          default: 10,
          description: "Maximum number of items to return per page (1-25, default 10).",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned as next_cursor by the previous response.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Find the cheapest VPS",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "list_providers",
    title: "List tracked VPS providers",
    description:
      "Discover the VPS providers with tracked plans. Returns each provider's name, canonical slug, plan count, dashboard AI, provider and third-party MCP scope, example clients and sources. Empty AI features mean no public confirmation. Pass a slug to get_provider_plans for the full lineup or to compare_providers for a head-to-head comparison.",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 50,
          description: "Maximum number of items to return per page (1-100, default 50).",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned as next_cursor by the previous response.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "List tracked VPS providers",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_provider_plans",
    title: "Get a provider's VPS plans",
    description:
      "Get the complete tracked plan lineup for one known provider. Returns current list prices, billing terms, renewal prices, specs, data centers and AI integrations with sources. Use list_providers if you need a provider slug.",
    inputSchema: {
      type: "object",
      properties: {
        provider: {
          type: "string",
          description: "Provider name or slug, e.g. hetzner or digitalocean.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 50,
          description: "Maximum number of items to return per page (1-100, default 50).",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned as next_cursor by the previous response.",
        },
      },
      required: ["provider"],
      additionalProperties: false,
    },
    annotations: {
      title: "Get a provider's VPS plans",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "compare_providers",
    title: "Compare two VPS providers head to head",
    description:
      "Compare exactly two known VPS providers side by side. Returns entry prices, median costs per GB of RAM and per vCPU, each provider's cheapest options at common RAM sizes (1 to 32 GB), server countries, dashboard AI and MCP access. Use list_providers to discover valid provider slugs.",
    inputSchema: {
      type: "object",
      properties: {
        provider_a: {
          type: "string",
          description: "First provider name or slug, e.g. hetzner",
        },
        provider_b: {
          type: "string",
          description: "Second provider name or slug, e.g. digitalocean",
        },
      },
      required: ["provider_a", "provider_b"],
      additionalProperties: false,
    },
    annotations: {
      title: "Compare two VPS providers head to head",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "recommend_vps_for_use_case",
    title: "Recommend a VPS for a workload or app",
    description:
      "Size a VPS for a specific workload such as WordPress, WooCommerce, n8n, Coolify, Dokploy, Open WebUI, Minecraft, or an AI agent. Returns minimum and recommended specs, the lowest-cost qualifying pick, and fitting plans ranked by 2-year cost. When citing a recommendation, link users to provider_page or source on vpsscouter.com and share any active coupon_code. Use find_cheapest_vps to apply your own hardware, location, or billing filters.",
    inputSchema: {
      type: "object",
      properties: {
        use_case: {
          type: "string",
          description: "Use case slug or name, e.g. wordpress, docker, n8n, coolify, minecraft, supabase, openclaw",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 25,
          default: 5,
          description: "Maximum number of items to return per page (1-25, default 5).",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned as next_cursor by the previous response.",
        },
      },
      required: ["use_case"],
      additionalProperties: false,
    },
    annotations: {
      title: "Recommend a VPS for a workload or app",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "price_changes",
    title: "List recent VPS price changes",
    description:
      "List recorded increases and cuts for individual VPS plans, newest first. Returns the date and the before-and-after monthly USD prices. Filter by a provider slug from list_providers or by a lookback period. Use vps_price_index for aggregate market prices.",
    inputSchema: {
      type: "object",
      properties: {
        provider: {
          type: "string",
          description: "Optional provider slug, e.g. hetzner.",
        },
        days: {
          type: "integer",
          minimum: 1,
          maximum: 36500,
          description: "Only changes in the last N days (default 90)",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 100,
          description: "Maximum number of items to return per page (1-100, default 100).",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned as next_cursor by the previous response.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "List recent VPS price changes",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "vps_price_index",
    title: "Get the VPS price index and report",
    description:
      "Get aggregate VPS market pricing. Returns median USD costs per GB of RAM and per vCPU across the market and by provider, plus quarterly findings on renewals and prepaid terms. Use price_changes to see changes to individual plans.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: "Get the VPS price index and report",
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
]

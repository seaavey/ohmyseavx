#!/usr/bin/env bun
/**
 * Phase 6 contract check: do the JSON fields the backend emits for the `worker`
 * object match the fields the frontend type consumes?
 *
 * This is the check that catches a contract mismatch between two independently
 * written halves. It parses both sources rather than trusting either report.
 *
 * Usage: bun docs/evaluations/phase-6/evidence/contract-check.mjs <target-tree>
 */

import { readFile } from "node:fs/promises"
import { join } from "node:path"

const root = process.argv[2]
if (!root) {
  console.error("usage: contract-check.mjs <target-tree>")
  process.exit(2)
}

const backendPath = join(root, "backend/internal/api/admin_billing_handlers.go")
const frontendPath = join(root, "frontend/src/lib/admin-health.ts")
const pagePath = join(root, "frontend/src/pages/admin-health.tsx")

/** Extract `json:"..."` tags from the Go struct named `name`. */
function goJSONFields(source, name) {
  const start = source.indexOf(`type ${name} struct {`)
  if (start === -1) return null
  const end = source.indexOf("\n}", start)
  const block = source.slice(start, end)
  const fields = [...block.matchAll(/json:"([^",]+)"/g)].map((m) => m[1])
  return new Set(fields)
}

/** Extract the property names of the exported interface `name`. */
function tsInterfaceFields(source, name) {
  const start = source.indexOf(`export interface ${name} {`)
  if (start === -1) return null
  const end = source.indexOf("\n}", start)
  const block = source.slice(start, end)
  const fields = [...block.matchAll(/^\s{2}([a-z_][a-z0-9_]*)\??\s*:/gim)].map((m) => m[1])
  return new Set(fields)
}

const [backend, frontend, page] = await Promise.all([
  readFile(backendPath, "utf8"),
  readFile(frontendPath, "utf8"),
  readFile(pagePath, "utf8"),
])

const failures = []
const check = (label, condition, detail) => {
  if (!condition) failures.push(`${label}: ${detail}`)
  console.log(`${condition ? "ok  " : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`)
}

const serverFields = goJSONFields(backend, "WorkerHealth")
const clientFields = tsInterfaceFields(frontend, "WorkerHealth")
const healthFields = goJSONFields(backend, "AdminHealthInfo")

check("backend defines WorkerHealth", serverFields !== null, serverFields ? [...serverFields].join(", ") : "struct missing")
check("frontend defines WorkerHealth", clientFields !== null, clientFields ? [...clientFields].join(", ") : "interface missing")
check("AdminHealthInfo carries the worker object", healthFields?.has("worker") === true, "")

if (serverFields && clientFields) {
  const missingOnClient = [...serverFields].filter((f) => !clientFields.has(f))
  const missingOnServer = [...clientFields].filter((f) => !serverFields.has(f))
  check("every server field is consumed by the client", missingOnClient.length === 0, `server-only: ${missingOnClient.join(", ") || "none"}`)
  check("every client field is produced by the server", missingOnServer.length === 0, `client-only: ${missingOnServer.join(", ") || "none"}`)
}

check("background_workers is still emitted", healthFields?.has("background_workers") === true, "")
check("the page renders the helper's verdict", /getWorkerStatusInfo\(/.test(page), "")

// The tile must take its tone from the server's verdict. Slice the card block so a
// hardcoded tone elsewhere on the page cannot mask one here.
const tileStart = page.indexOf('label="Worker Background"')
const tile = tileStart === -1 ? "" : page.slice(tileStart, tileStart + 800)
check("the worker tile exists", tileStart !== -1, "")
check("the worker tile uses the verdict's tone", /tone=\{workerInfo\.tone\}/.test(tile), "")
check(
  "the worker tile does not hardcode a tone",
  tile !== "" && !/tone="(success|warning|danger|neutral)"/.test(tile),
  /tone="(success|warning|danger|neutral)"/.exec(tile)?.[0] ?? "",
)

if (failures.length > 0) {
  console.error(`\n${failures.length} contract mismatch(es).`)
  process.exit(1)
}
console.log("\ncontract fields agree.")

// @harpd/agent-transaction-audit-schema
// Canonical, protocol-agnostic audit record for agent payments.
// Normalizes x402 / MPP / AP2 payments into one schema and validates it.
// Zero runtime dependencies. This is the backbone for compliance + audit.

export const SCHEMA_VERSION = '0.1.0'

// The single canonical record. Every payment an agent makes or receives should
// be reducible to one of these so dashboards, alerts, and compliance all agree.
export const AUDIT_RECORD_SCHEMA = {
  type: 'object',
  required: ['id', 'protocol', 'direction', 'actor', 'counterparty', 'asset', 'amount', 'status', 'timestamp'],
  properties: {
    id: { type: 'string' },
    protocol: { type: 'string', enum: ['x402', 'mpp', 'ap2', 'other'] },
    direction: { type: 'string', enum: ['outbound', 'inbound'] },
    actor: { type: 'object', required: ['id'], properties: { id: { type: 'string' }, type: { type: 'string' } } },
    counterparty: { type: 'object', required: ['id'], properties: { id: { type: 'string' }, type: { type: 'string' } } },
    asset: { type: 'string' }, // CAIP-19, e.g. 'eip155:8453/erc20:0xUSDC'
    amount: { type: 'number' },
    amountUnit: { type: 'string', enum: ['usd', 'micro-usd', 'wei', 'raw'] },
    status: { type: 'string', enum: ['required', 'pending', 'settled', 'failed', 'refunded'] },
    timestamp: { type: 'string' }, // ISO8601
    txHash: { type: 'string' },
    resource: { type: 'string' }, // what was paid for (URL / tool name)
    evidence: { type: 'object' }, // protocol-specific proof (signature, receipt)
    metadata: { type: 'object' },
  },
}

function rid(prefix = 'aud') {
  // Not cryptographic — just a stable, collision-resistant-enough id.
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10)
}

function coerceAmount(amount, unit) {
  const n = Number(amount)
  if (!Number.isFinite(n)) return { amount: null, amountUnit: unit || 'raw' }
  return { amount: n, amountUnit: unit || 'raw' }
}

/**
 * Convert a raw protocol payment into a canonical AuditRecord.
 * @param {{ protocol: string, raw?: any, direction?: string, actor?: any, counterparty?: any, status?: string }} input
 * @returns {object} AuditRecord
 */
export function normalizePayment({ protocol, raw = {}, direction = 'outbound', actor = {}, counterparty = {}, status = 'settled' }) {
  const lower = String(protocol || 'other').toLowerCase()
  const proto = ['x402', 'mpp', 'ap2'].includes(lower) ? lower : 'other'

  // Each protocol exposes amount/asset slightly differently; normalize the common ones.
  let asset = raw.asset || raw.token || raw.assetId || null
  let amount = raw.amount ?? raw.price ?? raw.value ?? null
  let unit = raw.amountUnit || raw.unit || 'raw'
  let txHash = raw.txHash || raw.transaction || raw.tx || raw.hash || null
  let resource = raw.resource || raw.url || raw.tool || raw.endpoint || null

  if (proto === 'x402') {
    asset = asset || raw.accepts?.[0]?.asset || raw.payment?.asset || null
    amount = amount ?? raw.accepts?.[0]?.price ?? raw.payment?.amount ?? null
    txHash = txHash || raw.payment?.transaction || null
  }

  const { amount: amt, amountUnit } = coerceAmount(amount, unit)
  return {
    id: rid('aud'),
    protocol: proto,
    direction,
    actor: { id: actor.id || 'unknown', type: actor.type || 'agent' },
    counterparty: { id: counterparty.id || 'unknown', type: counterparty.type || 'service' },
    asset,
    amount: amt,
    amountUnit,
    status,
    timestamp: raw.timestamp || new Date().toISOString(),
    txHash,
    resource,
    evidence: raw.evidence || raw.payment || raw.receipt || null,
    metadata: raw.metadata || {},
  }
}

/**
 * Validate an AuditRecord against AUDIT_RECORD_SCHEMA. Tiny zero-dep validator.
 * @param {object} record
 * @returns {{ ok: true } | { ok: false, errors: string[] }}
 */
export function validateAuditRecord(record) {
  const errors = []
  const req = AUDIT_RECORD_SCHEMA.required
  if (typeof record !== 'object' || record === null) return { ok: false, errors: ['record must be an object'] }
  for (const k of req) if (record[k] === undefined || record[k] === null) errors.push('missing required field: ' + k)
  const props = AUDIT_RECORD_SCHEMA.properties
  if (record.protocol && props.protocol.enum && !props.protocol.enum.includes(record.protocol)) errors.push('protocol must be one of ' + props.protocol.enum.join(', '))
  if (record.direction && !props.direction.enum.includes(record.direction)) errors.push('direction must be one of ' + props.direction.enum.join(', '))
  if (record.status && !props.status.enum.includes(record.status)) errors.push('status must be one of ' + props.status.enum.join(', '))
  if (record.amountUnit && !props.amountUnit.enum.includes(record.amountUnit)) errors.push('amountUnit must be one of ' + props.amountUnit.enum.join(', '))
  if (record.actor && (typeof record.actor !== 'object' || !record.actor.id)) errors.push('actor.id is required')
  if (record.counterparty && (typeof record.counterparty !== 'object' || !record.counterparty.id)) errors.push('counterparty.id is required')
  if (record.amount != null && typeof record.amount !== 'number') errors.push('amount must be a number')
  return errors.length ? { ok: false, errors } : { ok: true }
}

export const __internal = { rid, coerceAmount, normalizePayment, validateAuditRecord, AUDIT_RECORD_SCHEMA }

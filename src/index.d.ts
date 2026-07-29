// Type definitions for @harpd/agent-transaction-audit-schema

export const SCHEMA_VERSION: string

export const AUDIT_RECORD_SCHEMA: {
  type: string
  required: string[]
  properties: Record<string, any>
}

export type Protocol = 'x402' | 'mpp' | 'ap2' | 'other'
export type Direction = 'outbound' | 'inbound'
export type AuditStatus = 'required' | 'pending' | 'settled' | 'failed' | 'refunded'
export type AmountUnit = 'usd' | 'micro-usd' | 'wei' | 'raw'

export interface Actor {
  id: string
  type?: string
}

export interface AuditRecord {
  id: string
  protocol: Protocol
  direction: Direction
  actor: Actor
  counterparty: Actor
  asset: string | null
  amount: number | null
  amountUnit: AmountUnit
  status: AuditStatus
  timestamp: string
  txHash?: string | null
  resource?: string | null
  evidence?: any
  metadata?: Record<string, any>
}

export interface NormalizeInput {
  protocol: string
  raw?: any
  direction?: Direction
  actor?: Partial<Actor>
  counterparty?: Partial<Actor>
  status?: AuditStatus
}

export function normalizePayment(input: NormalizeInput): AuditRecord

export function validateAuditRecord(record: any): { ok: true } | { ok: false; errors: string[] }

export const __internal: {
  rid: (prefix?: string) => string
  coerceAmount: (amount: any, unit?: string) => { amount: number | null; amountUnit: string }
  normalizePayment: typeof normalizePayment
  validateAuditRecord: typeof validateAuditRecord
  AUDIT_RECORD_SCHEMA: typeof AUDIT_RECORD_SCHEMA
}

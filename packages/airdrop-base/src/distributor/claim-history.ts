/** A successful distributor claim; amount is consumed allocation in raw units. */
export interface AllocationClaimHistoryEntry {
  id: string
  transaction: string
  recipient: string
  amount: string
  timestamp: number | null
  height: string
}

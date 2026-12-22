import type { Contract } from '../../types/database'
import { daysUntilExpiry, expiryLabel, needsRenewal } from '../../utils/contracts'
import { StatusPill } from './StatusPill'

export function ContractStatusPill({ contract }: { contract: Contract }) {
  if (needsRenewal(contract)) {
    return <StatusPill tone={daysUntilExpiry(contract) < 0 ? 'late' : 'due'}>{expiryLabel(contract)}</StatusPill>
  }
  if (contract.status === 'ACTIVO') return <StatusPill tone="paid">Vigente</StatusPill>
  return <StatusPill tone="neutral">{contract.status === 'FINALIZADO' ? 'Finalizado' : 'Cancelado'}</StatusPill>
}

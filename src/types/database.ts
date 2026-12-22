export type ActiveStatus = 'ACTIVO' | 'INACTIVO'
export type ContractStatus = 'ACTIVO' | 'FINALIZADO' | 'CANCELADO'
export type PaymentStatus = 'PAGADO' | 'PENDIENTE' | 'CANCELADO'
export type PaymentMethod = 'QR' | 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO' | ''

export interface Department {
  id: string
  name: string
  address: string
  description: string
  status: ActiveStatus | 'MANTENIMIENTO'
  rowNumber: number
}

export interface DepartmentInput {
  name: string
  address: string
  description: string
  status: Department['status']
}

export interface Tenant {
  id: string
  fullName: string
  documentId: string
  phone: string
  status: ActiveStatus
  rowNumber: number
}

export interface Contract {
  id: string
  departmentId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyAmount: number
  currency: 'BOB'
  dueRule: 'ULTIMO_DIA_MES'
  status: ContractStatus
  notes: string
  actualExitDate: string | null
  rowNumber: number
}

export interface Payment {
  id: string
  contractId: string
  period: string
  expectedAmount: number
  paidAmount: number | null
  paidAt: string | null
  method: PaymentMethod
  status: PaymentStatus
  notes: string
  rowNumber: number
}

export type DocumentType = 'FOTO' | 'CARNET_ANVERSO' | 'CARNET_REVERSO' | 'CONTRATO' | 'OTRO'

export interface TenantDocument {
  id: string
  name: string
  type: DocumentType
  mimeType: string
  size: number
  createdAt: string
  link: string
}

export interface PaymentUpdate {
  paidAmount: number | null
  paidAt: string | null
  method: PaymentMethod
  status: PaymentStatus
  notes: string
}

export interface TenantInput {
  fullName: string
  documentId: string
  phone: string
}

export interface ContractInput {
  departmentId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyAmount: number
  notes: string
}

export interface ContractRenewal {
  endDate: string
  monthlyAmount: number
}

export interface RentalDatabase {
  departments: Department[]
  tenants: Tenant[]
  contracts: Contract[]
  payments: Payment[]
}

export interface DepartmentView extends Department {
  contract: Contract | null
  tenant: Tenant | null
  payments: Payment[]
}

import type { ReactNode } from 'react'

export type Category = 'invoices' | 'receipts' | 'cash' | 'bank' | 'internal' | 'payroll'
export type Kind = 'in' | 'out'
export type Pay = 'cash' | 'card'
export type Role = 'admin' | 'client'
export type Channel = 'email' | 'sms'
export type FirmType = 'company' | 'person' | 'private'
export type Books = 'double' | 'single'
export type Program = 'omega' | 'alfa' | 'olymp'
export type Contract = 'full' | 'part' | 'deal'
export type Tone = 'green' | 'wait' | 'late' | 'grey'
export type Unit = [one: string, few: string, many: string]
export type Option<V> = [value: V, label: string, color?: string]
export type LeaveReason = 'idle' | 'closed'

export interface StoredFile {
  name: string
  type: string
  url: string | null
}

export interface Consent {
  version: string
  at: string
}

export interface Theme {
  id: string
  deep: string
  accent: string
}

export interface Doc {
  id: string
  firmId: string
  cat: Category
  kind: Kind | null
  name: string
  partner: string
  number: string
  date: string
  amount: number | null
  status: 'draft' | 'sent' | 'posted'
  by: Role
  subId: string | null
  late: boolean
  feePaid: boolean
  file: StoredFile | null
  pay: Pay | null
  card: string
  removal: string | null
  einvoice: boolean
  transferred: boolean
  at: string
  partnerIco?: string
  vs?: string
  supply?: string
  due?: string
  rate?: number | null
  xml?: boolean
  ai?: boolean
  fixed?: string
}

export type DocData = Pick<Doc, 'cat' | 'kind' | 'name' | 'partner' | 'number' | 'date' | 'amount'> & Partial<Doc>
export type Slip = DocData & Pick<Doc, 'pay' | 'card'>
export type DocForm = Omit<DocData, 'amount'> & { amount: number | string | null }

export interface MonthSum {
  income: number
  expense: number
}

export interface Flow extends MonthSum {
  result: number
  months: (MonthSum & { date: Date })[]
}

export interface Firm {
  id: string
  owner: string
  name: string
  type: FirmType
  contact: string
  email: string
  phone: string
  ico: string
  dic: string
  address: string
  vat: boolean
  card: string
  staff?: boolean
  books?: Books | null
  birth?: string
  history?: MonthSum[]
  closed?: string
}

export type NewDoc = Pick<Doc, 'cat' | 'name' | 'date'> & Partial<Doc>

export type FirmData = Pick<Firm, 'type' | 'name' | 'ico' | 'dic' | 'address' | 'vat' | 'staff' | 'books' | 'card' | 'birth'>

export type Row = [label: string, value: ReactNode]

export interface Contact {
  name: string
  email: string
  phone: string
}

export interface User extends Contact {
  id: string
  channel: Channel
  consent?: Consent
  theme?: Theme | null
  closing?: string | null
  closed?: string
}

export interface Buyer extends Contact {
  id: string
  channel: Channel
  consent?: Consent
  firm: Pick<FirmData, 'type' | 'name' | 'address'> & Partial<FirmData>
}

export interface Sub {
  id: string
  firmId: string
  period: string
  at: string
  late: boolean
  ticket: number | null
  status: 'waiting' | 'working' | 'done'
}

export interface Employee {
  id: string
  firmId: string
  name: string
  contract: Contract
  pay: number
  start: string
  end: string | null
  status: 'new' | 'active' | 'leaving' | 'left'
  birth: string
  iban: string
}

export type NewEmployee = Pick<Employee, 'name' | 'contract' | 'pay' | 'start' | 'birth' | 'iban'>

export interface PayRow {
  employeeId: string
  name: string
  contract: string
  pay: number
  work: number
  days: number
  holiday: number
  sick: number
  bonus: number
}

export interface CountedRow extends PayRow {
  gross: number
  social: number
  health: number
  tax: number
  net: number
}

interface RunBase {
  id: string
  firmId: string
  period: string
  at: string
  exported: boolean
}

export type SentRun = RunBase & { status: 'sent'; rows: PayRow[] }
export type DoneRun = RunBase & { status: 'done'; rows: CountedRow[] }
export type Run = SentRun | DoneRun

export interface ImportEntry {
  id: string
  program: Program
  ids: string[]
  at: string
}

export interface Access {
  id: string
  firmId: string
  who: Role
  text: string
  at: string
}

export interface Message {
  id: string
  firmId: string
  from: Role
  text: string
  docId?: string | null
  at: string
  read: boolean
}

export interface Note {
  id: string
  to: string
  text: string
  at: string
  read: boolean
}

export interface Invite {
  code: string
  email: string
  used: boolean
}

export interface Mail {
  id: string
  type: 'E-mail' | 'SMS'
  firmId?: string
  name?: string
  text: string
  at: string
}

export interface CartItem {
  count: number
  extras: string[]
}

export interface Cart {
  items: Partial<Record<string, CartItem>>
  express: boolean
  note: string
}

export interface OrderLine {
  id: string
  name: string
  unit: Unit | null
  count: number
  price: number
  extras: [label: string, price: number][]
  total: number
}

export interface OrderSum {
  lines: OrderLine[]
  express: boolean
  note: string
  total: number
}

export type OrderFile = StoredFile & { id: string; by: Role }

export interface Order extends OrderSum {
  id: string
  number: string
  buyerId: string
  at: string
  due: string
  status: 'new' | 'working' | 'done' | 'withdrawn'
  early: boolean
  files: OrderFile[]
  consent?: Consent
  withdrawn?: { at: string; started: boolean; refunded?: string }
}

export interface Settings {
  deadlineDay: number
  lateFee: number
  idleMinutes: number
  simDay: number | null
  marks?: Partial<Record<string, string>>
  theme?: Theme
}

export interface State {
  version: 3
  seq: number
  session: string | null
  left: LeaveReason | null
  settings: Settings
  users: User[]
  firms: Firm[]
  subs: Sub[]
  docs: Doc[]
  employees: Employee[]
  runs: Run[]
  imports: ImportEntry[]
  access: Access[]
  messages: Message[]
  notes: Note[]
  invites: Invite[]
  outbox: Mail[]
  prices: Partial<Record<string, number>>
  cart: Cart
  buyer: string | null
  buyers: Buyer[]
  orders: Order[]
}

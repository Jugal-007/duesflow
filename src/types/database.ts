export type PlanTier = 'free' | 'pro';

export type InvoiceStatus = 'paid' | 'partially_paid' | 'pending' | 'overdue';

export type MandateStatus = 'none' | 'active' | 'executed';

export type ReminderStage = 'pre_due' | 'due_smart_link' | 'overdue_37_2_g';

export interface WorkspaceSettings {
  id: string;
  business_name: string;
  plan: PlanTier;
  udyam_registered: boolean;
  udyam_number: string | null;
  current_cash_balance: number;
  rbi_bank_rate: number;
}

export interface Buyer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  gstin: string | null;
  avg_delay_days: number;
  on_time_rate: number;
  dispute_count: number;
  created_at: string;
}

export interface InvoiceDocument {
  name: string;
  type: string;
  url: string;
  uploaded_at: string;
}

export interface ReminderLog {
  stage: ReminderStage;
  channel: 'email' | 'whatsapp' | 'mailto';
  sent_at: string;
  recipient: string;
  note?: string;
}

export interface Invoice {
  id: string;
  buyer_id: string;
  invoice_no: string;
  amount: number;
  paid_amount: number;
  issue_date: string;
  credit_days: number;
  due_date: string;
  status: InvoiceStatus;
  public_token: string;
  early_discount_pct: number;
  early_discount_days: number;
  mandate_status: MandateStatus;
  documents: InvoiceDocument[];
  reminder_logs: ReminderLog[];
  created_at: string;
}

export interface DeliveryHandshake {
  id: string;
  invoice_id: string;
  photo_url: string;
  signature_data_url: string;
  gps_coords: string | null;
  verified_email: string;
  sha256_hash: string;
  verified_at: string;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  due_date: string;
}

export interface InvoiceWithRelations extends Invoice {
  buyer?: Buyer | null;
  delivery_handshake?: DeliveryHandshake | null;
}

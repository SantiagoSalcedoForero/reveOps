export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]
export type UserRole = 'admin' | 'sales' | 'viewer'
export type LeadStatus = 'visitor' | 'lead' | 'qualified' | 'converted' | 'client' | 'lost'
export type DealStage = 'quotation' | 'client_analysis' | 'poc' | 'selected' | 'vendor_creation' | 'signing' | 'paid' | 'lost'
export type AcquisitionChannel = 'seo' | 'google_ads' | 'referral' | 'whatsapp_bot' | 'direct' | 'social'
export type ActivityType = 'email_sent' | 'email_received' | 'whatsapp_message' | 'meeting_scheduled' | 'meeting_completed' | 'meeting_cancelled' | 'note' | 'document_uploaded' | 'stage_changed' | 'deal_created' | 'lead_converted' | 'score_updated' | 'quotation_uploaded'
export type ContractDuration = '3_months' | '6_months' | '1_year' | '2_years' | '3_years' | '4_years' | '5_years'
export type PaymentFrequency = 'monthly' | 'quarterly' | 'biannual' | 'annual' | 'one_time'
export type RoutingMode = 'round_robin' | 'fixed_group'
export type DocumentType = 'quotation' | 'contract' | 'poc_scope' | 'poc_results' | 'vendor_form' | 'invoice' | 'payment_proof' | 'other'
export type TicketStatus = 'open' | 'in_progress' | 'waiting_client' | 'resolved' | 'closed'
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical'

export interface Profile {
  id: string; email: string; full_name: string; avatar_url: string | null
  role: UserRole; google_calendar_connected: boolean; google_gmail_connected: boolean
  scheduling_enabled: boolean; scheduling_window_start: string; scheduling_window_end: string
  scheduling_days: number[]; created_at: string; updated_at: string
}
export interface Company {
  id: string; name: string; domain: string | null; industry: string | null
  size_range: string | null; country: string; city: string | null; website: string | null
  nit: string | null; notes: string | null; assigned_to: string | null
  created_by: string | null; auto_created: boolean; created_at: string; updated_at: string
}
export interface Lead {
  id: string; first_name: string | null; last_name: string | null; email: string | null
  phone: string | null; company_name: string | null; job_title: string | null
  industry: string | null; employee_count: string | null; has_contractors: boolean | null
  status: LeadStatus; score: number; score_breakdown: Json | null
  qualified_at: string | null; converted_at: string | null; source: AcquisitionChannel | null
  utm_source: string | null; utm_medium: string | null; utm_campaign: string | null
  utm_content: string | null; first_page_url: string | null; conversion_page_url: string | null
  conversion_trigger: string | null; ip_address: string | null; assigned_to: string | null
  company_id: string | null; lost_reason: string | null; lost_at: string | null
  created_at: string; updated_at: string
}
export interface Contact {
  id: string; lead_id: string | null; first_name: string; last_name: string | null
  email: string | null; phone: string | null; job_title: string | null; department: string | null
  company_id: string | null; assigned_to: string | null; created_by: string | null
  notes: string | null; is_primary_contact: boolean; created_at: string; updated_at: string
}
export interface Deal {
  id: string; name: string; company_id: string; primary_contact_id: string | null
  lead_id: string | null; assigned_to: string | null; created_by: string | null
  stage: DealStage; stage_entered_at: string; expected_close_date: string | null
  actual_close_date: string | null; current_value_cop: number | null
  closed_value_cop: number | null; currency: string; lost_reason_id: string | null
  lost_notes: string | null; lost_at: string | null; probability: number
  notes: string | null; created_at: string; updated_at: string
}
export interface Quotation {
  id: string; deal_id: string; version_number: number; amount_cop: number
  file_url: string; file_name: string; file_size_bytes: number | null
  notes: string | null; is_accepted: boolean; uploaded_by: string | null; created_at: string
}
export interface Activity {
  id: string; activity_type: ActivityType; lead_id: string | null
  contact_id: string | null; company_id: string | null; deal_id: string | null
  title: string; description: string | null; metadata: Json | null
  performed_by: string | null; is_bot_activity: boolean; occurred_at: string; created_at: string
}

type TableDef<T> = { Row: T; Insert: Partial<T>; Update: Partial<T>; Relationships: [] }
type ViewDef = { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown>; Relationships: [] }

export interface Database {
  public: {
    Tables: {
      profiles:   TableDef<Profile>
      companies:  TableDef<Company>
      leads:      TableDef<Lead>
      contacts:   TableDef<Contact>
      deals:      TableDef<Deal>
      quotations: TableDef<Quotation>
      activities: TableDef<Activity>
    }
    Views: {
      deals_pipeline_view:     ViewDef
      deal_stage_history_view: ViewDef
      revenue_projection_view: ViewDef
    }
    Functions: Record<string, never>
    Enums: {
      user_role: UserRole; lead_status: LeadStatus; deal_stage: DealStage
      acquisition_channel: AcquisitionChannel; activity_type: ActivityType
    }
  }
}

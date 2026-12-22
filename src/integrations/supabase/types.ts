export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agency_settings: {
        Row: {
          company_account: string | null
          company_address: string | null
          company_bank: string | null
          company_city: string | null
          company_email: string | null
          company_mb: string | null
          company_name: string | null
          company_phone: string | null
          company_pib: string | null
          company_website: string | null
          created_at: string
          hourly_cost: number
          id: string
          invoice_due_days: number
          invoice_note: string | null
          invoice_place: string | null
          invoice_signatory: string | null
          target_margin_pct: number
          user_id: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          company_account?: string | null
          company_address?: string | null
          company_bank?: string | null
          company_city?: string | null
          company_email?: string | null
          company_mb?: string | null
          company_name?: string | null
          company_phone?: string | null
          company_pib?: string | null
          company_website?: string | null
          created_at?: string
          hourly_cost?: number
          id?: string
          invoice_due_days?: number
          invoice_note?: string | null
          invoice_place?: string | null
          invoice_signatory?: string | null
          target_margin_pct?: number
          user_id?: string
          vat_rate?: number
        }
        Update: {
          company_account?: string | null
          company_address?: string | null
          company_bank?: string | null
          company_city?: string | null
          company_email?: string | null
          company_mb?: string | null
          company_name?: string | null
          company_phone?: string | null
          company_pib?: string | null
          company_website?: string | null
          created_at?: string
          hourly_cost?: number
          id?: string
          invoice_due_days?: number
          invoice_note?: string | null
          invoice_place?: string | null
          invoice_signatory?: string | null
          target_margin_pct?: number
          user_id?: string
          vat_rate?: number
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          client_id: string | null
          created_at: string
          end_time: string
          event_date: string
          id: string
          kind: string
          location: string | null
          notes: string | null
          start_time: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          end_time?: string
          event_date: string
          id?: string
          kind?: string
          location?: string | null
          notes?: string | null
          start_time?: string
          title: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          end_time?: string
          event_date?: string
          id?: string
          kind?: string
          location?: string | null
          notes?: string | null
          start_time?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_reports: {
        Row: {
          booked_calls: number
          campaign_id: string
          created_at: string
          data_source: string
          id: string
          leads: number
          period_from: string
          period_to: string
          purchases: number
          qualified_leads: number
          revenue: number
          sales: number
          spend: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booked_calls?: number
          campaign_id: string
          created_at?: string
          data_source?: string
          id?: string
          leads?: number
          period_from: string
          period_to: string
          purchases?: number
          qualified_leads?: number
          revenue?: number
          sales?: number
          spend?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          booked_calls?: number
          campaign_id?: string
          created_at?: string
          data_source?: string
          id?: string
          leads?: number
          period_from?: string
          period_to?: string
          purchases?: number
          qualified_leads?: number
          revenue?: number
          sales?: number
          spend?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_reports_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          client_id: string | null
          created_at: string
          id: string
          leads: number
          name: string
          notes: string | null
          objective: string
          purchases: number
          revenue: number
          spend: number
          start_date: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          id?: string
          leads?: number
          name: string
          notes?: string | null
          objective?: string
          purchases?: number
          revenue?: number
          spend?: number
          start_date?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          id?: string
          leads?: number
          name?: string
          notes?: string | null
          objective?: string
          purchases?: number
          revenue?: number
          spend?: number
          start_date?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_activities: {
        Row: {
          activity_date: string
          client_id: string
          created_at: string
          decision: string | null
          id: string
          kind: string
          next_contact_date: string | null
          next_step: string | null
          responsible_person: string | null
          summary: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_date?: string
          client_id: string
          created_at?: string
          decision?: string | null
          id?: string
          kind?: string
          next_contact_date?: string | null
          next_step?: string | null
          responsible_person?: string | null
          summary: string
          task_id?: string | null
          user_id?: string
        }
        Update: {
          activity_date?: string
          client_id?: string
          created_at?: string
          decision?: string | null
          id?: string
          kind?: string
          next_contact_date?: string | null
          next_step?: string | null
          responsible_person?: string | null
          summary?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_activities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_activities_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      client_months: {
        Row: {
          actual_hours: number
          client_id: string
          created_at: string
          external_cost: number
          extra_delivered: number
          id: string
          month: string
          planned_hours: number
          report_next_steps: string | null
          report_published: boolean
          report_summary: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_hours?: number
          client_id: string
          created_at?: string
          external_cost?: number
          extra_delivered?: number
          id?: string
          month: string
          planned_hours?: number
          report_next_steps?: string | null
          report_published?: boolean
          report_summary?: string | null
          user_id?: string
        }
        Update: {
          actual_hours?: number
          client_id?: string
          created_at?: string
          external_cost?: number
          extra_delivered?: number
          id?: string
          month?: string
          planned_hours?: number
          report_next_steps?: string | null
          report_published?: boolean
          report_summary?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_months_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_stage_history: {
        Row: {
          archived: boolean
          changed_at: string
          client_id: string
          created_at: string
          from_stage: string | null
          id: string
          monthly_fee: number
          to_stage: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          changed_at?: string
          client_id: string
          created_at?: string
          from_stage?: string | null
          id?: string
          monthly_fee?: number
          to_stage: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          changed_at?: string
          client_id?: string
          created_at?: string
          from_stage?: string | null
          id?: string
          monthly_fee?: number
          to_stage?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_stage_history_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          ad_budget: number | null
          ads_active: number | null
          angle: string | null
          archived: boolean
          billing_address: string | null
          billing_city: string | null
          billing_mb: string | null
          billing_name: string | null
          billing_pib: string | null
          business_type: string
          churn_reason: string | null
          churned_at: string | null
          collaboration_goal: string | null
          contact_channel: string | null
          contact_name: string | null
          contract_end: string | null
          contract_start: string | null
          created_at: string
          delivery_scope: string | null
          email: string | null
          facebook: string | null
          followup_count: number
          id: string
          instagram: string | null
          kpi_target: number | null
          last_contact_date: string | null
          lost_reason: string | null
          monthly_fee: number
          name: string
          next_contact_date: string | null
          next_step: string | null
          notes: string | null
          notice_days: number
          onboarding: NonNullable<Json>
          package: string
          phone: string | null
          pkg_calls: number
          pkg_extra_name: string | null
          pkg_extra_qty: number
          pkg_other: number
          pkg_reports: number
          pkg_static: number
          pkg_video: number
          portal_enabled: boolean
          portal_token: string | null
          primary_kpi: string | null
          priority: number | null
          product: string | null
          resources_link: string | null
          responsible_person: string | null
          satisfaction: number | null
          segment: string | null
          source: string | null
          stage: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          ad_budget?: number | null
          ads_active?: number | null
          angle?: string | null
          archived?: boolean
          billing_address?: string | null
          billing_city?: string | null
          billing_mb?: string | null
          billing_name?: string | null
          billing_pib?: string | null
          business_type?: string
          churn_reason?: string | null
          churned_at?: string | null
          collaboration_goal?: string | null
          contact_channel?: string | null
          contact_name?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          delivery_scope?: string | null
          email?: string | null
          facebook?: string | null
          followup_count?: number
          id?: string
          instagram?: string | null
          kpi_target?: number | null
          last_contact_date?: string | null
          lost_reason?: string | null
          monthly_fee?: number
          name: string
          next_contact_date?: string | null
          next_step?: string | null
          notes?: string | null
          notice_days?: number
          onboarding?: NonNullable<Json>
          package?: string
          phone?: string | null
          pkg_calls?: number
          pkg_extra_name?: string | null
          pkg_extra_qty?: number
          pkg_other?: number
          pkg_reports?: number
          pkg_static?: number
          pkg_video?: number
          portal_enabled?: boolean
          portal_token?: string | null
          primary_kpi?: string | null
          priority?: number | null
          product?: string | null
          resources_link?: string | null
          responsible_person?: string | null
          satisfaction?: number | null
          segment?: string | null
          source?: string | null
          stage?: string
          user_id?: string
          website?: string | null
        }
        Update: {
          ad_budget?: number | null
          ads_active?: number | null
          angle?: string | null
          archived?: boolean
          billing_address?: string | null
          billing_city?: string | null
          billing_mb?: string | null
          billing_name?: string | null
          billing_pib?: string | null
          business_type?: string
          churn_reason?: string | null
          churned_at?: string | null
          collaboration_goal?: string | null
          contact_channel?: string | null
          contact_name?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          delivery_scope?: string | null
          email?: string | null
          facebook?: string | null
          followup_count?: number
          id?: string
          instagram?: string | null
          kpi_target?: number | null
          last_contact_date?: string | null
          lost_reason?: string | null
          monthly_fee?: number
          name?: string
          next_contact_date?: string | null
          next_step?: string | null
          notes?: string | null
          notice_days?: number
          onboarding?: NonNullable<Json>
          package?: string
          phone?: string | null
          pkg_calls?: number
          pkg_extra_name?: string | null
          pkg_extra_qty?: number
          pkg_other?: number
          pkg_reports?: number
          pkg_static?: number
          pkg_video?: number
          portal_enabled?: boolean
          portal_token?: string | null
          primary_kpi?: string | null
          priority?: number | null
          product?: string | null
          resources_link?: string | null
          responsible_person?: string | null
          satisfaction?: number | null
          segment?: string | null
          source?: string | null
          stage?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      creatives: {
        Row: {
          advertising_status: string
          approval_comment: string | null
          approval_sent_at: string | null
          approval_status: string
          approved_at: string | null
          brief: string | null
          campaign_id: string | null
          client_id: string | null
          completed_date: string | null
          created_at: string
          cta: string | null
          ctr: number | null
          due_date: string | null
          hold_rate: number | null
          hook: string | null
          hook_rate: number | null
          hook_type: string | null
          id: string
          is_template: boolean
          kind: string
          link: string | null
          meta_ad_reference: string | null
          parent_creative_id: string | null
          plan_month: string | null
          plan_slot: number | null
          production_status: string
          responsible_person: string | null
          result_status: string
          revision_count: number
          script: string | null
          status: string
          test_cpa: number | null
          test_roas: number | null
          test_spend: number | null
          title: string
          user_id: string
          version: string | null
          winner_reason: string | null
        }
        ComputedFields: never
        Insert: {
          advertising_status?: string
          approval_comment?: string | null
          approval_sent_at?: string | null
          approval_status?: string
          approved_at?: string | null
          brief?: string | null
          campaign_id?: string | null
          client_id?: string | null
          completed_date?: string | null
          created_at?: string
          cta?: string | null
          ctr?: number | null
          due_date?: string | null
          hold_rate?: number | null
          hook?: string | null
          hook_rate?: number | null
          hook_type?: string | null
          id?: string
          is_template?: boolean
          kind?: string
          link?: string | null
          meta_ad_reference?: string | null
          parent_creative_id?: string | null
          plan_month?: string | null
          plan_slot?: number | null
          production_status?: string
          responsible_person?: string | null
          result_status?: string
          revision_count?: number
          script?: string | null
          status?: string
          test_cpa?: number | null
          test_roas?: number | null
          test_spend?: number | null
          title: string
          user_id?: string
          version?: string | null
          winner_reason?: string | null
        }
        Update: {
          advertising_status?: string
          approval_comment?: string | null
          approval_sent_at?: string | null
          approval_status?: string
          approved_at?: string | null
          brief?: string | null
          campaign_id?: string | null
          client_id?: string | null
          completed_date?: string | null
          created_at?: string
          cta?: string | null
          ctr?: number | null
          due_date?: string | null
          hold_rate?: number | null
          hook?: string | null
          hook_rate?: number | null
          hook_type?: string | null
          id?: string
          is_template?: boolean
          kind?: string
          link?: string | null
          meta_ad_reference?: string | null
          parent_creative_id?: string | null
          plan_month?: string | null
          plan_slot?: number | null
          production_status?: string
          responsible_person?: string | null
          result_status?: string
          revision_count?: number
          script?: string | null
          status?: string
          test_cpa?: number | null
          test_roas?: number | null
          test_spend?: number | null
          title?: string
          user_id?: string
          version?: string | null
          winner_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creatives_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creatives_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creatives_parent_creative_id_fkey"
            columns: ["parent_creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      email_pipeline: {
        Row: {
          client_id: string | null
          company: string | null
          created_at: string
          dismissed: boolean
          display_name: string | null
          drafts_pending: number
          email: string
          first_sent_at: string | null
          id: string
          in_count: number
          last_in_at: string | null
          last_in_summary: string | null
          last_sent_at: string | null
          last_subject: string | null
          phone: string | null
          score: number
          sent_count: number
          sentiment: string | null
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          company?: string | null
          created_at?: string
          dismissed?: boolean
          display_name?: string | null
          drafts_pending?: number
          email: string
          first_sent_at?: string | null
          id?: string
          in_count?: number
          last_in_at?: string | null
          last_in_summary?: string | null
          last_sent_at?: string | null
          last_subject?: string | null
          phone?: string | null
          score?: number
          sent_count?: number
          sentiment?: string | null
          source?: string
          status: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          company?: string | null
          created_at?: string
          dismissed?: boolean
          display_name?: string | null
          drafts_pending?: number
          email?: string
          first_sent_at?: string | null
          id?: string
          in_count?: number
          last_in_at?: string | null
          last_in_summary?: string | null
          last_sent_at?: string | null
          last_subject?: string | null
          phone?: string | null
          score?: number
          sent_count?: number
          sentiment?: string | null
          source?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_pipeline_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          client_id: string | null
          created_at: string
          currency: string
          description: string
          due_date: string | null
          id: string
          invoice_number: string | null
          issue_date: string | null
          items: NonNullable<Json>
          note: string | null
          paid_date: string | null
          retainer_month: string | null
          service_date: string | null
          status: string
          user_id: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          client_id?: string | null
          created_at?: string
          currency?: string
          description: string
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          issue_date?: string | null
          items?: NonNullable<Json>
          note?: string | null
          paid_date?: string | null
          retainer_month?: string | null
          service_date?: string | null
          status?: string
          user_id?: string
          vat_rate?: number
        }
        Update: {
          amount?: number
          client_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          issue_date?: string | null
          items?: NonNullable<Json>
          note?: string | null
          paid_date?: string | null
          retainer_month?: string | null
          service_date?: string | null
          status?: string
          user_id?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_tasks: {
        Row: {
          client_id: string | null
          created_at: string
          due_offset_days: number
          end_date: string | null
          frequency: string
          id: string
          priority: string
          responsible_person: string | null
          start_date: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          due_offset_days?: number
          end_date?: string | null
          frequency?: string
          id?: string
          priority?: string
          responsible_person?: string | null
          start_date?: string
          title: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          due_offset_days?: number
          end_date?: string | null
          frequency?: string
          id?: string
          priority?: string
          responsible_person?: string | null
          start_date?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      email_pipeline: {
        Row: {
          client_id: string | null
          company: string | null
          created_at: string
          dismissed: boolean
          display_name: string | null
          drafts_pending: number
          email: string
          first_sent_at: string | null
          id: string
          in_count: number
          last_in_at: string | null
          last_in_summary: string | null
          last_sent_at: string | null
          last_subject: string | null
          phone: string | null
          score: number
          sent_count: number
          sentiment: string | null
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          company?: string | null
          created_at?: string
          dismissed?: boolean
          display_name?: string | null
          drafts_pending?: number
          email: string
          first_sent_at?: string | null
          id?: string
          in_count?: number
          last_in_at?: string | null
          last_in_summary?: string | null
          last_sent_at?: string | null
          last_subject?: string | null
          phone?: string | null
          score?: number
          sent_count?: number
          sentiment?: string | null
          source?: string
          status: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          company?: string | null
          created_at?: string
          dismissed?: boolean
          display_name?: string | null
          drafts_pending?: number
          email?: string
          first_sent_at?: string | null
          id?: string
          in_count?: number
          last_in_at?: string | null
          last_in_summary?: string | null
          last_sent_at?: string | null
          last_subject?: string | null
          phone?: string | null
          score?: number
          sent_count?: number
          sentiment?: string | null
          source?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_pipeline_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          client_id: string | null
          created_at: string
          done: boolean
          due_date: string | null
          id: string
          onboarding_item: string | null
          period_key: string | null
          priority: string
          recurring_id: string | null
          responsible_person: string | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          onboarding_item?: string | null
          period_key?: string | null
          priority?: string
          recurring_id?: string | null
          responsible_person?: string | null
          status?: string
          title: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          onboarding_item?: string | null
          period_key?: string | null
          priority?: string
          recurring_id?: string | null
          responsible_person?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      zoho_connections: {
        Row: {
          account_id: string | null
          aliases: string[]
          created_at: string
          dc: string
          email: string | null
          last_error: string | null
          last_sync_at: string | null
          refresh_token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          aliases?: string[]
          created_at?: string
          dc?: string
          email?: string | null
          last_error?: string | null
          last_sync_at?: string | null
          refresh_token: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          aliases?: string[]
          created_at?: string
          dc?: string
          email?: string | null
          last_error?: string | null
          last_sync_at?: string | null
          refresh_token?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agency_owner_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      bill_monthly_retainers: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      bill_monthly_retainers_for: { Args: { p_user: string }; Returns: number }
      generate_recurring_tasks: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      generate_recurring_tasks_for: {
        Args: { p_user: string }
        Returns: number
      }
      plan_monthly_creatives: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      plan_monthly_creatives_for: { Args: { p_user: string }; Returns: number }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

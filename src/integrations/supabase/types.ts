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
        Row: { created_at: string; hourly_cost: number; id: string; invoice_due_days: number; target_margin_pct: number; user_id: string }
        Insert: { created_at?: string; hourly_cost?: number; id?: string; invoice_due_days?: number; target_margin_pct?: number; user_id?: string }
        Update: { created_at?: string; hourly_cost?: number; id?: string; invoice_due_days?: number; target_margin_pct?: number; user_id?: string }
        Relationships: []
      }
      client_stage_history: {
        Row: { archived: boolean; changed_at: string; created_at: string; client_id: string; from_stage: string | null; id: string; monthly_fee: number; to_stage: string; user_id: string }
        Insert: { archived?: boolean; changed_at?: string; created_at?: string; client_id: string; from_stage?: string | null; id?: string; monthly_fee?: number; to_stage: string; user_id?: string }
        Update: { archived?: boolean; changed_at?: string; created_at?: string; client_id?: string; from_stage?: string | null; id?: string; monthly_fee?: number; to_stage?: string; user_id?: string }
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
          user_id: string
        }
        Insert: {
          actual_hours?: number
          client_id: string
          created_at?: string
          external_cost?: number
          extra_delivered?: number
          id?: string
          month: string
          planned_hours?: number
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
      clients: {
        Row: {
          package: string
          contract_start: string | null
          contract_end: string | null
          notice_days: number
          churned_at: string | null
          churn_reason: string | null
          satisfaction: number | null
          ad_budget: number | null
          archived: boolean
          business_type: string
          collaboration_goal: string | null
          contact_name: string | null
          created_at: string
          delivery_scope: string | null
          email: string | null
          id: string
          kpi_target: number | null
          last_contact_date: string | null
          lost_reason: string | null
          monthly_fee: number
          name: string
          next_contact_date: string | null
          next_step: string | null
          notes: string | null
          onboarding: Json
          phone: string | null
          pkg_calls: number
          pkg_extra_name: string | null
          pkg_extra_qty: number
          pkg_other: number
          pkg_reports: number
          pkg_static: number
          pkg_video: number
          primary_kpi: string | null
          resources_link: string | null
          responsible_person: string | null
          source: string | null
          stage: string
          user_id: string
        }
        Insert: {
          package?: string
          contract_start?: string | null
          contract_end?: string | null
          notice_days?: number
          churned_at?: string | null
          churn_reason?: string | null
          satisfaction?: number | null
          ad_budget?: number | null
          archived?: boolean
          business_type?: string
          collaboration_goal?: string | null
          contact_name?: string | null
          created_at?: string
          delivery_scope?: string | null
          email?: string | null
          id?: string
          kpi_target?: number | null
          last_contact_date?: string | null
          lost_reason?: string | null
          monthly_fee?: number
          name: string
          next_contact_date?: string | null
          next_step?: string | null
          notes?: string | null
          onboarding?: Json
          phone?: string | null
          pkg_calls?: number
          pkg_extra_name?: string | null
          pkg_extra_qty?: number
          pkg_other?: number
          pkg_reports?: number
          pkg_static?: number
          pkg_video?: number
          primary_kpi?: string | null
          resources_link?: string | null
          responsible_person?: string | null
          source?: string | null
          stage?: string
          user_id?: string
        }
        Update: {
          package?: string
          contract_start?: string | null
          contract_end?: string | null
          notice_days?: number
          churned_at?: string | null
          churn_reason?: string | null
          satisfaction?: number | null
          ad_budget?: number | null
          archived?: boolean
          business_type?: string
          collaboration_goal?: string | null
          contact_name?: string | null
          created_at?: string
          delivery_scope?: string | null
          email?: string | null
          id?: string
          kpi_target?: number | null
          last_contact_date?: string | null
          lost_reason?: string | null
          monthly_fee?: number
          name?: string
          next_contact_date?: string | null
          next_step?: string | null
          notes?: string | null
          onboarding?: Json
          phone?: string | null
          pkg_calls?: number
          pkg_extra_name?: string | null
          pkg_extra_qty?: number
          pkg_other?: number
          pkg_reports?: number
          pkg_static?: number
          pkg_video?: number
          primary_kpi?: string | null
          resources_link?: string | null
          responsible_person?: string | null
          source?: string | null
          stage?: string
          user_id?: string
        }
        Relationships: []
      }
      creatives: {
        Row: {
          approval_status: string
          approval_sent_at: string | null
          approved_at: string | null
          revision_count: number
          hook_type: string | null
          parent_creative_id: string | null
          test_spend: number | null
          test_cpa: number | null
          test_roas: number | null
          hook_rate: number | null
          hold_rate: number | null
          ctr: number | null
          plan_month: string | null
          plan_slot: number | null
          advertising_status: string
          approval_comment: string | null
          brief: string | null
          campaign_id: string | null
          client_id: string | null
          completed_date: string | null
          created_at: string
          due_date: string | null
          hook: string | null
          id: string
          kind: string
          link: string | null
          meta_ad_reference: string | null
          production_status: string
          responsible_person: string | null
          result_status: string
          status: string
          title: string
          user_id: string
          version: string | null
          winner_reason: string | null
        }
        Insert: {
          approval_status?: string
          approval_sent_at?: string | null
          approved_at?: string | null
          revision_count?: number
          hook_type?: string | null
          parent_creative_id?: string | null
          test_spend?: number | null
          test_cpa?: number | null
          test_roas?: number | null
          hook_rate?: number | null
          hold_rate?: number | null
          ctr?: number | null
          plan_month?: string | null
          plan_slot?: number | null
          advertising_status?: string
          approval_comment?: string | null
          brief?: string | null
          campaign_id?: string | null
          client_id?: string | null
          completed_date?: string | null
          created_at?: string
          due_date?: string | null
          hook?: string | null
          id?: string
          kind?: string
          link?: string | null
          meta_ad_reference?: string | null
          production_status?: string
          responsible_person?: string | null
          result_status?: string
          status?: string
          title: string
          user_id?: string
          version?: string | null
          winner_reason?: string | null
        }
        Update: {
          approval_status?: string
          approval_sent_at?: string | null
          approved_at?: string | null
          revision_count?: number
          hook_type?: string | null
          parent_creative_id?: string | null
          test_spend?: number | null
          test_cpa?: number | null
          test_roas?: number | null
          hook_rate?: number | null
          hold_rate?: number | null
          ctr?: number | null
          plan_month?: string | null
          plan_slot?: number | null
          advertising_status?: string
          approval_comment?: string | null
          brief?: string | null
          campaign_id?: string | null
          client_id?: string | null
          completed_date?: string | null
          created_at?: string
          due_date?: string | null
          hook?: string | null
          id?: string
          kind?: string
          link?: string | null
          meta_ad_reference?: string | null
          production_status?: string
          responsible_person?: string | null
          result_status?: string
          status?: string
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
        ]
      }
      invoices: {
        Row: {
          invoice_number: string | null
          currency: string
          amount: number
          client_id: string | null
          created_at: string
          description: string
          due_date: string | null
          id: string
          paid_date: string | null
          retainer_month: string | null
          status: string
          user_id: string
        }
        Insert: {
          invoice_number?: string | null
          currency?: string
          amount?: number
          client_id?: string | null
          created_at?: string
          description: string
          due_date?: string | null
          id?: string
          paid_date?: string | null
          retainer_month?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          invoice_number?: string | null
          currency?: string
          amount?: number
          client_id?: string | null
          created_at?: string
          description?: string
          due_date?: string | null
          id?: string
          paid_date?: string | null
          retainer_month?: string | null
          status?: string
          user_id?: string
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
      tasks: {
        Row: {
          onboarding_item: string | null
          client_id: string | null
          created_at: string
          done: boolean
          due_date: string | null
          id: string
          period_key: string | null
          priority: string
          recurring_id: string | null
          responsible_person: string | null
          status: string
          title: string
          user_id: string
        }
        Insert: {
          onboarding_item?: string | null
          client_id?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          period_key?: string | null
          priority?: string
          recurring_id?: string | null
          responsible_person?: string | null
          status?: string
          title: string
          user_id?: string
        }
        Update: {
          onboarding_item?: string | null
          client_id?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bill_monthly_retainers: { Args: never; Returns: number }
      generate_recurring_tasks: { Args: never; Returns: number }
      plan_monthly_creatives: { Args: never; Returns: number }
      bill_monthly_retainers_for: { Args: { p_user: string }; Returns: number }
      generate_recurring_tasks_for: { Args: { p_user: string }; Returns: number }
      plan_monthly_creatives_for: { Args: { p_user: string }; Returns: number }
      agency_owner_ids: { Args: never; Returns: string[] }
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

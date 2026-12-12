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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_label: string | null
          entity_type: string
          id: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_label?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_label?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      admin_actions_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      admin_email_drafts: {
        Row: {
          created_at: string
          created_by: string
          cta_label: string
          cta_url: string
          html: string
          id: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          cta_label?: string
          cta_url?: string
          html?: string
          id?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          cta_label?: string
          cta_url?: string
          html?: string
          id?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_update_draft_registry: {
        Row: {
          draft_id: string | null
          registered_at: string
          release_id: string
        }
        ComputedFields: never
        Insert: {
          draft_id?: string | null
          registered_at?: string
          release_id: string
        }
        Update: {
          draft_id?: string | null
          registered_at?: string
          release_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_update_draft_registry_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "admin_email_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_withdrawals: {
        Row: {
          admin_id: string
          amount: number
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          pawapay_payout_id: string | null
          phone: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          created_at?: string
          currency: string
          failure_reason?: string | null
          id?: string
          pawapay_payout_id?: string | null
          phone: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          amount?: number
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          pawapay_payout_id?: string | null
          phone?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          content: string
          created_at: string
          expires_at: string | null
          id: string
          is_published: boolean
          priority: string
          published_at: string | null
          target_audience: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_published?: boolean
          priority?: string
          published_at?: string | null
          target_audience?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_published?: boolean
          priority?: string
          published_at?: string | null
          target_audience?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      classes: {
        Row: {
          created_at: string
          id: string
          level: string | null
          max_capacity: number | null
          name: string
          school_year_id: string
          section: string | null
          teacher_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level?: string | null
          max_capacity?: number | null
          name: string
          school_year_id: string
          section?: string | null
          teacher_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string | null
          max_capacity?: number | null
          name?: string
          school_year_id?: string
          section?: string | null
          teacher_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          created_at: string
          deleted_at: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          postal_code: string | null
          tax_number: string | null
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          tax_number?: string | null
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          tax_number?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      contract_signatories: {
        Row: {
          contract_id: string
          created_at: string
          email: string
          id: string
          name: string
          role: string
          signature_data: string | null
          signed_at: string | null
          signing_token: string
          status: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          email: string
          id?: string
          name: string
          role?: string
          signature_data?: string | null
          signed_at?: string | null
          signing_token?: string
          status?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          role?: string
          signature_data?: string | null
          signed_at?: string | null
          signing_token?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_signatories_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_templates: {
        Row: {
          category: string | null
          content: string
          created_at: string
          custom_variables: Json | null
          description: string | null
          id: string
          is_active: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string
          created_at?: string
          custom_variables?: Json | null
          description?: string | null
          id?: string
          is_active?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string
          custom_variables?: Json | null
          description?: string | null
          id?: string
          is_active?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contracts: {
        Row: {
          client_id: string | null
          content: string
          created_at: string
          currency: string
          deleted_at: string | null
          end_date: string | null
          id: string
          notes: string | null
          start_date: string | null
          status: string
          subscription_id: string | null
          template_id: string | null
          title: string
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          content?: string
          created_at?: string
          currency?: string
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          start_date?: string | null
          status?: string
          subscription_id?: string | null
          template_id?: string | null
          title: string
          total_amount?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          content?: string
          created_at?: string
          currency?: string
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          start_date?: string | null
          status?: string
          subscription_id?: string | null
          template_id?: string | null
          title?: string
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      debt_history: {
        Row: {
          action: string
          changes: NonNullable<Json>
          created_at: string
          debt_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          changes?: NonNullable<Json>
          created_at?: string
          debt_id: string
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          changes?: NonNullable<Json>
          created_at?: string
          debt_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "debt_history_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          client_email: string | null
          client_id: string | null
          client_name: string
          client_whatsapp: string | null
          created_at: string
          credit_item: Json | null
          creditor_name: string | null
          currency: string
          deleted_at: string | null
          direction: string
          due_date: string
          id: string
          invoice_id: string | null
          notes: string | null
          notification_sent: boolean
          paid_amount: number
          product_service: string | null
          remaining_amount: number
          status: string
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_email?: string | null
          client_id?: string | null
          client_name: string
          client_whatsapp?: string | null
          created_at?: string
          credit_item?: Json | null
          creditor_name?: string | null
          currency?: string
          deleted_at?: string | null
          direction?: string
          due_date: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          notification_sent?: boolean
          paid_amount?: number
          product_service?: string | null
          remaining_amount?: number
          status?: string
          total_amount?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_whatsapp?: string | null
          created_at?: string
          credit_item?: Json | null
          creditor_name?: string | null
          currency?: string
          deleted_at?: string | null
          direction?: string
          due_date?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          notification_sent?: boolean
          paid_amount?: number
          product_service?: string | null
          remaining_amount?: number
          status?: string
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "debts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      document_templates: {
        Row: {
          accent_color: string | null
          canvas_background: string
          canvas_elements: NonNullable<Json>
          created_at: string
          custom_number_prefix: string | null
          document_type: string
          footer_email: string | null
          footer_phone: string | null
          footer_website: string | null
          header_bg_color: string | null
          header_layout: string | null
          header_title: string | null
          id: string
          is_admin_template: boolean | null
          is_default: boolean | null
          layout_mode: string
          logo_size: number | null
          logo_url: string | null
          name: string
          next_invoice_number: number | null
          paper_format: string | null
          primary_color: string | null
          secondary_color: string | null
          show_curves: boolean | null
          show_footer: boolean | null
          show_legal_info: boolean
          signature_size: number | null
          signature_stamp_offset_x: number | null
          signature_stamp_offset_y: number | null
          signature_stamp_overlap: boolean | null
          signature_url: string | null
          stamp_size: number | null
          stamp_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          canvas_background?: string
          canvas_elements?: NonNullable<Json>
          created_at?: string
          custom_number_prefix?: string | null
          document_type: string
          footer_email?: string | null
          footer_phone?: string | null
          footer_website?: string | null
          header_bg_color?: string | null
          header_layout?: string | null
          header_title?: string | null
          id?: string
          is_admin_template?: boolean | null
          is_default?: boolean | null
          layout_mode?: string
          logo_size?: number | null
          logo_url?: string | null
          name: string
          next_invoice_number?: number | null
          paper_format?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          show_curves?: boolean | null
          show_footer?: boolean | null
          show_legal_info?: boolean
          signature_size?: number | null
          signature_stamp_offset_x?: number | null
          signature_stamp_offset_y?: number | null
          signature_stamp_overlap?: boolean | null
          signature_url?: string | null
          stamp_size?: number | null
          stamp_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accent_color?: string | null
          canvas_background?: string
          canvas_elements?: NonNullable<Json>
          created_at?: string
          custom_number_prefix?: string | null
          document_type?: string
          footer_email?: string | null
          footer_phone?: string | null
          footer_website?: string | null
          header_bg_color?: string | null
          header_layout?: string | null
          header_title?: string | null
          id?: string
          is_admin_template?: boolean | null
          is_default?: boolean | null
          layout_mode?: string
          logo_size?: number | null
          logo_url?: string | null
          name?: string
          next_invoice_number?: number | null
          paper_format?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          show_curves?: boolean | null
          show_footer?: boolean | null
          show_legal_info?: boolean
          signature_size?: number | null
          signature_stamp_offset_x?: number | null
          signature_stamp_offset_y?: number | null
          signature_stamp_overlap?: boolean | null
          signature_url?: string | null
          stamp_size?: number | null
          stamp_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      enrollment_form_config: {
        Row: {
          admission_conditions: string | null
          created_at: string
          id: string
          is_open: boolean
          max_enrollments: number | null
          required_documents: Json | null
          required_fields: NonNullable<Json>
          school_logo_url: string | null
          school_name: string
          school_slug: string
          updated_at: string
          user_id: string
          welcome_message: string | null
        }
        ComputedFields: never
        Insert: {
          admission_conditions?: string | null
          created_at?: string
          id?: string
          is_open?: boolean
          max_enrollments?: number | null
          required_documents?: Json | null
          required_fields?: NonNullable<Json>
          school_logo_url?: string | null
          school_name: string
          school_slug: string
          updated_at?: string
          user_id: string
          welcome_message?: string | null
        }
        Update: {
          admission_conditions?: string | null
          created_at?: string
          id?: string
          is_open?: boolean
          max_enrollments?: number | null
          required_documents?: Json | null
          required_fields?: NonNullable<Json>
          school_logo_url?: string | null
          school_name?: string
          school_slug?: string
          updated_at?: string
          user_id?: string
          welcome_message?: string | null
        }
        Relationships: []
      }
      enrollment_submissions: {
        Row: {
          created_at: string
          documents: Json | null
          form_config_id: string
          id: string
          owner_user_id: string
          reviewed_at: string | null
          reviewer_notes: string | null
          status: string
          student_data: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          documents?: Json | null
          form_config_id: string
          id?: string
          owner_user_id: string
          reviewed_at?: string | null
          reviewer_notes?: string | null
          status?: string
          student_data: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          documents?: Json | null
          form_config_id?: string
          id?: string
          owner_user_id?: string
          reviewed_at?: string | null
          reviewer_notes?: string | null
          status?: string
          student_data?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_submissions_form_config_id_fkey"
            columns: ["form_config_id"]
            isOneToOne: false
            referencedRelation: "enrollment_form_config"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string | null
          client_id: string | null
          created_at: string
          currency: string
          description: string
          expense_date: string
          expense_type: string
          id: string
          invoice_id: string | null
          notes: string | null
          payment_method: string | null
          period: string | null
          receipt_url: string | null
          recurring_expense_id: string | null
          supplier: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          description: string
          expense_date?: string
          expense_type?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          payment_method?: string | null
          period?: string | null
          receipt_url?: string | null
          recurring_expense_id?: string | null
          supplier?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          expense_date?: string
          expense_type?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          payment_method?: string | null
          period?: string | null
          receipt_url?: string | null
          recurring_expense_id?: string | null
          supplier?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_recurring_expense_id_fkey"
            columns: ["recurring_expense_id"]
            isOneToOne: false
            referencedRelation: "recurring_expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          admin_reply: string | null
          created_at: string
          id: string
          kind: string
          message: string
          page: string | null
          status: string
          title: string
          updated_at: string
          user_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          created_at?: string
          id?: string
          kind: string
          message: string
          page?: string | null
          status?: string
          title: string
          updated_at?: string
          user_email?: string | null
          user_id?: string
        }
        Update: {
          admin_reply?: string | null
          created_at?: string
          id?: string
          kind?: string
          message?: string
          page?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      grades: {
        Row: {
          class_id: string
          comment: string | null
          created_at: string
          grade: number | null
          id: string
          max_grade: number
          period: string
          school_year_id: string
          student_id: string
          subject_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          comment?: string | null
          created_at?: string
          grade?: number | null
          id?: string
          max_grade?: number
          period?: string
          school_year_id: string
          student_id: string
          subject_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_id?: string
          comment?: string | null
          created_at?: string
          grade?: number | null
          id?: string
          max_grade?: number
          period?: string
          school_year_id?: string
          student_id?: string
          subject_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "grades_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          created_at: string
          description: string | null
          designation: string
          id: string
          invoice_id: string
          price_ht: number
          product_id: string | null
          quantity: number | null
          sale_mode: string | null
          sort_order: number | null
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          designation: string
          id?: string
          invoice_id: string
          price_ht?: number
          product_id?: string | null
          quantity?: number | null
          sale_mode?: string | null
          sort_order?: number | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          designation?: string
          id?: string
          invoice_id?: string
          price_ht?: number
          product_id?: string | null
          quantity?: number | null
          sale_mode?: string | null
          sort_order?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          advance_amount: number
          auto_email_on_payment: boolean
          client_id: string | null
          client_name: string
          client_tva: string | null
          client_website: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          document_type: string
          id: string
          invoice_date: string
          invoice_number: string
          legal_history_id: string | null
          legal_snapshot: Json | null
          note: string | null
          payment_method: string | null
          payment_status: string
          template_id: string | null
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          advance_amount?: number
          auto_email_on_payment?: boolean
          client_id?: string | null
          client_name: string
          client_tva?: string | null
          client_website?: string | null
          created_at?: string
          currency: string
          deleted_at?: string | null
          document_type: string
          id?: string
          invoice_date: string
          invoice_number: string
          legal_history_id?: string | null
          legal_snapshot?: Json | null
          note?: string | null
          payment_method?: string | null
          payment_status: string
          template_id?: string | null
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          advance_amount?: number
          auto_email_on_payment?: boolean
          client_id?: string | null
          client_name?: string
          client_tva?: string | null
          client_website?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          document_type?: string
          id?: string
          invoice_date?: string
          invoice_number?: string
          legal_history_id?: string | null
          legal_snapshot?: Json | null
          note?: string | null
          payment_method?: string | null
          payment_status?: string
          template_id?: string | null
          total?: number
          updated_at?: string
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
          {
            foreignKeyName: "invoices_legal_history_id_fkey"
            columns: ["legal_history_id"]
            isOneToOne: false
            referencedRelation: "profile_legal_history"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      leases: {
        Row: {
          auto_renew: boolean
          created_at: string
          currency: string
          deposit_amount: number
          deposit_status: string
          due_day: number
          end_date: string | null
          guarantee_months: number | null
          id: string
          property_id: string
          public_token: string
          rent_amount: number
          rent_paid_on: string | null
          start_date: string
          status: string
          tenant_email: string | null
          tenant_name: string
          tenant_phone: string | null
          tenant_signature: string | null
          tenant_signed_at: string | null
          tenant_user_id: string | null
          terms: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          created_at?: string
          currency?: string
          deposit_amount?: number
          deposit_status?: string
          due_day?: number
          end_date?: string | null
          guarantee_months?: number | null
          id?: string
          property_id: string
          public_token?: string
          rent_amount?: number
          rent_paid_on?: string | null
          start_date?: string
          status?: string
          tenant_email?: string | null
          tenant_name: string
          tenant_phone?: string | null
          tenant_signature?: string | null
          tenant_signed_at?: string | null
          tenant_user_id?: string | null
          terms?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          created_at?: string
          currency?: string
          deposit_amount?: number
          deposit_status?: string
          due_day?: number
          end_date?: string | null
          guarantee_months?: number | null
          id?: string
          property_id?: string
          public_token?: string
          rent_amount?: number
          rent_paid_on?: string | null
          start_date?: string
          status?: string
          tenant_email?: string | null
          tenant_name?: string
          tenant_phone?: string | null
          tenant_signature?: string | null
          tenant_signed_at?: string | null
          tenant_user_id?: string | null
          terms?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leases_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      money_transfers: {
        Row: {
          amount: number
          created_at: string
          currency: string
          failure_reason: string | null
          fee_amount: number
          id: string
          pawapay_deposit_id: string | null
          pawapay_payout_id: string | null
          payout_amount: number | null
          payout_currency: string | null
          payout_status: string | null
          recipient_country: string | null
          recipient_name: string | null
          recipient_phone: string
          rent_period: string | null
          sender_phone: string
          status: string
          tenant_rental_id: string | null
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency: string
          failure_reason?: string | null
          fee_amount?: number
          id?: string
          pawapay_deposit_id?: string | null
          pawapay_payout_id?: string | null
          payout_amount?: number | null
          payout_currency?: string | null
          payout_status?: string | null
          recipient_country?: string | null
          recipient_name?: string | null
          recipient_phone: string
          rent_period?: string | null
          sender_phone: string
          status?: string
          tenant_rental_id?: string | null
          total_amount: number
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          failure_reason?: string | null
          fee_amount?: number
          id?: string
          pawapay_deposit_id?: string | null
          pawapay_payout_id?: string | null
          payout_amount?: number | null
          payout_currency?: string | null
          payout_status?: string | null
          recipient_country?: string | null
          recipient_name?: string | null
          recipient_phone?: string
          rent_period?: string | null
          sender_phone?: string
          status?: string
          tenant_rental_id?: string | null
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_transfers_tenant_rental_id_fkey"
            columns: ["tenant_rental_id"]
            isOneToOne: false
            referencedRelation: "tenant_rentals"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_goals: {
        Row: {
          created_at: string
          currency: string
          id: string
          month: number
          profit_target: number
          revenue_target: number
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          month: number
          profit_target?: number
          revenue_target?: number
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          month?: number
          profit_target?: number
          revenue_target?: number
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          related_id: string | null
          subscription_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          related_id?: string | null
          subscription_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          related_id?: string | null
          subscription_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      pawapay_callback_log: {
        Row: {
          created_at: string
          error: string | null
          event_type: string
          id: string
          note: string | null
          pawapay_id: string | null
          pawapay_status: string | null
          payload: Json | null
          processing_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event_type: string
          id?: string
          note?: string | null
          pawapay_id?: string | null
          pawapay_status?: string | null
          payload?: Json | null
          processing_status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          event_type?: string
          id?: string
          note?: string | null
          pawapay_id?: string | null
          pawapay_status?: string | null
          payload?: Json | null
          processing_status?: string
        }
        Relationships: []
      }
      payment_reminders_log: {
        Row: {
          created_at: string
          days_overdue: number
          error_message: string | null
          id: string
          invoice_id: string
          recipient_email: string | null
          sent_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_overdue: number
          error_message?: string | null
          id?: string
          invoice_id: string
          recipient_email?: string | null
          sent_at?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          days_overdue?: number
          error_message?: string | null
          id?: string
          invoice_id?: string
          recipient_email?: string | null
          sent_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_reminders_log_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_requests: {
        Row: {
          amount: number
          charged_amount: number | null
          charged_currency: string | null
          client_phone: string | null
          commission_amount: number | null
          completed_at: string | null
          country_code: string
          created_at: string
          currency: string
          debt_id: string | null
          description: string | null
          failure_reason: string | null
          id: string
          invoice_id: string | null
          pawapay_deposit_id: string | null
          pawapay_payout_id: string | null
          payout_amount: number | null
          payout_failure_reason: string | null
          payout_phone: string | null
          payout_status: string | null
          provider: string | null
          public_token: string
          recipient_name: string | null
          reference: string | null
          shwary_reference_id: string | null
          shwary_tx_id: string | null
          status: string
          tx_hash: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          charged_amount?: number | null
          charged_currency?: string | null
          client_phone?: string | null
          commission_amount?: number | null
          completed_at?: string | null
          country_code?: string
          created_at?: string
          currency?: string
          debt_id?: string | null
          description?: string | null
          failure_reason?: string | null
          id?: string
          invoice_id?: string | null
          pawapay_deposit_id?: string | null
          pawapay_payout_id?: string | null
          payout_amount?: number | null
          payout_failure_reason?: string | null
          payout_phone?: string | null
          payout_status?: string | null
          provider?: string | null
          public_token?: string
          recipient_name?: string | null
          reference?: string | null
          shwary_reference_id?: string | null
          shwary_tx_id?: string | null
          status?: string
          tx_hash?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          charged_amount?: number | null
          charged_currency?: string | null
          client_phone?: string | null
          commission_amount?: number | null
          completed_at?: string | null
          country_code?: string
          created_at?: string
          currency?: string
          debt_id?: string | null
          description?: string | null
          failure_reason?: string | null
          id?: string
          invoice_id?: string | null
          pawapay_deposit_id?: string | null
          pawapay_payout_id?: string | null
          payout_amount?: number | null
          payout_failure_reason?: string | null
          payout_phone?: string | null
          payout_status?: string | null
          provider?: string | null
          public_token?: string
          recipient_name?: string | null
          reference?: string | null
          shwary_reference_id?: string | null
          shwary_tx_id?: string | null
          status?: string
          tx_hash?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_links: {
        Row: {
          amount: number | null
          created_at: string
          currency: string | null
          deleted_at: string | null
          document_type: string | null
          downloads: number
          expires_at: string
          file_path: string
          file_url: string
          id: string
          invoice_id: string | null
          invoice_number: string | null
          last_downloaded_at: string | null
          recipient_email: string | null
          recipient_name: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          deleted_at?: string | null
          document_type?: string | null
          downloads?: number
          expires_at?: string
          file_path: string
          file_url: string
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          last_downloaded_at?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          token?: string
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          deleted_at?: string | null
          document_type?: string | null
          downloads?: number
          expires_at?: string
          file_path?: string
          file_url?: string
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          last_downloaded_at?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_links_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string | null
          cost_price: number | null
          created_at: string
          currency: string
          deleted_at: string | null
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          is_listed: boolean
          min_stock_alert: number
          name: string
          order_phone: string | null
          price: number
          quantity_in_stock: number
          sku: string | null
          supplier: string | null
          unit: string | null
          updated_at: string
          user_id: string
          wholesale_price: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          cost_price?: number | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_listed?: boolean
          min_stock_alert?: number
          name: string
          order_phone?: string | null
          price?: number
          quantity_in_stock?: number
          sku?: string | null
          supplier?: string | null
          unit?: string | null
          updated_at?: string
          user_id: string
          wholesale_price?: number | null
        }
        Update: {
          category?: string | null
          cost_price?: number | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_listed?: boolean
          min_stock_alert?: number
          name?: string
          order_phone?: string | null
          price?: number
          quantity_in_stock?: number
          sku?: string | null
          supplier?: string | null
          unit?: string | null
          updated_at?: string
          user_id?: string
          wholesale_price?: number | null
        }
        Relationships: []
      }
      profile_legal_history: {
        Row: {
          created_at: string
          id: string
          snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          snapshot: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          auto_reminders_enabled: boolean
          bank_details: string | null
          company_address: string | null
          company_city: string | null
          company_country: string | null
          company_email: string | null
          company_name: string | null
          company_phone: string | null
          company_postal_code: string | null
          company_website: string | null
          created_at: string
          id: string
          id_nat: string | null
          is_suspended: boolean
          last_seen_at: string | null
          legal_fields_config: Json | null
          legal_form: string | null
          legal_mentions: string | null
          payout_phone: string | null
          primary_currency: string
          rccm: string | null
          referral_code: string | null
          referred_by: string | null
          reminder_days_threshold: number
          reminder_repeat_days: number
          sector: string | null
          share_capital: string | null
          shwary_country: string | null
          shwary_merchant_id: string | null
          shwary_merchant_key: string | null
          suspended_at: string | null
          suspended_reason: string | null
          tax_number: string | null
          updated_at: string
          usage_modes: string[] | null
          user_id: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          auto_reminders_enabled?: boolean
          bank_details?: string | null
          company_address?: string | null
          company_city?: string | null
          company_country?: string | null
          company_email?: string | null
          company_name?: string | null
          company_phone?: string | null
          company_postal_code?: string | null
          company_website?: string | null
          created_at?: string
          id?: string
          id_nat?: string | null
          is_suspended?: boolean
          last_seen_at?: string | null
          legal_fields_config?: Json | null
          legal_form?: string | null
          legal_mentions?: string | null
          payout_phone?: string | null
          primary_currency?: string
          rccm?: string | null
          referral_code?: string | null
          referred_by?: string | null
          reminder_days_threshold?: number
          reminder_repeat_days?: number
          sector?: string | null
          share_capital?: string | null
          shwary_country?: string | null
          shwary_merchant_id?: string | null
          shwary_merchant_key?: string | null
          suspended_at?: string | null
          suspended_reason?: string | null
          tax_number?: string | null
          updated_at?: string
          usage_modes?: string[] | null
          user_id: string
          vat_number?: string | null
        }
        Update: {
          auto_reminders_enabled?: boolean
          bank_details?: string | null
          company_address?: string | null
          company_city?: string | null
          company_country?: string | null
          company_email?: string | null
          company_name?: string | null
          company_phone?: string | null
          company_postal_code?: string | null
          company_website?: string | null
          created_at?: string
          id?: string
          id_nat?: string | null
          is_suspended?: boolean
          last_seen_at?: string | null
          legal_fields_config?: Json | null
          legal_form?: string | null
          legal_mentions?: string | null
          payout_phone?: string | null
          primary_currency?: string
          rccm?: string | null
          referral_code?: string | null
          referred_by?: string | null
          reminder_days_threshold?: number
          reminder_repeat_days?: number
          sector?: string | null
          share_capital?: string | null
          shwary_country?: string | null
          shwary_merchant_id?: string | null
          shwary_merchant_key?: string | null
          suspended_at?: string | null
          suspended_reason?: string | null
          tax_number?: string | null
          updated_at?: string
          usage_modes?: string[] | null
          user_id?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      properties: {
        Row: {
          address: string | null
          available_from: string | null
          bedrooms: number | null
          city: string | null
          contact_phone: string | null
          created_at: string
          currency: string
          default_rent: number
          description: string | null
          id: string
          is_listed: boolean
          name: string
          photos: NonNullable<Json>
          property_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          available_from?: string | null
          bedrooms?: number | null
          city?: string | null
          contact_phone?: string | null
          created_at?: string
          currency?: string
          default_rent?: number
          description?: string | null
          id?: string
          is_listed?: boolean
          name: string
          photos?: NonNullable<Json>
          property_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          available_from?: string | null
          bedrooms?: number | null
          city?: string | null
          contact_phone?: string | null
          created_at?: string
          currency?: string
          default_rent?: number
          description?: string | null
          id?: string
          is_listed?: boolean
          name?: string
          photos?: NonNullable<Json>
          property_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      property_inspections: {
        Row: {
          created_at: string
          general_condition: string
          id: string
          inspection_date: string
          inspection_type: string
          lease_id: string
          notes: string | null
          photos: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          general_condition?: string
          id?: string
          inspection_date?: string
          inspection_type?: string
          lease_id: string
          notes?: string | null
          photos?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          general_condition?: string
          id?: string
          inspection_date?: string
          inspection_type?: string
          lease_id?: string
          notes?: string | null
          photos?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_inspections_lease_id_fkey"
            columns: ["lease_id"]
            isOneToOne: false
            referencedRelation: "leases"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_expenses: {
        Row: {
          amount: number
          category: string | null
          created_at: string
          currency: string
          due_day: number
          end_month: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          start_month: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string | null
          created_at?: string
          currency?: string
          due_day?: number
          end_month?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          start_month: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string
          currency?: string
          due_day?: number
          end_month?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          start_month?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rent_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          lease_id: string
          method: string
          notes: string | null
          paid_at: string
          payment_request_id: string | null
          period: string
          receipt_number: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency: string
          id?: string
          lease_id: string
          method?: string
          notes?: string | null
          paid_at?: string
          payment_request_id?: string | null
          period: string
          receipt_number?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          lease_id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          payment_request_id?: string | null
          period?: string
          receipt_number?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rent_payments_lease_id_fkey"
            columns: ["lease_id"]
            isOneToOne: false
            referencedRelation: "leases"
            referencedColumns: ["id"]
          },
        ]
      }
      rent_reminders_log: {
        Row: {
          error_message: string | null
          id: string
          kind: string
          lease_id: string
          period: string
          recipient_email: string | null
          sent_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          error_message?: string | null
          id?: string
          kind: string
          lease_id: string
          period: string
          recipient_email?: string | null
          sent_at?: string
          status?: string
          user_id: string
        }
        Update: {
          error_message?: string | null
          id?: string
          kind?: string
          lease_id?: string
          period?: string
          recipient_email?: string | null
          sent_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rent_reminders_log_lease_id_fkey"
            columns: ["lease_id"]
            isOneToOne: false
            referencedRelation: "leases"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_applications: {
        Row: {
          applicant_email: string
          applicant_id: string
          applicant_name: string
          applicant_phone: string | null
          created_at: string
          id: string
          message: string | null
          owner_id: string
          property_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_email: string
          applicant_id: string
          applicant_name: string
          applicant_phone?: string | null
          created_at?: string
          id?: string
          message?: string | null
          owner_id: string
          property_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          applicant_email?: string
          applicant_id?: string
          applicant_name?: string
          applicant_phone?: string | null
          created_at?: string
          id?: string
          message?: string | null
          owner_id?: string
          property_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_applications_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      school_fee_payments: {
        Row: {
          amount_paid: number
          created_at: string
          fee_type_id: string
          id: string
          notes: string | null
          payment_date: string
          payment_method: string | null
          receipt_number: string | null
          school_year_id: string
          student_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          fee_type_id: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string | null
          receipt_number?: string | null
          school_year_id: string
          student_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          fee_type_id?: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string | null
          receipt_number?: string | null
          school_year_id?: string
          student_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_fee_payments_fee_type_id_fkey"
            columns: ["fee_type_id"]
            isOneToOne: false
            referencedRelation: "school_fee_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_fee_payments_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_fee_payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      school_fee_types: {
        Row: {
          amount: number
          created_at: string
          currency: string
          description: string | null
          id: string
          is_mandatory: boolean
          name: string
          school_year_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_mandatory?: boolean
          name: string
          school_year_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_mandatory?: boolean
          name?: string
          school_year_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_fee_types_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      school_years: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_active: boolean
          name: string
          start_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_active?: boolean
          name: string
          start_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sender_phone_otps: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          phone_number: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          phone_number: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          phone_number?: string
          user_id?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          movement_type: string
          new_stock: number
          previous_stock: number
          product_id: string
          quantity: number
          reason: string | null
          reference_id: string | null
          reference_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          movement_type?: string
          new_stock?: number
          previous_stock?: number
          product_id: string
          quantity: number
          reason?: string | null
          reference_id?: string | null
          reference_type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          movement_type?: string
          new_stock?: number
          previous_stock?: number
          product_id?: string
          quantity?: number
          reason?: string | null
          reference_id?: string | null
          reference_type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      student_enrollments: {
        Row: {
          class_id: string
          client_id: string
          created_at: string
          enrollment_date: string
          id: string
          notes: string | null
          school_year_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          client_id: string
          created_at?: string
          enrollment_date?: string
          id?: string
          notes?: string | null
          school_year_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_id?: string
          client_id?: string
          created_at?: string
          enrollment_date?: string
          id?: string
          notes?: string | null
          school_year_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_enrollments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          city: string | null
          class_id: string | null
          created_at: string
          date_of_birth: string | null
          enrollment_date: string | null
          first_name: string
          gender: string | null
          health_info: string | null
          id: string
          last_name: string
          matricule: string
          notes: string | null
          parent_address: string | null
          parent_email: string | null
          parent_name: string
          parent_phone: string | null
          parent_profession: string | null
          parent_relationship: string | null
          photo_url: string | null
          previous_school: string | null
          school_year_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          class_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          enrollment_date?: string | null
          first_name: string
          gender?: string | null
          health_info?: string | null
          id?: string
          last_name: string
          matricule: string
          notes?: string | null
          parent_address?: string | null
          parent_email?: string | null
          parent_name: string
          parent_phone?: string | null
          parent_profession?: string | null
          parent_relationship?: string | null
          photo_url?: string | null
          previous_school?: string | null
          school_year_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          city?: string | null
          class_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          enrollment_date?: string | null
          first_name?: string
          gender?: string | null
          health_info?: string | null
          id?: string
          last_name?: string
          matricule?: string
          notes?: string | null
          parent_address?: string | null
          parent_email?: string | null
          parent_name?: string
          parent_phone?: string | null
          parent_profession?: string | null
          parent_relationship?: string | null
          photo_url?: string | null
          previous_school?: string | null
          school_year_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          category: string | null
          coefficient: number
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          coefficient?: number
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          coefficient?: number
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_dispatch_tokens: {
        Row: {
          expires_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          id?: string
        }
        Update: {
          expires_at?: string
          id?: string
        }
        Relationships: []
      }
      subscription_reminders_log: {
        Row: {
          created_at: string
          due_date: string
          error_message: string | null
          id: string
          milestone: string
          payment_token: string | null
          recipient_email: string | null
          status: string
          subscription_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_date: string
          error_message?: string | null
          id?: string
          milestone: string
          payment_token?: string | null
          recipient_email?: string | null
          status?: string
          subscription_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          due_date?: string
          error_message?: string | null
          id?: string
          milestone?: string
          payment_token?: string | null
          recipient_email?: string | null
          status?: string
          subscription_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_reminders_log_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_services: {
        Row: {
          created_at: string
          default_currency: string | null
          default_frequency: string | null
          default_price: number | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_currency?: string | null
          default_frequency?: string | null
          default_price?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_currency?: string | null
          default_frequency?: string | null
          default_price?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount: number
          auto_renew: boolean
          client_id: string | null
          client_name: string
          created_at: string
          currency: string
          end_date: string | null
          frequency: string
          generated_count: number
          id: string
          is_active: boolean
          is_own_service: boolean
          last_generated_at: string | null
          next_due_date: string
          notes: string | null
          payment_method: string | null
          provider_cost: number
          provider_cost_frequency: string
          provider_name: string | null
          service_instance: string
          service_name: string
          start_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          auto_renew?: boolean
          client_id?: string | null
          client_name: string
          created_at?: string
          currency?: string
          end_date?: string | null
          frequency?: string
          generated_count?: number
          id?: string
          is_active?: boolean
          is_own_service?: boolean
          last_generated_at?: string | null
          next_due_date: string
          notes?: string | null
          payment_method?: string | null
          provider_cost?: number
          provider_cost_frequency?: string
          provider_name?: string | null
          service_instance?: string
          service_name: string
          start_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          auto_renew?: boolean
          client_id?: string | null
          client_name?: string
          created_at?: string
          currency?: string
          end_date?: string | null
          frequency?: string
          generated_count?: number
          id?: string
          is_active?: boolean
          is_own_service?: boolean
          last_generated_at?: string | null
          next_due_date?: string
          notes?: string | null
          payment_method?: string | null
          provider_cost?: number
          provider_cost_frequency?: string
          provider_name?: string | null
          service_instance?: string
          service_name?: string
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_deliveries: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          id: string
          owner_id: string
          product_id: string | null
          product_name: string
          quantity: number
          received_quantity: number | null
          reported_sold: number
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sku: string | null
          status: string
          suggested_price: number | null
          supplier_id: string
          supplier_user_id: string
          unit: string
          unit_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          owner_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          received_quantity?: number | null
          reported_sold?: number
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sku?: string | null
          status?: string
          suggested_price?: number | null
          supplier_id: string
          supplier_user_id: string
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          owner_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          received_quantity?: number | null
          reported_sold?: number
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sku?: string | null
          status?: string
          suggested_price?: number | null
          supplier_id?: string
          supplier_user_id?: string
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_deliveries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_deliveries_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_digest_log: {
        Row: {
          created_at: string
          digest_date: string
          error_message: string | null
          id: string
          recipient_email: string | null
          status: string
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          digest_date: string
          error_message?: string | null
          id?: string
          recipient_email?: string | null
          status?: string
          supplier_id: string
        }
        Update: {
          created_at?: string
          digest_date?: string
          error_message?: string | null
          id?: string
          recipient_email?: string | null
          status?: string
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_digest_log_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invite_log: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          recipient_email: string
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          recipient_email: string
          supplier_id: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          recipient_email?: string
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invite_log_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          created_at: string
          email: string
          id: string
          invite_token: string
          is_active: boolean
          linked_at: string | null
          name: string
          owner_id: string
          phone: string | null
          supplier_user_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          invite_token?: string
          is_active?: boolean
          linked_at?: string | null
          name: string
          owner_id: string
          phone?: string | null
          supplier_user_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invite_token?: string
          is_active?: boolean
          linked_at?: string | null
          name?: string
          owner_id?: string
          phone?: string | null
          supplier_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      teacher_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          notes: string | null
          payment_date: string
          payment_method: string | null
          period: string | null
          teacher_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string | null
          period?: string | null
          teacher_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string | null
          period?: string | null
          teacher_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_payments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teachers: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          first_name: string
          hire_date: string | null
          id: string
          is_active: boolean
          last_name: string
          notes: string | null
          phone: string | null
          salary_amount: number | null
          salary_currency: string | null
          subject_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          first_name: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          last_name: string
          notes?: string | null
          phone?: string | null
          salary_amount?: number | null
          salary_currency?: string | null
          subject_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          last_name?: string
          notes?: string | null
          phone?: string | null
          salary_amount?: number | null
          salary_currency?: string | null
          subject_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teachers_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invitation_accepted: boolean | null
          invitation_token: string | null
          invited_at: string
          is_active: boolean
          member_email: string
          member_user_id: string | null
          owner_id: string
          permissions: NonNullable<Json>
          role: string
          role_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invitation_accepted?: boolean | null
          invitation_token?: string | null
          invited_at?: string
          is_active?: boolean
          member_email: string
          member_user_id?: string | null
          owner_id: string
          permissions?: NonNullable<Json>
          role?: string
          role_id?: string | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invitation_accepted?: boolean | null
          invitation_token?: string | null
          invited_at?: string
          is_active?: boolean
          member_email?: string
          member_user_id?: string | null
          owner_id?: string
          permissions?: NonNullable<Json>
          role?: string
          role_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "team_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          owner_id: string
          permissions: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          owner_id: string
          permissions?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          owner_id?: string
          permissions?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      tenant_rental_shares: {
        Row: {
          claimant_email: string | null
          claimant_user_id: string | null
          created_at: string
          enabled: boolean
          id: string
          lease_id: string | null
          property_id: string | null
          public_token: string
          rental_id: string
          status: string
          tenant_name: string
          tenant_user_id: string
        }
        ComputedFields: never
        Insert: {
          claimant_email?: string | null
          claimant_user_id?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          lease_id?: string | null
          property_id?: string | null
          public_token?: string
          rental_id: string
          status?: string
          tenant_name: string
          tenant_user_id: string
        }
        Update: {
          claimant_email?: string | null
          claimant_user_id?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          lease_id?: string | null
          property_id?: string | null
          public_token?: string
          rental_id?: string
          status?: string
          tenant_name?: string
          tenant_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_rental_shares_lease_id_fkey"
            columns: ["lease_id"]
            isOneToOne: false
            referencedRelation: "leases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_rental_shares_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_rental_shares_rental_id_fkey"
            columns: ["rental_id"]
            isOneToOne: true
            referencedRelation: "tenant_rentals"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_rentals: {
        Row: {
          address: string | null
          created_at: string
          currency: string
          due_day: number
          end_date: string | null
          guarantee_months: number
          id: string
          landlord_email: string | null
          landlord_name: string
          landlord_phone: string
          name: string
          notes: string | null
          payments: NonNullable<Json>
          rent_amount: number
          rent_paid_on: string | null
          start_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          currency?: string
          due_day?: number
          end_date?: string | null
          guarantee_months?: number
          id?: string
          landlord_email?: string | null
          landlord_name: string
          landlord_phone: string
          name: string
          notes?: string | null
          payments?: NonNullable<Json>
          rent_amount: number
          rent_paid_on?: string | null
          start_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          currency?: string
          due_day?: number
          end_date?: string | null
          guarantee_months?: number
          id?: string
          landlord_email?: string | null
          landlord_name?: string
          landlord_phone?: string
          name?: string
          notes?: string | null
          payments?: NonNullable<Json>
          rent_amount?: number
          rent_paid_on?: string | null
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verified_sender_phones: {
        Row: {
          id: string
          phone_number: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          phone_number: string
          user_id: string
          verified_at?: string
        }
        Update: {
          id?: string
          phone_number?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_debt_catalog_amount: {
        Args: { p_debt_id: string; p_item: Json; p_operation_id: string }
        Returns: Json
      }
      apply_referral: { Args: { p_code: string }; Returns: boolean }
      claim_lease: { Args: { p_token: string }; Returns: boolean }
      claim_supplier_invite: { Args: { p_token: string }; Returns: number }
      claim_supplier_links: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      consume_subscription_dispatch: {
        Args: { p_id: string }
        Returns: boolean
      }
      create_credit_debt: { Args: { p_debt: Json }; Returns: Json }
      create_lease_payment_request: {
        Args: { p_months?: number; p_token: string }
        Returns: string
      }
      create_tenant_rental_share: {
        Args: { p_rental_id: string; p_rotate?: boolean; p_tenant_name: string }
        Returns: string
      }
      disable_tenant_rental_share: {
        Args: { p_rental_id: string }
        Returns: undefined
      }
      ensure_update_email_draft: {
        Args: {
          p_guide_url: string
          p_html: string
          p_release_id: string
          p_subject: string
        }
        Returns: string
      }
      generate_student_matricule: {
        Args: { p_user_id: string }
        Returns: string
      }
      get_contract_for_signing: {
        Args: { p_contract_id: string; p_token: string }
        Returns: Json
      }
      get_lease_portal: { Args: { p_token: string }; Returns: Json }
      get_payment_request_public: { Args: { p_token: string }; Returns: Json }
      get_public_listings: { Args: Record<PropertyKey, never>; Returns: Json }
      get_public_merchant_info: {
        Args: { p_token: string }
        Returns: {
          company_name: string
          id_nat: string
          logo_url: string
          rccm: string
          tax_number: string
        }[]
      }
      get_public_shop_products: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_team_permission: {
        Args: { _feature: string; _owner_id: string; _user_id: string }
        Returns: string
      }
      get_tenant_rental_share: { Args: { p_token: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_team_access: {
        Args: {
          _feature: string
          _min_level?: string
          _owner_id: string
          _user_id: string
        }
        Returns: boolean
      }
      is_contract_owner: {
        Args: { _contract_id: string; _user_id: string }
        Returns: boolean
      }
      merge_clients: {
        Args: { p_confirm?: boolean; p_duplicate: string; p_keep: string }
        Returns: Json
      }
      my_referral_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: number
          code: string
          total: number
        }[]
      }
      my_supplier_space: { Args: Record<PropertyKey, never>; Returns: Json }
      request_tenant_rental_claim: {
        Args: { p_token: string }
        Returns: string
      }
      review_supplier_delivery: {
        Args: {
          p_accept: boolean
          p_id: string
          p_note?: string
          p_product_id?: string
          p_received_qty?: number
          p_sale_price?: number
        }
        Returns: Json
      }
      review_tenant_rental_claim: {
        Args: { p_accept: boolean; p_share_id: string }
        Returns: Json
      }
      shop_supplier_sales: {
        Args: Record<PropertyKey, never>
        Returns: {
          delivery_id: string
          sold: number
        }[]
      }
      sign_contract_with_token: {
        Args: { p_signature: string; p_token: string }
        Returns: boolean
      }
      sign_lease_with_token: {
        Args: { p_signature: string; p_token: string }
        Returns: boolean
      }
      supplier_digest_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          currency: string
          delivery_id: string
          product_name: string
          received: number
          reported: number
          sale_price: number
          shop_email: string
          shop_name: string
          shop_phone: string
          sold: number
          supplier_email: string
          supplier_id: string
          supplier_name: string
          unit: string
        }[]
      }
      supplier_sales_for: {
        Args: { p_owner: string }
        Returns: {
          delivery_id: string
          sold: number
        }[]
      }
      touch_last_seen: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "user"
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
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const

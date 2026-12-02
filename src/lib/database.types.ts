export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: {
          id:         string
          name:       string
          rut:        string
          address:    string | null
          phone:      string | null
          is_master:  boolean
          created_at: string
        }
        Insert: {
          id?:        string
          name:       string
          rut:        string
          address?:   string | null
          phone?:     string | null
          is_master?: boolean
          created_at?: string
        }
        Update: {
          id?:        string
          name?:      string
          rut?:       string
          address?:   string | null
          phone?:     string | null
          is_master?: boolean
          created_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          id:         string
          org_id:     string
          first_name: string
          last_name:  string
          email:      string
          phone:      string | null
          role:       'superadmin' | 'admin'
          is_owner:   boolean
          created_at: string
        }
        Insert: {
          id:         string
          org_id:     string
          first_name: string
          last_name:  string
          email:      string
          phone?:     string | null
          role?:      'superadmin' | 'admin'
          is_owner?:  boolean
          created_at?: string
        }
        Update: {
          id?:        string
          org_id?:    string
          first_name?: string
          last_name?:  string
          email?:      string
          phone?:      string | null
          role?:       'superadmin' | 'admin'
          is_owner?:   boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "users_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          }
        ]
      }
      clients: {
        Row: {
          id:              string
          rut:             string
          nombre_fantasia: string
          created_at:      string
        }
        Insert: {
          id?:             string
          rut:             string
          nombre_fantasia: string
          created_at?:     string
        }
        Update: {
          id?:              string
          rut?:             string
          nombre_fantasia?: string
          created_at?:      string
        }
        Relationships: []
      }
      sales: {
        Row: {
          id:           string
          org_id:       string
          client_id:    string
          billing_date: string
          amount:       number
          currency:     '$' | 'USD'
          created_at:   string
        }
        Insert: {
          id?:          string
          org_id:       string
          client_id:    string
          billing_date: string
          amount:       number
          currency:     '$' | 'USD'
          created_at?:  string
        }
        Update: {
          id?:           string
          org_id?:       string
          client_id?:    string
          billing_date?: string
          amount?:       number
          currency?:     '$' | 'USD'
          created_at?:   string
        }
        Relationships: [
          {
            foreignKeyName: "sales_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          }
        ]
      }
      month_status: {
        Row: {
          id:         string
          org_id:     string
          year:       number
          month:      number
          status:     'pendiente' | 'procesando' | 'pago'
          note:       string | null
          created_at: string
        }
        Insert: {
          id?:        string
          org_id:     string
          year:       number
          month:      number
          status?:    'pendiente' | 'procesando' | 'pago'
          note?:      string | null
          created_at?: string
        }
        Update: {
          id?:        string
          org_id?:    string
          year?:      number
          month?:     number
          status?:    'pendiente' | 'procesando' | 'pago'
          note?:      string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "month_status_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      client_ownership: {
        Row: {
          client_id:         string | null
          rut:               string | null
          nombre_fantasia:   string | null
          org_id:            string | null
          org_name:          string | null
          last_billing_date: string | null
          is_active:         boolean | null
        }
        Relationships: []
      }
      org_month_summary: {
        Row: {
          org_id:          string | null
          org_name:        string | null
          year:            number | null
          month:           number | null
          total_billed_uy: number | null
          total_billed_usd: number | null
          total_billed:    number | null
          client_count:    number | null
          royalties:       number | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_user_org_id:   { Args: Record<string, never>; Returns: string }
      get_user_role:     { Args: Record<string, never>; Returns: string }
      is_superadmin:     { Args: Record<string, never>; Returns: boolean }
      is_owner_in_org:   { Args: { target_org_id: string }; Returns: boolean }
      transfer_ownership: { Args: { new_owner_id: string }; Returns: undefined }
      delete_org_user:    { Args: { target_user_id: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  TableName extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]),
> = (DefaultSchema["Tables"] & DefaultSchema["Views"])[TableName] extends {
  Row: infer R
}
  ? R
  : never

export type TablesInsert<
  TableName extends keyof DefaultSchema["Tables"],
> = DefaultSchema["Tables"][TableName] extends {
  Insert: infer I
}
  ? I
  : never

export type TablesUpdate<
  TableName extends keyof DefaultSchema["Tables"],
> = DefaultSchema["Tables"][TableName] extends {
  Update: infer U
}
  ? U
  : never

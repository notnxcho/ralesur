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
      clients: {
        Row: {
          created_at: string
          id: string
          razon_social: string
          rut: string
        }
        Insert: {
          created_at?: string
          id?: string
          razon_social: string
          rut: string
        }
        Update: {
          created_at?: string
          id?: string
          razon_social?: string
          rut?: string
        }
        Relationships: []
      }
      franchisees: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          role: string
        }
        Insert: {
          created_at?: string
          email: string
          id: string
          name: string
          role?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          role?: string
        }
        Relationships: []
      }
      invoice_line_items: {
        Row: {
          concept: string
          id: string
          invoice_id: string
          price: number
        }
        Insert: {
          concept: string
          id?: string
          invoice_id: string
          price?: number
        }
        Update: {
          concept?: string
          id?: string
          invoice_id?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          client_id: string
          created_at: string
          date: string
          file_path: string | null
          franchisee_id: string
          id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          date?: string
          file_path?: string | null
          franchisee_id: string
          id?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          date?: string
          file_path?: string | null
          franchisee_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_ownership"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_franchisee_id_fkey"
            columns: ["franchisee_id"]
            isOneToOne: false
            referencedRelation: "client_ownership"
            referencedColumns: ["franchisee_id"]
          },
          {
            foreignKeyName: "invoices_franchisee_id_fkey"
            columns: ["franchisee_id"]
            isOneToOne: false
            referencedRelation: "franchisees"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      client_ownership: {
        Row: {
          client_id: string | null
          franchisee_id: string | null
          franchisee_name: string | null
          is_active: boolean | null
          last_invoice_date: string | null
          razon_social: string | null
          rut: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_user_role: { Args: Record<string, never>; Returns: string }
      is_superadmin: { Args: Record<string, never>; Returns: boolean }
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

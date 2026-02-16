import { useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"

interface InvoiceWithDetails {
  id: string
  date: string
  created_at: string
  client_id: string
  franchisee_id: string
  file_path: string | null
  clients: { rut: string; razon_social: string } | null
  invoice_line_items: Array<{ id: string; concept: string; price: number }>
}

interface InvoiceFilters {
  dateFrom?: string
  dateTo?: string
  clientId?: string
}

export function useInvoices(franchiseeId: string | undefined, filters?: InvoiceFilters) {
  const [invoices, setInvoices] = useState<InvoiceWithDetails[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!franchiseeId) return
    setLoading(true)

    let query = supabase
      .from("invoices")
      .select("*, clients(rut, razon_social), invoice_line_items(id, concept, price)")
      .eq("franchisee_id", franchiseeId)
      .order("date", { ascending: false })

    if (filters?.dateFrom) {
      query = query.gte("date", filters.dateFrom)
    }
    if (filters?.dateTo) {
      query = query.lte("date", filters.dateTo)
    }
    if (filters?.clientId) {
      query = query.eq("client_id", filters.clientId)
    }

    const { data } = await query

    setInvoices((data as unknown as InvoiceWithDetails[]) ?? [])
    setLoading(false)
  }, [franchiseeId, filters?.dateFrom, filters?.dateTo, filters?.clientId])

  useEffect(() => { fetch() }, [fetch])

  return { invoices, loading, refetch: fetch }
}

interface CreateInvoiceData {
  franchiseeId: string
  clientId: string
  date: string
  lineItems: Array<{ concept: string; price: number }>
  file?: File | null
}

export function useCreateInvoice() {
  const [loading, setLoading] = useState(false)

  const create = useCallback(async (data: CreateInvoiceData) => {
    setLoading(true)

    let filePath: string | null = null

    // Upload file if provided
    if (data.file) {
      const ext = data.file.name.split(".").pop()
      const fileName = `${data.franchiseeId}/${crypto.randomUUID()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from("invoices")
        .upload(fileName, data.file)

      if (uploadError) {
        setLoading(false)
        return { error: uploadError }
      }
      filePath = fileName
    }

    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .insert({
        franchisee_id: data.franchiseeId,
        client_id: data.clientId,
        date: data.date,
        file_path: filePath,
      })
      .select("id")
      .single()

    if (invoiceError || !invoice) {
      setLoading(false)
      return { error: invoiceError }
    }

    const lineItems = data.lineItems.map((item) => ({
      invoice_id: invoice.id,
      concept: item.concept,
      price: item.price,
    }))

    const { error: lineItemsError } = await supabase
      .from("invoice_line_items")
      .insert(lineItems)

    setLoading(false)
    return { error: lineItemsError }
  }, [])

  return { create, loading }
}

export function useInvoiceFileUrl() {
  const getUrl = useCallback(async (filePath: string) => {
    const { data } = await supabase.storage
      .from("invoices")
      .createSignedUrl(filePath, 3600)
    return data?.signedUrl ?? null
  }, [])

  return { getUrl }
}

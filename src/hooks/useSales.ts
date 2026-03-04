import { useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import { cleanRut } from "@/lib/rut"
import type { Tables, TablesUpdate } from "@/lib/database.types"

type Sale = Tables<"sales">
type Client = Tables<"clients">

export type SaleWithClient = Sale & { clients: Client }

interface SaleFilters {
  year?:  number
  month?: number
}

// ---------------------------------------------------------------------------
// List sales for an org (with optional month/year filter)
// ---------------------------------------------------------------------------
export function useSales(orgId: string | undefined, filters: SaleFilters = {}) {
  const [sales, setSales]     = useState<SaleWithClient[]>([])
  const [loading, setLoading]   = useState(true)

  const fetch = useCallback(async () => {
    if (!orgId) { setLoading(false); return }
    setLoading(true)

    let query = supabase
      .from("sales")
      .select("*, clients(*)")
      .eq("org_id", orgId)
      .order("billing_date", { ascending: false })

    if (filters.year && filters.month) {
      const from = `${filters.year}-${String(filters.month).padStart(2, "0")}-01`
      const lastDay = new Date(filters.year, filters.month, 0).getDate()
      const to = `${filters.year}-${String(filters.month).padStart(2, "0")}-${lastDay}`
      query = query.gte("billing_date", from).lte("billing_date", to)
    } else if (filters.year) {
      query = query
        .gte("billing_date", `${filters.year}-01-01`)
        .lte("billing_date", `${filters.year}-12-31`)
    }

    const { data } = await query
    setSales((data as SaleWithClient[]) ?? [])
    setLoading(false)
  }, [orgId, filters.year, filters.month])

  useEffect(() => { fetch() }, [fetch])

  async function updateSale(saleId: string, values: TablesUpdate<"sales">) {
    const { error } = await supabase
      .from("sales")
      .update(values)
      .eq("id", saleId)
    if (!error) await fetch()
    return { error }
  }

  async function deleteSale(saleId: string) {
    const { error } = await supabase
      .from("sales")
      .delete()
      .eq("id", saleId)
    if (!error) await fetch()
    return { error }
  }

  return { sales, loading, refetch: fetch, updateSale, deleteSale }
}

// ---------------------------------------------------------------------------
// Create a single sale (handles new/existing client logic)
// ---------------------------------------------------------------------------
interface CreateSaleInput {
  rut:             string
  nombre_fantasia: string
  billing_date:    string
  amount:          number
  currency:        "$" | "USD"
  org_id:          string
}

export function useCreateSale() {
  const [loading, setLoading] = useState(false)

  async function createSale(input: CreateSaleInput) {
    setLoading(true)

    const cleanedRut = cleanRut(input.rut)

    // 1. Look up existing client
    const { data: existing } = await supabase
      .from("clients")
      .select("id")
      .eq("rut", cleanedRut)
      .maybeSingle()

    let clientId: string

    if (existing) {
      clientId = existing.id
    } else {
      // 2. Create new client
      const { data: newClient, error: clientError } = await supabase
        .from("clients")
        .insert({ rut: cleanedRut, nombre_fantasia: input.nombre_fantasia })
        .select("id")
        .single()

      if (clientError || !newClient) {
        setLoading(false)
        return { error: clientError ?? new Error("Error al crear cliente") }
      }
      clientId = newClient.id
    }

    // 3. Insert sale
    const { error } = await supabase.from("sales").insert({
      org_id:       input.org_id,
      client_id:    clientId,
      billing_date: input.billing_date,
      amount:       input.amount,
      currency:     input.currency,
    })

    setLoading(false)
    return { error }
  }

  return { createSale, loading }
}

// ---------------------------------------------------------------------------
// Bulk CSV sales upload
// ---------------------------------------------------------------------------
interface CsvRow {
  rut:             string
  nombre_fantasia: string
  fecha:           string
  monto:           number
  moneda:          "$" | "USD"
}

export function parseSalesCsv(text: string): { rows: CsvRow[]; errors: string[] } {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return { rows: [], errors: ["El archivo está vacío o no tiene datos"] }

  const headers = lines[0].split(",").map(h => h.trim().toLowerCase())
  const required = ["rut", "nombre_fantasia", "fecha", "monto", "moneda"]
  const missing = required.filter(h => !headers.includes(h))
  if (missing.length > 0) {
    return { rows: [], errors: [`Columnas faltantes: ${missing.join(", ")}`] }
  }

  const rows: CsvRow[] = []
  const errors: string[] = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const values = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""))
    const get = (col: string) => values[headers.indexOf(col)] ?? ""

    const rut             = cleanRut(get("rut"))
    const nombre_fantasia = get("nombre_fantasia")
    const fecha           = get("fecha")
    const montoStr        = get("monto")
    const monedaRaw       = get("moneda").toUpperCase()

    if (!rut) { errors.push(`Fila ${i + 1}: RUT inválido`); continue }
    if (!fecha) { errors.push(`Fila ${i + 1}: Fecha inválida`); continue }

    const monto = parseFloat(montoStr.replace(/[^0-9.]/g, ""))
    if (isNaN(monto) || monto < 0) { errors.push(`Fila ${i + 1}: Monto inválido`); continue }

    const moneda: "$" | "USD" = monedaRaw === "USD" ? "USD" : "$"

    // Convert fecha dd/MM/yyyy or yyyy-MM-dd to yyyy-MM-dd
    let billing_date = fecha
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(fecha)) {
      const [d, m, y] = fecha.split("/")
      billing_date = `${y}-${m}-${d}`
    }

    rows.push({ rut, nombre_fantasia, fecha: billing_date, monto, moneda })
  }

  return { rows, errors }
}

export function useBulkSales() {
  const [loading, setLoading] = useState(false)

  async function uploadSales(rows: CsvRow[], orgId: string) {
    if (rows.length === 0) return { error: new Error("Sin filas para insertar"), count: 0 }
    setLoading(true)

    // 1. Collect unique RUTs
    const uniqueRuts = [...new Set(rows.map(r => r.rut))]

    // 2. Fetch existing clients
    const { data: existingClients } = await supabase
      .from("clients")
      .select("id, rut")
      .in("rut", uniqueRuts)

    const clientMap = new Map<string, string>()
    for (const c of existingClients ?? []) {
      clientMap.set(c.rut, c.id)
    }

    // 3. Create missing clients
    const missingRuts = uniqueRuts.filter(r => !clientMap.has(r))
    if (missingRuts.length > 0) {
      const newClients = missingRuts.map(rut => ({
        rut,
        nombre_fantasia: rows.find(r => r.rut === rut)?.nombre_fantasia ?? rut,
      }))

      const { data: created, error: createError } = await supabase
        .from("clients")
        .insert(newClients)
        .select("id, rut")

      if (createError) {
        setLoading(false)
        return { error: new Error(createError.message), count: 0 }
      }

      for (const c of created ?? []) {
        clientMap.set(c.rut, c.id)
      }
    }

    // 4. Build sales inserts
    const salesInserts = rows.map(row => ({
      org_id:       orgId,
      client_id:    clientMap.get(row.rut)!,
      billing_date: row.fecha,
      amount:       row.monto,
      currency:     row.moneda,
    }))

    // 5. Insert in batches of 100
    let inserted = 0
    for (let i = 0; i < salesInserts.length; i += 100) {
      const batch = salesInserts.slice(i, i + 100)
      const { error } = await supabase.from("sales").insert(batch)
      if (error) {
        setLoading(false)
        return { error: new Error(error.message), count: inserted }
      }
      inserted += batch.length
    }

    setLoading(false)
    return { error: null, count: inserted }
  }

  return { uploadSales, loading }
}

// ---------------------------------------------------------------------------
// Client RUT lookup (for autocomplete in SaleNew)
// ---------------------------------------------------------------------------
export function useClientLookup() {
  const [client, setClient]   = useState<{ id: string; nombre_fantasia: string } | null>(null)
  const [searching, setSearching] = useState(false)

  const lookup = useCallback(async (rut: string) => {
    const cleaned = cleanRut(rut)
    if (!cleaned) { setClient(null); return }
    setSearching(true)

    const { data } = await supabase
      .from("clients")
      .select("id, nombre_fantasia")
      .eq("rut", cleaned)
      .maybeSingle()

    setClient(data ?? null)
    setSearching(false)
  }, [])

  return { client, searching, lookup, clearClient: () => setClient(null) }
}

// ---------------------------------------------------------------------------
// Client search (global, via client_ownership view)
// ---------------------------------------------------------------------------
export type ClientOwnershipRow = {
  client_id:         string | null
  rut:               string | null
  nombre_fantasia:   string | null
  org_id:            string | null
  org_name:          string | null
  last_billing_date: string | null
  is_active:         boolean | null
}

export function useClientSearch() {
  const [results, setResults]   = useState<ClientOwnershipRow[]>([])
  const [loading, setLoading]   = useState(false)

  const search = useCallback(async (query: string) => {
    if (!query || query.length < 2) { setResults([]); return }
    setLoading(true)

    const cleanQuery = cleanRut(query)

    const { data } = await supabase
      .from("client_ownership")
      .select("*")
      .or(`rut.ilike.%${cleanQuery}%,nombre_fantasia.ilike.%${query}%`)
      .order("last_billing_date", { ascending: false, nullsFirst: false })

    setResults(data ?? [])
    setLoading(false)
  }, [])

  return { results, loading, search }
}

// ---------------------------------------------------------------------------
// Franchise search (org by name → active clients)
// ---------------------------------------------------------------------------
export function useFranchiseSearch() {
  const [orgs, setOrgs]         = useState<Tables<"organizations">[]>([])
  const [searching, setSearching] = useState(false)

  const searchOrgs = useCallback(async (query: string) => {
    if (!query || query.length < 2) { setOrgs([]); return }
    setSearching(true)

    const { data } = await supabase
      .from("organizations")
      .select("*")
      .ilike("name", `%${query}%`)
      .eq("is_master", false)
      .order("name")

    setOrgs(data ?? [])
    setSearching(false)
  }, [])

  async function getOrgClients(orgId: string) {
    const { data } = await supabase
      .from("client_ownership")
      .select("*")
      .eq("org_id", orgId)
      .eq("is_active", true)
      .order("last_billing_date", { ascending: false })

    return (data as ClientOwnershipRow[]) ?? []
  }

  return { orgs, searching, searchOrgs, getOrgClients }
}

import { useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import type { Tables } from "@/lib/database.types"

type ClientOwnership = Tables<"client_ownership">

export function useMyClients(franchiseeId: string | undefined) {
  const [clients, setClients] = useState<ClientOwnership[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!franchiseeId) return
    setLoading(true)
    const { data } = await supabase
      .from("client_ownership")
      .select("*")
      .eq("franchisee_id", franchiseeId)
      .eq("is_active", true)
      .order("last_invoice_date", { ascending: false })

    setClients(data ?? [])
    setLoading(false)
  }, [franchiseeId])

  useEffect(() => { fetch() }, [fetch])

  return { clients, loading, refetch: fetch }
}

export function useClientSearch() {
  const [results, setResults] = useState<ClientOwnership[]>([])
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setResults([])
      return
    }
    setLoading(true)

    const cleanQuery = query.replace(/[.\-]/g, "")

    const { data } = await supabase
      .from("client_ownership")
      .select("*")
      .or(`rut.ilike.%${cleanQuery}%,razon_social.ilike.%${query}%`)
      .order("last_invoice_date", { ascending: false, nullsFirst: false })

    // Deduplicate by client_id, keeping the most recent active entry
    const seen = new Map<string, ClientOwnership>()
    for (const row of data ?? []) {
      if (!row.client_id) continue
      const existing = seen.get(row.client_id)
      if (!existing || (row.is_active && !existing.is_active)) {
        seen.set(row.client_id, row)
      }
    }

    setResults(Array.from(seen.values()))
    setLoading(false)
  }, [])

  return { results, loading, search }
}

export function useClientAutocomplete() {
  const [suggestions, setSuggestions] = useState<Array<{ id: string; rut: string; razon_social: string }>>([])
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setSuggestions([])
      return
    }
    setLoading(true)

    const cleanQuery = query.replace(/[.\-]/g, "")

    const { data } = await supabase
      .from("clients")
      .select("id, rut, razon_social")
      .or(`rut.ilike.%${cleanQuery}%,razon_social.ilike.%${query}%`)
      .limit(10)

    setSuggestions(data ?? [])
    setLoading(false)
  }, [])

  return { suggestions, loading, search, setSuggestions }
}

import { useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import type { Tables } from "@/lib/database.types"

type MonthStatus = Tables<"month_status">
type OrgMonthSummary = Tables<"org_month_summary">

// ---------------------------------------------------------------------------
// All month_status rows for an org
// ---------------------------------------------------------------------------
export function useMonthStatuses(orgId: string | undefined) {
  const [statuses, setStatuses] = useState<MonthStatus[]>([])
  const [loading, setLoading]   = useState(true)

  const fetch = useCallback(async () => {
    if (!orgId) { setLoading(false); return }
    setLoading(true)
    const { data } = await supabase
      .from("month_status")
      .select("*")
      .eq("org_id", orgId)
      .order("year",  { ascending: false })
      .order("month", { ascending: false })
    setStatuses(data ?? [])
    setLoading(false)
  }, [orgId])

  useEffect(() => { fetch() }, [fetch])

  async function upsertStatus(
    orgId: string,
    year: number,
    month: number,
    values: { status?: 'pendiente' | 'procesando' | 'pago'; note?: string | null }
  ) {
    const { error } = await supabase
      .from("month_status")
      .upsert(
        { org_id: orgId, year, month, ...values },
        { onConflict: "org_id,year,month" }
      )
    if (!error) await fetch()
    return { error }
  }

  return { statuses, loading, refetch: fetch, upsertStatus }
}

// ---------------------------------------------------------------------------
// Org monthly summaries (from view)
// ---------------------------------------------------------------------------
export function useOrgMonthlySummaries(orgId: string | undefined) {
  const [summaries, setSummaries] = useState<OrgMonthSummary[]>([])
  const [loading, setLoading]     = useState(true)

  const fetch = useCallback(async () => {
    if (!orgId) { setLoading(false); return }
    setLoading(true)
    const { data } = await supabase
      .from("org_month_summary")
      .select("*")
      .eq("org_id", orgId)
      .order("year",  { ascending: false })
      .order("month", { ascending: false })
    setSummaries(data ?? [])
    setLoading(false)
  }, [orgId])

  useEffect(() => { fetch() }, [fetch])

  return { summaries, loading, refetch: fetch }
}

// ---------------------------------------------------------------------------
// All org summaries (superadmin overview)
// ---------------------------------------------------------------------------
export function useAllOrgSummaries() {
  const [summaries, setSummaries] = useState<OrgMonthSummary[]>([])
  const [loading, setLoading]     = useState(true)

  useEffect(() => {
    supabase
      .from("org_month_summary")
      .select("*")
      .order("year",  { ascending: false })
      .order("month", { ascending: false })
      .then(({ data }) => {
        setSummaries(data ?? [])
        setLoading(false)
      })
  }, [])

  return { summaries, loading }
}

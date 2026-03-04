import { useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import type { Tables, TablesInsert, TablesUpdate } from "@/lib/database.types"

type Organization = Tables<"organizations">

export function useOrganizations() {
  const [orgs, setOrgs]     = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from("organizations")
      .select("*")
      .order("name")
    setOrgs(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { fetch() }, [fetch])

  async function createOrg(values: Omit<TablesInsert<"organizations">, "id" | "created_at">) {
    const { data, error } = await supabase
      .from("organizations")
      .insert(values)
      .select()
      .single()
    if (!error) await fetch()
    return { data, error }
  }

  async function updateOrg(id: string, values: TablesUpdate<"organizations">) {
    const { data, error } = await supabase
      .from("organizations")
      .update(values)
      .eq("id", id)
      .select()
      .single()
    if (!error) await fetch()
    return { data, error }
  }

  return { orgs, loading, refetch: fetch, createOrg, updateOrg }
}

export function useOrganization(id: string | undefined) {
  const [org, setOrg]       = useState<Organization | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) { setLoading(false); return }
    supabase
      .from("organizations")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        setOrg(data)
        setLoading(false)
      })
  }, [id])

  return { org, loading }
}

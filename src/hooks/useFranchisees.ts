import { useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import type { Tables } from "@/lib/database.types"

type Franchisee = Tables<"franchisees">

interface FranchiseeWithCount extends Franchisee {
  clientCount: number
}

export function useFranchisees() {
  const [franchisees, setFranchisees] = useState<FranchiseeWithCount[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)

    const { data: franchiseeData } = await supabase
      .from("franchisees")
      .select("*")
      .order("name")

    if (!franchiseeData) {
      setLoading(false)
      return
    }

    const { data: ownership } = await supabase
      .from("client_ownership")
      .select("franchisee_id, client_id")
      .eq("is_active", true)

    const countMap = new Map<string, number>()
    for (const row of ownership ?? []) {
      if (row.franchisee_id) {
        countMap.set(row.franchisee_id, (countMap.get(row.franchisee_id) ?? 0) + 1)
      }
    }

    const result = franchiseeData.map((f) => ({
      ...f,
      clientCount: countMap.get(f.id) ?? 0,
    }))

    setFranchisees(result)
    setLoading(false)
  }, [])

  useEffect(() => { fetch() }, [fetch])

  return { franchisees, loading, refetch: fetch }
}

interface CreateFranchiseeData {
  name: string
  email: string
  password: string
}

export function useCreateFranchisee() {
  const [loading, setLoading] = useState(false)

  const create = useCallback(async (data: CreateFranchiseeData) => {
    setLoading(true)

    // Use edge function to create user (requires admin access)
    const { data: result, error } = await supabase.functions.invoke("create-franchisee", {
      body: data,
    })

    setLoading(false)
    if (error) return { error }
    if (result?.error) return { error: new Error(result.error) }
    return { error: null }
  }, [])

  return { create, loading }
}

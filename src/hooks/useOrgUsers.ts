import { useState, useEffect, useCallback } from "react"
import { createClient } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { Tables } from "@/lib/database.types"

type UserProfile = Tables<"users">

interface CreateUserData {
  first_name: string
  last_name:  string
  email:      string
  phone?:     string
  password:   string
}

interface UpdateUserData {
  first_name?: string
  last_name?:  string
  phone?:      string
}

export function useOrgUsers(orgId: string | undefined) {
  const [users, setUsers]     = useState<UserProfile[]>([])
  const [loading, setLoading]   = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const fetch = useCallback(async () => {
    if (!orgId) { setLoading(false); return }
    setLoading(true)
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("org_id", orgId)
      .order("created_at", { ascending: true })
    setUsers(data ?? [])
    setLoading(false)
  }, [orgId])

  useEffect(() => { fetch() }, [fetch])

  async function createUser(data: CreateUserData) {
    if (!orgId) return { error: new Error("No org_id") }
    setSubmitting(true)

    // Separate client to avoid replacing the current user's session
    const tempClient = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      { auth: { persistSession: false } }
    )

    const { data: authData, error: authError } = await tempClient.auth.signUp({
      email:    data.email,
      password: data.password,
    })

    if (authError || !authData.user) {
      setSubmitting(false)
      return { error: authError ?? new Error("Error al crear usuario") }
    }

    const { error: profileError } = await supabase.from("users").insert({
      id:         authData.user.id,
      org_id:     orgId,
      first_name: data.first_name,
      last_name:  data.last_name,
      email:      data.email,
      phone:      data.phone ?? null,
      role:       "admin",
      is_owner:   false,
    })

    setSubmitting(false)

    if (profileError) return { error: new Error(profileError.message) }

    await fetch()
    return { error: null }
  }

  async function updateUser(userId: string, data: UpdateUserData) {
    setSubmitting(true)
    const { error } = await supabase
      .from("users")
      .update(data)
      .eq("id", userId)
    setSubmitting(false)
    if (!error) await fetch()
    return { error }
  }

  async function deleteUser(userId: string) {
    setSubmitting(true)
    const { error } = await supabase
      .from("users")
      .delete()
      .eq("id", userId)
    setSubmitting(false)
    if (!error) await fetch()
    return { error }
  }

  async function transferOwnership(newOwnerId: string, currentOwnerId: string) {
    setSubmitting(true)
    // First unset current owner
    const { error: e1 } = await supabase
      .from("users")
      .update({ is_owner: false })
      .eq("id", currentOwnerId)

    if (e1) { setSubmitting(false); return { error: e1 } }

    // Then set new owner
    const { error: e2 } = await supabase
      .from("users")
      .update({ is_owner: true })
      .eq("id", newOwnerId)

    setSubmitting(false)
    if (!e2) await fetch()
    return { error: e2 }
  }

  return { users, loading, submitting, refetch: fetch, createUser, updateUser, deleteUser, transferOwnership }
}

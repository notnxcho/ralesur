import { useState, useEffect, useCallback } from "react"
import { createClient } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { Tables } from "@/lib/database.types"

type UserProfile  = Tables<"users">
type Organization = Tables<"organizations">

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

// El rol no se elige: se hereda de la organización (también lo fuerza un trigger en la DB)
export function roleForOrg(org: Pick<Organization, "is_master">): UserProfile["role"] {
  return org.is_master ? "superadmin" : "admin"
}

export function useOrgUsers(org: Organization | null | undefined) {
  const orgId = org?.id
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

  async function createUser(data: CreateUserData): Promise<{ error: Error | null; needsEmailConfirmation?: boolean }> {
    if (!org) return { error: new Error("No org_id") }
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
      options:  { emailRedirectTo: `${window.location.origin}/login` },
    })

    if (authError || !authData.user) {
      setSubmitting(false)
      return { error: authError ?? new Error("Error al crear usuario") }
    }

    // Con "Confirm email" activo, Supabase no da error si el email ya existe:
    // devuelve un usuario falso sin identities
    if (authData.user.identities?.length === 0) {
      setSubmitting(false)
      return { error: new Error("Ya existe una cuenta con ese email") }
    }

    const { error: profileError } = await supabase.from("users").insert({
      id:         authData.user.id,
      org_id:     org.id,
      first_name: data.first_name,
      last_name:  data.last_name,
      email:      data.email,
      phone:      data.phone ?? null,
      role:       roleForOrg(org),
      is_owner:   false,
    })

    setSubmitting(false)

    if (profileError) return { error: new Error(profileError.message) }

    await fetch()
    // Sin sesión = el proyecto exige confirmar el email antes de poder ingresar
    return { error: null, needsEmailConfirmation: !authData.session }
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

  // Borra la cuenta de auth (y por cascade el perfil); el trigger reasigna el owner
  async function deleteUser(userId: string) {
    setSubmitting(true)
    const { error } = await supabase.rpc("delete_org_user", { target_user_id: userId })
    setSubmitting(false)
    if (!error) await fetch()
    return { error }
  }

  async function transferOwnership(newOwnerId: string) {
    setSubmitting(true)
    const { error } = await supabase.rpc("transfer_ownership", { new_owner_id: newOwnerId })
    setSubmitting(false)
    if (!error) await fetch()
    return { error }
  }

  return { users, loading, submitting, refetch: fetch, createUser, updateUser, deleteUser, transferOwnership }
}

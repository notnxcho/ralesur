import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import type { Session, User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { Tables } from "@/lib/database.types"

type UserProfile = Tables<"users">
type Organization = Tables<"organizations">

interface AuthContextType {
  session:      Session | null
  user:         User | null
  profile:      UserProfile | null
  org:          Organization | null
  loading:      boolean
  isSuperadmin: boolean
  isOwner:      boolean
  isRecovery:   boolean
  signIn:         (email: string, password: string) => Promise<{ error: Error | null }>
  signOut:        () => Promise<void>
  resetPassword:  (email: string) => Promise<{ error: Error | null }>
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>
  verifyRecoveryToken: (tokenHash: string) => Promise<{ error: Error | null }>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession]   = useState<Session | null>(null)
  const [profile, setProfile]   = useState<UserProfile | null>(null)
  const [org, setOrg]           = useState<Organization | null>(null)
  const [loading, setLoading]   = useState(true)
  // true mientras el usuario entró con un link de recuperación y no fijó contraseña nueva
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        fetchProfile(session.user.id)
      } else {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === "PASSWORD_RECOVERY") setIsRecovery(true)
      if (session?.user) {
        fetchProfile(session.user.id)
      } else {
        setIsRecovery(false)
        setProfile(null)
        setOrg(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function fetchProfile(userId: string) {
    const { data } = await supabase
      .from("users")
      .select("*, organizations(*)")
      .eq("id", userId)
      .single()

    if (data) {
      const { organizations: orgData, ...userProfile } = data as UserProfile & { organizations: Organization }
      setProfile(userProfile)
      setOrg(orgData ?? null)
    } else {
      setProfile(null)
      setOrg(null)
    }
    setLoading(false)
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error as Error | null }
  }

  async function signOut() {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
    setOrg(null)
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error as Error | null }
  }

  async function updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (!error) setIsRecovery(false)
    return { error: error as Error | null }
  }

  // Para templates de email que usan {{ .TokenHash }} en vez de {{ .ConfirmationURL }}
  async function verifyRecoveryToken(tokenHash: string) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" })
    if (!error) setIsRecovery(true)
    return { error: error as Error | null }
  }

  async function refreshProfile() {
    if (session?.user) await fetchProfile(session.user.id)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        org,
        loading,
        isSuperadmin: profile?.role === "superadmin",
        isOwner:      profile?.is_owner ?? false,
        isRecovery,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
        verifyRecoveryToken,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

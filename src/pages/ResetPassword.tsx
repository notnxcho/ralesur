import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { ArrowLeft } from "lucide-react"
import logoFull from "@/assets/logo-full.png"

const EXPIRED_MESSAGE = "El enlace expiró o ya fue utilizado. Cada enlace sirve una sola vez."

// Supabase redirige con el error en el hash (#error_code=otp_expired&...) o en la query
function readUrlError(): string | null {
  const hash  = new URLSearchParams(window.location.hash.slice(1))
  const query = new URLSearchParams(window.location.search)
  const code  = hash.get("error_code") ?? query.get("error_code")
  const desc  = hash.get("error_description") ?? query.get("error_description")
  if (!code && !desc) return null
  if (code === "otp_expired") return EXPIRED_MESSAGE
  return desc ?? "El enlace no es válido."
}

export default function ResetPassword() {
  const { session, loading, updatePassword, verifyRecoveryToken } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tokenHash = searchParams.get("token_hash")

  const [linkError, setLinkError] = useState<string | null>(readUrlError)
  const [verifying, setVerifying] = useState(() => !!tokenHash && !readUrlError())
  const verifyStarted             = useRef(false)

  const [newPassword, setNewPassword]         = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [saving, setSaving]                   = useState(false)

  // Solo para templates de email con {{ .TokenHash }}. Con el template por defecto
  // supabase-js toma la sesión del hash de la URL automáticamente.
  useEffect(() => {
    if (!tokenHash || linkError || verifyStarted.current) return
    verifyStarted.current = true
    verifyRecoveryToken(tokenHash).then(({ error }) => {
      if (error) setLinkError(EXPIRED_MESSAGE)
      setSearchParams({}, { replace: true })
      setVerifying(false)
    })
  }, [tokenHash, linkError, verifyRecoveryToken, setSearchParams])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error("Las contraseñas no coinciden")
      return
    }
    if (newPassword.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres")
      return
    }
    setSaving(true)
    const { error } = await updatePassword(newPassword)
    setSaving(false)

    if (error) {
      toast.error("Error al cambiar contraseña", { description: error.message })
    } else {
      toast.success("Contraseña actualizada")
      navigate("/", { replace: true })
    }
  }

  if (loading || verifying) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  const invalid = !!linkError || !session

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <img src={logoFull} alt="Mail Boxes Etc." className="h-16 mx-auto" />
          <CardTitle className="text-2xl font-bold">
            {invalid ? "Enlace inválido" : "Nueva contraseña"}
          </CardTitle>
          <CardDescription>
            {invalid
              ? linkError ?? "El enlace no es válido o ya expiró."
              : <>Elegí una contraseña nueva para <span className="font-medium text-foreground">{session.user.email}</span></>
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invalid ? (
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link to="/forgot-password">Pedir un nuevo enlace</Link>
              </Button>
              <Button asChild variant="outline" className="w-full gap-2">
                <Link to="/login">
                  <ArrowLeft className="h-4 w-4" />
                  Volver al login
                </Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nueva contraseña</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirmar contraseña</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? "Guardando..." : "Guardar contraseña"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

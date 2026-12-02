import { useState, useMemo, useEffect } from "react"
import { Link } from "react-router-dom"
import { createClient } from "@supabase/supabase-js"
import { useOrganizations } from "@/hooks/useOrganizations"
import { useAllOrgSummaries } from "@/hooks/useMonthStatus"
import { supabase } from "@/lib/supabase"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { Pencil, Plus, Search, Copy, Check, ShieldCheck, Building2, RefreshCw, Users } from "lucide-react"
import { formatCurrency, formatMonthLabel } from "@/lib/format"
import { formatRut, cleanRut } from "@/lib/rut"
import type { Tables as DBTables } from "@/lib/database.types"

type Organization = DBTables<"organizations">
type UserProfile   = DBTables<"users">

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function generatePassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"
  return Array.from({ length: 14 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button onClick={copy} className="ml-1 text-muted-foreground hover:text-foreground">
      {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

// ============================================================
// Tab: Organizaciones
// ============================================================
function OrgsTab() {
  const { orgs, loading, refetch: refetchOrgs, updateOrg } = useOrganizations()

  // All users (to show owner per franchise + master users)
  const [allUsers, setAllUsers]   = useState<UserProfile[]>([])
  const [usersLoading, setUsersLoading] = useState(true)

  const fetchUsers = async () => {
    const { data } = await supabase.from("users").select("*")
    setAllUsers(data ?? [])
    setUsersLoading(false)
  }
  useEffect(() => { fetchUsers() }, [])

  const masterOrg  = orgs.find(o => o.is_master)
  const franchises = orgs.filter(o => !o.is_master)
  const masterUsers = allUsers.filter(u => u.org_id === masterOrg?.id)
  const ownerByOrg  = Object.fromEntries(
    allUsers.filter(u => u.is_owner).map(u => [u.org_id, u])
  )

  // Edit org state
  const [editOrg, setEditOrg] = useState<Organization | null>(null)
  const [editForm, setEditForm] = useState({ name: "", address: "", phone: "" })

  // Create franchise state
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating]     = useState(false)
  const [orgForm, setOrgForm]       = useState({ name: "", rut: "", address: "", phone: "" })
  const [ownerForm, setOwnerForm]   = useState({ first_name: "", last_name: "", email: "", phone: "" })
  const [password, setPassword]     = useState(() => generatePassword())

  // Success credentials state
  const [credentials, setCredentials] = useState<{ orgName: string; email: string; password: string } | null>(null)

  function openCreate() {
    setOrgForm({ name: "", rut: "", address: "", phone: "" })
    setOwnerForm({ first_name: "", last_name: "", email: "", phone: "" })
    setPassword(generatePassword())
    setShowCreate(true)
  }

  function openEdit(org: Organization) {
    setEditForm({ name: org.name, address: org.address ?? "", phone: org.phone ?? "" })
    setEditOrg(org)
  }

  async function handleUpdate() {
    if (!editOrg) return
    const { error } = await updateOrg(editOrg.id, {
      name: editForm.name,
      address: editForm.address || null,
      phone:   editForm.phone || null,
    })
    if (error) toast.error("Error al actualizar", { description: error.message })
    else { toast.success("Organización actualizada"); setEditOrg(null) }
  }

  async function handleCreateFranchise() {
    if (!orgForm.name || !orgForm.rut) {
      toast.error("Nombre y RUT de la franquicia son requeridos")
      return
    }
    if (!ownerForm.first_name || !ownerForm.last_name || !ownerForm.email) {
      toast.error("Nombre, apellido y email del owner son requeridos")
      return
    }

    setCreating(true)

    // 1. Create organization
    const { data: newOrg, error: orgError } = await supabase
      .from("organizations")
      .insert({
        name:      orgForm.name,
        rut:       orgForm.rut,
        address:   orgForm.address || null,
        phone:     orgForm.phone || null,
        is_master: false,
      })
      .select()
      .single()

    if (orgError || !newOrg) {
      toast.error("Error al crear franquicia", { description: orgError?.message })
      setCreating(false)
      return
    }

    // 2. Create auth user via temp client (no session hijack)
    const tempClient = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      { auth: { persistSession: false } }
    )

    const { data: authData, error: authError } = await tempClient.auth.signUp({
      email:    ownerForm.email,
      password: password,
    })

    if (authError || !authData.user) {
      // Rollback org
      await supabase.from("organizations").delete().eq("id", newOrg.id)
      toast.error("Error al crear usuario", { description: authError?.message })
      setCreating(false)
      return
    }

    // 3. Create user profile
    const { error: profileError } = await supabase.from("users").insert({
      id:         authData.user.id,
      org_id:     newOrg.id,
      first_name: ownerForm.first_name,
      last_name:  ownerForm.last_name,
      email:      ownerForm.email,
      phone:      ownerForm.phone || null,
      role:       "admin",
      is_owner:   true,
    })

    if (profileError) {
      await supabase.from("organizations").delete().eq("id", newOrg.id)
      toast.error("Error al crear perfil de usuario", { description: profileError.message })
      setCreating(false)
      return
    }

    setCreating(false)
    setShowCreate(false)
    setCredentials({ orgName: newOrg.name, email: ownerForm.email, password })
    await Promise.all([refetchOrgs(), fetchUsers()])
  }

  const isLoading = loading || usersLoading

  return (
    <div className="space-y-8">

      {/* ── MasterFranquicia ── */}
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : masterOrg ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-base">{masterOrg.name}</CardTitle>
                <CardDescription>Organización master · RUT {masterOrg.rut}</CardDescription>
              </div>
              <Badge className="ml-auto">Master</Badge>
              <Button asChild variant="outline" size="sm" className="gap-2">
                <Link to="/org/users">
                  <Users className="h-4 w-4" />
                  Usuarios
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {masterUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin usuarios</p>
            ) : (
              <div className="rounded-md border bg-background">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Rol</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {masterUsers.map(u => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium text-sm">
                          {u.first_name} {u.last_name}
                          {u.is_owner && <Badge variant="outline" className="ml-2 text-xs">Owner</Badge>}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{u.email}</TableCell>
                        <TableCell className="text-sm capitalize">{u.role}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Separator />

      {/* ── Red de Franquicias ── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-semibold">Red de Franquicias</h3>
            {!isLoading && (
              <Badge variant="secondary">{franchises.length}</Badge>
            )}
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            Nueva franquicia
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : franchises.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No hay franquicias creadas aún
            </CardContent>
          </Card>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Franquicia</TableHead>
                  <TableHead>RUT</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Dirección</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {franchises.map(org => {
                  const owner = ownerByOrg[org.id]
                  return (
                    <TableRow key={org.id}>
                      <TableCell className="font-medium">{org.name}</TableCell>
                      <TableCell className="font-mono text-sm">{org.rut}</TableCell>
                      <TableCell className="text-sm">
                        {owner
                          ? <span>{owner.first_name} {owner.last_name} <span className="text-muted-foreground">· {owner.email}</span></span>
                          : <span className="text-muted-foreground">Sin owner</span>
                        }
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{org.address ?? "-"}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="icon" title="Gestionar usuarios">
                            <Link to={`/org/users?org=${org.id}`}>
                              <Users className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" title="Editar" onClick={() => openEdit(org)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* ── Dialog: Nueva franquicia ── */}
      <Dialog open={showCreate} onOpenChange={v => { if (!creating) setShowCreate(v) }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nueva franquicia</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            {/* Org data */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Datos de la franquicia</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label>Nombre *</Label>
                  <Input
                    value={orgForm.name}
                    onChange={e => setOrgForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Franquicia Montevideo"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>RUT *</Label>
                  <Input
                    value={orgForm.rut}
                    onChange={e => setOrgForm(f => ({ ...f, rut: e.target.value }))}
                    placeholder="123456789"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Teléfono</Label>
                  <Input
                    value={orgForm.phone}
                    onChange={e => setOrgForm(f => ({ ...f, phone: e.target.value }))}
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Dirección</Label>
                  <Input
                    value={orgForm.address}
                    onChange={e => setOrgForm(f => ({ ...f, address: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Owner data */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Owner de la franquicia</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Nombre *</Label>
                  <Input
                    value={ownerForm.first_name}
                    onChange={e => setOwnerForm(f => ({ ...f, first_name: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Apellido *</Label>
                  <Input
                    value={ownerForm.last_name}
                    onChange={e => setOwnerForm(f => ({ ...f, last_name: e.target.value }))}
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Email *</Label>
                  <Input
                    type="email"
                    value={ownerForm.email}
                    onChange={e => setOwnerForm(f => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Teléfono</Label>
                  <Input
                    value={ownerForm.phone}
                    onChange={e => setOwnerForm(f => ({ ...f, phone: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            {/* Generated password */}
            <div className="space-y-1.5">
              <Label>Contraseña inicial (autogenerada)</Label>
              <div className="flex items-center gap-2">
                <Input value={password} readOnly className="font-mono bg-muted" />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setPassword(generatePassword())}
                  title="Regenerar"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                El owner podrá cambiarla desde su configuración al ingresar por primera vez.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} disabled={creating}>
              Cancelar
            </Button>
            <Button onClick={handleCreateFranchise} disabled={creating}>
              {creating ? "Creando..." : "Crear franquicia"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Credenciales creadas ── */}
      <Dialog open={!!credentials} onOpenChange={() => setCredentials(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Franquicia creada</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Comparte estas credenciales con el owner de{" "}
              <span className="font-medium text-foreground">{credentials?.orgName}</span>.
              El usuario puede cambiar su contraseña desde Configuración.
            </p>
            <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground uppercase tracking-wide">Email</span>
                <div className="flex items-center gap-1 font-mono text-sm">
                  {credentials?.email}
                  {credentials && <CopyButton text={credentials.email} />}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground uppercase tracking-wide">Contraseña</span>
                <div className="flex items-center gap-1 font-mono text-sm font-medium">
                  {credentials?.password}
                  {credentials && <CopyButton text={credentials.password} />}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setCredentials(null)}>Listo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Editar franquicia ── */}
      <Dialog open={!!editOrg} onOpenChange={() => setEditOrg(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar franquicia</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nombre</Label>
              <Input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Dirección</Label>
              <Input value={editForm.address} onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Teléfono</Label>
              <Input value={editForm.phone} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOrg(null)}>Cancelar</Button>
            <Button onClick={handleUpdate}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================
// Tab: Clientes (editar nombre_fantasia — solo superadmin)
// ============================================================
function ClientsTab() {
  const [search, setSearch]         = useState("")
  const [results, setResults]       = useState<DBTables<"clients">[]>([])
  const [searching, setSearching]   = useState(false)
  const [editClient, setEditClient] = useState<DBTables<"clients"> | null>(null)
  const [editName, setEditName]     = useState("")
  const [saving, setSaving]         = useState(false)

  async function doSearch(q: string) {
    setSearch(q)
    if (!q || q.length < 2) { setResults([]); return }
    setSearching(true)
    const cleaned = q.replace(/\D/g, "")
    const { data } = await supabase
      .from("clients")
      .select("*")
      .or(`rut.ilike.%${cleaned}%,nombre_fantasia.ilike.%${q}%`)
      .limit(20)
    setResults(data ?? [])
    setSearching(false)
  }

  async function handleSave() {
    if (!editClient) return
    setSaving(true)
    const { error } = await supabase
      .from("clients")
      .update({ nombre_fantasia: editName })
      .eq("id", editClient.id)
    setSaving(false)
    if (error) {
      toast.error("Error al actualizar", { description: error.message })
    } else {
      toast.success("Nombre actualizado")
      setResults(prev => prev.map(c => c.id === editClient.id ? { ...c, nombre_fantasia: editName } : c))
      setEditClient(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-lg">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar cliente por RUT o nombre..."
          value={search}
          onChange={e => doSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {searching ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      ) : search.length < 2 ? (
        <p className="text-sm text-muted-foreground">Escribe al menos 2 caracteres para buscar</p>
      ) : results.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin resultados</p>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>RUT</TableHead>
                <TableHead>Nombre fantasía</TableHead>
                <TableHead className="w-16"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-sm">{formatRut(cleanRut(c.rut))}</TableCell>
                  <TableCell className="text-sm">{c.nombre_fantasia}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => { setEditClient(c); setEditName(c.nombre_fantasia) }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!editClient} onOpenChange={() => setEditClient(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar nombre fantasía</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label>Nombre fantasía</Label>
            <Input value={editName} onChange={e => setEditName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditClient(null)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================
// Tab: Overview (todas las franquicias con montos)
// ============================================================
function OverviewTab() {
  const { summaries, loading } = useAllOrgSummaries()

  const byOrg = useMemo(() => {
    const map = new Map<string, typeof summaries>()
    for (const s of summaries) {
      if (!s.org_id) continue
      if (!map.has(s.org_id)) map.set(s.org_id, [])
      map.get(s.org_id)!.push(s)
    }
    return map
  }, [summaries])

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
      </div>
    )
  }

  if (byOrg.size === 0) {
    return <p className="text-sm text-muted-foreground">Sin datos de ventas</p>
  }

  return (
    <div className="space-y-6">
      {Array.from(byOrg.entries()).map(([orgId, orgSummaries]) => (
        <Card key={orgId}>
          <CardHeader>
            <CardTitle className="text-base">{orgSummaries[0].org_name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mes</TableHead>
                    <TableHead className="text-right">Total $UY</TableHead>
                    <TableHead className="text-right">Total USD</TableHead>
                    <TableHead className="text-right">Clientes</TableHead>
                    <TableHead className="text-right">Royalties</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgSummaries.map(s => (
                    <TableRow key={`${s.year}-${s.month}`}>
                      <TableCell className="capitalize text-sm">
                        {s.year && s.month ? formatMonthLabel(s.year, s.month) : "-"}
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        {s.total_billed_uy ? formatCurrency(s.total_billed_uy, "$") : "-"}
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        {s.total_billed_usd ? formatCurrency(s.total_billed_usd, "USD") : "-"}
                      </TableCell>
                      <TableCell className="text-right text-sm">{s.client_count ?? 0}</TableCell>
                      <TableCell className="text-right text-sm">
                        {s.royalties ? formatCurrency(s.royalties, "$") : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// ============================================================
// Main Admin page
// ============================================================
export default function Admin() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Panel Superadmin</h2>
        <p className="text-muted-foreground">Administración de la red de franquicias</p>
      </div>

      <Tabs defaultValue="orgs">
        <TabsList>
          <TabsTrigger value="orgs">Organizaciones</TabsTrigger>
          <TabsTrigger value="clients">Clientes</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>
        <TabsContent value="orgs" className="mt-4">
          <OrgsTab />
        </TabsContent>
        <TabsContent value="clients" className="mt-4">
          <ClientsTab />
        </TabsContent>
        <TabsContent value="overview" className="mt-4">
          <OverviewTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

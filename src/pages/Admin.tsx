import { useState, useMemo } from "react"
import { useOrganizations } from "@/hooks/useOrganizations"
import { useAllOrgSummaries } from "@/hooks/useMonthStatus"
import { supabase } from "@/lib/supabase"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { Pencil, Plus, Search } from "lucide-react"
import { formatCurrency, formatMonthLabel } from "@/lib/format"
import { formatRut, cleanRut } from "@/lib/rut"
import type { Tables as DBTables } from "@/lib/database.types"

type Organization = DBTables<"organizations">

// ============================================================
// Tab: Organizaciones
// ============================================================
function OrgsTab() {
  const { orgs, loading, createOrg, updateOrg } = useOrganizations()
  const [search, setSearch]         = useState("")
  const [editOrg, setEditOrg]       = useState<Organization | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm]             = useState({ name: "", rut: "", address: "", phone: "" })

  const filtered = orgs.filter(
    o => !search || o.name.toLowerCase().includes(search.toLowerCase()) || o.rut.includes(search)
  )

  function openCreate() {
    setForm({ name: "", rut: "", address: "", phone: "" })
    setShowCreate(true)
  }

  function openEdit(org: Organization) {
    setForm({ name: org.name, rut: org.rut, address: org.address ?? "", phone: org.phone ?? "" })
    setEditOrg(org)
  }

  async function handleCreate() {
    if (!form.name || !form.rut) { toast.error("Nombre y RUT son requeridos"); return }
    const { error } = await createOrg({
      name: form.name, rut: form.rut,
      address: form.address || null, phone: form.phone || null,
    })
    if (error) toast.error("Error al crear organización", { description: error.message })
    else { toast.success("Organización creada"); setShowCreate(false) }
  }

  async function handleUpdate() {
    if (!editOrg) return
    const { error } = await updateOrg(editOrg.id, {
      name: form.name, address: form.address || null, phone: form.phone || null,
    })
    if (error) toast.error("Error al actualizar", { description: error.message })
    else { toast.success("Organización actualizada"); setEditOrg(null) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          Nueva organización
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>RUT</TableHead>
                <TableHead>Dirección</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead className="w-16"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(org => (
                <TableRow key={org.id}>
                  <TableCell className="font-medium">
                    {org.name}
                    {org.is_master && (
                      <Badge variant="secondary" className="ml-2 text-xs">Master</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{org.rut}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{org.address ?? "-"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{org.phone ?? "-"}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(org)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nueva organización</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nombre *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>RUT *</Label>
              <Input value={form.rut} onChange={e => setForm(f => ({ ...f, rut: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Dirección</Label>
              <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Teléfono</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button onClick={handleCreate}>Crear</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editOrg} onOpenChange={() => setEditOrg(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar organización</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nombre</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Dirección</Label>
              <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Teléfono</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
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
  const [search, setSearch]     = useState("")
  const [results, setResults]   = useState<DBTables<"clients">[]>([])
  const [searching, setSearching] = useState(false)
  const [editClient, setEditClient] = useState<DBTables<"clients"> | null>(null)
  const [editName, setEditName] = useState("")
  const [saving, setSaving]     = useState(false)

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
      setResults(prev =>
        prev.map(c => c.id === editClient.id ? { ...c, nombre_fantasia: editName } : c)
      )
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

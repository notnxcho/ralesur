import { useState } from "react"
import { useAuth } from "@/hooks/useAuth"
import { useOrgUsers } from "@/hooks/useOrgUsers"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "sonner"
import { UserPlus, Pencil, Trash2, ArrowRightLeft } from "lucide-react"
import type { Tables } from "@/lib/database.types"

type UserProfile = Tables<"users">

interface UserFormData {
  first_name: string
  last_name:  string
  email:      string
  phone:      string
  password:   string
}

const emptyForm: UserFormData = {
  first_name: "",
  last_name:  "",
  email:      "",
  phone:      "",
  password:   "",
}

export default function OrgUsers() {
  const { profile, org } = useAuth()
  const { users, loading, submitting, createUser, updateUser, deleteUser, transferOwnership } =
    useOrgUsers(org?.id)

  const [showCreate, setShowCreate]   = useState(false)
  const [editUser, setEditUser]       = useState<UserProfile | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<UserProfile | null>(null)
  const [transferTarget, setTransferTarget] = useState<UserProfile | null>(null)
  const [form, setForm]               = useState<UserFormData>(emptyForm)

  function openCreate() {
    setForm(emptyForm)
    setShowCreate(true)
  }

  function openEdit(u: UserProfile) {
    setForm({ first_name: u.first_name, last_name: u.last_name, email: u.email, phone: u.phone ?? "", password: "" })
    setEditUser(u)
  }

  async function handleCreate() {
    if (!form.first_name || !form.last_name || !form.email || !form.password) {
      toast.error("Completa todos los campos requeridos")
      return
    }
    const { error } = await createUser({
      first_name: form.first_name,
      last_name:  form.last_name,
      email:      form.email,
      phone:      form.phone || undefined,
      password:   form.password,
    })
    if (error) {
      toast.error("Error al crear usuario", { description: error.message })
    } else {
      toast.success("Usuario creado correctamente")
      setShowCreate(false)
    }
  }

  async function handleUpdate() {
    if (!editUser) return
    const { error } = await updateUser(editUser.id, {
      first_name: form.first_name,
      last_name:  form.last_name,
      phone:      form.phone || undefined,
    })
    if (error) {
      toast.error("Error al actualizar usuario", { description: error.message })
    } else {
      toast.success("Usuario actualizado")
      setEditUser(null)
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    const { error } = await deleteUser(deleteConfirm.id)
    if (error) {
      toast.error("Error al eliminar usuario", { description: error.message })
    } else {
      toast.success("Usuario eliminado")
      setDeleteConfirm(null)
    }
  }

  async function handleTransfer() {
    if (!transferTarget || !profile) return
    const currentOwner = users.find(u => u.is_owner)
    if (!currentOwner) return
    const { error } = await transferOwnership(transferTarget.id, currentOwner.id)
    if (error) {
      toast.error("Error al transferir ownership", { description: error.message })
    } else {
      toast.success(`Ownership transferido a ${transferTarget.first_name} ${transferTarget.last_name}`)
      setTransferTarget(null)
    }
  }

  const canManage = profile?.is_owner || profile?.role === "superadmin"

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gestión de Usuarios</h2>
          <p className="text-muted-foreground">{org?.name}</p>
        </div>
        {canManage && (
          <Button onClick={openCreate} className="gap-2">
            <UserPlus className="h-4 w-4" />
            Nuevo usuario
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No hay usuarios en esta organización
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Rol</TableHead>
                {canManage && <TableHead className="w-32"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{u.first_name} {u.last_name}</span>
                      {u.is_owner && (
                        <Badge variant="outline" className="text-xs">Owner</Badge>
                      )}
                      {u.id === profile?.id && (
                        <Badge variant="secondary" className="text-xs">Tú</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{u.email}</TableCell>
                  <TableCell className="text-sm capitalize">{u.role}</TableCell>
                  {canManage && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {profile?.is_owner && !u.is_owner && u.id !== profile.id && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Transferir ownership"
                            onClick={() => setTransferTarget(u)}
                          >
                            <ArrowRightLeft className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(u)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {u.id !== profile?.id && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteConfirm(u)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create User Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo usuario</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nombre *</Label>
                <Input value={form.first_name} onChange={e => setForm(f => ({ ...f, first_name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Apellido *</Label>
                <Input value={form.last_name} onChange={e => setForm(f => ({ ...f, last_name: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Teléfono</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Contraseña inicial *</Label>
              <Input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={submitting}>
              {submitting ? "Creando..." : "Crear usuario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuario</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nombre</Label>
                <Input value={form.first_name} onChange={e => setForm(f => ({ ...f, first_name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Apellido</Label>
                <Input value={form.last_name} onChange={e => setForm(f => ({ ...f, last_name: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Teléfono</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>Cancelar</Button>
            <Button onClick={handleUpdate} disabled={submitting}>
              {submitting ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar usuario</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            ¿Estás seguro de que quieres eliminar a{" "}
            <span className="font-medium text-foreground">
              {deleteConfirm?.first_name} {deleteConfirm?.last_name}
            </span>
            ? Esta acción no se puede deshacer.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={submitting}>
              {submitting ? "Eliminando..." : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Ownership Dialog */}
      <Dialog open={!!transferTarget} onOpenChange={() => setTransferTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transferir ownership</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            ¿Transferir el rol de owner a{" "}
            <span className="font-medium text-foreground">
              {transferTarget?.first_name} {transferTarget?.last_name}
            </span>
            ? Perderás los permisos de owner.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferTarget(null)}>Cancelar</Button>
            <Button onClick={handleTransfer} disabled={submitting}>
              {submitting ? "Transfiriendo..." : "Transferir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/hooks/useAuth"
import { useCreateInvoice } from "@/hooks/useInvoices"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { formatRut, validateRut, cleanRut } from "@/lib/rut"
import { formatCLP } from "@/lib/format"
import { Plus, Trash2, CheckCircle2, Paperclip, X } from "lucide-react"

interface LineItem {
  concept: string
  price: string
}

interface ExistingClient {
  id: string
  rut: string
  razon_social: string
}

export default function NewInvoice() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { create, loading: creating } = useCreateInvoice()

  const [rut, setRut] = useState("")
  const [razonSocial, setRazonSocial] = useState("")
  const [existingClient, setExistingClient] = useState<ExistingClient | null>(null)
  const [checkingRut, setCheckingRut] = useState(false)
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0])
  const [file, setFile] = useState<File | null>(null)
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { concept: "", price: "" },
  ])

  const isNewClient = rut.length >= 2 && !existingClient && !checkingRut
  const rutValid = rut.length >= 2 && validateRut(rut)

  // Auto-check if client exists when RUT changes
  const checkRut = useCallback(async (cleanedRut: string) => {
    if (cleanedRut.length < 2) {
      setExistingClient(null)
      return
    }

    setCheckingRut(true)
    const { data } = await supabase
      .from("clients")
      .select("id, rut, razon_social")
      .eq("rut", cleanedRut)
      .single()

    if (data) {
      setExistingClient(data)
      setRazonSocial(data.razon_social)
    } else {
      setExistingClient(null)
    }
    setCheckingRut(false)
  }, [])

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (rutValid) {
        checkRut(rut)
      } else {
        setExistingClient(null)
      }
    }, 400)
    return () => clearTimeout(timeout)
  }, [rut, rutValid, checkRut])

  const total = lineItems.reduce(
    (sum, item) => sum + (parseFloat(item.price) || 0),
    0
  )

  function handleRutChange(value: string) {
    const cleaned = cleanRut(value)
    setRut(cleaned)
    if (existingClient && cleaned !== existingClient.rut) {
      setExistingClient(null)
      setRazonSocial("")
    }
  }

  function addLineItem() {
    setLineItems([...lineItems, { concept: "", price: "" }])
  }

  function removeLineItem(index: number) {
    if (lineItems.length === 1) return
    setLineItems(lineItems.filter((_, i) => i !== index))
  }

  function updateLineItem(index: number, field: keyof LineItem, value: string) {
    const updated = [...lineItems]
    updated[index] = { ...updated[index], [field]: value }
    setLineItems(updated)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return

    if (!rutValid) {
      toast.error("Ingresa un RUT válido")
      return
    }

    if (!razonSocial.trim()) {
      toast.error("Ingresa la razón social")
      return
    }

    const validItems = lineItems.filter(
      (item) => item.concept.trim() && parseFloat(item.price) > 0
    )

    if (validItems.length === 0) {
      toast.error("Agrega al menos un ítem con concepto y precio")
      return
    }

    let clientId: string

    if (existingClient) {
      // Use existing client
      clientId = existingClient.id
    } else {
      // Create new client
      const { data: newClient, error: clientError } = await supabase
        .from("clients")
        .insert({ rut, razon_social: razonSocial.trim() })
        .select("id")
        .single()

      if (clientError) {
        toast.error("Error al crear cliente", { description: clientError.message })
        return
      }
      clientId = newClient.id
    }

    const { error } = await create({
      franchiseeId: user.id,
      clientId,
      date,
      file,
      lineItems: validItems.map((item) => ({
        concept: item.concept,
        price: parseFloat(item.price),
      })),
    })

    if (error) {
      toast.error("Error al crear factura", { description: error.message })
    } else {
      toast.success("Factura registrada exitosamente")
      navigate("/")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Registrar Factura</h2>
        <p className="text-muted-foreground">
          Registra una nueva venta a un cliente
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Client */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Cliente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="rut">RUT</Label>
                <Input
                  id="rut"
                  placeholder="12.345.678-9"
                  value={rut ? formatRut(rut) : ""}
                  onChange={(e) => handleRutChange(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="razon">Razón Social</Label>
                <Input
                  id="razon"
                  placeholder="Nombre de la empresa"
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  disabled={!!existingClient}
                />
              </div>
            </div>

            {existingClient && (
              <div className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                <CheckCircle2 className="h-4 w-4" />
                <span>Cliente existente: <strong>{existingClient.razon_social}</strong></span>
                <Badge variant="secondary" className="ml-auto">Ya registrado</Badge>
              </div>
            )}

            {isNewClient && rutValid && (
              <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
                Cliente nuevo — se creará automáticamente al registrar la factura.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Date */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Fecha</CardTitle>
          </CardHeader>
          <CardContent>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="max-w-xs"
            />
          </CardContent>
        </Card>

        {/* File attachment */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Archivo adjunto</CardTitle>
          </CardHeader>
          <CardContent>
            {file ? (
              <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-2 text-sm">
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1 truncate">{file.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => setFile(null)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              Opcional. PDF o imagen de la factura.
            </p>
          </CardContent>
        </Card>

        {/* Line items */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Ítems</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
              <Plus className="mr-1 h-3 w-3" />
              Agregar ítem
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {lineItems.map((item, index) => (
              <div key={index} className="flex gap-2">
                <div className="flex-1">
                  <Input
                    placeholder="Concepto"
                    value={item.concept}
                    onChange={(e) => updateLineItem(index, "concept", e.target.value)}
                  />
                </div>
                <div className="w-36">
                  <Input
                    type="number"
                    placeholder="Precio"
                    value={item.price}
                    onChange={(e) => updateLineItem(index, "price", e.target.value)}
                    min="0"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeLineItem(index)}
                  disabled={lineItems.length === 1}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            <Separator />

            <div className="flex items-center justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatCLP(total)}</span>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full md:w-auto" disabled={creating}>
          {creating ? "Registrando..." : "Registrar Factura"}
        </Button>
      </form>
    </div>
  )
}

import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/hooks/useAuth"
import { useCreateSale, useClientLookup } from "@/hooks/useSales"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { cleanRut, formatRut } from "@/lib/rut"
import { format } from "date-fns"

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export default function SaleNew() {
  const navigate   = useNavigate()
  const { org }    = useAuth()
  const { createSale, loading } = useCreateSale()
  const { client, searching, lookup, clearClient } = useClientLookup()

  const [rut, setRut]                       = useState("")
  const [nombreFantasia, setNombreFantasia] = useState("")
  const [billingDate, setBillingDate]       = useState(format(new Date(), "yyyy-MM-dd"))
  const [amount, setAmount]                 = useState("")
  const [currency, setCurrency]             = useState<"$" | "USD">("$")

  const debouncedRut = useDebounce(cleanRut(rut), 400)

  useEffect(() => {
    if (debouncedRut) {
      lookup(debouncedRut)
    } else {
      clearClient()
    }
  }, [debouncedRut, lookup, clearClient])

  // Auto-fill nombre_fantasia if client found
  useEffect(() => {
    if (client) {
      setNombreFantasia(client.nombre_fantasia)
    }
  }, [client])

  const handleRutChange = useCallback((value: string) => {
    setRut(value)
    if (!cleanRut(value)) {
      clearClient()
      setNombreFantasia("")
    }
  }, [clearClient])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!org) return

    const cleanedRut = cleanRut(rut)
    if (!cleanedRut) {
      toast.error("RUT inválido")
      return
    }

    const parsedAmount = parseFloat(amount)
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      toast.error("Monto inválido")
      return
    }

    const { error } = await createSale({
      rut:             cleanedRut,
      nombre_fantasia: nombreFantasia,
      billing_date:    billingDate,
      amount:          parsedAmount,
      currency,
      org_id:          org.id,
    })

    if (error) {
      toast.error("Error al registrar venta", { description: error.message })
    } else {
      toast.success("Venta registrada correctamente")
      navigate("/")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Registrar Venta</h2>
        <p className="text-muted-foreground">Carga una venta individual</p>
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Nueva Venta</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rut">RUT del cliente</Label>
              <Input
                id="rut"
                placeholder="Ej: 12345678"
                value={rut}
                onChange={(e) => handleRutChange(e.target.value)}
                required
              />
              {searching && (
                <p className="text-xs text-muted-foreground">Buscando cliente...</p>
              )}
              {client && (
                <p className="text-xs text-green-600">
                  Cliente existente: {formatRut(cleanRut(rut))}
                </p>
              )}
              {!searching && debouncedRut && !client && cleanRut(rut) !== "1" && (
                <p className="text-xs text-muted-foreground">
                  Cliente nuevo — se creará al guardar
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre / Razón social</Label>
              <Input
                id="nombre"
                placeholder="Empresa Ejemplo SA"
                value={nombreFantasia}
                onChange={(e) => setNombreFantasia(e.target.value)}
                disabled={!!client}
                required
              />
              {client && (
                <p className="text-xs text-muted-foreground">
                  Se usa el nombre registrado en la red
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="fecha">Fecha de facturación</Label>
              <Input
                id="fecha"
                type="date"
                value={billingDate}
                onChange={(e) => setBillingDate(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="monto">Monto</Label>
                <Input
                  id="monto"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Moneda</Label>
                <Select value={currency} onValueChange={(v) => setCurrency(v as "$" | "USD")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="$">$ (Pesos UY)</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={loading}>
                {loading ? "Guardando..." : "Registrar venta"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/")}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

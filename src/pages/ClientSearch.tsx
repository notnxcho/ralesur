import { useState } from "react"
import { useClientSearch } from "@/hooks/useClients"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { formatRut } from "@/lib/rut"
import { formatDate } from "@/lib/format"
import { Search } from "lucide-react"

export default function ClientSearch() {
  const { results, loading, search } = useClientSearch()
  const [query, setQuery] = useState("")

  function handleSearch(value: string) {
    setQuery(value)
    search(value)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Buscar Cliente</h2>
        <p className="text-muted-foreground">
          Verifica si un cliente ya está asignado a otro franquiciado
        </p>
      </div>

      <div className="relative max-w-lg">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por RUT o razón social..."
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : query.length < 2 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Escribe al menos 2 caracteres para buscar
          </CardContent>
        </Card>
      ) : results.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No se encontraron clientes
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>RUT</TableHead>
                <TableHead>Razón Social</TableHead>
                <TableHead>Franquiciado</TableHead>
                <TableHead>Última Factura</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((client) => (
                <TableRow key={`${client.client_id}-${client.franchisee_id}`}>
                  <TableCell className="font-mono">
                    {client.rut ? formatRut(client.rut) : "-"}
                  </TableCell>
                  <TableCell>{client.razon_social}</TableCell>
                  <TableCell>
                    {client.is_active
                      ? client.franchisee_name
                      : "Sin asignar"}
                  </TableCell>
                  <TableCell>
                    {client.last_invoice_date
                      ? formatDate(client.last_invoice_date)
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={client.is_active ? "default" : "secondary"}>
                      {client.is_active ? "Asignado" : "Disponible"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

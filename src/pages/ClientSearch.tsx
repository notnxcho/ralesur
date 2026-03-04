import { useState, useEffect, useCallback } from "react"
import { useClientSearch } from "@/hooks/useSales"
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
import { formatRut, cleanRut } from "@/lib/rut"
import { formatDate } from "@/lib/format"
import { Search } from "lucide-react"

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export default function ClientSearch() {
  const { results, loading, search } = useClientSearch()
  const [query, setQuery]            = useState("")
  const debouncedQuery               = useDebounce(query, 300)

  const doSearch = useCallback((q: string) => {
    search(q)
  }, [search])

  useEffect(() => {
    doSearch(debouncedQuery)
  }, [debouncedQuery, doSearch])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Buscar Cliente</h2>
        <p className="text-muted-foreground">
          Verifica si un cliente ya está asignado a otra franquicia
        </p>
      </div>

      <div className="relative max-w-lg">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por RUT o nombre..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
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
                <TableHead>Nombre</TableHead>
                <TableHead>Franquicia</TableHead>
                <TableHead>Última venta</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((row) => (
                <TableRow key={row.client_id}>
                  <TableCell className="font-mono text-sm">
                    {row.rut ? formatRut(cleanRut(row.rut)) : "-"}
                  </TableCell>
                  <TableCell>{row.nombre_fantasia}</TableCell>
                  <TableCell>
                    {row.is_active ? row.org_name : "Sin asignar"}
                  </TableCell>
                  <TableCell>
                    {row.last_billing_date ? formatDate(row.last_billing_date) : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.is_active ? "default" : "secondary"}>
                      {row.is_active ? "Asignado" : "Disponible"}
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

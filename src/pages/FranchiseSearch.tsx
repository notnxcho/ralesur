import { useState, useEffect, useCallback } from "react"
import { useFranchiseSearch, type ClientOwnershipRow } from "@/hooks/useSales"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { formatRut, cleanRut } from "@/lib/rut"
import { formatDate } from "@/lib/format"
import { Search, ChevronDown, Building2 } from "lucide-react"
import type { Tables } from "@/lib/database.types"

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

type Organization = Tables<"organizations">

export default function FranchiseSearch() {
  const { orgs, searching, searchOrgs, getOrgClients } = useFranchiseSearch()
  const [query, setQuery]     = useState("")
  const debouncedQuery        = useDebounce(query, 300)

  const [expanded, setExpanded] = useState<string | null>(null)
  const [clients, setClients]   = useState<Record<string, ClientOwnershipRow[]>>({})
  const [loadingClients, setLoadingClients] = useState<string | null>(null)

  const doSearch = useCallback((q: string) => {
    searchOrgs(q)
    setExpanded(null)
  }, [searchOrgs])

  useEffect(() => {
    doSearch(debouncedQuery)
  }, [debouncedQuery, doSearch])

  async function toggleOrg(org: Organization) {
    if (expanded === org.id) {
      setExpanded(null)
      return
    }
    setExpanded(org.id)
    if (!clients[org.id]) {
      setLoadingClients(org.id)
      const rows = await getOrgClients(org.id)
      setClients(prev => ({ ...prev, [org.id]: rows }))
      setLoadingClients(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Buscar Franquicia</h2>
        <p className="text-muted-foreground">
          Busca una franquicia y consulta sus clientes activos
        </p>
      </div>

      <div className="relative max-w-lg">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar franquicia por nombre..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {searching ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : query.length < 2 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Escribe al menos 2 caracteres para buscar
          </CardContent>
        </Card>
      ) : orgs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No se encontraron franquicias
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orgs.map((org) => (
            <Card key={org.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Building2 className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle className="text-base">{org.name}</CardTitle>
                      <p className="text-xs text-muted-foreground">RUT: {org.rut}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleOrg(org)}
                    className="gap-1"
                  >
                    <span className="text-xs">Clientes activos</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${expanded === org.id ? "rotate-180" : ""}`}
                    />
                  </Button>
                </div>
              </CardHeader>

              {expanded === org.id && (
                <CardContent className="pt-0">
                  {loadingClients === org.id ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : !clients[org.id] || clients[org.id].length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      Sin clientes activos
                    </p>
                  ) : (
                    <div className="rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>RUT</TableHead>
                            <TableHead>Nombre</TableHead>
                            <TableHead>Última venta</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {clients[org.id].map((c) => (
                            <TableRow key={c.client_id}>
                              <TableCell className="font-mono text-sm">
                                {c.rut ? formatRut(cleanRut(c.rut)) : "-"}
                              </TableCell>
                              <TableCell className="text-sm">{c.nombre_fantasia}</TableCell>
                              <TableCell className="text-sm">
                                {c.last_billing_date ? formatDate(c.last_billing_date) : "-"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

import { useState } from "react"
import { useAuth } from "@/hooks/useAuth"
import { useMyClients } from "@/hooks/useClients"
import { useInvoices, useInvoiceFileUrl } from "@/hooks/useInvoices"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { formatRut } from "@/lib/rut"
import { formatDate, formatCLP } from "@/lib/format"
import { Users, FileText, Paperclip } from "lucide-react"

export default function Dashboard() {
  const { user } = useAuth()
  const { clients, loading: clientsLoading } = useMyClients(user?.id)
  const [clientFilter, setClientFilter] = useState("")
  const [invoiceFilter, setInvoiceFilter] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const { getUrl } = useInvoiceFileUrl()
  const { invoices, loading: invoicesLoading } = useInvoices(user?.id, {
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  })

  const filteredClients = clients.filter(
    (c) =>
      !clientFilter ||
      c.rut?.toLowerCase().includes(clientFilter.toLowerCase()) ||
      c.razon_social?.toLowerCase().includes(clientFilter.toLowerCase())
  )

  const filteredInvoices = invoices.filter(
    (inv) =>
      !invoiceFilter ||
      inv.clients?.razon_social?.toLowerCase().includes(invoiceFilter.toLowerCase()) ||
      inv.clients?.rut?.toLowerCase().includes(invoiceFilter.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Gestiona tus clientes y facturas
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Mis Clientes</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{clients.length}</div>
            <p className="text-xs text-muted-foreground">clientes activos</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Mis Facturas</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{invoices.length}</div>
            <p className="text-xs text-muted-foreground">facturas registradas</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="clients">
        <TabsList>
          <TabsTrigger value="clients">Mis Clientes</TabsTrigger>
          <TabsTrigger value="invoices">Mis Facturas</TabsTrigger>
        </TabsList>

        <TabsContent value="clients" className="space-y-4">
          <Input
            placeholder="Buscar por RUT o razón social..."
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="max-w-sm"
          />

          {clientsLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredClients.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                {clientFilter
                  ? "No se encontraron clientes con ese filtro"
                  : "Aún no tienes clientes registrados. Crea una factura para comenzar."}
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>RUT</TableHead>
                    <TableHead>Razón Social</TableHead>
                    <TableHead>Última Factura</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClients.map((client) => (
                    <TableRow key={`${client.client_id}-${client.franchisee_id}`}>
                      <TableCell className="font-mono">
                        {client.rut ? formatRut(client.rut) : "-"}
                      </TableCell>
                      <TableCell>{client.razon_social}</TableCell>
                      <TableCell>
                        {client.last_invoice_date
                          ? formatDate(client.last_invoice_date)
                          : "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={client.is_active ? "default" : "secondary"}>
                          {client.is_active ? "Activo" : "Inactivo"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="invoices" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Buscar por cliente..."
              value={invoiceFilter}
              onChange={(e) => setInvoiceFilter(e.target.value)}
              className="max-w-xs"
            />
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="max-w-[180px]"
              placeholder="Desde"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="max-w-[180px]"
              placeholder="Hasta"
            />
          </div>

          {invoicesLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredInvoices.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                {invoiceFilter || dateFrom || dateTo
                  ? "No se encontraron facturas con esos filtros"
                  : "Aún no tienes facturas registradas."}
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>RUT</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((invoice) => {
                    const total = invoice.invoice_line_items.reduce(
                      (sum, item) => sum + item.price,
                      0
                    )
                    return (
                      <TableRow key={invoice.id}>
                        <TableCell>{formatDate(invoice.date)}</TableCell>
                        <TableCell>
                          {invoice.clients?.razon_social ?? "-"}
                        </TableCell>
                        <TableCell className="font-mono">
                          {invoice.clients?.rut
                            ? formatRut(invoice.clients.rut)
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCLP(total)}
                        </TableCell>
                        <TableCell>
                          {invoice.file_path && (
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground"
                              onClick={async () => {
                                const url = await getUrl(invoice.file_path!)
                                if (url) window.open(url, "_blank")
                              }}
                            >
                              <Paperclip className="h-4 w-4" />
                            </button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

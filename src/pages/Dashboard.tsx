import { useState, useMemo } from "react"
import { useAuth } from "@/hooks/useAuth"
import { useSales } from "@/hooks/useSales"
import { useMonthStatuses, useOrgMonthlySummaries } from "@/hooks/useMonthStatus"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { toast } from "sonner"
import { formatDate, formatCurrency, formatMonthLabel } from "@/lib/format"
import { formatRut, cleanRut } from "@/lib/rut"
import { ChevronDown, Pencil, Trash2, Check, X } from "lucide-react"

const STATUS_LABELS = {
  pendiente:   "Pendiente",
  procesando:  "Procesando",
  pago:        "Pago",
} as const

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "outline"> = {
  pendiente:  "outline",
  procesando: "secondary",
  pago:       "default",
}

type MonthRow = {
  year:             number
  month:            number
  total_billed_uy:  number
  total_billed_usd: number
  client_count:     number
  royalties:        number
  status:           "pendiente" | "procesando" | "pago"
  note:             string | null
  status_id:        string | null
}

export default function Dashboard() {
  const { org } = useAuth()
  const { summaries, loading: summariesLoading } = useOrgMonthlySummaries(org?.id)
  const { statuses, loading: statusesLoading, upsertStatus } = useMonthStatuses(org?.id)

  const [expanded, setExpanded]         = useState<string | null>(null)
  const [editingNote, setEditingNote]   = useState<string | null>(null)
  const [noteValue, setNoteValue]       = useState("")
  const [savingStatus, setSavingStatus] = useState<string | null>(null)

  const loading = summariesLoading || statusesLoading

  // Merge summaries + statuses
  const months: MonthRow[] = useMemo(() => {
    const map = new Map<string, MonthRow>()

    for (const s of summaries) {
      if (!s.year || !s.month) continue
      const key = `${s.year}-${s.month}`
      map.set(key, {
        year:             s.year,
        month:            s.month,
        total_billed_uy:  s.total_billed_uy ?? 0,
        total_billed_usd: s.total_billed_usd ?? 0,
        client_count:     Number(s.client_count ?? 0),
        royalties:        s.royalties ?? 0,
        status:           "pendiente",
        note:             null,
        status_id:        null,
      })
    }

    for (const st of statuses) {
      const key = `${st.year}-${st.month}`
      const existing = map.get(key)
      if (existing) {
        existing.status    = st.status
        existing.note      = st.note
        existing.status_id = st.id
      } else {
        map.set(key, {
          year:             st.year,
          month:            st.month,
          total_billed_uy:  0,
          total_billed_usd: 0,
          client_count:     0,
          royalties:        0,
          status:           st.status,
          note:             st.note,
          status_id:        st.id,
        })
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      b.year !== a.year ? b.year - a.year : b.month - a.month
    )
  }, [summaries, statuses])

  async function handleStatusChange(row: MonthRow, newStatus: "pendiente" | "procesando" | "pago") {
    if (!org) return
    const key = `${row.year}-${row.month}`
    setSavingStatus(key)
    const { error } = await upsertStatus(org.id, row.year, row.month, { status: newStatus })
    setSavingStatus(null)
    if (error) toast.error("Error al guardar estado", { description: error.message })
  }

  async function handleNoteSave(row: MonthRow) {
    if (!org) return
    const { error } = await upsertStatus(org.id, row.year, row.month, { note: noteValue || null })
    if (error) {
      toast.error("Error al guardar nota", { description: error.message })
    } else {
      setEditingNote(null)
    }
  }

  const isLoading = loading

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">{org?.name}</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : months.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No hay ventas registradas aún. ¡Comienza registrando tu primera venta!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {months.map((row) => {
            const key       = `${row.year}-${row.month}`
            const isExpanded = expanded === key
            const isSaving   = savingStatus === key

            return (
              <Card key={key}>
                {/* Month header row */}
                <CardHeader
                  className="cursor-pointer pb-3"
                  onClick={() => setExpanded(isExpanded ? null : key)}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                    <CardTitle className="text-base capitalize w-32">
                      {formatMonthLabel(row.year, row.month)}
                    </CardTitle>

                    {/* Totals */}
                    <div className="flex flex-wrap gap-4 text-sm">
                      {row.total_billed_uy > 0 && (
                        <span>
                          <span className="text-muted-foreground">$UY </span>
                          {formatCurrency(row.total_billed_uy, "$")}
                        </span>
                      )}
                      {row.total_billed_usd > 0 && (
                        <span>
                          <span className="text-muted-foreground">USD </span>
                          {formatCurrency(row.total_billed_usd, "USD")}
                        </span>
                      )}
                      <span className="text-muted-foreground">
                        {row.client_count} cliente{row.client_count !== 1 ? "s" : ""}
                      </span>
                      <span className="text-muted-foreground">
                        Royalties: {formatCurrency(row.royalties, "$")}
                      </span>
                    </div>

                    {/* Status (stop propagation so click doesn't toggle expand) */}
                    <div
                      className="ml-auto flex items-center gap-2"
                      onClick={e => e.stopPropagation()}
                    >
                      <Select
                        value={row.status}
                        onValueChange={(v) => handleStatusChange(row, v as MonthRow["status"])}
                        disabled={isSaving}
                      >
                        <SelectTrigger className="h-7 w-36 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(STATUS_LABELS).map(([val, label]) => (
                            <SelectItem key={val} value={val} className="text-xs">
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Badge variant={STATUS_VARIANTS[row.status]} className="text-xs shrink-0">
                        {STATUS_LABELS[row.status]}
                      </Badge>
                    </div>
                  </div>

                  {/* Note row */}
                  <div
                    className="mt-2 flex items-center gap-2 pl-7"
                    onClick={e => e.stopPropagation()}
                  >
                    {editingNote === key ? (
                      <>
                        <Input
                          className="h-7 text-xs"
                          value={noteValue}
                          onChange={e => setNoteValue(e.target.value)}
                          placeholder="Agregar nota..."
                          autoFocus
                          onKeyDown={e => {
                            if (e.key === "Enter") handleNoteSave(row)
                            if (e.key === "Escape") setEditingNote(null)
                          }}
                        />
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleNoteSave(row)}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingNote(null)}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <button
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setNoteValue(row.note ?? "")
                          setEditingNote(key)
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                        {row.note ? row.note : "Agregar nota"}
                      </button>
                    )}
                  </div>
                </CardHeader>

                {/* Expanded: sales table */}
                {isExpanded && (
                  <CardContent className="pt-0">
                    <MonthSalesTable orgId={org?.id ?? ""} year={row.year} month={row.month} />
                  </CardContent>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Month sales sub-table (loaded on demand)
// ---------------------------------------------------------------------------
function MonthSalesTable({ orgId, year, month }: { orgId: string; year: number; month: number }) {
  const { sales, loading, updateSale, deleteSale } = useSales(orgId, { year, month })
  const [editRow, setEditRow]   = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ billing_date: "", amount: "", currency: "$" as "$" | "USD" })

  function openEdit(saleId: string) {
    const sale = sales.find(s => s.id === saleId)
    if (!sale) return
    setEditForm({
      billing_date: sale.billing_date,
      amount:       String(sale.amount),
      currency:     sale.currency,
    })
    setEditRow(saleId)
  }

  async function saveEdit(saleId: string) {
    const { error } = await updateSale(saleId, {
      billing_date: editForm.billing_date,
      amount:       parseFloat(editForm.amount),
      currency:     editForm.currency,
    })
    if (error) toast.error("Error al guardar", { description: error.message })
    else setEditRow(null)
  }

  async function handleDelete(saleId: string) {
    const { error } = await deleteSale(saleId)
    if (error) toast.error("Error al eliminar", { description: error.message })
  }

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    )
  }

  if (sales.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">Sin ventas este mes</p>
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>RUT</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead>Fecha</TableHead>
            <TableHead className="text-right">Monto</TableHead>
            <TableHead>Moneda</TableHead>
            <TableHead className="w-20"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sales.map((sale) => (
            <TableRow key={sale.id}>
              <TableCell className="font-mono text-xs">
                {sale.clients?.rut ? formatRut(cleanRut(sale.clients.rut)) : "-"}
              </TableCell>
              <TableCell className="text-sm">{sale.clients?.nombre_fantasia ?? "-"}</TableCell>

              {editRow === sale.id ? (
                <>
                  <TableCell>
                    <Input
                      type="date"
                      className="h-7 text-xs"
                      value={editForm.billing_date}
                      onChange={e => setEditForm(f => ({ ...f, billing_date: e.target.value }))}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="h-7 text-right text-xs"
                      value={editForm.amount}
                      onChange={e => setEditForm(f => ({ ...f, amount: e.target.value }))}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      value={editForm.currency}
                      onValueChange={v => setEditForm(f => ({ ...f, currency: v as "$" | "USD" }))}
                    >
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="$">$</SelectItem>
                        <SelectItem value="USD">USD</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => saveEdit(sale.id)}>
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditRow(null)}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </>
              ) : (
                <>
                  <TableCell className="text-sm">{formatDate(sale.billing_date)}</TableCell>
                  <TableCell className="text-right text-sm">{formatCurrency(sale.amount, sale.currency)}</TableCell>
                  <TableCell className="text-sm">{sale.currency}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => openEdit(sale.id)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(sale.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

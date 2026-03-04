import { useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/hooks/useAuth"
import { parseSalesCsv, useBulkSales } from "@/hooks/useSales"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "sonner"
import { Download, Upload, X, FileText } from "lucide-react"
import { formatRut } from "@/lib/rut"

const CSV_TEMPLATE = "rut,nombre_fantasia,fecha,monto,moneda\n12345678,Empresa Ejemplo SA,15/03/2026,50000,$\n98765432,Beta SRL,15/03/2026,1200,USD"

function downloadTemplate() {
  const blob = new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8;" })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement("a")
  a.href     = url
  a.download = "template-ventas.csv"
  a.click()
  URL.revokeObjectURL(url)
}

export default function SaleUpload() {
  const navigate        = useNavigate()
  const { org }         = useAuth()
  const { uploadSales, loading } = useBulkSales()
  const fileInputRef    = useRef<HTMLInputElement>(null)

  const [fileName, setFileName]   = useState("")
  const [preview, setPreview]     = useState<ReturnType<typeof parseSalesCsv> | null>(null)

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)

    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      setPreview(parseSalesCsv(text))
    }
    reader.readAsText(file)
  }

  function clearFile() {
    setFileName("")
    setPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  async function handleUpload() {
    if (!preview || !org) return
    if (preview.rows.length === 0) {
      toast.error("No hay filas válidas para importar")
      return
    }

    const { error, count } = await uploadSales(preview.rows, org.id)

    if (error) {
      toast.error("Error al importar ventas", { description: error.message })
    } else {
      toast.success(`${count} venta${count !== 1 ? "s" : ""} importada${count !== 1 ? "s" : ""} correctamente`)
      navigate("/")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Carga CSV</h2>
        <p className="text-muted-foreground">Importa múltiples ventas desde un archivo CSV</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Archivo CSV</CardTitle>
          <CardDescription>
            El archivo debe tener las columnas: rut, nombre_fantasia, fecha, monto, moneda
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button variant="outline" onClick={downloadTemplate} className="gap-2">
            <Download className="h-4 w-4" />
            Descargar template
          </Button>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              Seleccionar archivo
            </Button>
            {fileName && (
              <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-sm">
                <FileText className="h-4 w-4 text-muted-foreground" />
                {fileName}
                <button onClick={clearFile} className="text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFile}
          />
        </CardContent>
      </Card>

      {preview && (
        <>
          {preview.errors.length > 0 && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-sm text-destructive">
                  {preview.errors.length} error{preview.errors.length !== 1 ? "es" : ""} encontrado{preview.errors.length !== 1 ? "s" : ""}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1">
                  {preview.errors.map((err, i) => (
                    <li key={i} className="text-sm text-destructive">{err}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {preview.rows.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Vista previa — {preview.rows.length} fila{preview.rows.length !== 1 ? "s" : ""} válida{preview.rows.length !== 1 ? "s" : ""}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>RUT</TableHead>
                        <TableHead>Nombre</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                        <TableHead>Moneda</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.rows.slice(0, 20).map((row, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-sm">{formatRut(row.rut)}</TableCell>
                          <TableCell className="text-sm">{row.nombre_fantasia}</TableCell>
                          <TableCell className="text-sm">{row.fecha}</TableCell>
                          <TableCell className="text-right text-sm">{row.monto.toLocaleString("es-UY")}</TableCell>
                          <TableCell className="text-sm">{row.moneda}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {preview.rows.length > 20 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Mostrando 20 de {preview.rows.length} filas
                  </p>
                )}

                <div className="mt-4 flex gap-3">
                  <Button onClick={handleUpload} disabled={loading} className="gap-2">
                    <Upload className="h-4 w-4" />
                    {loading ? "Importando..." : `Importar ${preview.rows.length} ventas`}
                  </Button>
                  <Button variant="outline" onClick={() => navigate("/")}>
                    Cancelar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

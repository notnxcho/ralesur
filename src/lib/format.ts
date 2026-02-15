import { format, parseISO } from "date-fns"

export function formatDate(dateStr: string): string {
  try {
    const date = parseISO(dateStr)
    return format(date, "dd/MM/yyyy")
  } catch {
    return dateStr
  }
}

export function formatCLP(amount: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(amount)
}

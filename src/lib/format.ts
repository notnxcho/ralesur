import { format, parseISO } from "date-fns"

export function formatDate(dateStr: string): string {
  try {
    const date = parseISO(dateStr)
    return format(date, "dd/MM/yyyy")
  } catch {
    return dateStr
  }
}

export function formatCurrency(amount: number, currency: "$" | "USD"): string {
  if (currency === "USD") {
    return `USD ${new Intl.NumberFormat("es-UY", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount)}`
  }
  // Pesos uruguayos
  return `$ ${new Intl.NumberFormat("es-UY", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)}`
}

export function formatMonthLabel(year: number, month: number): string {
  const date = new Date(year, month - 1, 1)
  return format(date, "MMMM yyyy")
}

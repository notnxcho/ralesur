/**
 * RUT uruguayo — sin validación de checkdigit.
 * Cédulas: hasta 8 dígitos → X.XXX.XXX-X
 * RUT empresarial: 12 dígitos → sin formato especial, solo dígitos
 */

export function cleanRut(rut: string): string {
  return rut.replace(/\D/g, "")
}

export function formatRut(rut: string): string {
  const digits = cleanRut(rut)
  if (digits.length === 0) return ""
  // RUT especial "1" = Venta mostrador
  if (digits === "1") return "1"
  // Cédula: ≤ 8 dígitos → X.XXX.XXX-X
  if (digits.length <= 8) {
    const checkDigit = digits.slice(-1)
    const body = digits.slice(0, -1)
    const formatted = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    return `${formatted}-${checkDigit}`
  }
  // RUT empresarial: 12 dígitos → sin separadores
  return digits
}

export function validateRut(rut: string): boolean {
  const digits = cleanRut(rut)
  return digits.length > 0
}

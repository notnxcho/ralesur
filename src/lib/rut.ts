export function cleanRut(rut: string): string {
  return rut.replace(/\D/g, "")
}

export function formatRut(rut: string): string {
  return cleanRut(rut)
}

export function validateRut(rut: string): boolean {
  return cleanRut(rut).length > 0
}

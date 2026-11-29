import type { LoadInput, UserInput } from "./types"
import { isStorageLocation } from "./warehouse"

export type FieldErrors<T> = Partial<Record<keyof T, string>>

export function validateLoad(input: Partial<LoadInput>) {
  const errors: FieldErrors<LoadInput> = {}
  const palletNumber = input.palletNumber?.trim() ?? ""
  const barcode = input.barcode?.trim() ?? ""
  const product = input.product?.trim() ?? ""

  if (!palletNumber) errors.palletNumber = "Pallet number is required"
  else if (!/^[A-Za-z0-9-]{3,32}$/.test(palletNumber))
    errors.palletNumber = "3–32 letters, digits or dashes"

  if (!barcode) errors.barcode = "Barcode is required"
  else if (!/^[A-Za-z0-9]{6,32}$/.test(barcode))
    errors.barcode = "6–32 letters or digits"

  if (!product) errors.product = "Item name is required"
  else if (product.length > 120) errors.product = "Max 120 characters"

  const q = input.quantity
  if (q === undefined || Number.isNaN(q))
    errors.quantity = "Quantity is required"
  else if (!Number.isInteger(q) || q < 1 || q > 100000)
    errors.quantity = "Whole number between 1 and 100,000"

  if (!input.location) errors.location = "Pick a destination"
  else if (!isStorageLocation(input.location))
    errors.location = "Choose a storage location (not A1)"

  return errors
}

export function validatePassword(pw: string | undefined) {
  if (!pw) return "Password is required"
  if (/\s/.test(pw)) return "No spaces allowed"
  if (pw.length < 12) return "At least 12 characters"
  if (pw.length > 128) return "At most 128 characters"
  return undefined
}

export function validateUser(input: Partial<UserInput>, isNew: boolean) {
  const errors: FieldErrors<UserInput> = {}
  const username = input.username?.trim() ?? ""
  if (isNew) {
    if (!username) errors.username = "Username is required"
    else if (!/^[a-z0-9._-]{3,30}$/.test(username))
      errors.username = "3–30 lowercase letters, digits, . _ -"
    const pw = validatePassword(input.password)
    if (pw) errors.password = pw
  }
  if (!input.fullName?.trim()) errors.fullName = "Full name is required"
  else if (input.fullName.trim().length > 80)
    errors.fullName = "Max 80 characters"
  if (!input.role) errors.role = "Pick a role"
  return errors
}

export const hasErrors = (e: object) => Object.keys(e).length > 0

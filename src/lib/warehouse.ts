export const COLUMNS = ["A", "B", "C", "D", "E"] as const
export const ROWS = [1, 2, 3, 4, 5] as const
export const TRANSFER_POINT = "A1"

export const ALL_LOCATIONS = ROWS.flatMap((row) =>
  COLUMNS.map((col) => `${col}${row}`)
)

export const STORAGE_LOCATIONS = ALL_LOCATIONS.filter(
  (code) => code !== TRANSFER_POINT
)

export const STORAGE_CAPACITY = STORAGE_LOCATIONS.length

export function isStorageLocation(code: string) {
  return STORAGE_LOCATIONS.includes(code.toUpperCase())
}

/** Sort key so locations order as A1, B1 … E1, A2 … (row-major). */
export function locationSortKey(code: string) {
  const col = COLUMNS.indexOf(code[0] as (typeof COLUMNS)[number])
  const row = Number(code.slice(1))
  return row * 10 + col
}

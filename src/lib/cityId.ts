export function cleanCityId(value: string): string {
  let id = value.trim()
  while (id.length >= 2) {
    const first = id[0]
    const last = id[id.length - 1]
    const quoted = (first === '"' && last === '"') || (first === "'" && last === "'")
    if (!quoted) break
    id = id.slice(1, -1).trim()
  }
  return id
}

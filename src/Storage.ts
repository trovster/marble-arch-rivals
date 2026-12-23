const NS = 'marble-arch-rivals:'
export const read = (key: string) => {
  try {
    return localStorage.getItem(NS + key)
  } catch {
    return null
  }
}
export const write = (key: string, value: string) => {
  try {
    localStorage.setItem(NS + key, value)
  } catch {
    /* Storage may be full or switched off. */
  }
}

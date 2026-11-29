type Listener = () => void
const listeners = new Set<Listener>()

/** Raised by the data layer when the API rejects the session (HTTP 401). */
export function notifyUnauthorized() {
  listeners.forEach((l) => l())
}

export function onUnauthorized(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

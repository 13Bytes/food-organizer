import { useSyncExternalStore } from "react"
const listeners = new Set<() => void>()
export function navigate(path: string) {
  history.pushState({}, "", `/?page=${encodeURIComponent(path)}`)
  listeners.forEach((listener) => listener())
}
export function usePathname() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => new URLSearchParams(location.search).get("page") ?? "/shopping",
  )
}
export function useRouter() {
  return {
    push: navigate,
    replace: navigate,
    refresh: () => listeners.forEach((listener) => listener()),
  }
}
export function useSearchParams() {
  return new URLSearchParams(location.search)
}
export function useParams() {
  return {}
}

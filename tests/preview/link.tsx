import type { ComponentProps } from "react"
import { navigate } from "./navigation"
export default function Link({
  href,
  children,
  ...props
}: ComponentProps<"a">) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        event.preventDefault()
        navigate(href ?? "/shopping")
      }}
    >
      {children}
    </a>
  )
}

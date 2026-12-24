import { lazy, Suspense, type ComponentType } from "react"
export default function dynamic<Props extends object>(
  loader: () => Promise<{ default: ComponentType<Props> }>,
) {
  const Component = lazy(loader)
  return function PreviewDynamic(props: Props) {
    return (
      <Suspense fallback={<span>Loading…</span>}>
        <Component {...props} />
      </Suspense>
    )
  }
}

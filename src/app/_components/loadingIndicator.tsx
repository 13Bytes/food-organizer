export default function LoadingIndicator({
  className = "",
}: {
  className?: string
}) {
  return (
    <div
      role="status"
      className={`text-primary mt-16 flex w-full justify-center ${className}`}
    >
      <span className="loading loading-dots loading-xl" aria-hidden />
      <span className="sr-only">Loading…</span>
    </div>
  )
}

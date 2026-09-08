export default function BoughtItemComponent(props: {
  itemId: string
  mainDescription: string
  secondRowDescription?: string
  datetime?: Date
  timeZone?: string
  pending?: boolean
  onClick: (id: string) => void
  edit?: () => void
}) {
  return (
    <li
      className="flex items-center gap-3 p-3 sm:p-4"
      aria-busy={props.pending}
    >
      <input
        type="checkbox"
        checked={true}
        disabled={props.pending}
        className="checkbox checkbox-secondary shrink-0"
        aria-label={`Undo purchase of ${props.mainDescription}`}
        onChange={() => props.onClick(props.itemId)}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">{props.mainDescription}</p>
        {props.secondRowDescription && (
          <p className="text-base-content/80 text-sm">
            {props.secondRowDescription}
          </p>
        )}
        {props.datetime && (
          <p className="text-base-content/80 text-xs">
            {props.datetime.toLocaleString(undefined, {
              timeZone: props.timeZone,
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        )}
      </div>
      {props.edit && (
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          disabled={props.pending}
          aria-label={`Edit ${props.mainDescription}`}
          onClick={props.edit}
        >
          Edit
        </button>
      )}
    </li>
  )
}

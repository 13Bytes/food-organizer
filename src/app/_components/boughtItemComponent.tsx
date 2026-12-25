"use client"
import { useI18n } from "~/i18n/client"
import { Pencil } from "lucide-react"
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
  const { locale, t } = useI18n()

  return (
    <li
      className="flex items-center gap-3 p-3 [overflow-wrap:anywhere] sm:p-4"
      aria-busy={props.pending}
    >
      <input
        type="checkbox"
        checked={true}
        disabled={props.pending}
        className="checkbox checkbox-primary shrink-0"
        aria-label={t("Undo purchase of {name}", {
          name: props.mainDescription,
        })}
        onChange={() => props.onClick(props.itemId)}
      />
      <div className="min-w-0 flex-1">
        <p className="text-base-content/70 font-medium break-words line-through">
          {props.mainDescription}
        </p>
        {props.secondRowDescription && (
          <p className="text-base-content/80 text-sm">
            {props.secondRowDescription}
          </p>
        )}
        {props.datetime && (
          <p className="text-base-content/80 text-xs">
            {props.datetime.toLocaleString(locale, {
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
          className="btn btn-ghost btn-circle text-base-content/70"
          disabled={props.pending}
          aria-label={t("Edit {name}", { name: props.mainDescription })}
          onClick={props.edit}
        >
          <Pencil aria-hidden="true" className="size-4" />
        </button>
      )}
    </li>
  )
}

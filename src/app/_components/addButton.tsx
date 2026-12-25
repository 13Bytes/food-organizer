"use client"
import { useI18n } from "~/i18n/client"
import { PlusCircleIcon } from "@heroicons/react/24/outline"

export default function AddButton(props: { onClick: () => void }) {
  const { t } = useI18n()

  return (
    <div className="toast toast-end">
      <button
        type="button"
        aria-label={t("Add item")}
        onClick={props.onClick}
        className="btn btn-circle btn-xl btn-soft"
      >
        <PlusCircleIcon className="h-14 w-14" />
      </button>
    </div>
  )
}

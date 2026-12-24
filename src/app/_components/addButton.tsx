import { PlusCircleIcon } from "@heroicons/react/24/outline";

export default function AddButton(props: { onClick: () => void }) {
    return <div className="toast toast-end">
        <button type="button" aria-label="Add item" onClick={props.onClick} className="btn btn-circle btn-xl btn-soft">
            <PlusCircleIcon className="h-14 w-14" />
        </button>
    </div>
}

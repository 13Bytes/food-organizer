import { PlusCircleIcon } from "@heroicons/react/24/outline";
import Link from "~/app/_components/householdLink";

export default function AddButtonSC(props: { path: string }) {
  return <div className="toast toast-end">
    <Link href={props.path} className="btn btn-circle btn-xl btn-soft">
      <PlusCircleIcon className="h-14 w-14" />
    </Link>
  </div >
}
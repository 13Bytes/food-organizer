import type { z } from "zod";
import type { zIdType } from "~/types/generalZod";

export default function BoughtItemComponent(props
    : {
        itemId: zIdType,
        mainDescription: string,
        secondRowDescription?: string,
        datetime?: Date,
        onClick: (id: zIdType) => void }) {
    return (
        <li className="list-row flex w-full">
            <div className="grid w-full grid-cols-9 items-center gap-2">
                <div className="col-span-1">
                    <input type="checkbox"
                        defaultChecked={true}
                        className="checkbox checkbox-secondary"
                        onClick={() => props.onClick(props.itemId)}
                    />
                </div>
                <div className="font-semibold text-md text-base-content/80 col-span-4 truncate">
                    {props.mainDescription}
                </div>
                <div className="space-y-2 col-span-2 text-base-content/80">
                    <span className="font-semibold">{props.secondRowDescription}</span>
                </div>
                <div className="space-y-2 col-span-2 text-base-content/80">
                    <span className="font-light">{props.datetime?.toLocaleString() ?? "-"}</span>
                </div>
            </div>
        </li>
    )
}
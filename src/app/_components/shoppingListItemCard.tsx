import type { CustomListItems } from "~/server/api/routers/listRouter";
import { roundUnits, roundUnitsMultiples } from "../_utils/helper";
import type { AggregatedItem, RequiredItem } from "../shopping/page"
import type { zIdType } from "~/types/generalZod";

export function ShoppingListItemCard(props
    : {
        aggItem: AggregatedItem,
        checkAll: (item: AggregatedItem) => void,
        checkSingle: (item: RequiredItem) => void
    }) {
    const aggItem = props.aggItem

    const totalQuantity = aggItem.items.reduce((acc, curr) => acc + curr.quantity, 0)
    return (
        <li key={aggItem.id} className="w-full @container rounded-box relative gap-4 p-4 border border-base-300">
            <div className="grid grid-flow-row-dense w-full grid-cols-9 items-center gap-2">

                <div className="col-span-1">
                    <input type="checkbox"
                        className="checkbox sm:checkbox-xl xs:checkbox-lg checkbox-md checkbox-primary"
                        onClick={() => props.checkAll(aggItem)}
                    />
                </div>

                <div className="font-bold text-xl @md:col-span-4 col-span-6 truncate" title={aggItem.name}>
                    {aggItem.name}
                </div>

                <div className="space-y-2 @md:col-span-3 col-span-9">
                    {aggItem.items.map(i =>
                        <div key={`${i.id}-${i.mealId}`} className="flex items-center gap-2">
                            <input type="checkbox"
                                className="checkbox checkbox-sm"
                                onClick={() => props.checkSingle(i)}
                            />
                            <div className="truncate" title={`${roundUnits(i.quantity, 2)} ${aggItem.unit} for ${i.meal}`}>
                                {roundUnits(i.quantity, 2)} {aggItem.unit} for {i.meal}
                            </div>
                        </div>
                    )}
                </div>

                <div className="text-xl font-light col-span-1">{roundUnitsMultiples(totalQuantity, 2, aggItem.multiples)} {aggItem.unit}</div>
            </div>
        </li>
    );
}

export function CustomItemShoppingListCard(props
    : {
        item: CustomListItems[number],
        check: (id: zIdType) => void,
    }) {
    const item = props.item
    if (Object.keys(item).length === 0) {
        return <></>
    }
    return (
        <li key={item.id} className="w-full @container rounded-box relative gap-4 p-4 border border-base-300">
            <div className="grid grid-flow-row-dense w-full grid-cols-9 items-center gap-2">

                <div className="col-span-1">
                    <input type="checkbox"
                        className="checkbox sm:checkbox-xl xs:checkbox-lg checkbox-md checkbox-primary"
                        onClick={() => props.check(item.id)}
                    />
                </div>

                <div className="font-bold text-xl @md:col-span-4 col-span-6 truncate" title={item.name}>
                    {item.name}
                </div>

                <div className="space-y-2 @md:col-span-3 col-span-9">
                    {!!item.details
                        ? <div className="truncate">{item.details}</div>
                        : <p className="font-thin">manually added</p>
                    }
                </div>

                <div className="text-xl font-light col-span-1">{roundUnits(item.quantity ?? 1, 2)} {item.unit}</div>
            </div>
        </li>
    );
}
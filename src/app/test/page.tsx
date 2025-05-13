"use client"
import { useEffect, useState } from "react";
import LoadingIndicator from "../_components/loadingIndicator";
import { api, type RouterOutputs } from "~/trpc/react";
import type { ItemsToBuy } from "~/server/api/routers/listRouter";

type DynamicItemsLeftToBuyOutput = RouterOutputs["list"]["getDynamicItemsLeftToBuy"]
type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]

export default function Test() {
  const [text, setText] = useState('')
  const [text2, setText2] = useState<ItemsToBuy>()


  const addBoughtItem = api.list.getDynamicItemsLeftToBuy.useSubscription(undefined, {
    onData(event) {
      setText2(event)
    }
  })


  return <div>

    <p>Text:</p>
    {text}

    <p>Text2:</p>
    {JSON.stringify(text2)}
  </div>
}

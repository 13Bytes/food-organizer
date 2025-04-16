"use client";

import Link from "next/link";
import { useState, type Dispatch, type SetStateAction } from 'react';
import { api, type RouterInputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import AddButton from "./addButton";

type UpdateRecipeItem = RouterInputs["recipes"]["updateRecipeItem"]

export function RecipeItemSelector(props: { id: zIdType }) {
    const apiUtils = api.useUtils()
    const allRecipeItems = api.recipes.getRecipeItems.useQuery({ recipeId: props.id }, { enabled: !!props.id });

    const updateRecipeItem = api.recipes.updateRecipeItem.useMutation()

    const [editRow, setEditRow] = useState<UpdateRecipeItem | undefined>();

    const handleEdit = (id?: zIdType) => {
        const item = allRecipeItems.data?.find((item) => item.id === id) ?? undefined
        if (item) {
            setEditRow({
                foodItem: item.foodItem.id,
                recipeId: props.id,
                details: item.details ?? "",
                quantityPerServing: item.quantityPerServing,
                id: id,
            });
        }
        else {
            setEditRow({
                id: undefined,
                foodItem: "fallback",
                recipeId: props.id,
                details: "",
                quantityPerServing: 1,
            });
        }
    }
    const saveChange = async () => {
        if (!editRow) {
            console.error("row empty")
            return
        }
        updateRecipeItem.mutate(editRow, {
            onSettled: () => {
                setEditRow(undefined)
                void apiUtils.recipes.invalidate()
            }
        })
    }

    return (
        <>
            <div className="overflow-x-auto">
                <table className="table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Amount / Serving</th>
                            <th>Details</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {allRecipeItems.data?.map((item) => {
                            if (editRow?.id === item.id) {
                                return (
                                    < EditableRow
                                        key={item.id}
                                        id={item.id}
                                        editRow={editRow}
                                        setEditRow={setEditRow}
                                        saveChange={saveChange}
                                    />
                                )
                            }
                            else {
                                return (
                                    <tr key={item.id}>
                                        <td>
                                            <div className="flex items-center gap-3">
                                                <div>
                                                    <div className="font-bold">{item.foodItem.name}</div>
                                                    <div className="text-sm opacity-50">{item.foodItem.details}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            {item.quantityPerServing} / Serving
                                        </td>
                                        <td>
                                            {item.details}
                                        </td>
                                        <th className=''>
                                            <button className="btn btn-outline btn-xs mr-1" onClick={() => handleEdit(item.id)}>edit</button>
                                        </th>
                                    </tr>
                                )
                            }
                        })}
                        {editRow != undefined && editRow.id == undefined &&
                            <EditableRow
                                editRow={editRow}
                                setEditRow={setEditRow}
                                saveChange={saveChange}
                            />
                        }
                    </tbody>
                </table>
            </div>
            <AddButton onClick={() => { handleEdit() }} />
        </>
    )
}

const EditableRow = (props: {
    id?: zIdType,
    editRow: UpdateRecipeItem | undefined,
    setEditRow: Dispatch<SetStateAction<UpdateRecipeItem | undefined>>
    saveChange: () => void
}) => {
    const { editRow, setEditRow, saveChange } = props
    const allFoodItems = api.foodItems.getAllFoodItems.useQuery();
    if (editRow == undefined) {
        return <tr key={props.id}></tr>
    }
    const id = props.id ?? "newEntrey"
    return (
        <tr key={id}>
            <td>
                <div className="flex items-center gap-3">
                    {allFoodItems.data != undefined &&
                        <div>
                            <select value={editRow.foodItem ?? "fallback"}
                                onChange={e => setEditRow({ ...editRow, foodItem: e.target.value })}
                                className="select">
                                <option disabled={true} value={"fallback"}>Pick a ingredient</option>
                                {allFoodItems.data?.map((foodItem) => (
                                    <option key={foodItem.id} value={foodItem.id}>{foodItem.name} {foodItem.details && `(${foodItem.details})`}</option>
                                ))}
                            </select>
                        </div>
                    }
                    {allFoodItems.data == undefined &&
                        <div className="skeleton h-10 w-40"></div>
                    }
                </div>
            </td>
            <td>
                <input
                    type="number"
                    className="input w-24"
                    min={0} step={0.1}
                    value={editRow?.quantityPerServing}
                    onChange={e => setEditRow({ ...editRow, quantityPerServing: e.target.valueAsNumber })}
                />
            </td>
            <td>
                <input
                    className="input"
                    value={editRow?.details}
                    onChange={e => setEditRow({ ...editRow, details: e.target.value })}
                />
            </td>
            <th className=''>
                <button className="btn btn-outline mr-1" onClick={() => saveChange()}>save</button>
                <button className="btn btn-outline btn-warning btn-xs">delete todo</button>
            </th>
        </tr>
    )
}
"use client"

import { useStore } from '@tanstack/react-form'
import { Check, ChevronsUpDown, CirclePlus } from "lucide-react"
import { useState } from 'react'
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "~/app/_components/chadcn/command"
import {
    Popover,
    PopoverContent,
    PopoverTrigger
} from "~/app/_components/chadcn/popoverDialog"
import { cn } from "~/lib/utils"
import { useFieldContext } from '~/server/forms/forms'

export default function SelectorFieldAutocomplete(props:
    {
        label?: string, placeholder?: string,
        options?: { id: string, label: string }[] | undefined,
        createNewItem?: (name: string) => Promise<{ id: string, label: string }>,
        showOptions?: "never" | "always" | "auto",
        defaultSelectionText?: string
    }) {
    const showOptions = props.showOptions ?? "auto";
    const field = useFieldContext<string | null>()

    const errors = useStore(field.store, (state) => state.meta.errors as { code: string, message: string }[])
    const [open, setOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState("")

    const value = field.state.value
    const setValue = (newValue: string) => {
        const value = newValue === "" ? null : newValue;
        field.handleChange(value)
    }

    const AddItemLine = (
        props: { name: string, createNewItem?: (name: string) => Promise<{ id: string, label: string }> }
    ) => {
        const show = props.name.length > 0 && props.name !== value;

        const createNewItemAction = async () => {
            if (!props.createNewItem) {
                console.warn("No createNewItem function provided for SelectorFieldAutocomplete");
                return;
            }
            setValue("")
            const newItem = await props.createNewItem(searchQuery)
            setValue(newItem.id)
        }

        return (
            <div
                tabIndex={0}
                onClick={createNewItemAction}
                onKeyDown={async (event: React.KeyboardEvent<HTMLDivElement>) => {
                    if (event.key === 'Enter') {
                        await createNewItemAction();
                    }
                }}
                className={cn(
                    'flex w-full text-primary-content cursor-pointer text-sm px-2 py-1.5 rounded-sm items-center focus:outline-none',
                    'hover:bg-primary/25 focus:!bg-primary/25',
                    show ? "opacity-100" : "hidden"
                )}
            >
                <CirclePlus className="mr-2 h-4 w-4" />
                Create &quot;{props.name}&quot;
            </div>
        );
    }

    const onOpenChange = (isOpen: boolean) => {
        setOpen(isOpen);
        setSearchQuery("");
    }
    return (
        <div className='my-2'>
            <label>
                {props.label && <div className='my-1'>{props.label}</div>}
                <Popover open={open} onOpenChange={onOpenChange}>
                    <PopoverTrigger asChild >
                        <button
                            aria-expanded={open}
                            className="w-[200px] justify-between btn input"
                        >
                            {value
                                ? (props.options ?? []).find((option) => option.id === value)?.label
                                : props.defaultSelectionText ?? "Select ..."}
                            <ChevronsUpDown className="opacity-50" />
                        </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[200px] p-0">
                        <Command
                            filter={(value, search, keywords = []) => {
                                const extendValue = keywords.join(" ");
                                if (extendValue.toLowerCase().includes(search.toLowerCase())) {
                                    return 1;
                                }
                                return 0;
                            }}
                        >
                            <CommandInput placeholder={props.defaultSelectionText ?? "..."} className="h-9" onValueChange={setSearchQuery} />
                            <CommandList hidden={!(showOptions === "always" || (showOptions === "auto" && (searchQuery.length > 0 || value)))}>
                                <CommandEmpty className='flex flex-col pl-1 py-1 w-full'>
                                    <div>
                                        Nothing found.
                                    </div>
                                    {props.createNewItem &&
                                        <AddItemLine name={searchQuery} createNewItem={props.createNewItem} />
                                    }
                                </CommandEmpty>
                                <CommandGroup>
                                    {props.options?.map((option) => (
                                        <CommandItem
                                            key={option.id}
                                            value={option.id}
                                            onSelect={(currentValue) => {
                                                setValue(currentValue === value ? "" : currentValue)
                                                setOpen(false)
                                            }}
                                            keywords={[option.label]}
                                        >
                                            {option.label}
                                            <Check
                                                className={cn(
                                                    "ml-auto",
                                                    value === option.id ? "opacity-100" : "opacity-0"
                                                )}
                                            />
                                        </CommandItem>
                                    ))}
                                    {props.createNewItem &&
                                        <AddItemLine name={searchQuery} createNewItem={props.createNewItem} />
                                    }
                                </CommandGroup>
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>

            </label>
            {errors.map((error, index) => (
                <div key={error.code} className='text-error text-sm'>
                    {error.message}
                </div>
            ))}
        </div>
    )
}
"use client";
import Link from "next/link";

import { api } from "~/trpc/react";
import { formOptions } from "@tanstack/react-form";
import { useAppForm } from "~/server/forms/forms";
import { zJoinGroup, type zJoinGroupType } from "~/types/validators";

export default function JoinGroupForm() {
    const joinGroupRequest = api.groups.joinGroup.useMutation()
    const apiUtils = api.useUtils();
    const joinGroupForm = useAppForm({
        ...formOptions({
            defaultValues: { groupCode: "" },
            validators: {
                onChange: zJoinGroup,
            },
            onSubmit: async ({ value }: { value: zJoinGroupType }) => {
                joinGroupRequest.mutate(value, {
                    onSettled: () => {
                        void apiUtils.groups.invalidate()
                        void apiUtils.users.invalidate()
                    }
                })
            },
        })
    });

    return (
        <div className="container flex flex-col items-center justify-center">
            <h1 className="text-3xl font-bold">You are not yet in a group</h1>
            <p className="font-light">Ask a group for a invite-code or create a new group</p>

            <div className="flex flex-row flex-wrap items-start justify-center gap-20 mt-5">
                    <Link href="/group/manage" className="btn my-5 mt-9">Create a group</Link>

                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        await joinGroupForm.handleSubmit();
                    }}
                    className=" items-center text-center"
                >
                    <joinGroupForm.AppField name="groupCode">
                        {(field) => <field.TextField label="Group-Code" />}
                    </joinGroupForm.AppField>
                    <joinGroupForm.AppForm>
                        <joinGroupForm.SubscribeButton label="Submit" />
                    </joinGroupForm.AppForm>
                </form>
            </div>
        </div>
    )
}
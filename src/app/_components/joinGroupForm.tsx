"use client";
import Link from "next/link";

import { formOptions } from "@tanstack/react-form";
import { signOut } from "next-auth/react";
import { useAppForm } from "~/server/forms/forms";
import { api } from "~/trpc/react";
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
                  // eslint-disable-next-line @typescript-eslint/no-misused-promises
                  onSuccess: async (data) => {
                    await apiUtils.groups.invalidate()
                    await apiUtils.users.invalidate()
                    await signOut()
                    }
                })
            },
        })
    });

    return (
        <div className="container flex flex-col items-center justify-center">
            <h1 className="text-3xl font-bold">You are not yet in a group</h1>
            <p className="font-light">Ask a group for a invite-code or create a new group</p>


        <div className="flex w-full justify-center mt-7 ">
          <div className="card bg-base-200 rounded-box border border-base-300 p-4 grid grow place-items-center">
            <Link href="/group/manage" className="btn btn-primary my-5 mt-9">Create a group</Link>
          </div>
          <div className="divider divider-horizontal">OR</div>
          <div className="card bg-base-200 rounded-box border border-base-300 p-4 grid grow place-items-center">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                e.stopPropagation();
                await joinGroupForm.handleSubmit();
              }}
              className="items-center text-center"
            >
              <joinGroupForm.AppField name="groupCode">
                {(field) => <field.TextField label="Group-Code" />}
              </joinGroupForm.AppField>
              <joinGroupForm.AppForm>
                <joinGroupForm.SubscribeButton label="Join Group" />
              </joinGroupForm.AppForm>
            </form>
          </div>
            </div>
        </div>
    )
}
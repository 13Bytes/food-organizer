"use client";

import { formOptions } from "@tanstack/react-form";
import { useClerk } from '@clerk/nextjs';
import { useAppForm } from "~/server/forms/forms";
import { api } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import { zUpsertGroup, type zUpsertGroupType } from "~/types/validators";
import LoadingIndicator from "./loadingIndicator";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useUser } from "@clerk/nextjs";


export default function GroupForm(props: { groupId?: zIdType }) {
  const hasId = !!props.groupId
  const group = api.groups.get.useQuery(props.groupId!, { enabled: hasId })
  const router = useRouter()
  const { user } = useUser()
  const [isLoading, setIsLoading] = useState(false)
  const upsertGroupRequest = api.groups.upsertGroup.useMutation()
  const apiUtils = api.useUtils();
  const createGroupForm = useAppForm({
    ...formOptions({
      defaultValues: {
        name: group.data?.name ?? "",
        description: group.data?.description ?? "",
      } as zUpsertGroupType,
      validators: {
        onChange: zUpsertGroup,
      },
      onSubmit: async ({ value }: { value: zUpsertGroupType }) => {
        setIsLoading(true)
        upsertGroupRequest.mutate({ ...value, id: props.groupId }, {
          // eslint-disable-next-line @typescript-eslint/no-misused-promises
          onSuccess: async (data) => {
            void apiUtils.groups.invalidate()
            void apiUtils.users.invalidate()
            await user?.reload()
            router.push("/group")
          },
          onSettled: () => {
            setIsLoading(false)
          }
        })
      },
    })
  });
  if ((hasId && group.isLoading) || isLoading) {
    return <LoadingIndicator />
  }
  return (
    <div className="container flex flex-col items-center justify-center bg-base-200 rounded-box border-base-300 border p-4">
      <h1 className="text-3xl font-bold">{hasId ? "Manage" : "Create"} group</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          e.stopPropagation();
          await createGroupForm.handleSubmit();
        }}
      >
        <createGroupForm.AppField name="name">
          {(field) => <field.TextField label="Group Name" />}
        </createGroupForm.AppField>
        <createGroupForm.AppField name="description">
          {(field) => <field.TextField label="Description" />}
        </createGroupForm.AppField>
        <createGroupForm.AppForm>
          <createGroupForm.SubscribeButton label={hasId ? "Submit" : "Create"} />
        </createGroupForm.AppForm>
      </form>
    </div>
  )
}

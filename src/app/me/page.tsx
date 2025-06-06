"use client";

import { formOptions } from "@tanstack/react-form";
import { useAppForm } from "~/server/forms/forms";
import { api } from "~/trpc/react";
import { useEffect, useState } from "react";
import LoadingIndicator from "~/app/_components/loadingIndicator";
import { zUpdateUser, type zUpdateUserType } from "~/types/validators";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";

export default function AccountPage() {
  const { data: user, isLoading } = api.users.getMe.useQuery();
  const updateUser = api.users.updateUser.useMutation();
  const apiUtils = api.useUtils();
  const { session } = useClerk();
  const router = useRouter();
  const [requestInAction, setRequestInAction] = useState(false)
  const form = useAppForm({
    defaultValues: {
      name: user?.name ?? "",
      phoneNumber: user?.phoneNumber ?? undefined,
    } as zUpdateUserType,
    validators: {
      onChange: zUpdateUser,
    },
    onSubmit: ({ value }) => {
      setRequestInAction(true)
      updateUser.mutate(value, {
        onSuccess: () => {
          router.push("/");
        },
        onSettled: () => {
          void apiUtils.users.invalidate();
          setRequestInAction(false)
        }
      });
    },
  });

  const reset = form.reset;
  useEffect(() => {
    if (user) {
      reset({
        name: user.name ?? "",
        phoneNumber: user.phoneNumber ?? undefined,
      });
    }
  }, [user, reset]);

  if (isLoading || requestInAction) {
    return <LoadingIndicator />;
  }

  return (
    <div className="container mx-auto max-w-2xl p-4">
      <div className="card bg-base-200 rounded-box border-base-300 border p-4">
        <h1 className="text-3xl font-bold mb-6">Account Details</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            await form.handleSubmit();
          }}
        >
          <form.AppField name="name">
            {(field) => <field.TextField label="Name" />}
          </form.AppField>
          <form.AppField name="phoneNumber">
            {(field) => <field.TextField label="Phone Number (will receive daily reminders)" placeholder="Optional" />}
          </form.AppField>
          <form.AppForm>
            <form.SubscribeButton label="Save Changes" />
          </form.AppForm>
        </form>
      </div>
    </div>
  );
}
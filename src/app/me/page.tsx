"use client";

import { formOptions } from "@tanstack/react-form";
import { useAppForm } from "~/server/forms/forms";
import { api } from "~/trpc/react";
import { useEffect } from "react";
import LoadingIndicator from "~/app/_components/loadingIndicator";
import { zUpdateUser, type zUpdateUserType } from "~/types/validators";
import { useRouter } from "next/navigation";
// import { auth, update } from "~/server/auth/index";
import { useSession } from "next-auth/react";

export default function AccountPage() {
  const { data: user, isLoading } = api.users.getMe.useQuery();
  const updateUser = api.users.updateUser.useMutation();
  const apiUtils = api.useUtils();
  const session = useSession();
  const router = useRouter();
  const form = useAppForm({
    defaultValues: {
      name: user?.name ?? "",
      phoneNumber: user?.phoneNumber ?? "",
    } as zUpdateUserType,
    validators: {
      onChange: zUpdateUser,
    },
    onSubmit: async ({ value }) => {
      updateUser.mutate(value, {
        onSuccess: () => {
          void session.update();
          router.push("/");
          void apiUtils.users.invalidate();
        },
      });
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name ?? "",
        phoneNumber: user.phoneNumber ?? "",
      });
    }
  }, [user, form.reset]);

  if (isLoading) {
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
            {(field) => <field.TextField label="Phone Number" placeholder="Optional" />}
          </form.AppField>
          <form.AppForm>
            <form.SubscribeButton label="Save Changes" />
          </form.AppForm>
        </form>
      </div>
    </div>
  );
}
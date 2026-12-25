import { getI18n } from "~/i18n/server"
import Link from "next/link"
import { auth } from "@clerk/nextjs/server"
import { api, HydrateClient } from "~/trpc/server"
import JoinGroupForm from "../_components/joinGroupForm"
import GroupCodeComponent from "../_components/groupCodeComponent"
import MembershipRecovery from "../_components/membershipRecovery"
import { zJoinGroup } from "~/types/validators"

export default async function Group({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { t } = await getI18n()

  const [{ userId }, params] = await Promise.all([auth(), searchParams])
  if (!userId) return null
  const me = await api.users.getMe()
  const needsRefresh = params.refresh === "required"
  const invitation = zJoinGroup.safeParse({ groupCode: params.code })
  if (!me?.groupId)
    return (
      <HydrateClient>
        <div className="mx-auto max-w-5xl px-4 py-5">
          {needsRefresh && <MembershipRecovery />}
          <JoinGroupForm
            code={invitation.success ? invitation.data.groupCode : undefined}
          />
        </div>
      </HydrateClient>
    )
  const group = await api.groups.getMyGroup()
  return (
    <HydrateClient>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-5">
        {needsRefresh && <MembershipRecovery />}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{group.name}</h1>
            <p className="mt-2">
              {group.description || t("Your shared kitchen")}
            </p>
            <p className="mt-1 text-sm">
              {t("Time zone:")} {group.timeZone}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/group/manage" className="btn btn-outline">
              {t("Household settings")}
            </Link>
            <Link href="/me" className="btn btn-outline">
              {t("Your profile")}
            </Link>
          </div>
        </div>
        {invitation.success && (
          <p className="alert alert-info">
            {t(
              "You already belong to a household. To use an invitation for another household, leave your current one in settings first.",
            )}
          </p>
        )}
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          <section className="rounded-box border-base-300 bg-base-100 border p-5 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold">
              {t("Household members")}
            </h2>
            <ul className="space-y-3">
              {group.users.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span
                    aria-hidden
                    className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-full font-bold"
                  >
                    {member.name?.trim()[0]?.toUpperCase() ?? "?"}
                  </span>
                  <span>{member.name ?? t("Household member")}</span>
                  {member.id === userId && (
                    <span className="badge badge-neutral badge-sm">
                      {t("You")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm">
              {t(
                "Everyone in the household can manage shared recipes, shopping, and household settings.",
              )}
            </p>
          </section>
          <div className="rounded-box border-base-300 bg-base-100 border">
            <GroupCodeComponent />
          </div>
        </div>
      </div>
    </HydrateClient>
  )
}

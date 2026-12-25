import { getI18n } from "~/i18n/server"
import Link from "~/app/_components/householdLink"

export default async function NotFound() {
  const { t } = await getI18n()

  return (
    <section className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold">{t("Page not found")}</h1>
      <p className="my-4">
        {t("This page may have moved or may belong to another household.")}
      </p>
      <Link className="btn btn-primary" href="/">
        {t("Go home")}
      </Link>
    </section>
  )
}

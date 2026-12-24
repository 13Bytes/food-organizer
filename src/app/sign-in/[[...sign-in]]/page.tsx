import { SignIn } from "@clerk/nextjs"

export default function Page() {
  return (
    <div className="flex items-start justify-center px-3 py-6 sm:py-14">
      <SignIn />
    </div>
  )
}

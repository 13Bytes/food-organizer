"use client"
import { api } from "~/trpc/react"
import LoadingIndicator from "./loadingIndicator"



export default function GroupCodeComponent() {
    const groupRequest = api.groups.getMyGroup.useQuery()
    const requestCodeRequest = api.groups.createCode.useMutation()
    const apiUtils = api.useUtils()

    if(groupRequest.isLoading) {
        return <LoadingIndicator />
    }
    return (
        <div className="container flex flex-col items-center justify-center mt-4 bg-base-200 rounded-box border-base-300 border p-4">
            <p className="font-bold text-xl">Group-Invite Codes</p>
            <p className="font-light text-sl mb-2">Every code can only be used by one person</p>
            {groupRequest.data?.groupInviteCodes.map((code) => (
                <div key={code.code} className="grid grid-cols-3 gap-x-4 gap-y-3">
                    <div className="col-span-2 font-mono">{code.code}</div>
                    <div className="">valid until {code.expiresAt.toLocaleString()}</div>
                </ div>
            ))}
            <button className="btn mt-4 btn-info btn-outline" onClick={() => {
                requestCodeRequest.mutate(undefined,{onSuccess: () => {
                    void apiUtils.groups.invalidate()
                }})
            }}>
                Create new Invite Code
            </button>
        </div>
    )
}
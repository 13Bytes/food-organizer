import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({ useAuth: vi.fn() }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: vi.fn() }));
vi.mock("~/trpc/react", () => ({ api: {} }));
import { finishMembershipChange } from "~/app/_components/membershipTransition";

function dependencies() {
  return { sync: vi.fn().mockResolvedValue({ metadataSynced: true }), refreshToken: vi.fn().mockResolvedValue("token"), clearCache: vi.fn().mockResolvedValue(undefined), navigate: vi.fn() };
}

describe("committed household transitions", () => {
  it("refreshes session claims and clears the old household cache before hard navigation", async () => {
    const deps = dependencies();
    await finishMembershipChange(true, deps);
    expect(deps.sync).not.toHaveBeenCalled();
    expect(deps.refreshToken).toHaveBeenCalledOnce();
    expect(deps.clearCache).toHaveBeenCalledOnce();
    expect(deps.clearCache.mock.invocationCallOrder[0]).toBeLessThan(deps.navigate.mock.invocationCallOrder[0]!);
    expect(deps.navigate).toHaveBeenCalledWith("/group");
  });
  it("repairs failed server metadata sync after membership is committed", async () => {
    const deps = dependencies();
    await finishMembershipChange(false, deps);
    expect(deps.sync).toHaveBeenCalledOnce();
    expect(deps.refreshToken).toHaveBeenCalledOnce();
    expect(deps.navigate).toHaveBeenCalledWith("/group");
  });
  it.each(["metadata", "token"])("keeps a successful membership save successful after %s refresh fails", async failure => {
    const deps = dependencies();
    if (failure === "metadata") deps.sync.mockRejectedValue(new Error("Clerk unavailable"));
    else deps.refreshToken.mockRejectedValue(new Error("Offline"));
    await expect(finishMembershipChange(failure !== "metadata", deps)).resolves.toBeUndefined();
    expect(deps.clearCache).toHaveBeenCalledOnce();
    expect(deps.navigate).toHaveBeenCalledWith("/group?refresh=required");
  });
  it("shows recovery when Clerk reports metadata was not synchronized", async () => {
    const deps = dependencies();
    deps.sync.mockResolvedValue({ metadataSynced: false });
    await finishMembershipChange(false, deps);
    expect(deps.refreshToken).not.toHaveBeenCalled();
    expect(deps.navigate).toHaveBeenCalledWith("/group?refresh=required");
  });
});

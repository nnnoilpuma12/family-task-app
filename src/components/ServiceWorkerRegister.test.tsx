import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

vi.mock("sonner", () => ({ toast: vi.fn() }));

const fetchRelease = vi.fn<typeof fetch>();

function releaseResponse(release: string) {
  return new Response(null, { headers: { "X-App-Release": release } });
}

describe("installed app updates", () => {
  beforeEach(() => {
    vi.mocked(toast).mockClear();
    fetchRelease.mockReset();
    vi.stubEnv("NEXT_PUBLIC_APP_RELEASE", "current");
    vi.stubGlobal("fetch", fetchRelease);
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("offers to reload only when the PWA returns to a new release", async () => {
    fetchRelease.mockResolvedValueOnce(releaseResponse("current"));
    const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});

    await act(async () => { render(<ServiceWorkerRegister />); });
    expect(toast).not.toHaveBeenCalled();

    fetchRelease.mockResolvedValueOnce(releaseResponse("new"));
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });

    expect(fetchRelease).toHaveBeenLastCalledWith("/sw.js", expect.objectContaining({
      method: "HEAD", cache: "no-store",
    }));
    const [message, options] = vi.mocked(toast).mock.calls[0] ?? [];
    expect(message).toBe("アプリを更新できます");
    expect(reload).not.toHaveBeenCalled();
    const action = options?.action;
    if (!action || typeof action !== "object" || !("onClick" in action)) {
      throw new Error("The update prompt is missing a reload action");
    }
    const { getByRole } = render(<button onClick={action.onClick}>{action.label}</button>);
    fireEvent.click(getByRole("button", { name: "更新する" }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("waits for the connection to return before checking an offline PWA", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await act(async () => { render(<ServiceWorkerRegister />); });
    expect(fetchRelease).not.toHaveBeenCalled();

    online.mockReturnValue(true);
    fetchRelease.mockResolvedValueOnce(releaseResponse("new"));
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(toast).toHaveBeenCalledOnce();
  });

  it("leaves ordinary Chrome tabs alone", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    render(<ServiceWorkerRegister />);
    expect(fetchRelease).not.toHaveBeenCalled();
  });
});

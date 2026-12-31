import { checkDomainAge } from "../src/lib/domain-lookup";

const DAY_MS = 24 * 60 * 60 * 1000;
const fetchMock = jest.spyOn(global, "fetch");

function registered(daysAgo: number) {
  const eventDate = new Date(Date.now() - daysAgo * DAY_MS).toISOString();
  fetchMock.mockResolvedValue(
    Response.json({ events: [{ eventAction: "registration", eventDate }] }),
  );
}

afterAll(() => fetchMock.mockRestore());

describe("checkDomainAge", () => {
  test.each([
    [29, false],
    [31, true],
  ])("registered %i days ago → %s", async (daysAgo, expected) => {
    registered(daysAgo);
    expect(await checkDomainAge("example.com")).toBe(expected);
  });

  test("[Regression] names itself, because rdap.org blocks Node's default user agent", async () => {
    registered(100);
    await checkDomainAge("example.com");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://rdap.org/domain/example.com");
    expect(new Headers(init?.headers).get("User-Agent")).toBeTruthy();
  });

  test("unknown when blocked, unreachable, or no registration date", async () => {
    fetchMock.mockResolvedValue(new Response("Blocked", { status: 403 }));
    expect(await checkDomainAge("example.com")).toBeNull();
    fetchMock.mockRejectedValue(new Error("offline"));
    expect(await checkDomainAge("example.com")).toBeNull();
    fetchMock.mockResolvedValue(Response.json({ events: [] }));
    expect(await checkDomainAge("example.com")).toBeNull();
  });
});

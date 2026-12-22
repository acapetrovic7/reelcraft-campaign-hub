import { afterEach, describe, expect, it, vi } from "vitest";
import { ZohoError, ZohoNetworkError, exchangeCode } from "@/lib/zoho.server";

const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

const withKeys = () => {
  vi.stubEnv("ZOHO_CLIENT_ID", "test-client-id");
  vi.stubEnv("ZOHO_CLIENT_SECRET", "test-client-secret");
};

/** Vraća grešku koju je exchangeCode bacio, ili null ako je uspeo. */
async function failure(code: string): Promise<Error | null> {
  try {
    await exchangeCode(code);
    return null;
  } catch (e) {
    return e as Error;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Zoho veza", () => {
  it("ne prekida pokušaj kad jedan centar podataka ne može da se dohvati", async () => {
    withKeys();
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("accounts.zoho.ca")) throw new TypeError("fetch failed");
      return json({ error: "invalid_code" });
    }));

    const err = await failure("dummy-code-1234567890");

    expect(err).toBeInstanceOf(ZohoError);
    expect(err).not.toBeInstanceOf(ZohoNetworkError);
    expect(err?.message).toContain("Kod nije prihvaćen");
  });

  it("dadaje jasnu poruku kad nijedan centar podataka nije dostupan", async () => {
    withKeys();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));

    const err = await failure("dummy-code-1234567890");

    expect(err).toBeInstanceOf(ZohoNetworkError);
    expect(err?.message).toContain("Zoho server se ne može dostići");
  });

  it("vrati tokene kad Zoho prihvati kod", async () => {
    withKeys();
    vi.stubGlobal("fetch", vi.fn(async () => json({ refresh_token: "r1", access_token: "a1", api_domain: "https://mail.zoho.eu/zohoapis.eu" })));

    await expect(exchangeCode("dummy-code-1234567890")).resolves.toEqual({ refreshToken: "r1", accessToken: "a1", dc: "eu" });
  });
});

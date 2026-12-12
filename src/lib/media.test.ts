import { describe, expect, it } from "vitest";

import { mediaPath, withSignedMedia } from "./db";

/**
 * The bucket went private in migration 0017, so a stored value has to be turned
 * back into an object path before it can be signed. Three shapes reach this
 * code and getting any of them wrong breaks every avatar on the page.
 */
describe("media paths", () => {
  it("passes an object path straight through", () => {
    expect(mediaPath("avatars/abc-123/pic.jpg")).toBe("avatars/abc-123/pic.jpg");
    expect(mediaPath("posts/abc-123/pic.jpg")).toBe("posts/abc-123/pic.jpg");
  });

  it("recovers the path from a public URL written before the bucket was closed", () => {
    expect(
      mediaPath(
        "https://x.supabase.co/storage/v1/object/public/clubconnect-media/avatars/u1/a.jpg",
      ),
    ).toBe("avatars/u1/a.jpg");
  });

  it("recovers the path from a signed URL, dropping its expiring token", () => {
    // Saving a profile hands back the signed URL it was displayed with; the
    // row must keep the path or the picture dies when the token expires.
    expect(
      mediaPath(
        "https://x.supabase.co/storage/v1/object/sign/clubconnect-media/avatars/u1/a.jpg?token=abc",
      ),
    ).toBe("avatars/u1/a.jpg");
  });

  it("treats a generated initials avatar as not ours", () => {
    expect(mediaPath("data:image/svg+xml;utf8,%3Csvg%3E")).toBeNull();
    expect(mediaPath("https://example.com/somebody-elses.png")).toBeNull();
  });

  it("handles absent values", () => {
    expect(mediaPath(null)).toBeNull();
    expect(mediaPath(undefined)).toBeNull();
    expect(mediaPath("")).toBeNull();
  });

  it("leaves a data URI alone but swaps a stored object for its signed URL", () => {
    const signed = new Map([["avatars/u1/a.jpg", "https://signed.example/a.jpg?token=x"]]);
    expect(withSignedMedia("data:image/svg+xml;utf8,%3Csvg%3E", signed)).toBe(
      "data:image/svg+xml;utf8,%3Csvg%3E",
    );
    expect(withSignedMedia("avatars/u1/a.jpg", signed)).toBe(
      "https://signed.example/a.jpg?token=x",
    );
  });

  it("drops an object it could not sign rather than rendering a broken link", () => {
    expect(withSignedMedia("posts/u1/gone.jpg", new Map())).toBeNull();
  });
});

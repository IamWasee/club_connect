"use client";

import { useRef, useState } from "react";

import { ClubMark } from "@/components/ClubArt";
import { Button } from "@/components/ui";
import { useActions } from "@/demo/store";
import { uploadImage } from "@/lib/db";
import type { Club } from "@/demo/types";

/**
 * A club's two pictures.
 *
 * The logo replaces the drawn monogram wherever the club appears; the
 * background replaces the drawn scene behind its page. Both are optional, and
 * clearing one puts the artwork back — a club that uploads nothing still looks
 * like itself, which is the whole point of the scenes.
 *
 * Uploads are filed under `clubs/<club id>/`, not under the uploader, because
 * the picture belongs to the club. Migration 0020's storage policy checks club
 * officership for that path.
 */
const LIMITS = {
  logo: { maxEdge: 512, square: true, note: "Square. Scaled to 512px." },
  banner: { maxEdge: 1600, square: false, note: "Wide. Scaled to 1600px, shown low and faded." },
} as const;

const MAX_INPUT_BYTES = 8 * 1024 * 1024;

function toDataUrl(file: File, maxEdge: number, square: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("That file is not an image we can read."));
      image.onload = () => {
        let sx = 0;
        let sy = 0;
        let sw = image.width;
        let sh = image.height;

        if (square) {
          const edge = Math.min(sw, sh);
          sx = (sw - edge) / 2;
          sy = (sh - edge) / 2;
          sw = edge;
          sh = edge;
        }

        const scale = Math.min(1, maxEdge / Math.max(sw, sh));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(sw * scale);
        canvas.height = Math.round(sh * scale);

        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Could not process that image."));

        ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function ClubArtworkFields({ club }: { club: Club }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <ArtworkSlot club={club} kind="logo" />
      <ArtworkSlot club={club} kind="banner" />
    </div>
  );
}

function ArtworkSlot({ club, kind }: { club: Club; kind: "logo" | "banner" }) {
  const { updateClub } = useActions();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const value = kind === "logo" ? club.logoUrl : club.bannerUrl;
  const label = kind === "logo" ? "Club picture" : "Background";
  const { maxEdge, square, note } = LIMITS[kind];

  function save(url: string | null) {
    updateClub(club.id, kind === "logo" ? { logoUrl: url } : { bannerUrl: url });
  }

  async function handle(file: File | undefined) {
    if (!file) return;
    setError(null);

    if (!file.type.startsWith("image/")) return setError("Pick an image file.");
    if (file.size > MAX_INPUT_BYTES) return setError("That image is over 8MB. Pick a smaller one.");

    setBusy(true);
    try {
      save(await uploadImage(await toDataUrl(file, maxEdge, square), "clubs", club.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not use that image.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="mb-2 block text-sm font-semibold">{label}</span>

      <div className="mb-3 overflow-hidden rounded-sm border border-line bg-paper">
        {kind === "logo" ? (
          <div className="grid h-24 place-items-center">
            <ClubMark club={club} size="xl" />
          </div>
        ) : value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-24 w-full object-cover" />
        ) : (
          <p className="grid h-24 place-items-center px-3 text-center text-xs text-subtle">
            Using the drawn scene
          </p>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          void handle(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? "Uploading…" : value ? "Replace" : "Upload"}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => save(null)}>
            Remove
          </Button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs text-down">
          {error}
        </p>
      ) : null}
      <p className="mt-2 text-xs leading-relaxed text-subtle">{note}</p>
    </div>
  );
}

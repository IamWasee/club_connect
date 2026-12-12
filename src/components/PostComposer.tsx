"use client";

import { useRef, useState } from "react";

import { Avatar } from "@/components/Avatar";
import { Button, Card, TextArea, TextInput } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { compressImage, rejectReason } from "@/lib/image";
import { uploadImage } from "@/lib/db";
import {
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_OPTION_MAX,
  TAGS_MAX,
  TAG_MAX,
} from "@/demo/types";
import type { Poll } from "@/demo/types";

const TITLE_MAX = 120;
const CONTENT_MAX = 5000;

/** `#Spirit Week, events` -> `["spirit-week", "events"]`. */
function parseTags(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[,\s]+/)
        .map((tag) => tag.replace(/^#+/, "").toLowerCase().replace(/[^a-z0-9-]/g, ""))
        .filter(Boolean)
        .map((tag) => tag.slice(0, TAG_MAX)),
    ),
  ].slice(0, TAGS_MAX);
}

/**
 * Shown only to people who may post here — the caller decides that, and the
 * page re-checks with the same permission helper the roster uses.
 *
 * `needsReview` only changes what the form says. Whether a post is published
 * or queued is decided in the store from the author's actual standing, so a
 * composer rendered with the wrong flag cannot publish anything it shouldn't.
 */
export function PostComposer({
  clubId,
  placeholder,
  needsReview = false,
}: {
  clubId: string | null;
  placeholder: string;
  needsReview?: boolean;
}) {
  const { me } = useDemo();
  const { createPost } = useActions();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tagText, setTagText] = useState("");
  const [options, setOptions] = useState<string[] | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const tags = parseTags(tagText);
  const filled = (options ?? []).map((o) => o.trim()).filter(Boolean);
  // A half-built poll is worse than none: either it has enough real options to
  // be answerable, or the post goes out without one.
  const pollUsable = options === null || filled.length >= POLL_MIN_OPTIONS;
  const ready = title.trim().length > 0 && content.trim().length > 0 && pollUsable;

  function reset() {
    setTitle("");
    setContent("");
    setImage(null);
    setImageError(null);
    setTagText("");
    setOptions(null);
    setOpen(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;

    const poll: Poll | null =
      options === null
        ? null
        : {
            options: filled.slice(0, POLL_MAX_OPTIONS).map((label, i) => ({
              id: `o${i + 1}`,
              label: label.slice(0, POLL_OPTION_MAX),
            })),
          };

    createPost({
      clubId,
      title: title.trim(),
      content: content.trim(),
      imageUrl: image,
      tags,
      poll,
    });

    reset();
  }

  if (!open) {
    return (
      <Card className="mb-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 text-left"
        >
          <Avatar identity={me} size="sm" />
          <span className="flex-1 rounded-full border border-line bg-canvas px-4 py-2 text-sm text-subtle">
            {placeholder}
          </span>
        </button>
      </Card>
    );
  }

  return (
    <Card className="mb-6">
      <form onSubmit={submit} className="space-y-3">
        <TextInput
          autoFocus
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Spirit Week schedule is final"
        />
        <TextArea
          rows={5}
          value={content}
          maxLength={CONTENT_MAX}
          onChange={(e) => setContent(e.target.value)}
          placeholder="What do students need to know…"
        />

        {image ? (
          <div className="relative overflow-hidden rounded-xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" className="max-h-64 w-full object-cover" />
            <button
              type="button"
              onClick={() => setImage(null)}
              className="absolute right-2 top-2 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-medium text-paper"
            >
              Remove
            </button>
          </div>
        ) : null}

        {imageError ? (
          <p role="alert" className="text-xs text-down">
            {imageError}
          </p>
        ) : null}

        {options !== null ? (
          <div className="space-y-2 rounded-xl border border-line bg-canvas/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-subtle">
                Poll
              </span>
              <button
                type="button"
                onClick={() => setOptions(null)}
                className="text-xs text-subtle underline underline-offset-2 hover:text-ink"
              >
                Remove
              </button>
            </div>

            {options.map((option, index) => (
              <TextInput
                key={index}
                value={option}
                maxLength={POLL_OPTION_MAX}
                placeholder={`Option ${index + 1}`}
                onChange={(e) =>
                  setOptions(options.map((o, i) => (i === index ? e.target.value : o)))
                }
              />
            ))}

            {options.length < POLL_MAX_OPTIONS ? (
              <button
                type="button"
                onClick={() => setOptions([...options, ""])}
                className="text-xs font-medium text-brand underline underline-offset-2"
              >
                + Add an option
              </button>
            ) : null}

            {!pollUsable ? (
              <p className="text-xs text-subtle">
                A poll needs at least {POLL_MIN_OPTIONS} options to be answerable.
              </p>
            ) : null}
          </div>
        ) : null}

        <TextInput
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
          placeholder="Tags, comma separated — events, spirit-week"
          aria-label="Tags"
        />
        {tags.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-subtle"
              >
                #{tag}
              </li>
            ))}
          </ul>
        ) : null}

        {needsReview ? (
          <p className="rounded-xl border border-line bg-brand-soft/50 px-4 py-2.5 text-xs leading-relaxed text-subtle">
            This club&apos;s president and vice president read submissions before
            they reach the feed. You can follow yours on the Review tab.
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;

              const reason = rejectReason(file);
              if (reason) return setImageError(reason);

              setImageError(null);
              setBusy(true);
              try {
                const dataUrl = await compressImage(file, { maxEdge: 1280, quality: 0.78 });
                setImage(await uploadImage(dataUrl, "posts"));
              } catch (cause) {
                setImageError(cause instanceof Error ? cause.message : "Could not use that image.");
              } finally {
                setBusy(false);
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              {busy ? "Processing…" : image ? "Replace image" : "Add an image"}
            </Button>
            {options === null ? (
              // Polls stand in for comments and replies, which this app does
              // not have: it is the only way a post can ask something back.
              <Button type="button" variant="ghost" onClick={() => setOptions(["", ""])}>
                Ask a poll
              </Button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={reset}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready}>
              {needsReview ? "Submit for review" : "Post"}
            </Button>
          </div>
        </div>

      </form>
    </Card>
  );
}

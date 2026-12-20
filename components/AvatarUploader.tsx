"use client";

import {
  ChangeEvent,
  KeyboardEvent,
  PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { AvatarImage } from "@/components/AvatarImage";
import { Button } from "@/components/ui/button";
import { AVATAR_ALLOWED_TYPES, AVATAR_MAX_BYTES } from "@/lib/avatarUpload";

/** On-screen crop square, in CSS px. */
const CROP_SIZE = 256;
/** Edge length of the exported avatar, in px. */
const OUTPUT_SIZE = 512;
const PREVIEW_SIZE = 96;
const MAX_ZOOM = 3;
const KEYBOARD_PAN_PX = 8;
const PAN_KEYS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

interface Size {
  width: number;
  height: number;
}

/** Point in natural image pixels. Stores the crop centre so zoom stays centred. */
interface Point {
  x: number;
  y: number;
}

/** Screen px per natural image px. Zoom 1 makes the shorter side fill the crop. */
function scaleFor(natural: Size, zoom: number): number {
  return (CROP_SIZE / Math.min(natural.width, natural.height)) * zoom;
}

/** Keeps the crop square fully inside the image. */
function clampCenter(center: Point, natural: Size, scale: number): Point {
  const half = CROP_SIZE / (2 * scale);
  return {
    x: Math.min(Math.max(center.x, half), natural.width - half),
    y: Math.min(Math.max(center.y, half), natural.height - half),
  };
}

function drawCrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  scale: number,
  center: Point,
  outputSize: number
) {
  const side = CROP_SIZE / scale;
  ctx.drawImage(
    img,
    center.x - side / 2,
    center.y - side / 2,
    side,
    side,
    0,
    0,
    outputSize,
    outputSize
  );
}

/** Renders the current crop to a JPEG blob. JPEG has no alpha, so fill white first. */
function exportCrop(img: HTMLImageElement, scale: number, center: Point): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas is not supported."));

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
  drawCrop(ctx, img, scale, center, OUTPUT_SIZE);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode image."))),
      "image/jpeg",
      0.9
    )
  );
}

/**
 * AvatarUploader — profile photo picker with an in-browser crop tool.
 *
 * Flow: pick an image → drag/zoom to frame it → live preview → save. Only the
 * cropped square is uploaded, as a JPEG, to /api/account/avatar.
 */
export function AvatarUploader({ displayName = "Profile" }: { displayName?: string }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerX: number; pointerY: number; center: Point } | null>(null);

  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<Size | null>(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<Point>({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Show the signed-in user's existing avatar. A failed request leaves the initials fallback.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/account/avatar")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { avatarUrl?: string | null } | null) => {
        if (!cancelled && data?.avatarUrl) setCurrentUrl(data.avatarUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Release the picked file's object URL when it is replaced or the component unmounts.
  useEffect(() => {
    if (!objectUrl) return;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  const scale = natural ? scaleFor(natural, zoom) : 0;

  // Live preview: draw the exact region that will be uploaded.
  useEffect(() => {
    const canvas = previewRef.current;
    const img = imageRef.current;
    if (!natural || !canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawCrop(ctx, img, scale, center, PREVIEW_SIZE);
  }, [natural, scale, center]);

  function clearSelection() {
    setObjectUrl(null);
    setNatural(null);
    setZoom(1);
    setCenter({ x: 0, y: 0 });
    setError(null);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so picking the same file again still fires onChange.
    event.target.value = "";
    if (!file) return;

    if (!(AVATAR_ALLOWED_TYPES as readonly string[]).includes(file.type)) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setError("Image must be 2 MB or smaller.");
      return;
    }

    setError(null);
    setNatural(null);
    setZoom(1);
    setCenter({ x: 0, y: 0 });
    setObjectUrl(URL.createObjectURL(file));
  }

  function handleImageLoad(img: HTMLImageElement) {
    if (!img.naturalWidth || !img.naturalHeight) {
      setError("That file could not be read as an image.");
      setObjectUrl(null);
      return;
    }
    const size = { width: img.naturalWidth, height: img.naturalHeight };
    setNatural(size);
    setCenter({ x: size.width / 2, y: size.height / 2 });
  }

  function handleImageError() {
    setError("That file could not be read as an image.");
    setObjectUrl(null);
  }

  function handleZoomChange(nextZoom: number) {
    if (!natural) return;
    setZoom(nextZoom);
    setCenter(clampCenter(center, natural, scaleFor(natural, nextZoom)));
  }

  /** Moves the image by dx/dy screen px. Positive dx moves the image right. */
  function panBy(dx: number, dy: number, from: Point) {
    if (!natural) return;
    setCenter(
      clampCenter({ x: from.x - dx / scale, y: from.y - dy / scale }, natural, scale)
    );
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerX: event.clientX, pointerY: event.clientY, center };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = dragRef.current;
    if (!start) return;
    panBy(event.clientX - start.pointerX, event.clientY - start.pointerY, start.center);
  }

  function endDrag() {
    dragRef.current = null;
  }

  function handleCropKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const dir = PAN_KEYS[event.key];
    if (!dir) return;
    event.preventDefault();
    panBy(dir.x * KEYBOARD_PAN_PX, dir.y * KEYBOARD_PAN_PX, center);
  }

  async function handleSave() {
    const img = imageRef.current;
    if (!img || !natural) return;

    setUploading(true);
    setError(null);
    try {
      const blob = await exportCrop(img, scale, center);
      const body = new FormData();
      body.append("file", blob, "avatar.jpg");

      const res = await fetch("/api/account/avatar", { method: "POST", body });
      const data = (await res.json().catch(() => null)) as
        | { avatarUrl?: string; error?: string }
        | null;
      if (!res.ok || !data?.avatarUrl) {
        setError(data?.error ?? "Upload failed. Try again.");
        return;
      }

      setCurrentUrl(data.avatarUrl);
      clearSelection();
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
      <div className="flex flex-col items-center gap-3">
        <AvatarImage src={currentUrl} name={displayName} size={96} priority />
        <input
          ref={fileInputRef}
          type="file"
          accept={AVATAR_ALLOWED_TYPES.join(",")}
          onChange={handleFileChange}
          className="hidden"
        />
        {!objectUrl && (
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
            Choose photo
          </Button>
        )}
      </div>

      {objectUrl && (
        <div className="space-y-4">
          <div
            role="group"
            aria-label="Crop area. Drag, or use the arrow keys, to reposition the photo."
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={handleCropKeyDown}
            className="relative max-w-full touch-none select-none overflow-hidden rounded-full bg-muted cursor-move outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ width: CROP_SIZE, height: CROP_SIZE }}
          >
            <img
              ref={imageRef}
              src={objectUrl}
              alt=""
              draggable={false}
              onLoad={(event) => handleImageLoad(event.currentTarget)}
              onError={handleImageError}
              className="pointer-events-none absolute max-w-none"
              style={
                natural
                  ? {
                      width: natural.width * scale,
                      height: natural.height * scale,
                      left: CROP_SIZE / 2 - center.x * scale,
                      top: CROP_SIZE / 2 - center.y * scale,
                    }
                  : { visibility: "hidden" }
              }
            />
          </div>

          <label className="flex items-center gap-3 text-xs text-foreground-muted">
            Zoom
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!natural || uploading}
              onChange={(event) => handleZoomChange(Number(event.target.value))}
              aria-valuetext={`${zoom.toFixed(2)}x`}
              className="w-48"
            />
          </label>

          <div className="flex items-center gap-4">
            <canvas
              ref={previewRef}
              width={PREVIEW_SIZE}
              height={PREVIEW_SIZE}
              role="img"
              aria-label="Preview of the cropped avatar"
              className="h-24 w-24 rounded-full bg-muted"
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={clearSelection} disabled={uploading}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={!natural || uploading}>
                {uploading ? "Saving…" : "Save photo"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive sm:basis-full">
          {error}
        </p>
      )}
    </div>
  );
}

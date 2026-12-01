"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/supabase/errors";

type Point = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type DragState =
  | { type: "image"; start: Point; offset: Point }
  | { type: "crop"; start: Point; rect: Rect }
  | { type: "resize"; handle: string; start: Point; rect: Rect };

type Props = {
  file: File;
  onConfirm: (file: File) => void;
  onCancel: () => void;
};

const STAGE_WIDTH = 640;
const STAGE_HEIGHT = 480;
const MIN_CROP_SIZE = 48;
const DEFAULT_BACKGROUND = "#07090d";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export default function ImageEditor({ file, onConfirm, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const backgroundUrlRef = useRef<string | null>(null);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [crop, setCrop] = useState<Rect>({ x: 64, y: 48, w: 512, h: 384 });
  const [displayMode, setDisplayMode] = useState<"contain" | "cover" | "custom">("contain");
  const [backgroundColor, setBackgroundColor] = useState(DEFAULT_BACKGROUND);
  const [useBackgroundColor, setUseBackgroundColor] = useState(false);
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string | null>(null);
  const [backgroundImage, setBackgroundImage] = useState<HTMLImageElement | null>(null);
  const [useBackgroundImage, setUseBackgroundImage] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setCrop({ x: 0, y: 0, w: STAGE_WIDTH, h: STAGE_HEIGHT });
    setDisplayMode("contain");
    setBackgroundColor(DEFAULT_BACKGROUND);
    setUseBackgroundColor(false);
    if (backgroundUrlRef.current) {
      URL.revokeObjectURL(backgroundUrlRef.current);
      backgroundUrlRef.current = null;
    }
    setBackgroundImageUrl(null);
    setBackgroundImage(null);
    setUseBackgroundImage(false);
    setPreviewUrl(null);
    setError(null);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (backgroundUrlRef.current) URL.revokeObjectURL(backgroundUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!backgroundImageUrl) {
      setBackgroundImage(null);
      return;
    }

    const image = new Image();
    image.onload = () => setBackgroundImage(image);
    image.src = backgroundImageUrl;

    return () => {
      image.onload = null;
    };
  }, [backgroundImageUrl]);

  const rotatedWidth = naturalSize.width
    ? rotation % 180 === 0
      ? naturalSize.width
      : naturalSize.height
    : STAGE_WIDTH;
  const rotatedHeight = naturalSize.height
    ? rotation % 180 === 0
      ? naturalSize.height
      : naturalSize.width
    : STAGE_HEIGHT;

  const baseScale =
    naturalSize.width && naturalSize.height
      ? displayMode === "cover"
        ? Math.max(STAGE_WIDTH / rotatedWidth, STAGE_HEIGHT / rotatedHeight)
        : Math.min(STAGE_WIDTH / rotatedWidth, STAGE_HEIGHT / rotatedHeight)
      : 1;

  function canvasPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
    };
  }

  function hitHandle(point: Point) {
    const handles = [
      { name: "nw", x: crop.x, y: crop.y },
      { name: "ne", x: crop.x + crop.w, y: crop.y },
      { name: "sw", x: crop.x, y: crop.y + crop.h },
      { name: "se", x: crop.x + crop.w, y: crop.y + crop.h },
    ];

    return handles.find((handle) => Math.hypot(handle.x - point.x, handle.y - point.y) <= 12)?.name ?? null;
  }

  function isInsideRect(point: Point, rect: Rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = canvasPoint(event);
    const handle = hitHandle(point);

    if (handle) {
      dragRef.current = { type: "resize", handle, start: point, rect: { ...crop } };
    } else if (isInsideRect(point, crop)) {
      dragRef.current = { type: "crop", start: point, rect: { ...crop } };
    } else {
      dragRef.current = { type: "image", start: point, offset: { ...offset } };
    }

    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const state = dragRef.current;
    if (!state) return;

    const point = canvasPoint(event);
    const dx = point.x - state.start.x;
    const dy = point.y - state.start.y;

    if (state.type === "image") {
      setOffset({ x: state.offset.x + dx, y: state.offset.y + dy });
      return;
    }

    if (state.type === "crop") {
      setCrop({
        x: clamp(state.rect.x + dx, 0, STAGE_WIDTH - state.rect.w),
        y: clamp(state.rect.y + dy, 0, STAGE_HEIGHT - state.rect.h),
        w: state.rect.w,
        h: state.rect.h,
      });
      return;
    }

    const rect = state.rect;
    let next = { ...rect };

    if (state.handle === "se") {
      next.w = clamp(rect.w + dx, MIN_CROP_SIZE, STAGE_WIDTH - rect.x);
      next.h = clamp(rect.h + dy, MIN_CROP_SIZE, STAGE_HEIGHT - rect.y);
    } else if (state.handle === "nw") {
      const newX = clamp(rect.x + dx, 0, rect.x + rect.w - MIN_CROP_SIZE);
      const newY = clamp(rect.y + dy, 0, rect.y + rect.h - MIN_CROP_SIZE);
      next = {
        x: newX,
        y: newY,
        w: rect.w - (newX - rect.x),
        h: rect.h - (newY - rect.y),
      };
    } else if (state.handle === "ne") {
      const newY = clamp(rect.y + dy, 0, rect.y + rect.h - MIN_CROP_SIZE);
      next = {
        x: rect.x,
        y: newY,
        w: clamp(rect.w + dx, MIN_CROP_SIZE, STAGE_WIDTH - rect.x),
        h: rect.h - (newY - rect.y),
      };
    } else if (state.handle === "sw") {
      const newX = clamp(rect.x + dx, 0, rect.x + rect.w - MIN_CROP_SIZE);
      next = {
        x: newX,
        y: rect.y,
        w: rect.w - (newX - rect.x),
        h: clamp(rect.h + dy, MIN_CROP_SIZE, STAGE_HEIGHT - rect.y),
      };
    }

    setCrop(next);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already have been released.
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageUrl) return;

    const image = new Image();
    image.onload = () => {
      setNaturalSize({ width: image.naturalWidth, height: image.naturalHeight });
      setCrop(fullImageCrop(displayMode, rotation, image.naturalWidth, image.naturalHeight));

      const context = canvas.getContext("2d");
      if (!context) return;

      context.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

      if (useBackgroundImage && backgroundImage) {
        drawCover(context, backgroundImage, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      } else if (useBackgroundColor) {
        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      } else if (file.type !== "image/png") {
        context.fillStyle = DEFAULT_BACKGROUND;
        context.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      }

      context.save();
      context.translate(STAGE_WIDTH / 2 + offset.x, STAGE_HEIGHT / 2 + offset.y);
      context.rotate((rotation * Math.PI) / 180);
      context.scale(baseScale * scale, baseScale * scale);
      context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2, image.naturalWidth, image.naturalHeight);
      context.restore();

      context.fillStyle = "rgba(0, 0, 0, 0.52)";
      context.fillRect(0, 0, STAGE_WIDTH, crop.y);
      context.fillRect(0, crop.y + crop.h, STAGE_WIDTH, STAGE_HEIGHT - crop.y - crop.h);
      context.fillRect(0, crop.y, crop.x, crop.h);
      context.fillRect(crop.x + crop.w, crop.y, STAGE_WIDTH - crop.x - crop.w, crop.h);

      context.strokeStyle = "#2563eb";
      context.lineWidth = 2;
      context.strokeRect(crop.x, crop.y, crop.w, crop.h);

      const handleSize = 10;
      context.fillStyle = "#ffffff";
      context.strokeStyle = "#2563eb";
      [
        { x: crop.x, y: crop.y },
        { x: crop.x + crop.w, y: crop.y },
        { x: crop.x, y: crop.y + crop.h },
        { x: crop.x + crop.w, y: crop.y + crop.h },
      ].forEach((handle) => {
        context.fillRect(handle.x - handleSize / 2, handle.y - handleSize / 2, handleSize, handleSize);
        context.strokeRect(handle.x - handleSize / 2, handle.y - handleSize / 2, handleSize, handleSize);
      });
    };
    image.src = imageUrl;

    return () => {
      image.onload = null;
    };
  }, [imageUrl, naturalSize.width, naturalSize.height, scale, rotation, offset, crop, backgroundColor, useBackgroundColor, backgroundImage, useBackgroundImage, baseScale]);

  function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
    const imageAspect = image.naturalWidth / image.naturalHeight;
    const targetAspect = width / height;
    let drawWidth = width;
    let drawHeight = height;
    let drawX = x;
    let drawY = y;

    if (imageAspect > targetAspect) {
      drawHeight = height;
      drawWidth = height * imageAspect;
      drawX = x - (drawWidth - width) / 2;
    } else {
      drawWidth = width;
      drawHeight = width / imageAspect;
      drawY = y - (drawHeight - height) / 2;
    }

    context.drawImage(image, drawX, drawY, drawWidth, drawHeight);
  }

  function fullImageCrop(mode: "contain" | "cover" | "custom", currentRotation: number, width: number, height: number): Rect {
    const rotatedWidth = currentRotation % 180 === 0 ? width : height;
    const rotatedHeight = currentRotation % 180 === 0 ? height : width;

    if (mode === "contain") {
      const imageAspect = rotatedWidth / rotatedHeight;
      const stageAspect = STAGE_WIDTH / STAGE_HEIGHT;
      let cropWidth = STAGE_WIDTH;
      let cropHeight = STAGE_HEIGHT;

      if (imageAspect > stageAspect) {
        cropHeight = Math.round(STAGE_WIDTH / imageAspect);
      } else {
        cropWidth = Math.round(STAGE_HEIGHT * imageAspect);
      }

      return {
        x: Math.round((STAGE_WIDTH - cropWidth) / 2),
        y: Math.round((STAGE_HEIGHT - cropHeight) / 2),
        w: Math.max(MIN_CROP_SIZE, cropWidth),
        h: Math.max(MIN_CROP_SIZE, cropHeight),
      };
    }

    return { x: 0, y: 0, w: STAGE_WIDTH, h: STAGE_HEIGHT };
  }

  function resetEditor() {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setCrop(fullImageCrop(displayMode, 0, naturalSize.width || STAGE_WIDTH, naturalSize.height || STAGE_HEIGHT));
  }

  function handleBackgroundFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (backgroundUrlRef.current) URL.revokeObjectURL(backgroundUrlRef.current);
    const url = URL.createObjectURL(selected);
    backgroundUrlRef.current = url;
    setBackgroundImageUrl(url);
    setUseBackgroundImage(true);
    event.target.value = "";
  }

  function removeBackgroundImage() {
    if (backgroundUrlRef.current) URL.revokeObjectURL(backgroundUrlRef.current);
    backgroundUrlRef.current = null;
    setBackgroundImageUrl(null);
    setBackgroundImage(null);
    setUseBackgroundImage(false);
  }

  async function exportEditedImage() {
    if (!imageUrl || !naturalSize.width || !naturalSize.height) return null;

    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load image for editing."));
      img.src = imageUrl;
    });

    const exportScale = Math.max(2, Math.min(6, Math.round(naturalSize.width / crop.w)));
    const outputWidth = Math.round(crop.w * exportScale);
    const outputHeight = Math.round(crop.h * exportScale);
    const canvas = document.createElement("canvas");
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available.");

    if (useBackgroundImage && backgroundImage) {
      drawCover(context, backgroundImage, 0, 0, outputWidth, outputHeight);
    } else if (useBackgroundColor) {
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, outputWidth, outputHeight);
    } else if (file.type !== "image/png") {
      context.fillStyle = DEFAULT_BACKGROUND;
      context.fillRect(0, 0, outputWidth, outputHeight);
    }

    context.save();
    context.translate(
      exportScale * (STAGE_WIDTH / 2 + offset.x - crop.x),
      exportScale * (STAGE_HEIGHT / 2 + offset.y - crop.y),
    );
    context.rotate((rotation * Math.PI) / 180);
    context.scale(exportScale * baseScale * scale, exportScale * baseScale * scale);
    context.drawImage(image, -naturalSize.width / 2, -naturalSize.height / 2, naturalSize.width, naturalSize.height);
    context.restore();

    return canvas;
  }

  async function handlePreview() {
    setError(null);
    try {
      const canvas = await exportEditedImage();
      if (!canvas) return;
      const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
      const url = canvas.toDataURL(outputType, outputType === "image/jpeg" ? 0.92 : undefined);
      setPreviewUrl(url);
    } catch (error) {
      setError(errorMessage(error, "Could not generate the image preview."));
    }
  }

  async function handleConfirm() {
    setError(null);
    setExporting(true);
    try {
      const canvas = await exportEditedImage();
      if (!canvas) return;

      const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error("Could not export edited image."));
          },
          outputType,
          outputType === "image/jpeg" ? 0.92 : undefined,
        );
      });

      const baseName = file.name.replace(/\.[^.]+$/, "");
      const extension = outputType === "image/png" ? ".png" : ".jpg";
      const editedFile = new File([blob], `${baseName}-edited${extension}`, { type: outputType });
      onConfirm(editedFile);
    } catch (error) {
      setError(errorMessage(error, "Could not apply and save the edited image."));
    } finally {
      setExporting(false);
    }
  }

  function handleDisplayModeChange(mode: "contain" | "cover" | "custom") {
    setDisplayMode(mode);
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setCrop(fullImageCrop(mode, 0, naturalSize.width || STAGE_WIDTH, naturalSize.height || STAGE_HEIGHT));
  }

  return (
    <div className="dashboard-modal-overlay fixed inset-0 z-[60] overflow-y-auto bg-ink/90 px-4 py-8 backdrop-blur-sm">
      <div className="mx-auto w-full max-w-4xl">
        <div className="dash-card p-5 md:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="dash-eyebrow">IMAGE EDITOR</p>
              <h3 className="mt-1 font-display text-xl text-[#142B4A] md:text-2xl">
                Crop, zoom, rotate and position
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Drag the photo to reposition it. Drag the crop frame or its corners to choose the visible area.
              </p>
              {error && (
                <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
            <button type="button" onClick={onCancel} disabled={exporting} className="dash-btn-ghost" aria-label="Cancel image editing">
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                width={STAGE_WIDTH}
                height={STAGE_HEIGHT}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full max-w-full touch-none rounded-xl border border-slate-200 bg-[#05070b]"
                style={{ aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}` }}
              />
            </div>

            <div className="space-y-4">
              <div>
                <label className="dash-label" htmlFor="image-display-mode">
                  DISPLAY MODE
                </label>
                <select
                  id="image-display-mode"
                  value={displayMode}
                  onChange={(event) => handleDisplayModeChange(event.target.value as "contain" | "cover" | "custom")}
                  className="dash-input"
                >
                  <option value="contain">Original / Contain</option>
                  <option value="cover">Cover</option>
                  <option value="custom">Custom crop</option>
                </select>
              </div>

              <div>
                <label className="dash-label" htmlFor="image-zoom">
                  ZOOM
                </label>
                <input
                  id="image-zoom"
                  type="range"
                  min="1"
                  max="3"
                  step="0.01"
                  value={scale}
                  onChange={(event) => setScale(Number(event.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setRotation((value) => value - 90)} className="dash-btn-secondary">
                  Rotate left
                </button>
                <button type="button" onClick={() => setRotation((value) => value + 90)} className="dash-btn-secondary">
                  Rotate right
                </button>
                <button type="button" onClick={resetEditor} className="dash-btn-secondary col-span-2">
                  Reset
                </button>
              </div>

              <div>
                <label className="dash-label" htmlFor="background-color">
                  BACKGROUND COLOR
                </label>
                <div className="flex gap-2">
                  <input
                    id="background-color"
                    type="color"
                    value={backgroundColor}
                    onChange={(event) => {
                      setUseBackgroundColor(true);
                      setBackgroundColor(event.target.value);
                    }}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white"
                  />
                  <input
                    type="text"
                    value={backgroundColor}
                    onChange={(event) => {
                      setUseBackgroundColor(true);
                      setBackgroundColor(event.target.value);
                    }}
                    className="dash-input"
                    placeholder="#07090d"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUseBackgroundColor(true);
                    setBackgroundColor(DEFAULT_BACKGROUND);
                  }}
                  className="dash-btn-secondary mt-2 w-full"
                >
                  Reset color
                </button>
              </div>

              <div>
                <label className="dash-label" htmlFor="background-image">
                  BACKGROUND IMAGE
                </label>
                <label className="dash-btn-secondary inline-flex w-full cursor-pointer items-center justify-center">
                  {backgroundImageUrl ? "Replace background" : "Upload background"}
                  <input
                    id="background-image"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleBackgroundFile}
                  />
                </label>
                {backgroundImageUrl && (
                  <button type="button" onClick={removeBackgroundImage} className="dash-btn-danger mt-2 w-full">
                    Remove background
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => void handlePreview()} disabled={exporting} className="dash-btn-secondary">
              Preview
            </button>
            <button type="button" onClick={onCancel} disabled={exporting} className="dash-btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={() => void handleConfirm().catch(() => undefined)} disabled={exporting || !naturalSize.width} className="dash-btn-primary">
              {exporting ? "Processing…" : "Apply and save"}
            </button>
          </div>
        </div>
      </div>

      {previewUrl && (
        <div className="dashboard-modal-overlay fixed inset-0 z-[70] flex items-center justify-center bg-ink/90 px-4 backdrop-blur-sm">
          <div className="dash-card w-full max-w-2xl p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h4 className="font-display text-xl text-[#142B4A]">Edited image preview</h4>
              <button type="button" onClick={() => setPreviewUrl(null)} className="dash-btn-ghost">
                Close
              </button>
            </div>
            <img src={previewUrl} alt="Edited image preview" className="w-full rounded-xl border border-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
}
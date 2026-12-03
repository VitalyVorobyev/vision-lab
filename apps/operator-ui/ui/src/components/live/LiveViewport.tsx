import type { PointerEventHandler, RefObject } from "react";

import type { CameraState, FramePayload } from "../../domain/camera";
import type { OverlayVisibility } from "../../domain/overlays";
import type { RecorderState } from "../../domain/recorder";
import type { VisionState } from "../../domain/vision";
import { FrameCanvas } from "./FrameCanvas";
import { OverlayLayer } from "./OverlayLayer";

type CanvasHandlers = {
  onPointerDown: PointerEventHandler<HTMLCanvasElement>;
  onPointerMove: PointerEventHandler<HTMLCanvasElement>;
  onPointerUp: PointerEventHandler<HTMLCanvasElement>;
  onPointerCancel: PointerEventHandler<HTMLCanvasElement>;
  onPointerLeave: PointerEventHandler<HTMLCanvasElement>;
};

export function LiveViewport({
  camera,
  vision,
  recorder,
  frame,
  canvasRef,
  canvasHandlers,
  overlays,
}: {
  camera?: CameraState;
  vision?: VisionState;
  recorder?: RecorderState;
  frame: FramePayload | null;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  canvasHandlers: CanvasHandlers;
  overlays: OverlayVisibility;
}) {
  return (
    <section className="flex min-h-0 min-w-0 flex-col bg-surface">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-canvas p-3">
        <FrameCanvas canvasRef={canvasRef} frame={frame} handlers={canvasHandlers} />
        {!frame ? <ViewportEmptyState camera={camera} vision={vision} /> : null}
        <OverlayLayer
          detection={vision?.last_detection}
          hasFrame={frame !== null}
          overlays={overlays}
          recording={recorder?.lifecycle.toLowerCase() === "recording"}
        />
      </div>
    </section>
  );
}

function ViewportEmptyState({ camera, vision }: { camera?: CameraState; vision?: VisionState }) {
  let title = "Start the live pipeline";
  let detail = "Camera acquisition and the selected detector will start together.";
  if (camera?.permission_status === "Denied" || camera?.permission_status === "Restricted") {
    title = "Camera permission required";
    detail = "Allow camera access for Vision Lab in macOS System Settings, then start again.";
  } else if (camera?.lifecycle === "Streaming") {
    title = "Waiting for the first frame";
    detail = "The camera is running; the viewport will update when a frame arrives.";
  } else if (camera?.error || vision?.error) {
    title = "Live pipeline needs attention";
    detail = camera?.error ?? vision?.error ?? "Check Diagnostics for component state.";
  }
  return <div className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center"><div className="max-w-md"><div className="mx-auto mb-4 grid size-12 place-items-center rounded-full border border-border bg-surface text-accent"><span className="size-3 rotate-45 rounded-sm bg-accent" /></div><h2 className="text-base font-semibold text-text">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{detail}</p></div></div>;
}

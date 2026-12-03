import { useEffect, useState, type ReactNode, type RefObject } from "react";
import {
  Activity,
  Disc,
  Eye,
  Play,
  Settings2,
  Square,
  StopCircle,
  X,
} from "lucide-react";

import { RingGridConfigPanel } from "../components/controls/RingGridConfigPanel";
import { FrameCanvas } from "../components/live/FrameCanvas";
import { LiveViewport } from "../components/live/LiveViewport";
import { ComponentHealth } from "../components/status/ComponentHealth";
import { EventTimeline } from "../components/timeline/EventTimeline";
import { Button } from "../components/ui/Button";
import { MetricGrid } from "../components/ui/Metric";
import { Panel } from "../components/ui/Panel";
import { Select } from "../components/ui/Select";
import { StatusPill } from "../components/ui/StatusPill";
import type { CameraState, FramePayload } from "../domain/camera";
import { activeCameraDevice } from "../domain/camera";
import type { RectF32 } from "../domain/geometry";
import type { OverlayKey, OverlayVisibility } from "../domain/overlays";
import { sessionLabel } from "../domain/replay";
import { orderedRecentEvents, type SystemView } from "../domain/system";
import type { AlgorithmId, RingGridTargetConfig, VisionState } from "../domain/vision";
import { algorithmLabel, runnableAlgorithms } from "../domain/vision";
import type { ReplayState } from "../hooks/useReplay";

type CanvasHandlers = Parameters<typeof LiveViewport>[0]["canvasHandlers"];
type Workspace = "live" | "replay" | "diagnostics";

export type AppShellProps = {
  view: SystemView | null;
  frame: FramePayload | null;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  canvasHandlers: CanvasHandlers;
  replayCanvasRef: RefObject<HTMLCanvasElement | null>;
  replay: ReplayState;
  pendingRoi: RectF32 | null;
  overlays: OverlayVisibility;
  error: string | null;
  pending: (key: string) => boolean;
  onDismissError: () => void;
  onApplyCameraConfig: (deviceId: string, formatId: string, fps: number) => void;
  onSelectAlgorithm: (algorithm: AlgorithmId) => void;
  onSetRingGridTargetConfig: (config: RingGridTargetConfig) => void;
  onToggleOverlay: (key: OverlayKey) => void;
  onClearRoi: () => void;
  onCaptureTemplate: () => void;
  onStartPipeline: () => void;
  onStopPipeline: () => void;
  onStartRecording: (maxFps: number) => void;
  onStopRecording: () => void;
};

export function AppShell(props: AppShellProps) {
  const [workspace, setWorkspace] = useState<Workspace>("live");
  const [cameraSettingsOpen, setCameraSettingsOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const camera = props.view?.camera.value;
  const vision = props.view?.vision.value;
  const recorder = props.view?.recorder.value;

  return (
    <main className="flex h-screen min-h-0 flex-col overflow-hidden bg-app text-text">
      <header className="flex min-h-14 items-stretch border-b border-border bg-surface px-3">
        <div className="flex min-w-[170px] items-center gap-3 pr-5">
          <span className="size-3 rotate-45 rounded-[2px] bg-accent" />
          <div>
            <h1 className="text-sm font-bold">Vision Lab</h1>
            <p className="text-[11px] text-muted">Operator console</p>
          </div>
        </div>
        <nav className="flex min-w-0 flex-1 overflow-x-auto" aria-label="Workspaces">
          {workspaces.map((item) => (
            <button
              aria-current={workspace === item.id ? "page" : undefined}
              className={tabClass(workspace === item.id)}
              key={item.id}
              onClick={() => setWorkspace(item.id)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="hidden items-center gap-4 pl-4 xl:flex">
          <CompactHealth label="Camera" lifecycle={camera?.lifecycle} error={camera?.error} />
          <CompactHealth label="Vision" lifecycle={vision?.lifecycle} error={vision?.error} />
          <CompactHealth label="Recorder" lifecycle={recorder?.lifecycle} error={recorder?.error} />
        </div>
      </header>

      {props.error ? (
        <section role="alert" className="flex items-center justify-between gap-3 border-b border-danger/60 bg-danger/15 px-4 py-2 text-sm text-danger-text">
          <p>{props.error}</p>
          <Button onClick={props.onDismissError} variant="ghost">Dismiss</Button>
        </section>
      ) : null}

      <section className="min-h-0 flex-1">
        {workspace === "live" ? (
          <LiveWorkspace
            {...props}
            camera={camera}
            cameraSettingsOpen={cameraSettingsOpen}
            inspectorOpen={inspectorOpen}
            onCloseCameraSettings={() => setCameraSettingsOpen(false)}
            onCloseInspector={() => setInspectorOpen(false)}
            onOpenCameraSettings={() => setCameraSettingsOpen(true)}
            onOpenInspector={() => setInspectorOpen(true)}
            recorder={recorder}
            vision={vision}
          />
        ) : null}
        {workspace === "replay" ? <ReplayWorkspace canvasRef={props.replayCanvasRef} replay={props.replay} /> : null}
        {workspace === "diagnostics" ? (
          <DiagnosticsWorkspace camera={camera} recorder={recorder} view={props.view} vision={vision} />
        ) : null}
      </section>
    </main>
  );
}

type LiveWorkspaceProps = AppShellProps & {
  camera?: CameraState;
  vision?: VisionState;
  recorder?: SystemView["recorder"]["value"];
  cameraSettingsOpen: boolean;
  inspectorOpen: boolean;
  onOpenCameraSettings: () => void;
  onCloseCameraSettings: () => void;
  onOpenInspector: () => void;
  onCloseInspector: () => void;
};

function LiveWorkspace(props: LiveWorkspaceProps) {
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <LiveCommandBar {...props} />
      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <LiveViewport
          camera={props.camera}
          canvasHandlers={props.canvasHandlers}
          canvasRef={props.canvasRef}
          frame={props.frame}
          overlays={props.overlays}
          recorder={props.recorder}
          vision={props.vision}
        />
        <aside className="hidden min-h-0 overflow-y-auto border-l border-border bg-surface lg:block">
          <DetectorInspector {...props} />
        </aside>
      </div>
      {props.inspectorOpen ? (
        <Drawer title="Detector" onClose={props.onCloseInspector}>
          <DetectorInspector {...props} />
        </Drawer>
      ) : null}
      {props.cameraSettingsOpen ? (
        <Drawer title="Camera settings" onClose={props.onCloseCameraSettings}>
          <CameraSettings {...props} />
        </Drawer>
      ) : null}
    </div>
  );
}

function LiveCommandBar(props: LiveWorkspaceProps) {
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [recordFps, setRecordFps] = useState(8);
  const streaming = props.camera?.lifecycle === "Streaming";
  const recording = props.recorder?.lifecycle === "Recording";
  const recordingSeconds = useRecordingDuration(recording);
  const activeDevice = activeCameraDevice(props.camera);
  const startPending = props.pending("start-pipeline");
  const stopPending = props.pending("stop-pipeline");

  return (
    <div className="relative z-20 flex min-h-[66px] flex-wrap items-center gap-3 border-b border-border bg-surface px-3 py-2">
      <div className="flex items-center gap-2">
        {streaming ? (
          <Button busy={stopPending} busyLabel="Stopping…" icon={<StopCircle />} onClick={props.onStopPipeline} variant="danger">
            Stop
          </Button>
        ) : (
          <Button busy={startPending} busyLabel="Starting…" icon={<Play />} onClick={props.onStartPipeline} variant="primary">
            Start
          </Button>
        )}
        {recording ? (
          <Button busy={props.pending("stop-recording")} busyLabel="Stopping…" icon={<Square />} onClick={props.onStopRecording} variant="danger">
            Stop recording
          </Button>
        ) : (
          <Button disabled={!streaming} busy={props.pending("start-recording")} busyLabel="Starting…" icon={<Disc />} onClick={() => props.onStartRecording(recordFps)}>
            Record
          </Button>
        )}
        <label className="hidden items-center gap-2 text-xs text-muted sm:flex">
          Record
          <input className="h-9 w-16 rounded-md border border-border bg-canvas px-2 font-mono text-sm text-text focus-visible:outline-2 focus-visible:outline-focus" max={120} min={1} onChange={(event) => setRecordFps(Number(event.currentTarget.value))} type="number" value={recordFps} />
          fps
        </label>
      </div>

      <div className="hidden h-8 w-px bg-border md:block" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-1 text-xs">
        <ToolbarDatum label="Camera" value={activeDevice?.display_name ?? "No camera"} />
        <ToolbarDatum label="Output" value={`${props.camera?.frame_width ?? 0}×${props.camera?.frame_height ?? 0} · ${(props.camera?.actual_fps ?? 0).toFixed(1)} fps`} />
        <ToolbarDatum label="Detector" value={algorithmLabel(props.vision?.selected_algorithm ?? "ChessCorners")} />
        <StatusPill label={pipelineLabel(props.camera, props.vision)} tone={pipelineTone(props.camera, props.vision)} />
      </div>

      <div className="flex items-center gap-1">
        <Button className="lg:hidden" icon={<Activity />} onClick={props.onOpenInspector} variant="ghost">Detector</Button>
        <div className="relative">
          <Button aria-expanded={overlayOpen} icon={<Eye />} onClick={() => setOverlayOpen((value) => !value)} variant="ghost">Overlays</Button>
          {overlayOpen ? <OverlayMenu overlays={props.overlays} onToggle={props.onToggleOverlay} /> : null}
        </div>
        <Button icon={<Settings2 />} onClick={props.onOpenCameraSettings} variant="ghost">Camera</Button>
      </div>
      {recording ? (
        <div className="basis-full border-t border-border pt-2 text-[11px] text-muted">
          <span className="text-danger-text">● Recording</span>
          <span className="ml-3 font-mono">{formatDuration(recordingSeconds)}</span>
          <span className="ml-3">{props.recorder?.recorded_frames ?? 0} frames</span>
          <span className="ml-3">{props.recorder?.recorded_detections ?? 0} detections</span>
          <span className="ml-3">{props.recorder?.dropped_frames ?? 0} dropped</span>
          <span className="ml-3 break-all">{props.recorder?.session_path}</span>
        </div>
      ) : null}
    </div>
  );
}

function DetectorInspector(props: LiveWorkspaceProps) {
  const vision = props.vision;
  const selected = vision?.selected_algorithm ?? "ChessCorners";
  const template = selected === "TemplateNcc";
  const ringGrid = selected === "RingGridTarget";
  const hasRoi = props.pendingRoi !== null || vision?.roi != null;

  return (
    <div className="grid gap-0">
      <Panel eyebrow="Live detector" title="Processing">
        <div className="grid gap-3">
          <Select label="Algorithm" disabled={props.pending("select-algorithm")} onChange={(event) => props.onSelectAlgorithm(event.currentTarget.value as AlgorithmId)} value={selected}>
            {runnableAlgorithms.map((algorithm) => <option key={algorithm} value={algorithm}>{algorithmLabel(algorithm)}</option>)}
          </Select>
          {template ? (
            <div className="grid gap-2 rounded-md border border-border bg-surface-muted p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">Template</span>
                <StatusPill label={vision?.has_template ? "Ready" : "Required"} tone={vision?.has_template ? "good" : "warn"} />
              </div>
              <p className="text-xs leading-5 text-muted">Draw an ROI on the live frame, then capture it as the matching template.</p>
              <Button disabled={!hasRoi} busy={props.pending("capture-template")} busyLabel="Capturing…" onClick={props.onCaptureTemplate} variant="primary">
                {vision?.has_template ? "Replace template" : "Capture template"}
              </Button>
            </div>
          ) : null}
          {hasRoi ? <Button busy={props.pending("clear-roi")} onClick={props.onClearRoi} variant="ghost">Clear ROI</Button> : null}
          <MetricGrid items={[
            { label: "State", value: vision?.lifecycle ?? "Offline" },
            { label: "Points", value: String(vision?.last_detection?.points.length ?? 0) },
            { label: "Latency", value: `${(vision?.mean_latency_ms ?? 0).toFixed(2)} ms` },
            { label: "Dropped", tone: (vision?.dropped_input_frames ?? 0) > 0 ? "warn" : "neutral", value: String(vision?.dropped_input_frames ?? 0) },
          ]} />
          {vision?.error ? <p role="alert" className="text-xs text-danger-text">{vision.error}</p> : null}
        </div>
      </Panel>
      {ringGrid ? <RingGridConfigPanel onApply={props.onSetRingGridTargetConfig} pending={props.pending} vision={vision} /> : null}
    </div>
  );
}

function CameraSettings(props: LiveWorkspaceProps) {
  const camera = props.camera;
  const [deviceId, setDeviceId] = useState(camera?.active_device_id ?? "");
  const device = camera?.available_devices.find((item) => item.id === deviceId) ?? null;
  const [formatId, setFormatId] = useState(camera?.active_format_id ?? "");
  const [fps, setFps] = useState(camera?.requested_fps ?? 30);
  const format = device?.formats.find((item) => item.id === formatId) ?? null;

  const valid = Boolean(deviceId && formatId && Number.isFinite(fps) && fps >= 1 && fps <= 120);
  return (
    <div className="grid gap-4 p-4">
      <div className="grid grid-cols-2 gap-2">
        <InfoCard label="Effective output" value={`${camera?.frame_width ?? 0}×${camera?.frame_height ?? 0}`} />
        <InfoCard label="Effective rate" value={`${(camera?.actual_fps ?? 0).toFixed(1)} fps`} />
      </div>
      <Select label="Device" onChange={(event) => {
        const nextId = event.currentTarget.value;
        const nextDevice = camera?.available_devices.find((item) => item.id === nextId);
        setDeviceId(nextId);
        setFormatId(nextDevice?.formats[0]?.id ?? "");
      }} value={deviceId}>
        <option value="">No device</option>
        {(camera?.available_devices ?? []).map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}
      </Select>
      <Select label="Format" disabled={!device} onChange={(event) => setFormatId(event.currentTarget.value)} value={formatId}>
        <option value="">No format</option>
        {(device?.formats ?? []).map((item) => <option key={item.id} value={item.id}>{item.width}×{item.height} · {item.pixel_format} · {item.min_fps.toFixed(0)}–{item.max_fps.toFixed(0)} fps</option>)}
      </Select>
      <label className="grid gap-1.5">
        <span className="text-xs font-medium text-muted">Requested FPS</span>
        <input className="min-h-9 rounded-md border border-border bg-canvas px-3 font-mono text-sm text-text focus-visible:outline-2 focus-visible:outline-focus" max={format?.max_fps || 120} min={format?.min_fps || 1} onChange={(event) => setFps(Number(event.currentTarget.value))} type="number" value={fps} />
        {format ? <span className="text-[11px] text-muted">Supported by this format: {format.min_fps.toFixed(0)}–{format.max_fps.toFixed(0)} fps</span> : null}
      </label>
      <Button busy={props.pending("apply-camera-config")} busyLabel="Applying…" disabled={!valid} onClick={() => props.onApplyCameraConfig(deviceId, formatId, fps)} variant="primary">Apply camera settings</Button>
      <p className="text-xs leading-5 text-muted">Applying settings restarts an active stream once. Effective values update from the next camera frames.</p>
    </div>
  );
}

function OverlayMenu({ overlays, onToggle }: { overlays: OverlayVisibility; onToggle: (key: OverlayKey) => void }) {
  return <div className="absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-md border border-border bg-canvas shadow-xl">
    {overlayRows.map((row) => <button aria-pressed={overlays[row.key]} className="flex min-h-9 w-full items-center gap-2 px-3 text-left text-xs hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-focus" key={row.key} onClick={() => onToggle(row.key)} type="button"><span className={`size-2 rounded-sm ${overlays[row.key] ? "bg-accent" : "border border-muted"}`} /><span className="flex-1">{row.label}</span><span className="text-muted">{overlays[row.key] ? "On" : "Off"}</span></button>)}
  </div>;
}

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="absolute inset-0 z-40 flex justify-end bg-black/45" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} role="presentation">
    <section aria-label={title} className="flex h-full w-full max-w-[390px] flex-col border-l border-border bg-surface shadow-2xl">
      <header className="flex min-h-14 items-center justify-between border-b border-border px-4"><h2 className="text-sm font-semibold">{title}</h2><Button aria-label={`Close ${title}`} icon={<X />} onClick={onClose} variant="ghost" /></header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  </div>;
}

function ReplayWorkspace({ canvasRef, replay }: { canvasRef: RefObject<HTMLCanvasElement | null>; replay: ReplayState }) {
  return <div className="grid h-full min-h-0 lg:grid-cols-[300px_minmax(0,1fr)]">
    <aside className="min-h-0 overflow-y-auto border-r border-border bg-surface-muted p-3">
      <div className="mb-3 flex items-center justify-between"><div><p className="text-xs uppercase text-muted">Recordings</p><h2 className="text-sm font-semibold">Session inspection</h2></div><Button busy={replay.loading} busyLabel="Refreshing…" onClick={() => void replay.refresh()} variant="ghost">Refresh</Button></div>
      <div className="grid gap-1">{replay.sessions.map((session) => <button aria-pressed={replay.selectedSessionId === session.id} className={listClass(replay.selectedSessionId === session.id)} key={session.id} onClick={() => void replay.selectSession(session.id)} type="button"><span className="block truncate font-mono text-xs">{session.id}</span><span className="mt-1 block text-xs text-muted">{sessionLabel(session)} · {session.frame_count} frames</span></button>)}{replay.sessions.length === 0 ? <p className="p-3 text-sm text-muted">No recorded sessions found.</p> : null}</div>
    </aside>
    <section className="flex min-h-0 flex-col">
      <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border px-4"><div><h2 className="text-sm font-semibold">Recorded frame</h2><p className="mt-1 text-xs text-muted">Read-only frame inspection</p></div><Select label="Frame" disabled={!replay.selectedSessionId || replay.frames.length === 0} onChange={(event) => { if (replay.selectedSessionId) void replay.selectFrame(replay.selectedSessionId, Number(event.currentTarget.value)); }} value={String(replay.frame?.meta.frame_id ?? "")}><option value="">No frame</option>{replay.frames.map((record) => <option key={record.meta.frame_id} value={record.meta.frame_id}>#{record.meta.frame_id} · {record.meta.width}×{record.meta.height}</option>)}</Select></header>
      {replay.error ? <p role="alert" className="border-b border-danger/60 bg-danger/15 px-4 py-2 text-sm text-danger-text">{replay.error}</p> : null}
      <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas p-3"><FrameCanvas canvasRef={canvasRef} frame={replay.frame} /></div>
    </section>
  </div>;
}

function DiagnosticsWorkspace({ camera, vision, recorder, view }: { camera?: CameraState; vision?: VisionState; recorder?: SystemView["recorder"]["value"]; view: SystemView | null }) {
  const events = orderedRecentEvents(view, 40);
  return <div className="h-full overflow-y-auto p-3"><div className="mx-auto grid max-w-7xl gap-3 xl:grid-cols-[minmax(0,1fr)_430px]"><div className="grid content-start gap-3"><Panel eyebrow="System" title="Component state"><div className="grid gap-3 md:grid-cols-3"><ComponentHealth label="Camera" state={camera} /><ComponentHealth label="Vision" state={vision} /><ComponentHealth label="Recorder" state={recorder} /></div></Panel><Panel eyebrow="Counters" title="Runtime"><MetricGrid items={[{ label: "Resyncs", value: String(view?.resync_count ?? 0) },{ label: "Frame", value: String(camera?.frame_id ?? 0) },{ label: "Capture drops", tone: (camera?.dropped_frames ?? 0) > 0 ? "warn" : "neutral", value: String(camera?.dropped_frames ?? 0) },{ label: "Vision drops", tone: (vision?.dropped_input_frames ?? 0) > 0 ? "warn" : "neutral", value: String(vision?.dropped_input_frames ?? 0) },{ label: "Recorded", value: String(recorder?.recorded_frames ?? 0) },{ label: "Recorder drops", tone: (recorder?.dropped_frames ?? 0) > 0 ? "warn" : "neutral", value: String(recorder?.dropped_frames ?? 0) }]} /></Panel></div><EventTimeline events={events} /></div></div>;
}

function CompactHealth({ label, lifecycle, error }: { label: string; lifecycle?: string; error?: string | null }) {
  const tone = error ? "bg-danger" : lifecycle === "Streaming" || lifecycle === "Processing" || lifecycle === "Recording" ? "bg-success" : lifecycle ? "bg-muted" : "bg-border";
  return <div className="flex items-center gap-2 text-xs"><span className={`size-2 rounded-full ${tone}`} /><span className="text-muted">{label}</span><span className="font-medium">{error ? "Error" : lifecycle ?? "Offline"}</span></div>;
}

function ToolbarDatum({ label, value }: { label: string; value: string }) { return <span className="min-w-0"><span className="text-muted">{label}</span><strong className="ml-1.5 max-w-48 truncate font-medium text-text">{value}</strong></span>; }
function InfoCard({ label, value }: { label: string; value: string }) { return <div className="rounded-md border border-border bg-surface-muted p-3"><p className="text-[11px] text-muted">{label}</p><strong className="mt-1 block font-mono text-sm">{value}</strong></div>; }
function pipelineLabel(camera?: CameraState, vision?: VisionState) { if (camera?.error || vision?.error) return "Error"; if (camera?.permission_status === "Denied" || camera?.permission_status === "Restricted") return "Permission required"; if (vision?.lifecycle === "WaitingForTemplate") return "Template required"; if (camera?.lifecycle === "Streaming" && vision?.lifecycle === "Processing") return "Running"; if (camera?.lifecycle === "Streaming") return "Camera live"; if (camera?.lifecycle === "Connecting") return "Connecting"; return "Stopped"; }
function pipelineTone(camera?: CameraState, vision?: VisionState): "good" | "warn" | "danger" | "neutral" { const label = pipelineLabel(camera, vision); if (label === "Running") return "good"; if (label === "Error" || label === "Permission required") return "danger"; if (label === "Template required" || label === "Camera live") return "warn"; return "neutral"; }
function useRecordingDuration(recording: boolean) { const [seconds, setSeconds] = useState(0); useEffect(() => { if (!recording) return; const started = Date.now(); const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000); return () => window.clearInterval(timer); }, [recording]); return recording ? seconds : 0; }
function formatDuration(seconds: number) { const minutes = Math.floor(seconds / 60); return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
function tabClass(active: boolean) { return `inline-flex min-h-14 items-center border-b-2 px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-focus ${active ? "border-accent text-text" : "border-transparent text-muted hover:bg-surface-strong hover:text-text"}`; }
function listClass(active: boolean) { return `w-full px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-focus ${active ? "bg-accent/10 shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:bg-surface-strong"}`; }

const workspaces: { id: Workspace; label: string }[] = [{ id: "live", label: "Live" }, { id: "replay", label: "Replay" }, { id: "diagnostics", label: "Diagnostics" }];
const overlayRows: { key: OverlayKey; label: string }[] = [{ key: "roi", label: "ROI" }, { key: "points", label: "Keypoints" }, { key: "bbox", label: "Bounding box" }, { key: "summary", label: "Detection summary" }];

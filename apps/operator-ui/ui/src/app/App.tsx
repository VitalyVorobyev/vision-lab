import { useCallback, useRef, useState } from "react";

import type { RectF32 } from "../domain/geometry";
import {
  defaultOverlayVisibility,
  type OverlayKey,
  type OverlayVisibility,
} from "../domain/overlays";
import type { AlgorithmId, RingGridTargetConfig } from "../domain/vision";
import { useCommandStatus } from "../hooks/useCommandStatus";
import { useFrameCanvas } from "../hooks/useFrameCanvas";
import { useLatestFrame } from "../hooks/useLatestFrame";
import { useRoiInteraction } from "../hooks/useRoiInteraction";
import { useReplay } from "../hooks/useReplay";
import { useSystemView } from "../hooks/useSystemView";
import {
  applyCameraConfig,
  captureTemplate,
  selectAlgorithm,
  setRingGridTargetConfig,
  setRoi,
  startLivePipeline,
  startProcessing,
  startRecording,
  stopLivePipeline,
  stopProcessing,
  stopRecording,
} from "../tauri/commands";
import { AppShell } from "./AppShell";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const replayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const system = useSystemView();
  const latestFrame = useLatestFrame();
  const commands = useCommandStatus();
  const vision = system.view?.vision.value;
  const replay = useReplay();
  const [overlays, setOverlays] = useState<OverlayVisibility>(defaultOverlayVisibility);

  const commitRoi = useCallback(
    (roi: RectF32) => {
      void commands.execute("set-roi", () => setRoi(roi));
    },
    [commands],
  );

  const roi = useRoiInteraction(latestFrame.frame, commitRoi);
  const activeRoi = roi.pendingRoi ?? vision?.roi ?? null;

  useFrameCanvas({
    canvasRef,
    detection: vision?.last_detection ?? null,
    frame: latestFrame.frame,
    overlays,
    roi: activeRoi,
  });
  useFrameCanvas({
    canvasRef: replayCanvasRef,
    detection: null,
    frame: replay.frame,
    overlays,
    roi: null,
  });

  const error = commands.error ?? system.error ?? latestFrame.error;
  const changeAlgorithm = useCallback(
    async (algorithm: AlgorithmId) => {
      const wasProcessing = vision?.lifecycle === "Processing";
      if (wasProcessing) await stopProcessing();
      await selectAlgorithm(algorithm);
      if (wasProcessing && algorithm !== "TemplateNcc") await startProcessing();
    },
    [vision?.lifecycle],
  );

  const applyRingGridConfig = useCallback(
    async (config: RingGridTargetConfig) => {
      const wasProcessing = vision?.lifecycle === "Processing";
      if (wasProcessing) await stopProcessing();
      await setRingGridTargetConfig(config);
      if (wasProcessing) await startProcessing();
    },
    [vision?.lifecycle],
  );

  const captureAndRunTemplate = useCallback(async () => {
    await captureTemplate();
    if (system.view?.camera.value.lifecycle === "Streaming") await startProcessing();
  }, [system.view?.camera.value.lifecycle]);

  return (
    <AppShell
      canvasHandlers={roi.canvasHandlers}
      canvasRef={canvasRef}
      error={error}
      frame={latestFrame.frame}
      onToggleOverlay={(key: OverlayKey) =>
        setOverlays((current) => ({ ...current, [key]: !current[key] }))
      }
      onCaptureTemplate={() => void commands.execute("capture-template", captureAndRunTemplate)}
      onClearRoi={() => void commands.execute("clear-roi", () => setRoi(null))}
      onDismissError={() => {
        commands.clearError();
        system.clearError();
        latestFrame.clearError();
      }}
      onSelectAlgorithm={(algorithm: AlgorithmId) =>
        void commands.execute("select-algorithm", () => changeAlgorithm(algorithm))
      }
      onSetRingGridTargetConfig={(config: RingGridTargetConfig) =>
        void commands.execute("set-ringgrid-target-config", () => applyRingGridConfig(config))
      }
      onApplyCameraConfig={(deviceId: string, formatId: string, fps: number) =>
        void commands.execute("apply-camera-config", () =>
          applyCameraConfig(deviceId, formatId, fps),
        )
      }
      onStartPipeline={() => void commands.execute("start-pipeline", startLivePipeline)}
      onStopPipeline={() => void commands.execute("stop-pipeline", stopLivePipeline)}
      onStartRecording={(maxFps: number) =>
        void commands.execute("start-recording", () => startRecording(maxFps))
      }
      onStopRecording={() => void commands.execute("stop-recording", stopRecording)}
      pending={commands.isPending}
      pendingRoi={roi.pendingRoi}
      replay={replay}
      replayCanvasRef={replayCanvasRef}
      overlays={overlays}
      view={system.view}
    />
  );
}

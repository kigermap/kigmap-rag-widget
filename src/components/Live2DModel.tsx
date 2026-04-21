import { useEffect, useRef, useCallback } from "react";

export type ModelEmotion = "idle" | "greeting" | "thinking" | "talking" | "done" | "error";

interface Props {
  emotion: ModelEmotion;
}

/**
 * Motion map for HK416-1-normal:
 *   idle[0]  = daiji_idle_01 (breathing)
 *   ""[0]    = login          → greeting
 *   ""[1]    = shake          → error / surprise
 *   ""[2]    = touch_1        → talking start
 *   ""[3]    = touch_2        → talking mid
 *   ""[4]    = touch_3        → done / happy
 *   ""[5]    = touch_4        → talking variant
 *   ""[6]    = touch_5        → talking variant
 *   ""[7]    = wait_1         → thinking
 *   ""[8]    = wait_2         → thinking variant
 *   ""[9]    = wedding        → special
 *   ""[10]   = wedding_touch  → special
 */

export function Live2DModel({ emotion }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const modelRef = useRef<any>(null);
  const emotionRef = useRef(emotion);
  const talkingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  emotionRef.current = emotion;

  const playMotion = useCallback((group: string, index: number) => {
    const m = modelRef.current;
    if (!m) return;
    try { m.motion(group, index); } catch {}
  }, []);

  const stopTalkingLoop = useCallback(() => {
    if (talkingIntervalRef.current) {
      clearInterval(talkingIntervalRef.current);
      talkingIntervalRef.current = null;
    }
  }, []);

  // Init PIXI + model
  useEffect(() => {
    if (initialized.current || !wrapperRef.current) return;
    initialized.current = true;
    const wrapper = wrapperRef.current;

    (async () => {
      const { Live2DModel: L2DModel } = await import("pixi-live2d-display/cubism2");
      const PIXI = await import("pixi.js");
      (L2DModel as any).registerTicker(PIXI.Ticker);

      const W = 420;
      const H = 900;
      const app = new PIXI.Application({ width: W, height: H, backgroundAlpha: 0 });
      const canvas = app.view as unknown as HTMLCanvasElement;
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.objectFit = "contain";
      wrapper.appendChild(canvas);

      try {
        const model = await L2DModel.from("/models/HK416-1-normal/model.json");
        modelRef.current = model;

        model.anchor.set(0.5, 0.5);
        const s = (H * 0.8) / model.height;
        model.scale.set(s);
        model.x = W / 2;
        model.y = H / 2 + 160;
        model.interactive = true;
        (model as any).autoInteract = true;

        app.stage.addChild(model);

        // Entrance animation
        model.motion("", 0); // login
      } catch (err) {
        console.error("Live2D model failed:", err);
      }
    })();

    return () => { stopTalkingLoop(); };
  }, [stopTalkingLoop]);

  // React to emotion changes
  useEffect(() => {
    const m = modelRef.current;
    if (!m) return;

    stopTalkingLoop();

    switch (emotion) {
      case "greeting":
        playMotion("", 0); // login
        break;

      case "thinking": {
        // Alternate between wait_1 and wait_2
        const waitMotions = [7, 8];
        let idx = 0;
        playMotion("", waitMotions[0]);
        talkingIntervalRef.current = setInterval(() => {
          if (emotionRef.current !== "thinking") return;
          idx = (idx + 1) % waitMotions.length;
          playMotion("", waitMotions[idx]);
        }, 4000);
        break;
      }

      case "talking": {
        // Cycle through touch motions to simulate animated talking
        const talkMotions = [2, 3, 5, 6];
        let idx = 0;
        playMotion("", talkMotions[0]);
        talkingIntervalRef.current = setInterval(() => {
          if (emotionRef.current !== "talking") return;
          idx = (idx + 1) % talkMotions.length;
          playMotion("", talkMotions[idx]);
        }, 3000);
        break;
      }

      case "done":
        playMotion("", 4); // touch_3 — happy/satisfied
        break;

      case "error":
        playMotion("", 1); // shake
        break;

      case "idle":
      default:
        playMotion("idle", 0);
        break;
    }

    return () => { stopTalkingLoop(); };
  }, [emotion, playMotion, stopTalkingLoop]);

  return <div ref={wrapperRef} className="w-full h-full flex items-center justify-center" />;
}

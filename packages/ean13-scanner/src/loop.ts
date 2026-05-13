export type TickFn = (now: number) => Promise<void> | void;

export type RafLoop = {
  start: () => void;
  stop: () => void;
  isRunning: () => boolean;
};

/**
 * Drive `tick` from `requestAnimationFrame`, gated so it runs at most once
 * per `intervalMs`. `tick` is awaited before scheduling the next frame, so
 * a slow tick simply lowers the effective frame rate without overlapping
 * with itself.
 */
export const createRafLoop = (intervalMs: number, tick: TickFn): RafLoop => {
  let raf = 0;
  let lastAt = 0;
  let running = false;

  const onFrame = async (now: number): Promise<void> => {
    if (!running) return;
    if (now - lastAt >= intervalMs) {
      lastAt = now;
      await tick(now);
    }
    if (running) raf = requestAnimationFrame((t) => void onFrame(t));
  };

  return {
    start() {
      if (running) return;
      running = true;
      lastAt = 0;
      raf = requestAnimationFrame((t) => void onFrame(t));
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    isRunning: () => running,
  };
};

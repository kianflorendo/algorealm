export type Easing = (progress: number) => number;

export const easeOutCubic: Easing = (progress) => 1 - (1 - progress) ** 3;

export const easeInOutCubic: Easing = (progress) =>
  progress < 0.5
    ? 4 * progress ** 3
    : 1 - ((-2 * progress + 2) ** 3) / 2;

type Motion = {
  startedAt: number | null;
  duration: number;
  easing: Easing;
  update: (progress: number) => void;
  complete?: () => void;
  cancelled: boolean;
};

/** Small RAF-driven tween collection for the demand-rendered Three.js scenes. */
export class MotionTimeline {
  private readonly motions = new Set<Motion>();

  constructor(private readonly reducedMotion: boolean) {}

  animate(
    duration: number,
    update: (progress: number) => void,
    complete?: () => void,
    easing: Easing = easeOutCubic,
  ): () => void {
    update(0);
    if (this.reducedMotion || duration <= 0) {
      update(1);
      complete?.();
      return () => {};
    }

    const motion: Motion = {
      startedAt: null,
      duration,
      easing,
      update,
      complete,
      cancelled: false,
    };
    this.motions.add(motion);
    return () => {
      motion.cancelled = true;
      this.motions.delete(motion);
    };
  }

  tick(timeMs: number): boolean {
    for (const motion of this.motions) {
      if (motion.cancelled) continue;
      motion.startedAt ??= timeMs;
      const progress = Math.min(1, Math.max(0, (timeMs - motion.startedAt) / motion.duration));
      motion.update(motion.easing(progress));
      if (progress >= 1) {
        this.motions.delete(motion);
        motion.complete?.();
      }
    }
    return this.motions.size > 0;
  }

  clear(): void {
    this.motions.clear();
  }
}

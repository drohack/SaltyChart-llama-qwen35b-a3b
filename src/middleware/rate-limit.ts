import { type Request, type Response, type NextFunction } from 'express';

interface RateLimiter {
  /** Returns true if the request should be rate-limited. */
  try: (req: Request) => boolean;
  /** Reset the counter (for testing or forced reset). */
  reset: () => void;
}

/** Per-IP sliding-window rate limiter. */
function createRateLimiter(maxRequests: number, windowMs: number): RateLimiter {
  // Map of IP -> array of timestamps
  const window = new Map<string, number[]>();
  let resetCounter = 0;

  return {
    try: (req: Request): boolean => {
      const ip = req.ip || req.socket?.address || 'unknown';
      const now = Date.now();
      const timestamps = window.get(ip) ?? [];

      // Trim entries outside the window
      const valid = timestamps.filter((t) => now - t < windowMs);

      if (valid.length >= maxRequests) {
        window.set(ip, valid);
        return true; // rate limited
      }

      valid.push(now);
      window.set(ip, valid);
      return false; // allowed
    },
    reset: () => {
      window.clear();
      resetCounter++;
    },
  };
}

export type { RateLimiter };
export { createRateLimiter };

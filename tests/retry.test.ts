import { describe, expect, it, vi } from "vitest";
import { retryWithBackoff } from "../src/core/retry.js";

describe("retryWithBackoff", () => {
  it("retries 429 failures with exponential delays and returns the successful value", async () => {
    const delays: number[] = [];
    let attempts = 0;

    const value = await retryWithBackoff(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          const error = new Error("rate limited") as Error & { status?: number };
          error.status = 429;
          throw error;
        }
        return "ok";
      },
      {
        maxRetries: 4,
        baseDelayMs: 100,
        maxDelayMs: 1_000,
        shouldRetry: (error) => error.status === 429,
        sleep: async (ms) => {
          delays.push(ms);
        },
        random: () => 0
      }
    );

    expect(value).toBe("ok");
    expect(attempts).toBe(3);
    expect(delays).toEqual([100, 200]);
  });

  it("calls onFailure and throws after retry attempts are exhausted", async () => {
    const onFailure = vi.fn();
    const error = new Error("still rate limited") as Error & { status?: number };
    error.status = 429;

    await expect(
      retryWithBackoff(
        async () => {
          throw error;
        },
        {
          maxRetries: 2,
          baseDelayMs: 50,
          maxDelayMs: 500,
          shouldRetry: (caught) => caught.status === 429,
          sleep: async () => undefined,
          onFailure
        }
      )
    ).rejects.toThrow("still rate limited");

    expect(onFailure).toHaveBeenCalledWith(error, 3);
  });
});

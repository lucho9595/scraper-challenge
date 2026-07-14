export type RetryOptions = {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  shouldRetry: (error: any) => boolean;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  onRetry?: (error: any, attempt: number, delayMs: number) => void;
  onFailure?: (error: any, attempts: number) => void;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;
  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      attempt += 1;
      const canRetry = attempt <= options.maxRetries && options.shouldRetry(error);

      if (!canRetry) {
        options.onFailure?.(error, attempt);
        throw error;
      }

      const exponentialDelay = Math.min(
        options.maxDelayMs,
        options.baseDelayMs * 2 ** (attempt - 1)
      );
      const jitter = Math.floor(exponentialDelay * 0.2 * random());
      const delayMs = exponentialDelay + jitter;

      options.onRetry?.(error, attempt, delayMs);
      await sleep(delayMs);
    }
  }
}

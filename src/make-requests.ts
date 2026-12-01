import makeRequest, { FetchResponse } from "./local-fetch";

const SECOND_IN_MILLISECONDS = 1000;

/**
 * Concurrent mode without `concurrency`: number of requests started at once
 * in one time window (a single burst).
 */
export const MAX_CONCURRENT_REQUESTS = 512;

export interface BenchmarkOptions {
    /**
     * Concurrent mode only: how many requests are kept in flight until the
     * time window closes. Default: one burst of `MAX_CONCURRENT_REQUESTS`
     * requests started at once.
     */
    concurrency?: number;
    /** Timeout of a single request in milliseconds (default 10000) */
    timeout?: number;
}

export interface BenchmarkResult {
    type: string;
    startTime: number;
    endTime: number;
    duration: number;
    times: number;
    /** Number of requests which failed without an HTTP response */
    errors: number;
    requests: FetchResponse[];
}

function status(i: number): void {
    process.stdout.write(`\rLoading: ${i} time(s)`);
}

function errorCode(err: unknown): string {
    if (err && typeof err === "object" && "code" in err && err.code) {
        return String(err.code);
    }
    return err instanceof Error ? err.message : String(err);
}

async function safeRequest(
    url: string,
    options: BenchmarkOptions
): Promise<FetchResponse> {
    try {
        return await makeRequest(url, {
            agent: false,
            timeout: options.timeout,
        });
    } catch (err) {
        return { status: 0, text: "", error: errorCode(err) };
    }
}

function assertDuration(durationInSeconds: number): void {
    if (isNaN(durationInSeconds)) {
        throw new TypeError("duration should be a number (ex. 1,3,5)");
    }
}

function assertConcurrency(concurrency: number | undefined): void {
    if (
        concurrency !== undefined &&
        (!Number.isInteger(concurrency) || concurrency < 1)
    ) {
        throw new TypeError("concurrency should be a positive integer");
    }
}

function buildResult(
    type: string,
    startTime: number,
    requests: FetchResponse[]
): BenchmarkResult {
    const endTime = Date.now();
    return {
        type,
        startTime,
        endTime,
        duration: endTime - startTime,
        times: requests.length,
        errors: requests.filter((r) => r.error !== undefined).length,
        requests,
    };
}

async function makeRequestsInConcurrentMode(
    url: string,
    durationInSeconds: number,
    options: BenchmarkOptions = {}
): Promise<BenchmarkResult> {
    assertDuration(durationInSeconds);
    assertConcurrency(options.concurrency);
    const isBurst = options.concurrency === undefined;
    const concurrency = options.concurrency ?? MAX_CONCURRENT_REQUESTS;

    const requests: FetchResponse[] = [];
    const startTime = Date.now();
    const deadline = startTime + durationInSeconds * SECOND_IN_MILLISECONDS;
    let started = 0;

    const canStartRequest = (): boolean =>
        (!isBurst || started < MAX_CONCURRENT_REQUESTS) &&
        Date.now() <= deadline;

    // Each worker keeps one request in flight until the window closes
    const worker = async (): Promise<void> => {
        while (canStartRequest()) {
            started++;
            status(started);
            requests.push(await safeRequest(url, options));
        }
    };

    await Promise.all(Array.from({ length: concurrency }, worker));

    return buildResult("Concurrent", startTime, requests);
}

async function makeRequestsInSequenceMode(
    url: string,
    durationInSeconds: number,
    options: BenchmarkOptions = {}
): Promise<BenchmarkResult> {
    assertDuration(durationInSeconds);

    const requests: FetchResponse[] = [];
    const startTime = Date.now();
    const deadline = startTime + durationInSeconds * SECOND_IN_MILLISECONDS;

    while (Date.now() <= deadline) {
        status(requests.length + 1);
        requests.push(await safeRequest(url, options));
    }

    return buildResult("Sequence", startTime, requests);
}

export { makeRequest, makeRequestsInSequenceMode, makeRequestsInConcurrentMode };

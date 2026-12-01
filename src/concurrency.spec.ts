import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as http from "http";

import { benchmark } from "./benchmark";
import { getPort } from "./test-helpers";
import {
    MAX_CONCURRENT_REQUESTS,
    makeRequestsInConcurrentMode,
} from "./make-requests";

const RESPONSE_DELAY_IN_MILLISECONDS = 100;

describe("concurrent mode (local server)", () => {
    let server: http.Server;
    let url: string;
    let active = 0;
    let maxActive = 0;

    beforeAll(async () => {
        server = http.createServer((_req, res) => {
            active++;
            maxActive = Math.max(maxActive, active);
            setTimeout(() => {
                active--;
                res.end("ok");
            }, RESPONSE_DELAY_IN_MILLISECONDS);
        });
        await new Promise<void>((resolve) =>
            server.listen(0, "127.0.0.1", resolve)
        );
        const port = getPort(server);
        url = `http://127.0.0.1:${port}/`;
    });

    afterAll(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    function resetCounters(): void {
        active = 0;
        maxActive = 0;
    }

    it("sends all requests at once by default", async () => {
        resetCounters();
        const result = await makeRequestsInConcurrentMode(url, 1);

        expect(maxActive).toBeGreaterThan(50);
        expect(result.requests.length).toBe(MAX_CONCURRENT_REQUESTS);
        expect(result.times).toBe(MAX_CONCURRENT_REQUESTS);
        expect(result.errors).toBe(0);
    });

    it("keeps at most `concurrency` requests in flight", async () => {
        resetCounters();
        const result = await makeRequestsInConcurrentMode(url, 1, {
            concurrency: 5,
        });

        expect(maxActive).toBe(5);
        // 5 parallel slots, 100 ms each, for 1 second: roughly 50 requests
        expect(result.requests.length).toBeGreaterThan(25);
        expect(result.requests.every((r) => r.status === 200)).toBe(true);
    });

    it("keeps sending requests for the whole window with `concurrency`", async () => {
        const start = Date.now();
        const result = await makeRequestsInConcurrentMode(url, 0.5, {
            concurrency: 600,
        });

        expect(result.requests.length).toBeGreaterThan(600);
        expect(Date.now() - start).toBeGreaterThanOrEqual(500);
    });

    it("does not wait an extra time window after the requests", async () => {
        resetCounters();
        const start = Date.now();
        await makeRequestsInConcurrentMode(url, 1, { concurrency: 5 });

        expect(Date.now() - start).toBeLessThan(1500);
    });

    it("passes the concurrency option through benchmark()", async () => {
        resetCounters();
        await benchmark(url, [1], "concurrent", { concurrency: 3 });

        expect(maxActive).toBe(3);
    });

    it("rejects an invalid concurrency value", async () => {
        await expect(
            makeRequestsInConcurrentMode(url, 1, { concurrency: 0 })
        ).rejects.toThrow(TypeError);
    });
});

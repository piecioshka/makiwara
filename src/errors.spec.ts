import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as http from "http";
import * as path from "path";
import { spawnSync } from "child_process";

import { benchmark } from "./benchmark";
import { getPort } from "./test-helpers";
import { makeRequest } from "./local-fetch";

const UNREACHABLE_URL = "http://127.0.0.1:1/";

describe("network errors", () => {
    let hangingServer: http.Server;
    let hangingUrl: string;

    beforeAll(async () => {
        // Accepts connections but never answers
        hangingServer = http.createServer(() => undefined);
        await new Promise<void>((resolve) =>
            hangingServer.listen(0, "127.0.0.1", resolve)
        );
        const port = getPort(hangingServer);
        hangingUrl = `http://127.0.0.1:${port}/`;
    });

    afterAll(async () => {
        hangingServer.closeAllConnections();
        await new Promise((resolve) => hangingServer.close(resolve));
    });

    it("makeRequest rejects when the connection is refused", async () => {
        await expect(makeRequest(UNREACHABLE_URL)).rejects.toMatchObject({
            code: "ECONNREFUSED",
        });
    });

    it("makeRequest rejects after the timeout", async () => {
        await expect(
            makeRequest(hangingUrl, { timeout: 100 })
        ).rejects.toMatchObject({ code: "ETIMEDOUT" });
    });

    it.each(["sequence", "concurrent"])(
        "benchmark counts errors in %s mode instead of throwing",
        async (strategy) => {
            const [result] = await benchmark(UNREACHABLE_URL, [0.2], strategy, {
                concurrency: 2,
            });

            expect(result.errors).toBeGreaterThan(0);
            expect(result.errors).toBe(result.requests.length);
            expect(result.requests[0]).toMatchObject({
                status: 0,
                error: "ECONNREFUSED",
            });
        }
    );

    it("CLI prints a readable message for an unreachable URL", () => {
        const cli = path.join(__dirname, "..", "bin", "cli.js");
        const run = spawnSync(
            process.execPath,
            [cli, "-u", UNREACHABLE_URL, "-t", "1", "-s", "sequence"],
            { encoding: "utf8", timeout: 10000 }
        );
        const output = run.stdout + run.stderr;

        expect(output).toContain("ECONNREFUSED");
        expect(output).toContain(UNREACHABLE_URL);
        expect(output).not.toMatch(/^\s+at /m);
        expect(run.status).toBe(1);
    });
});

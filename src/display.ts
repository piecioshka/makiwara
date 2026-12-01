import { table, TableUserConfig } from "table";
import * as HTTPStatusCodes from "http-status-codes";
import bold from "ansi-bold";

import * as logger from "./color-logs";
import { BenchmarkResult } from "./make-requests";
import { FetchResponse } from "./local-fetch";

const SECOND_IN_MILLISECONDS = 1000;

const tableOptions: TableUserConfig = {
    columns: {
        0: { width: 22 },
        1: { width: 30 },
    },
};

function describeRequest(request: FetchResponse): string {
    if (request.error !== undefined) {
        return `Error ${request.error}`;
    }
    const code = request.status;
    return `${code} ${HTTPStatusCodes.getReasonPhrase(code)}`;
}

function displayRequestsSummary(results: BenchmarkResult): void {
    const statuses = results.requests.reduce<Record<string, number>>(
        (acc, item) => {
            const label = describeRequest(item);
            acc[label] = (acc[label] ?? 0) + 1;
            return acc;
        },
        {}
    );

    if (Object.keys(statuses).length === 0) {
        logger.error("No requests were made");
        return;
    }

    const data: (string | number)[][] = [
        ["HTTP Status Code", "Requests quantity"].map(bold),
        ...Object.entries(statuses),
    ];

    console.log(table(data, tableOptions));
}

function displayBenchmarkSummary(results: BenchmarkResult): void {
    const meta: (string | number)[][] = [];
    meta.push([bold("Type"), results.type]);
    const durationInSeconds = results.duration / SECOND_IN_MILLISECONDS;
    meta.push([
        bold("Effective Duration"),
        `${durationInSeconds.toLocaleString()} seconds`,
    ]);
    meta.push([bold("Times"), results.times]);
    meta.push([bold("Errors"), results.errors]);
    console.log(table(meta, tableOptions));
}

function displaySummary(results: BenchmarkResult): void {
    displayRequestsSummary(results);
    displayBenchmarkSummary(results);
}

export { displaySummary };

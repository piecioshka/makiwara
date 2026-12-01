import * as http from "http";
import * as https from "https";

export interface FetchResponse {
    /** HTTP status code, `0` when the request failed before a response */
    status: number;
    text: string;
    /** Error code (ex. `ECONNREFUSED`, `ETIMEDOUT`) when the request failed */
    error?: string;
}

export const DEFAULT_TIMEOUT_IN_MILLISECONDS = 10000;

const IS_HTTPS = /^https/;

class TimeoutError extends Error {
    code = "ETIMEDOUT";

    constructor(url: string, timeout: number) {
        super(`Request to ${url} timed out after ${timeout} ms`);
        this.name = "TimeoutError";
    }
}

function makeRequest(
    url: string,
    options: http.RequestOptions = {}
): Promise<FetchResponse> {
    const response: FetchResponse = {
        status: 0,
        text: "",
    };
    const timeout = options.timeout ?? DEFAULT_TIMEOUT_IN_MILLISECONDS;

    return new Promise((resolve, reject) => {
        const onResponse = (res: http.IncomingMessage): void => {
            res.addListener("data", (buffer: Buffer) => {
                response.text += buffer.toString();
            });
            res.addListener("error", (err: Error) => {
                reject(err);
            });
            res.addListener("end", () => {
                response.status = Number(res.statusCode);
                resolve(response);
            });
        };

        const client = IS_HTTPS.test(url) ? https : http;
        const req = client.get(url, { ...options, timeout }, onResponse);

        req.on("error", reject);
        req.on("timeout", () => {
            req.destroy(new TimeoutError(url, timeout));
        });
    });
}

export default makeRequest;
export { makeRequest };

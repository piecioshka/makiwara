# makiwara

[![built with TypeScript](https://img.shields.io/badge/built%20with-TypeScript-3178c6.svg)](https://www.typescriptlang.org/)
[![cli-available](https://badgen.net/static/cli/available/?icon=terminal)](#cli)
[![node version](https://img.shields.io/node/v/makiwara.svg)](https://www.npmjs.com/package/makiwara)
[![npm version](https://badge.fury.io/js/makiwara.svg)](https://badge.fury.io/js/makiwara)
[![downloads count](https://img.shields.io/npm/dt/makiwara.svg)](https://www.npmjs.com/package/makiwara)
[![size](https://packagephobia.com/badge?p=makiwara)](https://packagephobia.com/result?p=makiwara)
[![license](https://img.shields.io/npm/l/makiwara.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/makiwara/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/makiwara/actions/workflows/ci.yml)

🔨 CLI to benchmark URL to gain HTTP requests limits

![](demo/makiwara.gif)

## Usage

Installation:

```bash
npm install makiwara
```

```javascript
const { benchmark } = require('makiwara');

benchmark('https://example.org', [1, 5, 10], 'concurrent', { concurrency: 10 })
    .then((results) => {
        console.log(results);
    })
    .catch((err) => {
        console.log(err);
    });
```

`benchmark(url, timeLimits, strategy, options?)`:

- `url` - address to benchmark,
- `timeLimits` - list of time windows in seconds (all windows run at the same time),
- `strategy` - `'sequence'` (one request after another) or `'concurrent'`,
- `options.concurrency` - `concurrent` mode only: how many requests are kept in flight until the time window closes. Without it, `concurrent` mode sends one burst of 512 requests all at once and waits for them,
- `options.timeout` - timeout of a single request in milliseconds (default `10000`).

It resolves with one `BenchmarkResult` per time window:

```typescript
interface BenchmarkResult {
    type: string; // "Sequence" or "Concurrent"
    startTime: number; // timestamp (ms)
    endTime: number; // timestamp (ms)
    duration: number; // endTime - startTime (ms)
    times: number; // number of requests sent
    errors: number; // requests which failed without an HTTP response
    requests: Array<{
        status: number; // HTTP status code, 0 for a failed request
        text: string; // response body
        error?: string; // error code, ex. "ECONNREFUSED", "ETIMEDOUT"
    }>;
}
```

Network errors (refused connection, timeout, reset) do not stop the benchmark: they are counted in `errors` and shown as a separate `Error <code>` row in the CLI summary.

## CLI

Installation:

```bash
npm install -g makiwara
```

```bash
makiwara --help
```

```text
Usage: makiwara [options]

Options:
  -u, --url <url>              Define URL to benchmark. Ex. https://example.org/
  -t, --timelimit [numbers]    Define list of time thresholds (in seconds). Ex. 10,100,1000
  -s, --strategy <concurrent|sequence>  Define strategy for making requests
  -c, --concurrency <number>   Max requests in flight in concurrent mode
                               (default: 512 requests sent all at once)
  -v, --version                Show version number
  -h, --help                   Show help

Example:
  makiwara -u https://localhost:3000 -t 10 -s sequence
```

Default values: `--timelimit 1,3,5`, `--strategy concurrent`. In `concurrent` mode without `--concurrency` every request of the time window starts at once (one burst of 512 requests). With `--concurrency <n>` makiwara keeps `n` requests in flight until the time window closes.

If the URL cannot be reached at all, the CLI prints the reason (ex. `Cannot reach http://127.0.0.1:1/ (connect ECONNREFUSED 127.0.0.1:1)`) and exits with code 1.

## Example

```bash
makiwara -u https://example.org -t 1,5 -s sequence
```

Result:

```text

╔════════════════════════╤════════════════════════════════╗
║ HTTP Status Code       │ Requests quantity              ║
╟────────────────────────┼────────────────────────────────╢
║ 200 OK                 │ 3                              ║
╚════════════════════════╧════════════════════════════════╝

╔════════════════════════╤════════════════════════════════╗
║ Type                   │ Sequence                       ║
╟────────────────────────┼────────────────────────────────╢
║ Effective Duration     │ 1.456 seconds                  ║
╟────────────────────────┼────────────────────────────────╢
║ Times                  │ 3                              ║
╟────────────────────────┼────────────────────────────────╢
║ Errors                 │ 0                              ║
╚════════════════════════╧════════════════════════════════╝

----------------------------------------------------

╔════════════════════════╤════════════════════════════════╗
║ HTTP Status Code       │ Requests quantity              ║
╟────────────────────────┼────────────────────────────────╢
║ 200 OK                 │ 10                             ║
╚════════════════════════╧════════════════════════════════╝

╔════════════════════════╤════════════════════════════════╗
║ Type                   │ Sequence                       ║
╟────────────────────────┼────────────────────────────────╢
║ Effective Duration     │ 5.399 seconds                  ║
╟────────────────────────┼────────────────────────────────╢
║ Times                  │ 10                             ║
╟────────────────────────┼────────────────────────────────╢
║ Errors                 │ 0                              ║
╚════════════════════════╧════════════════════════════════╝
```

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026

import * as http from "http";

export function getPort(server: http.Server): number {
    const address = server.address();
    if (!address || typeof address === "string") {
        throw new Error("Server is not listening on a TCP port");
    }
    return address.port;
}

import { type IncomingMessage, type ServerResponse, STATUS_CODES } from "node:http";

export async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

/** For the console: what went over the network, word for word. Only the headers are left out. */
export const requestText = ({ method, httpVersion }: IncomingMessage, path: string, body: string) => `${method} ${path} HTTP/${httpVersion}\n\n${body}`.trimEnd();
export const responseText = (status: number, body = "") => `HTTP/1.1 ${status} ${STATUS_CODES[status]}\n\n${body}`.trimEnd();
/** The only words that did not go over the network. Without them, a break would not be seen. */
export const closedText = ({ method }: IncomingMessage, path: string) => `connection closed: ${method} ${path}`;

/** Calls back with everything that is written to the response. */
export function watchResponse(res: ServerResponse, onText: (text: string) => void) {
  const { write, end } = res;
  let isEmpty = true;
  const show = (piece: unknown) => {
    if (!res.destroyed) onText(responseText(res.statusCode, piece ? Buffer.from(piece as Uint8Array | string).toString() : ""));
    isEmpty = false;
  };
  res.write = ((...args: Parameters<typeof write>) => {
    show(args[0]);
    return write.apply(res, args);
  }) as typeof write;
  res.end = ((...args: Parameters<typeof end>) => {
    if (isEmpty) show(args[0]);
    return end.apply(res, args);
  }) as typeof end;
}

export function sendJson(res: ServerResponse, value: unknown) {
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(value));
}

export function startEvents(res: ServerResponse) {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  return (value: unknown) => res.write(`data: ${JSON.stringify(value)}\n\n`);
}

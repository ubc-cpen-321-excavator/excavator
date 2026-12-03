import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import CommentFeedService from "../services/commentFeedService";
import FeedService, { FEED_RADIUS_DEFAULT_M, FEED_RADIUS_MAX_M, type AreaFeed, type FeedClient } from "../services/feedService";
import { toIntInRange, toLatLng } from "../utils/geo";
import { logError } from "../utils/log";

/** WebSocket path of the live feed of Gems: `ws://<server>/feed`. */
export const FEED_PATH = '/feed';

/** WebSocket path of the live feed of comments on nearby Gems: `ws://<server>/feed/comments`. */
export const COMMENT_FEED_PATH = '/feed/comments';

/** Largest message a client may send, in bytes; a subscribe message is well under 200. */
const MAX_MESSAGE_BYTES = 1024;

/** Shortest time between two subscribe messages from one client, in ms. */
export const MIN_SUBSCRIBE_INTERVAL_MS = 1_000;

/** How often clients are pinged; a client that hasn't answered the previous ping is dropped. */
export const HEARTBEAT_INTERVAL_MS = 30_000;

/** The app's live feed of Gems, shared with the Gem and rating routes that publish to it. */
export const feedService = new FeedService();

/** The app's live feed of comments, shared with the comment routes that publish to it. */
export const commentFeedService = new CommentFeedService();

/**
 * Pushes something to the live feeds without letting a failure fail the request: what is pushed (a new Gem,
 * rating or comment) is already stored, and clients get it anyway the next time they load. The failure is logged.
 *
 * @param publish pushes it, e.g. `() => feedService.publishGemAdded(gem)`.
 */
export function publishSafely(publish: () => void): void {
  try {
    publish();
  } catch (err) {
    logError('Live feed publish failed', err);
  }
}

/** What a client may send. */
interface SubscribeMessage {
  type: 'subscribe';
  latitude: unknown;
  longitude: unknown;
  radius?: unknown;
}

/** A connected client as the message handler sees it. */
export interface FeedConnection extends FeedClient {
  /** When the client last subscribed, in ms since epoch; 0 if never. */
  lastSubscribe: number;
  /** @param message sent as `{ type: 'error', message }`. */
  sendError(message: string): void;
}

/** One connected client, wrapping its socket. */
class SocketClient implements FeedConnection {
  /** Set by each pong; cleared before each ping. */
  alive = true;
  /** When the client last subscribed, in ms since epoch; 0 if never. */
  lastSubscribe = 0;

  constructor(private readonly socket: WebSocket) {}

  /** @param data a JSON message. Dropped if the socket is no longer open. */
  send(data: string): void {
    if (this.socket.readyState === this.socket.OPEN) {
      this.socket.send(data);
    }
  }

  /** @param message sent as `{ type: 'error', message }`; the connection stays open. */
  sendError(message: string): void {
    this.send(JSON.stringify({ type: 'error', message }));
  }
}

/**
 * Decodes a WebSocket message as UTF-8 text. `ws` hands messages over as a Buffer, an ArrayBuffer,
 * or an array of Buffers (a fragmented message), depending on its `binaryType` setting.
 *
 * @param raw the message as received.
 * @returns the message text.
 */
export function rawDataToText(raw: RawData): string {
  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString('utf8');
  }
  if (raw instanceof ArrayBuffer) {
    return Buffer.from(raw).toString('utf8');
  }
  return raw.toString('utf8');
}

/**
 * Parses a raw WebSocket message.
 *
 * @param raw the message as received.
 * @param isBinary whether it was sent as binary; only text messages are accepted.
 * @returns the JSON value, or `undefined` if it is binary or not valid JSON.
 */
export function parseMessage(raw: RawData, isBinary: boolean): unknown {
  if (isBinary) {
    return undefined;
  }

  try {
    return JSON.parse(rawDataToText(raw)) as unknown;
  } catch (err) {
    // Only malformed JSON is the client's fault; anything else is a bug and must surface.
    if (err instanceof SyntaxError) return undefined;
    throw err;
  }
}

/**
 * @param value a parsed message.
 * @returns `true` if it is an object with `type: 'subscribe'`.
 */
function isSubscribeMessage(value: unknown): value is SubscribeMessage {
  return typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'subscribe';
}

/**
 * Handles one message from a client.
 *
 * Accepts `{ type: 'subscribe', latitude, longitude, radius? }` and answers
 * `{ type: 'subscribed', latitude, longitude, radius }`; anything else gets
 * `{ type: 'error', message }` and the connection stays open.
 *
 * @param service the feed to subscribe the client to.
 * @param client the client that sent the message.
 * @param message the parsed message, or `undefined` if it wasn't JSON.
 * @param now the current time, in ms since epoch.
 */
export function handleFeedMessage(service: AreaFeed, client: FeedConnection, message: unknown, now: number): void {
  if (message === undefined) {
    client.sendError('Invalid JSON.');
    return;
  }
  if (!isSubscribeMessage(message)) {
    client.sendError('Unknown message type.');
    return;
  }

  const center = toLatLng(message.latitude, message.longitude);
  if (!center) {
    client.sendError('Invalid location.');
    return;
  }

  const radius = toIntInRange(message.radius, FEED_RADIUS_DEFAULT_M, 1, FEED_RADIUS_MAX_M);
  if (radius === undefined) {
    client.sendError('Invalid radius.');
    return;
  }

  if (now - client.lastSubscribe < MIN_SUBSCRIBE_INTERVAL_MS) {
    client.sendError('Too many subscriptions.');
    return;
  }

  client.lastSubscribe = now;
  service.subscribe(client, { center, radius });
  client.send(JSON.stringify({ type: 'subscribed', ...center, radius }));
}

/** The feeds attached to each HTTP server, by path. */
const feedsByServer = new WeakMap<Server, Map<string, WebSocketServer>>();

/**
 * @param url a request URL, e.g. `/feed?x=1`.
 * @returns its path without the query string, e.g. `/feed`; compared exactly, as `ws` itself does.
 */
function pathOf(url: string | undefined): string {
  const path = url ?? '/';
  const query = path.indexOf('?');
  return query === -1 ? path : path.slice(0, query);
}

/**
 * Refuses a WebSocket handshake with an HTTP error and closes the connection.
 *
 * @param socket the connection asking to upgrade.
 * @param status e.g. 400.
 */
function refuseUpgrade(socket: Duplex, status: number): void {
  socket.end(`HTTP/1.1 ${status} Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

/**
 * Routes the HTTP server's WebSocket upgrades to the feed registered at the request's path.
 * `ws` can't do this itself: two `WebSocketServer`s attached with `{ server, path }` each answer
 * 400 to the other's path. Upgrades to a path with no feed are refused with 400.
 *
 * @param server the HTTP server.
 * @param path the feed's path.
 * @param wss the feed's WebSocket server, created with `noServer`.
 * @throws if a feed is already attached at that path.
 */
function registerFeed(server: Server, path: string, wss: WebSocketServer): void {
  let feeds = feedsByServer.get(server);
  if (!feeds) {
    const byPath = new Map<string, WebSocketServer>();
    feeds = byPath;
    feedsByServer.set(server, byPath);
    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const target = byPath.get(pathOf(req.url));
      if (!target) {
        refuseUpgrade(socket, 400);
        return;
      }
      target.handleUpgrade(req, socket, head, (ws) => {
        target.emit('connection', ws, req);
      });
    });
  }

  if (feeds.has(path)) {
    throw new Error(`A feed is already attached at ${path}.`);
  }
  feeds.set(path, wss);
  const registered = feeds;
  wss.on('close', () => {
    registered.delete(path);
  });
}

/**
 * Serves a live feed as a WebSocket on the app's HTTP server, at `/feed` by default.
 *
 * A client connects, sends `{ type: 'subscribe', latitude, longitude, radius? }` (its location;
 * radius in metres, default 5000, max 50000), and from then on gets whatever the feed publishes
 * within that radius: `{ type: 'gem.added' | 'gem.updated', gem }` on `/feed`, or
 * `{ type: 'comment.added', gem, comment }` on `/feed/comments`. Subscribing again moves the subscription.
 * Clients are pinged every 30 s; one that misses a ping is dropped at the next one, so a dead
 * client is gone 30–60 s after it stops answering.
 *
 * TODO Require a session (like the REST routes, once `reqSession` is merged): anyone can subscribe for now.
 *
 * @param server the HTTP server the Express app listens on.
 * @param service the feed to serve; defaults to the app's feed of Gems.
 * @param heartbeatIntervalMs how often to ping clients; only tests change it.
 * @param path where to serve it; defaults to `/feed`.
 * @returns the WebSocket server, so it can be closed on shutdown.
 * @throws if a feed is already attached at that path on this server.
 */
export function attachFeed(
  server: Server,
  service: AreaFeed = feedService,
  heartbeatIntervalMs: number = HEARTBEAT_INTERVAL_MS,
  path: string = FEED_PATH,
): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  registerFeed(server, path, wss);
  const clients = new Map<WebSocket, SocketClient>();

  wss.on('connection', (socket) => {
    const client = new SocketClient(socket);
    clients.set(socket, client);

    socket.on('pong', () => { client.alive = true; });
    socket.on('message', (raw, isBinary) => {
      handleFeedMessage(service, client, parseMessage(raw, isBinary), Date.now());
    });
    socket.on('close', () => {
      clients.delete(socket);
      service.unsubscribe(client);
    });
    // Errors (e.g. a message over maxPayload) close the socket; 'close' then cleans up.
    socket.on('error', () => undefined);
  });

  const heartbeat = setInterval(() => {
    for (const [socket, client] of clients) {
      if (!client.alive) {
        socket.terminate();
        continue;
      }
      client.alive = false;
      socket.ping();
    }
  }, heartbeatIntervalMs);
  // Don't keep the process (or a test run) alive just for the heartbeat.
  heartbeat.unref();

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  return wss;
}

/**
 * Serves the live feed of comments at `/feed/comments`: every comment posted on a Gem within the
 * client's radius, as `{ type: 'comment.added', gem, comment }`. Otherwise works like `/feed`.
 *
 * @param server the HTTP server the Express app listens on.
 * @param service the feed to serve; defaults to the app's feed of comments.
 * @param heartbeatIntervalMs how often to ping clients; only tests change it.
 * @returns the WebSocket server, so it can be closed on shutdown.
 */
export function attachCommentFeed(
  server: Server,
  service: CommentFeedService = commentFeedService,
  heartbeatIntervalMs: number = HEARTBEAT_INTERVAL_MS,
): WebSocketServer {
  return attachFeed(server, service, heartbeatIntervalMs, COMMENT_FEED_PATH);
}

/**
 * Shuts the feed down: disconnects every client, then stops accepting new ones.
 * `wss.close()` alone leaves open connections running, and the HTTP server's `close()` would then
 * wait on them forever, so call this before closing the HTTP server.
 *
 * @param wss the feed's WebSocket server, from `attachFeed`.
 * @returns resolves once the WebSocket server is closed.
 */
export function closeFeed(wss: WebSocketServer): Promise<void> {
  for (const client of wss.clients) {
    client.terminate();
  }

  return new Promise(resolve => {
    wss.close(() => {
      resolve();
    });
  });
}


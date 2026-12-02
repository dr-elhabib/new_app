import express, { type RequestHandler } from 'express';

/**
 * The routes that post a whole document to render: the studio (`/api/typst/*`) and the
 * official report's render and pdf routes. Every other route keeps Express's 100 KiB default.
 */
export const RENDER_ROUTES: Array<string | RegExp> = [
  '/api/typst',
  /^\/api\/journal\/official-reports\/[^/]+\/(?:render|pdf)\/?$/,
];

/** JSON body limit of {@link RENDER_ROUTES}, just above the studio's 2 MB data cap. */
export const RENDER_JSON_LIMIT_BYTES = 2 * 1024 * 1024;

/**
 * Parses the JSON body of a render route with the larger limit. It must be registered before
 * Nest's own body parser, which then sees the body already parsed and skips it. The wrapper is
 * named so that Nest does not mistake it for its global `jsonParser` and skip registering that.
 */
export function renderJsonBody(): RequestHandler {
  const parse = express.json({ limit: RENDER_JSON_LIMIT_BYTES });
  return function renderJsonBodyParser(req, res, next) {
    parse(req, res, next);
  };
}

/** body-parser's error for a body over its limit (an `http-errors` 413). */
export interface BodyTooLargeError extends Error {
  type: 'entity.too.large';
  limit: number;
}

export function isBodyTooLarge(error: unknown): error is BodyTooLargeError {
  return (
    error instanceof Error &&
    'type' in error &&
    error.type === 'entity.too.large' &&
    'limit' in error &&
    typeof error.limit === 'number'
  );
}

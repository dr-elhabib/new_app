import { existsSync } from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { NodeCompiler } from '@myriaddreamin/typst-ts-node-compiler';
import { z } from 'zod';

/**
 * Worker thread that owns the Typst compiler. `compile` is a synchronous native call, so it
 * runs here and never blocks the API's event loop. Protocol (one job at a time):
 *   parent → worker  { type: 'compile', id, template, data, pdf }
 *   worker → parent  { type: 'started', id }, then { type: 'done', id, svg, fields, pdf? }
 *                    or { type: 'failed', id }
 * `started` is sent once the compiler exists, so the parent's timeout covers the compile only.
 * Nothing here logs: the parent logs ids, never report text.
 */

const TEMPLATE_NAME = /^[a-z0-9-]+\.typ$/;
/** Memoized results unused for this many compiles are evicted (typst.ts' watch-tool value). */
const CACHE_MAX_AGE = 30;

const workerDataSchema = z.object({ templatesDir: z.string(), fontsDir: z.string() });
const compileRequestSchema = z.object({
  type: z.literal('compile'),
  id: z.number(),
  template: z.string(),
  data: z.string(),
  pdf: z.boolean(),
});
type CompileRequest = z.infer<typeof compileRequestSchema>;

type CompileReply =
  | {
      type: 'done';
      id: number;
      svg: string;
      fields: unknown;
      defaults?: unknown;
      sections?: unknown;
      tables?: unknown;
      pdf?: Buffer;
    }
  | { type: 'failed'; id: number };

const { templatesDir, fontsDir } = workerDataSchema.parse(workerData);
const compiler = NodeCompiler.create({ workspace: templatesDir, fontArgs: [{ fontPaths: [fontsDir] }] });

/** Absolute path of a template file name, or null when the name is not one of ours. */
function templatePath(name: string): string | null {
  if (!TEMPLATE_NAME.test(name)) return null;
  // `mainFilePath` resolves against the process cwd, not the workspace: pass it absolute.
  const file = path.join(templatesDir, name);
  return existsSync(file) ? file : null;
}

function compile(request: CompileRequest): CompileReply {
  const failed: CompileReply = { type: 'failed', id: request.id };
  const mainFilePath = templatePath(request.template);
  if (!mainFilePath) return failed;

  const result = compiler.compile({ mainFilePath, inputs: { data: request.data } });
  const error = result.takeError();
  const doc = result.result;
  if (error || !doc) return failed;

  const svg = compiler.svg(doc);
  const fields: unknown = compiler.query(doc, { selector: '<oria-field>', field: 'value' });
  const defaults: unknown = compiler.query(doc, { selector: '<oria-default>', field: 'value' });
  const sections: unknown = compiler.query(doc, { selector: '<oria-section>', field: 'value' });
  const tables: unknown = compiler.query(doc, { selector: '<oria-table>', field: 'value' });
  const pdf = request.pdf ? compiler.pdf(doc) : undefined;
  return { type: 'done', id: request.id, svg, fields, defaults, sections, tables, pdf };
}

const port = parentPort;
if (port) {
  port.on('message', (message: unknown) => {
    const request = compileRequestSchema.parse(message);
    port.postMessage({ type: 'started', id: request.id });
    let reply: CompileReply;
    try {
      reply = compile(request);
    } catch {
      reply = { type: 'failed', id: request.id };
    }
    port.postMessage(reply);
    compiler.evictCache(CACHE_MAX_AGE);
  });
}

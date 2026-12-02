import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { NodeCompiler, type NodeTypstDocument } from '@myriaddreamin/typst-ts-node-compiler';
import { z } from 'zod';

/**
 * Worker thread that owns the Typst compiler. `compile` is a synchronous native call, so it
 * runs here and never blocks the API's event loop. Protocol (one job at a time):
 *   parent → worker  { type: 'compile', id, template, data, pdf, logo? }
 *   worker → parent  { type: 'started', id }, then { type: 'done', id, svg, fields, pdf? }
 *                    or { type: 'failed', id }
 * `started` is sent once the compiler exists, so the parent's timeout covers the compile only.
 * A logo is mapped as a virtual (shadow) file for that compile only, named by its content hash
 * so the compiler's file cache can never serve one adviser's logo to another, and its path is
 * passed as `sys.inputs.logo`. If the compile fails with the logo, it is retried without it.
 * Nothing here logs: the parent logs ids, never report text.
 */

const TEMPLATE_NAME = /^[a-z0-9-]+\.typ$/;
/** Workspace directory of the virtual image files; nothing exists there on disk. */
const SHADOW_DIR = '__oria-assets';
/** Memoized results unused for this many compiles are evicted (typst.ts' watch-tool value). */
const CACHE_MAX_AGE = 30;

const workerDataSchema = z.object({ templatesDir: z.string(), fontsDir: z.string() });
const compileRequestSchema = z.object({
  type: z.literal('compile'),
  id: z.number(),
  template: z.string(),
  data: z.string(),
  pdf: z.boolean(),
  logo: z.object({ bytes: z.instanceof(Uint8Array), format: z.enum(['png', 'jpg']) }).optional(),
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

/** Maps the logo as a virtual file named by its content hash; returns its paths. */
function mapLogo(logo: NonNullable<CompileRequest['logo']>): { shadowPath: string; typstPath: string } {
  const name = `logo-${createHash('sha256').update(logo.bytes).digest('hex').slice(0, 32)}.${logo.format}`;
  const shadowPath = path.join(templatesDir, SHADOW_DIR, name);
  compiler.mapShadow(shadowPath, Buffer.from(logo.bytes));
  return { shadowPath, typstPath: `/${SHADOW_DIR}/${name}` };
}

function compileWith(mainFilePath: string, inputs: Record<string, string>): NodeTypstDocument | null {
  const result = compiler.compile({ mainFilePath, inputs });
  const error = result.takeError();
  return error ? null : (result.result ?? null);
}

function compile(request: CompileRequest): CompileReply {
  const failed: CompileReply = { type: 'failed', id: request.id };
  const mainFilePath = templatePath(request.template);
  if (!mainFilePath) return failed;

  const logo = request.logo ? mapLogo(request.logo) : null;
  try {
    // A logo that fails to decode must not cost the document: retry without it.
    const doc =
      (logo ? compileWith(mainFilePath, { data: request.data, logo: logo.typstPath }) : null) ??
      compileWith(mainFilePath, { data: request.data });
    if (!doc) return failed;

    const svg = compiler.svg(doc);
    const fields: unknown = compiler.query(doc, { selector: '<oria-field>', field: 'value' });
    const defaults: unknown = compiler.query(doc, { selector: '<oria-default>', field: 'value' });
    const sections: unknown = compiler.query(doc, { selector: '<oria-section>', field: 'value' });
    const tables: unknown = compiler.query(doc, { selector: '<oria-table>', field: 'value' });
    const pdf = request.pdf ? compiler.pdf(doc) : undefined;
    return { type: 'done', id: request.id, svg, fields, defaults, sections, tables, pdf };
  } finally {
    if (logo) compiler.unmapShadow(logo.shadowPath);
  }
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

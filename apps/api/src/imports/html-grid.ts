function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .trim();
}

/**
 * Parse an HTML-table buffer (Ministry .xls files are HTML, not real Excel)
 * into the same string[][] grid that readGrid() produces from XLSX.
 * Handles unclosed <tr> tags (common in Ministry exports).
 */
export function readHtmlGrid(buffer: Buffer): string[][] {
  const html = buffer.toString('utf-8');
  const grid: string[][] = [];

  const tableMatch = html.match(/<table[\s>]/i);
  if (!tableMatch) return grid;

  const tableStart = tableMatch.index!;

  // Capture any title / banner lines before <table> as banner rows
  const preTable = html.slice(0, tableStart);
  const preLines = preTable
    .split(/<br\s*\/?>|<\/p>|<\/div>|\n/i)
    .map(stripTags)
    .filter((line) => line.length > 0);
  for (const line of preLines) {
    grid.push([line]);
  }

  const tableEnd = html.indexOf('</table>', tableStart);
  const tableHtml = tableEnd === -1 ? html.slice(tableStart) : html.slice(tableStart, tableEnd);

  // Split by <tr> starts — handles both closed and unclosed rows
  const rowParts = tableHtml.split(/<tr[\s>]/i).slice(1);

  for (const rowHtml of rowParts) {
    const cells: string[] = [];
    const cellRegex = /<(td|th)[^>]*>([\s\S]*?)(?:<\/\1>|(?=<(?:td|th)[\s>]))/gi;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
      cells.push(stripTags(cellMatch[2]!));
    }

    if (cells.length > 0) {
      grid.push(cells);
    }
  }

  return grid;
}

/** Returns true when the buffer starts with HTML markup rather than a ZIP/XLSX signature. */
export function isHtmlSpreadsheet(buffer: Buffer): boolean {
  const head = buffer
    .slice(0, 4096)
    .toString('utf-8')
    .replace(/^\uFEFF/, '')
    .trimStart()
    .toLowerCase();
  return head.startsWith('<') && (head.includes('<table') || head.includes('<html'));
}

'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { PERIOD_TIMES, TEMPLATE_NAME_PATTERN, type DocumentEdits } from '@oriachad/shared';
import {
  DocumentStudio,
  type DocumentSectionDef,
} from '@/components/document-studio/DocumentStudio';
import { useSession } from '@/lib/session';
import { isAllowedStudioSource, safeBackHref } from '@/lib/studio-url';
import { typstStudioService } from '@/services/typst-studio.service';

const DEFAULT_SECTIONS: readonly DocumentSectionDef[] = [{ id: 'body', label: 'المحتوى' }];

/** Data a template prints that its source endpoint does not return. */
const TEMPLATE_EXTRA_DATA: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  'program-week': { periodTimes: PERIOD_TIMES },
};

function normalizeStudioData(
  template: string,
  raw: unknown,
  docTitle: string | null,
  detailHeader: string | null,
): Record<string, unknown> {
  const base: Record<string, unknown> = Array.isArray(raw)
    ? { items: raw }
    : typeof raw === 'object' && raw !== null
      ? { ...(raw as Record<string, unknown>) }
      : {};
  return {
    ...base,
    ...TEMPLATE_EXTRA_DATA[template],
    ...(docTitle ? { docTitle } : {}),
    ...(detailHeader ? { detailHeader } : {}),
  };
}

function GenericDocumentStudio({
  documentKey,
  template,
  source,
  title,
  detailHeader,
  backHref,
}: {
  documentKey: string;
  template: string;
  source: string | null;
  title: string;
  detailHeader: string | null;
  backHref: string;
}) {
  const { session } = useSession();
  const [data, setData] = useState<unknown>(undefined);
  const [sections, setSections] = useState<readonly DocumentSectionDef[]>(DEFAULT_SECTIONS);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    const sourcePromise = source ? typstStudioService.fetchSource(source) : Promise.resolve({});

    void sourcePromise
      .then((res) => {
        if (active) setData(normalizeStudioData(template, res, title, detailHeader));
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المستند.');
      });
    return () => {
      active = false;
    };
  }, [template, source, title, detailHeader]);

  const renderView = useCallback(
    async (edits: DocumentEdits, signal?: AbortSignal) => {
      const view = await typstStudioService.render({ template, data: data ?? {}, edits }, signal);
      if (view.sections && view.sections.length > 0) {
        setSections(view.sections);
      }
      return view;
    },
    [template, data],
  );

  const exportPdf = useCallback(
    (edits: DocumentEdits) => typstStudioService.pdf({ template, data: data ?? {}, edits }),
    [template, data],
  );

  if (error) {
    return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  }

  if (data === undefined) {
    return <p className="p-12 text-center text-sm text-muted-foreground">جارٍ تحميل بيانات المستند…</p>;
  }

  return (
    <DocumentStudio
      title={title}
      subtitle="استوديو المستندات • معاينة تفاعلية قابلة للتحرير المباشر"
      backHref={backHref}
      backLabel="العودة"
      documentKey={documentKey}
      userId={session?.user.id ?? null}
      sections={sections}
      pdfFilename={`${template}.pdf`}
      renderView={renderView}
      exportPdf={exportPdf}
    />
  );
}

function StudioRoute() {
  const { template } = useParams<{ template: string }>();
  const search = useSearchParams();
  const source = search.get('source');
  const title = search.get('title') ?? 'استوديو المستندات';
  const detailHeader = search.get('detailHeader');
  const backHref = safeBackHref(search.get('back'));

  if (!TEMPLATE_NAME_PATTERN.test(template)) {
    return <p className="p-12 text-center text-sm">قالب غير معروف.</p>;
  }
  if (source !== null && !isAllowedStudioSource(source)) {
    return <p className="p-12 text-center text-sm">مصدر بيانات غير مسموح.</p>;
  }

  // Everything that changes the printed data names the document; a new name remounts the
  // studio so the previous document's data is never rendered under the next one's key.
  const documentKey = JSON.stringify([template, source, title, detailHeader]);

  return (
    <GenericDocumentStudio
      key={documentKey}
      documentKey={documentKey}
      template={template}
      source={source}
      title={title}
      detailHeader={detailHeader}
      backHref={backHref}
    />
  );
}

export default function GenericTypstStudioPage() {
  return (
    <Suspense>
      <StudioRoute />
    </Suspense>
  );
}

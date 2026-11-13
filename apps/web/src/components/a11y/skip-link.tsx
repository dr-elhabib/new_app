export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[200] focus-visible:ring-2 focus-visible:ring-ring"
    >
      تخطَّ إلى المحتوى
    </a>
  );
}

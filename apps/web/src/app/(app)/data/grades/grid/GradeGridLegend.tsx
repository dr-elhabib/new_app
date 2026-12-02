/** Colour key and keyboard hints under the grade sheet. */
export function GradeGridLegend() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50/60 border-t border-slate-100 text-xs text-slate-500">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span className="inline-block size-3.5 rounded border border-rose-300 bg-rose-50" />
          <span>أقل من 10</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block size-3.5 rounded border border-emerald-300 bg-emerald-50" />
          <span>معدل مقبول (≥ 10)</span>
        </div>
        <span>
          المعدل الفصلي الرسمي يُستورد من كشف الرقمنة أو يُكتب يدويًا؛ إن غاب يُحسب من
          العلامات والمعاملات
        </span>
      </div>

      <div className="flex items-center gap-1.5 text-slate-400">
        <span>استخدم</span>
        <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 text-slate-700 rounded shadow-2xs">
          Enter
        </kbd>
        <span>للانتقال للتلميذ التالي أو</span>
        <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 text-slate-700 rounded shadow-2xs">
          Tab
        </kbd>
        <span>للمادة التالية · العلامات من 20</span>
      </div>
    </div>
  );
}

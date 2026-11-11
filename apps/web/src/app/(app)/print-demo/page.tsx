import { PrintLayout } from '@/components/print/PrintLayout';

export default function PrintDemoPage() {
  const header = {
    wilaya: 'وهران',
    establishmentName: 'ثانوية الشهيد بن مهيدي',
    schoolYearLabel: '2025/2026',
    documentTitle: 'قائمة التلاميذ والتوجيه المسبق',
  };

  const rows = Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    name: `تلميذ تجريبي رقم ${i + 1}`,
    matricule: `20253100${String(i + 1).padStart(3, '0')}`,
    track: i % 2 === 0 ? 'جذع مشترك علوم وتكنولوجيا' : 'جذع مشترك آداب',
    decision: i % 3 === 0 ? 'مقبول' : 'موجّه',
  }));

  return (
    <PrintLayout header={header}>
      <table className="w-full border-collapse border border-slate-300 text-sm">
        <thead>
          <tr className="bg-slate-100 print:bg-slate-200">
            <th className="border border-slate-300 px-3 py-2 text-start">الرقم</th>
            <th className="border border-slate-300 px-3 py-2 text-start">رقم التعريف</th>
            <th className="border border-slate-300 px-3 py-2 text-start">اللقب والاسم</th>
            <th className="border border-slate-300 px-3 py-2 text-start">الجذع / الشعبة</th>
            <th className="border border-slate-300 px-3 py-2 text-start">القرار</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-slate-200 hover:bg-slate-50">
              <td className="border border-slate-300 px-3 py-2">{row.id}</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">{row.matricule}</td>
              <td className="border border-slate-300 px-3 py-2">{row.name}</td>
              <td className="border border-slate-300 px-3 py-2">{row.track}</td>
              <td className="border border-slate-300 px-3 py-2">{row.decision}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PrintLayout>
  );
}

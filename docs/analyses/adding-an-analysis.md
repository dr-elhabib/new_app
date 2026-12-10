# دليل إضافة تحليل جديد (Adding an Analysis Guide)

هذا الدليل هو المرجع الإلزامي والتعاقدي لإضافة أي تحليل تربوي جديد إلى نظام أورياشاد (Oriachad). يجب احترامه بدقة عند كتابة تحليل جديد، وتحديثه إذا طرأ تغيير على واجهة بطاقات التحليل.

---

## 1. ما هو التحليل وقاعدة المساهمة في البطاقات

في هذا النظام، **كل تحليل يقوم بدوره بدراسة معطيات السنة الدراسية، ويجب أن يساهم بجزء واحد على الأقل (`CardPart`) في بطاقات التحليل الست**:

- بطاقة التلميذ (`STUDENT`)
- بطاقة القسم (`CLASS`)
- بطاقة المستوى (`LEVEL`)
- بطاقة المادة (`SUBJECT`)
- بطاقة الشعبة (`STREAM` - التعليم الثانوي فقط)
- بطاقة المؤسسة (`ESTABLISHMENT`)

لا يُسمح بإضافة تحليل معزول في صفحة خاصة به دون توفير منتج بطاقة (`CardPartProducer`) يُسهم في البطاقات الميدانية المشتركة.

### أجزاء البطاقة المسجّلة حاليًا (`CARD_PART_PRODUCERS`)

| المفتاح (`key`) | الترتيب (`order`) | العنوان (`titleAr`) | النطاقات (`scopes`) | ملف المنتج (`packages/shared/.../analysis-cards/`) | عارض الواجهة (`part-renderers.tsx`) |
|---|---|---|---|---|---|
| `CASEWORK_SUMMARY` | `0` | حوصلة المقابلات والمتابعات | جميع النطاقات الستة | `casework-summary-part.ts` | `renderCaseworkSummaryPart` |
| `GRADES` | `1` | النتائج الدراسية (يُعرض بعنوان «الماضي الدراسي» عبر `CARD_PART_TITLES_AR`) | جميع النطاقات الستة | `grades-part.ts` | `renderGradesPart` |
| `PAST_SCHOOLING` | `2` | المتابعة والتشخيص | `STUDENT`, `CLASS`, `LEVEL`, `STREAM`, `ESTABLISHMENT` | `past-schooling-part.ts` | `renderPastSchoolingPart` |
| `TERM_RESULTS` | `3` | نتائج الفصول | جميع النطاقات الستة | `term-results-part.ts` | `renderTermResultsPart` |
| `ORIENTATION` | `4` | التوجيه المسبق | `STUDENT`, `CLASS`, `LEVEL`, `STREAM`, `ESTABLISHMENT` | `orientation-part.ts` | `renderOrientationPart` (`orientation-part-renderer.tsx`) |
| `EDUCATIONAL_ORGANIZATION` | `6` | التنظيم التربوي | `STUDENT`, `CLASS`, `LEVEL`, `STREAM`, `ESTABLISHMENT` | `organization-part.ts` | `renderOrganizationPart` |

---

## 2. عقد أجزاء البطاقة (Card Part Contract)

يعتمد النظام على وظائف نقية (Pure Domain Functions) في حزمة `@oriachad/shared`:

```typescript
export type CardScope = 'STUDENT' | 'CLASS' | 'LEVEL' | 'SUBJECT' | 'STREAM' | 'ESTABLISHMENT';

export interface CardPart {
  key: string; // مفتاح ثابت بأحرف كبيرة (مثال: 'GRADES', 'PAST_SCHOOLING')
  titleAr: string; // عنوان الجزء بالعربية للعرض
  order: number; // ترتيب ظهور الجزء داخل البطاقة (تصاعدي)
  data: unknown; // بيانات محددة النوع typed payload
}

export interface CardPartProducer {
  key: string;
  titleAr: string;
  scopes: CardScope[];
  order: number;
  produce(input: CardComputeInput): PartsByEntity;
}
```

### متطلبات وظيفة `produce`:

- **نقية بالكامل (Pure)**: بدون استدعاء لقاعدة بيانات أو شبكة أو `new Date()`.
- **التسامح مع غياب البيانات**: إذا كانت المعطيات فارغة أو غائبة، يجب إرجاع قيم فارغة سليمة (مثل `null` للمعدلات، وتجنب `NaN` تمامًا).

---

## 3. قائمة التحقق للجهة الخلفية (Backend Checklist)

1. **كتابة المنتج (Producer)**:
   - أنشئ الملف في `packages/shared/src/domain/analysis-cards/<analysis-name>-part.ts`.
   - حدد نوع البيانات `YourAnalysisPartData` في `packages/shared/src/schemas/analysis-cards.ts`.
2. **التسجيل في القائمة المشتركة**:
   - في `packages/shared/src/domain/analysis-cards/calculate.ts`، أضف المنتج إلى `CARD_PART_PRODUCERS`.
3. **الاختبارات**:
   - اكتب اختبارات نقية واختبارات معيارية (Golden Tests) تؤكد صحة الحساب والحالات الحدية (غياب التلاميذ، علامات معدومة، إلخ).
4. **تصدير الدوال**:
   - أعد تصدير المنتج وأنواعه في `packages/shared/src/index.ts`.
5. **تحديث لقطة البطاقات تلقائيًا عند الحفظ (`AnalysisCardsService.compute`)**:
   - عند حفظ نتائج أي تحليل أو إكماله في الجهة الخلفية، يجب استدعاء `AnalysisCardsService.compute(scope)` لتحديث لقطة بطاقات التحليل الست (`analysis_card_snapshots`) تلقائيًا، حتى تظهر نتائج التحليل في صفحات `/analyses/cards/*` فورًا دون الحاجة لحسابها يدويًا من صفحة أخرى.

---

## 4. قائمة التحقق للواجهة الأمامية (Frontend Checklist)

1. **كتابة مكوّن العرض (Renderer)**:
   - في `apps/web/src/components/analyses/cards/part-renderers.tsx`، أضف دالة `renderYourAnalysisPart(data: unknown): React.ReactNode`.
   - يجب أن تكون الدالة متسامحة وتتحقق من سلامة البيانات قبل العرض وتوفر رسالة ملائمة عند فراغ المعطيات.
2. **التسجيل في السجل**:
   - أضف دالة العرض إلى سجل `CARD_PART_RENDERERS`:
   ```typescript
   export const CARD_PART_RENDERERS: Record<string, (data: unknown) => ReactNode> = {
     GRADES: renderGradesPart,
     PAST_SCHOOLING: renderPastSchoolingPart,
     YOUR_ANALYSIS: renderYourAnalysisPart,
   };
   ```
3. **عنوان العرض (اختياري)**:
   - يُعرض كل جزء داخل `CardSection`، وافتراضيًا يكون عنوانه هو `titleAr` المخزَّن في اللقطة.
   - لعرض عنوان مختلف دون إعادة حساب اللقطة، أضف مدخلاً في سجل `CARD_PART_TITLES_AR` (في نفس ملف `part-renderers.tsx`):
   ```typescript
   const CARD_PART_TITLES_AR: Record<string, string> = {
     GRADES: 'الماضي الدراسي',
     YOUR_ANALYSIS: 'اسم العرض',
   };
   ```
   - عند غياب المدخل يُستعمل `part.titleAr` كما هو، فهذا التجاوز اختياري وخاص بالعرض فقط (لا يغيّر البيانات المخزَّنة).
4. **قاعدة التشغيل اليدوي وعرض الجاهزية مسبقًا (Readiness First, No Auto-Run)**:
   - عند فتح صفحة التحليل أو تغيير الفصل أو المرشحات، يُتحقَّق من **جاهزية البيانات (`Readiness`) فقط** وتُعرض للمستشار فورًا (`run=false`)، دون تنفيذ الحسابات أو عرض النتائج تلقائيًا.
   - يجب توفير زر صريح في واجهة الصفحة (مثل **«تنفيذ التحليل»** / **«بدء التحليل»**، و**«إعادة التحليل»** بعد التشغيل) لكي يُشغّل المستشار التحليل يدويًا عند الطلب (`run=true`)، مع تعطيل الزر إذا وُجد مانع في جاهزية البيانات (`readinessBlocks`).

---

## 5. قواعد النطاقات (Scope Rules)

- يعلن المنتج في خاصية `scopes` عن البطاقات المعنية بتحليله.
- النطاقات غير المعنية بالتحليل ببساطة لا تتلقى أي مدخلات داخل كائن `PartsByEntity` المعيد.
- بالنسبة للشعب (`STREAM`)، فهي تنطبق حصريًا على مؤسسات التعليم الثانوي (`isSecondary === true`).
- المؤسسة (`ESTABLISHMENT`) تُمثّل التجميع الشامل لكافة معطيات المؤسسة السنوية للمستشار.

---

## 6. قواعد التسمية ومسارات الملفات

- **المفتاح (`key`)**: أحرف لاتينية كبيرة وموجزة (مثال: `GRADES`, `PAST_SCHOOLING`, `ORIENTATION`).
- **العنوان بالعربية (`titleAr`)**: عنوان واضح بلغة عربية سليمة (مثال: `'تحليل المسار السابق'`).
- **مسارات الكود**:
  - المنطق النقي: `packages/shared/src/domain/analysis-cards/`
  - الأنواع والمخططات: `packages/shared/src/schemas/analysis-cards.ts`
  - العرض في الواجهة: `apps/web/src/components/analyses/cards/part-renderers.tsx`

---

## 7. التوافق واللقطات المخزنة (Snapshot Compatibility)

- تُخزّن البطاقات كـ JSONB داخل جدول `analysis_card_snapshots`.
- **تغيير المفتاح**: إذا قمت بإعادة تسمية المفتاح `key`، فلن يظهر الجزء للسنوات السابقة ما لم تتم إعادة الحساب (`Recompute`).
- **المفاتيح غير المعروفة**: قارئ البطاقات يتجاهل تلقائيًا أي مفتاح غير مسجل في `CARD_PART_RENDERERS` دون إلقاء أي استثناءات، مما يضمن التوافق الرجعي.

---

## 8. مثال مصغر تطبيقي (Worked Mini-Example)

لنفترض إضافة جزء بسيط يسمى `ABSENCES` (الغيابات):

### الخطوة 1: تعريف النوع (في `packages/shared/src/schemas/analysis-cards.ts`)

```typescript
export interface AbsencesPartData {
  unjustifiedHours: number;
  justifiedHours: number;
}
```

### الخطوة 2: إنشاء المنتج (في `packages/shared/src/domain/analysis-cards/absences-part.ts`)

```typescript
import type {
  CardPartProducer,
  CardComputeInput,
  PartsByEntity,
} from '../../schemas/analysis-cards';

export const absencesPart: CardPartProducer = {
  key: 'ABSENCES',
  titleAr: 'متابعة الغيابات والتأخرات',
  scopes: ['STUDENT', 'CLASS'],
  order: 3,
  produce(input: CardComputeInput): PartsByEntity {
    const students: Record<number, any> = {};
    for (const s of input.students) {
      students[s.id] = {
        key: 'ABSENCES',
        titleAr: 'متابعة الغيابات والتأخرات',
        order: 3,
        data: { unjustifiedHours: 0, justifiedHours: 0 },
      };
    }
    return { students };
  },
};
```

### الخطوة 3: التسجيل في `calculate.ts`

```typescript
export const CARD_PART_PRODUCERS: CardPartProducer[] = [
  gradesPart,
  pastSchoolingPart,
  absencesPart,
];
```

### الخطوة 4: العرض في `part-renderers.tsx`

```typescript
export function renderAbsencesPart(data: unknown): React.ReactNode {
  const abs = data as AbsencesPartData;
  return (
    <div className="text-sm">
      ساعات الغياب غير المبررة: {abs.unjustifiedHours} | المبررة: {abs.justifiedHours}
    </div>
  );
}

// في CARD_PART_RENDERERS:
CARD_PART_RENDERERS['ABSENCES'] = renderAbsencesPart;
```

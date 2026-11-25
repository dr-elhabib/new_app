'use client';

import { useCallback, useMemo, useState } from 'react';
import type {
  DiagnosisView,
  DirectionShedDto,
  InterviewView,
  RequiredProcedureDto,
  SelectSupportsInput,
  SupportCounselorDto,
  SupportStudentDto,
} from '@oriachad/shared';
import type { CatalogItem, ResourceCategoryType } from '@/services/diagnosis-resources.service';
import { interviewsService } from '@/services/interviews.service';

function collectCategoryItems<T extends { id: number }>(
  lists: Array<T[] | undefined>,
  removedIds: number[],
): T[] {
  const map = new Map<number, T>();
  for (const list of lists) {
    for (const item of list ?? []) {
      if (!removedIds.includes(item.id)) map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function getDiagnosisLists<K extends 'supportStudents' | 'supportCounselors' | 'requiredProcedures' | 'directionSheds'>(
  interview: InterviewView | null,
  diagnoses: DiagnosisView[],
  field: K,
) {
  const targetDiagIds =
    interview?.diagnosisIds ?? (interview?.diagnosisSnapshot?.id ? [interview.diagnosisSnapshot.id] : []);
  return [
    interview?.diagnosisSnapshot?.[field],
    ...(interview?.diagnosisSnapshot?.items ?? []).map((it) => it[field]),
    ...targetDiagIds.map((did) => diagnoses.find((d) => d.id === did)?.[field]),
  ];
}

export function useInterviewSupports(
  interviewId: number,
  interview: InterviewView | null,
  setInterview: React.Dispatch<React.SetStateAction<InterviewView | null>>,
  diagnoses: DiagnosisView[],
  setMsg: React.Dispatch<React.SetStateAction<{ type: 'ok' | 'err'; text: string } | null>>,
) {
  const [tabSupportStudentIds, setTabSupportStudentIds] = useState<string[]>([]);
  const [tabSupportCounselorIds, setTabSupportCounselorIds] = useState<string[]>([]);
  const [tabRequiredProcedureIds, setTabRequiredProcedureIds] = useState<string[]>([]);
  const [tabDirectionShedIds, setTabDirectionShedIds] = useState<string[]>([]);
  const [savingSupports, setSavingSupports] = useState(false);

  const [extraSupportStudents, setExtraSupportStudents] = useState<SupportStudentDto[]>([]);
  const [extraSupportCounselors, setExtraSupportCounselors] = useState<SupportCounselorDto[]>([]);
  const [extraRequiredProcedures, setExtraRequiredProcedures] = useState<RequiredProcedureDto[]>([]);
  const [extraDirectionSheds, setExtraDirectionSheds] = useState<DirectionShedDto[]>([]);

  const [removedSupportStudentIds, setRemovedSupportStudentIds] = useState<number[]>([]);
  const [removedSupportCounselorIds, setRemovedSupportCounselorIds] = useState<number[]>([]);
  const [removedRequiredProcedureIds, setRemovedRequiredProcedureIds] = useState<number[]>([]);
  const [removedDirectionShedIds, setRemovedDirectionShedIds] = useState<number[]>([]);

  const syncSupportStates = useCallback((data: InterviewView, catalog: DiagnosisView[] = diagnoses) => {
    const collectDefaultIds = (
      field: 'supportStudents' | 'supportCounselors' | 'requiredProcedures' | 'directionSheds',
    ): string[] => {
      const ids = new Set<string>();
      (data.diagnosisSnapshot?.[field] ?? []).forEach((x) => ids.add(String(x.id)));
      (data.diagnosisSnapshot?.items ?? []).forEach((it) => {
        (it[field] ?? []).forEach((x) => ids.add(String(x.id)));
      });
      const targetDiagIds = data.diagnosisIds ?? (data.diagnosisSnapshot?.id ? [data.diagnosisSnapshot.id] : []);
      targetDiagIds.forEach((did) => {
        const cat = catalog.find((d) => d.id === did);
        if (cat) (cat[field] ?? []).forEach((x) => ids.add(String(x.id)));
      });
      return Array.from(ids);
    };

    const hasExplicitSelected =
      data.selectedResourceIds &&
      (data.selectedResourceIds.supportStudentIds.length > 0 ||
        data.selectedResourceIds.supportCounselorIds.length > 0 ||
        data.selectedResourceIds.requiredProcedureIds.length > 0 ||
        data.selectedResourceIds.directionShedIds.length > 0);

    setTabSupportStudentIds(
      hasExplicitSelected
        ? data.selectedResourceIds!.supportStudentIds.map(String)
        : collectDefaultIds('supportStudents'),
    );
    setTabSupportCounselorIds(
      hasExplicitSelected
        ? data.selectedResourceIds!.supportCounselorIds.map(String)
        : collectDefaultIds('supportCounselors'),
    );
    setTabRequiredProcedureIds(
      hasExplicitSelected
        ? data.selectedResourceIds!.requiredProcedureIds.map(String)
        : collectDefaultIds('requiredProcedures'),
    );
    setTabDirectionShedIds(
      hasExplicitSelected
        ? data.selectedResourceIds!.directionShedIds.map(String)
        : collectDefaultIds('directionSheds'),
    );
  }, [diagnoses]);

  const isReadonly = interview?.status === 'DONE' || interview?.status === 'CANCELLED';

  const toggleId = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    id: number,
  ) => {
    if (isReadonly) return;
    const idStr = String(id);
    setter((prev) => (prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr]));
  };

  const removeItem = <T extends { id: number }>(
    setTabIds: React.Dispatch<React.SetStateAction<string[]>>,
    setExtra: React.Dispatch<React.SetStateAction<T[]>>,
    setRemoved: React.Dispatch<React.SetStateAction<number[]>>,
    field: 'supportStudents' | 'supportCounselors' | 'requiredProcedures' | 'directionSheds',
    id: number,
  ) => {
    const idStr = String(id);
    setTabIds((prev) => prev.filter((item) => item !== idStr));
    setExtra((prev) => prev.filter((item) => item.id !== id));
    setRemoved((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setInterview((prev) => {
      if (!prev?.diagnosisSnapshot) return prev;
      const snap = prev.diagnosisSnapshot;
      const filterList = <X extends { id: number }>(list?: X[]) =>
        list ? list.filter((x) => x.id !== id) : list;
      return {
        ...prev,
        diagnosisSnapshot: {
          ...snap,
          [field]: filterList(snap[field] as Array<{ id: number }> | undefined),
          items: snap.items?.map((it) => ({
            ...it,
            [field]: filterList(it[field] as Array<{ id: number }> | undefined),
          })),
        },
      };
    });
  };

  const handleConfirmCatalogSelection = (
    category: ResourceCategoryType,
    selectedIds: string[],
    newlyCreatedItems: CatalogItem[],
    manifestationId?: number,
    selectedItems?: CatalogItem[],
  ) => {
    const selectedNumIds = selectedIds.map(Number);
    const itemsToAttach = selectedItems && selectedItems.length > 0 ? selectedItems : newlyCreatedItems;

    if (manifestationId !== undefined) {
      setInterview((prev) => {
        if (!prev?.diagnosisSnapshot?.items) return prev;
        const field =
          category === 'student'
            ? 'supportStudents'
            : category === 'counselor'
              ? 'supportCounselors'
              : category === 'procedure'
                ? 'requiredProcedures'
                : 'directionSheds';

        const nextItems = prev.diagnosisSnapshot.items.map((item) => {
          if (item.id !== manifestationId) return item;
          const existingList = (item[field] ?? []) as Array<{ id: number }>;
          const map = new Map<number, CatalogItem>();
          existingList.forEach((x) => {
            if (selectedNumIds.includes(x.id)) map.set(x.id, x as CatalogItem);
          });
          itemsToAttach.forEach((x) => map.set(x.id, x));
          return { ...item, [field]: Array.from(map.values()) };
        });

        return {
          ...prev,
          diagnosisSnapshot: {
            ...prev.diagnosisSnapshot,
            items: nextItems,
          },
        };
      });

      const addSelected = (setter: React.Dispatch<React.SetStateAction<string[]>>) => {
        setter((prev) => Array.from(new Set([...prev, ...selectedIds])));
      };
      if (category === 'student') addSelected(setTabSupportStudentIds);
      else if (category === 'counselor') addSelected(setTabSupportCounselorIds);
      else if (category === 'procedure') addSelected(setTabRequiredProcedureIds);
      else if (category === 'direction') addSelected(setTabDirectionShedIds);
      return;
    }

    const mergeExtra = <T extends { id: number }>(
      setExtra: React.Dispatch<React.SetStateAction<T[]>>,
      setRemoved: React.Dispatch<React.SetStateAction<number[]>>,
      setTabIds: React.Dispatch<React.SetStateAction<string[]>>,
    ) => {
      setExtra((prev) => {
        const map = new Map<number, T>();
        prev.forEach((item) => map.set(item.id, item));
        (itemsToAttach as unknown as T[]).forEach((item) => map.set(item.id, item));
        return Array.from(map.values());
      });
      setRemoved((prev) => prev.filter((id) => !selectedNumIds.includes(id)));
      setTabIds([...selectedIds]);
    };

    if (category === 'student') mergeExtra(setExtraSupportStudents, setRemovedSupportStudentIds, setTabSupportStudentIds);
    else if (category === 'counselor') mergeExtra(setExtraSupportCounselors, setRemovedSupportCounselorIds, setTabSupportCounselorIds);
    else if (category === 'procedure') mergeExtra(setExtraRequiredProcedures, setRemovedRequiredProcedureIds, setTabRequiredProcedureIds);
    else if (category === 'direction') mergeExtra(setExtraDirectionSheds, setRemovedDirectionShedIds, setTabDirectionShedIds);
  };

  const allAvailableSupportStudents = useMemo(
    () =>
      collectCategoryItems(
        [...getDiagnosisLists(interview, diagnoses, 'supportStudents'), extraSupportStudents],
        removedSupportStudentIds,
      ),
    [interview, diagnoses, extraSupportStudents, removedSupportStudentIds],
  );
  const availableSupportCounselors = useMemo(
    () =>
      collectCategoryItems(
        [...getDiagnosisLists(interview, diagnoses, 'supportCounselors'), extraSupportCounselors],
        removedSupportCounselorIds,
      ),
    [interview, diagnoses, extraSupportCounselors, removedSupportCounselorIds],
  );
  const allAvailableRequiredProcedures = useMemo(
    () =>
      collectCategoryItems(
        [...getDiagnosisLists(interview, diagnoses, 'requiredProcedures'), extraRequiredProcedures],
        removedRequiredProcedureIds,
      ),
    [interview, diagnoses, extraRequiredProcedures, removedRequiredProcedureIds],
  );
  const allAvailableDirectionSheds = useMemo(
    () =>
      collectCategoryItems(
        [...getDiagnosisLists(interview, diagnoses, 'directionSheds'), extraDirectionSheds],
        removedDirectionShedIds,
      ),
    [interview, diagnoses, extraDirectionSheds, removedDirectionShedIds],
  );

  const handleSaveSupports = async () => {
    setSavingSupports(true);
    setMsg(null);
    try {
      const selectedResourceIds = {
        supportStudentIds: tabSupportStudentIds.map(Number),
        supportCounselorIds: tabSupportCounselorIds.map(Number),
        requiredProcedureIds: tabRequiredProcedureIds.map(Number),
        directionShedIds: tabDirectionShedIds.map(Number),
      };

      if (interview?.diagnosisSnapshot?.items && interview.diagnosisSnapshot.items.length > 0) {
        for (const item of interview.diagnosisSnapshot.items) {
          const itemPayload: SelectSupportsInput = {
            diagnosisId: item.id,
            supportStudentIds: (item.supportStudents ?? [])
              .map((s) => s.id)
              .filter((id) => selectedResourceIds.supportStudentIds.includes(id)),
            supportCounselorIds: (item.supportCounselors ?? [])
              .map((c) => c.id)
              .filter((id) => selectedResourceIds.supportCounselorIds.includes(id)),
            requiredProcedureIds: (item.requiredProcedures ?? [])
              .map((p) => p.id)
              .filter((id) => selectedResourceIds.requiredProcedureIds.includes(id)),
            directionShedIds: (item.directionSheds ?? [])
              .map((d) => d.id)
              .filter((id) => selectedResourceIds.directionShedIds.includes(id)),
          };
          await interviewsService.selectSupports(interviewId, itemPayload);
        }
        await interviewsService.update(interviewId, { selectedResourceIds });
      } else if (interview?.diagnosisSnapshot?.id) {
        const payload: SelectSupportsInput = {
          diagnosisId: interview.diagnosisSnapshot.id,
          ...selectedResourceIds,
        };
        await interviewsService.selectSupports(interviewId, payload);
      } else {
        await interviewsService.update(interviewId, { selectedResourceIds });
      }

      setInterview((prev) =>
        prev
          ? {
              ...prev,
              selectedResourceIds,
              diagnosisSnapshot: prev.diagnosisSnapshot
                ? {
                    ...prev.diagnosisSnapshot,
                    supportStudents: allAvailableSupportStudents,
                    supportCounselors: availableSupportCounselors,
                    requiredProcedures: allAvailableRequiredProcedures,
                    directionSheds: allAvailableDirectionSheds,
                  }
                : prev.diagnosisSnapshot,
            }
          : prev,
      );
      setMsg({ type: 'ok', text: 'تم حفظ السندات والإجراءات المختارة بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ السندات والإجراءات.',
      });
    } finally {
      setSavingSupports(false);
    }
  };

  return {
    tabSupportStudentIds,
    tabSupportCounselorIds,
    tabRequiredProcedureIds,
    tabDirectionShedIds,
    savingSupports,
    allAvailableSupportStudents,
    availableSupportCounselors,
    allAvailableRequiredProcedures,
    allAvailableDirectionSheds,
    syncSupportStates,
    handleToggleSupportStudent: (id: number) => toggleId(setTabSupportStudentIds, id),
    handleToggleSupportCounselor: (id: number) => toggleId(setTabSupportCounselorIds, id),
    handleToggleRequiredProcedure: (id: number) => toggleId(setTabRequiredProcedureIds, id),
    handleToggleDirectionShed: (id: number) => toggleId(setTabDirectionShedIds, id),
    handleRemoveSupportStudent: (id: number) =>
      removeItem(setTabSupportStudentIds, setExtraSupportStudents, setRemovedSupportStudentIds, 'supportStudents', id),
    handleRemoveSupportCounselor: (id: number) =>
      removeItem(setTabSupportCounselorIds, setExtraSupportCounselors, setRemovedSupportCounselorIds, 'supportCounselors', id),
    handleRemoveRequiredProcedure: (id: number) =>
      removeItem(setTabRequiredProcedureIds, setExtraRequiredProcedures, setRemovedRequiredProcedureIds, 'requiredProcedures', id),
    handleRemoveDirectionShed: (id: number) =>
      removeItem(setTabDirectionShedIds, setExtraDirectionSheds, setRemovedDirectionShedIds, 'directionSheds', id),
    handleConfirmCatalogSelection,
    handleSaveSupports,
  };
}

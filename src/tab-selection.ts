export interface TabSelectionEntry {
	id: string;
	parentId: string | null;
}

export interface TabSelectionState {
	ids: ReadonlySet<string>;
	anchorId: string | null;
	parentId: string | null;
}

export function emptyTabSelection(): TabSelectionState {
	return { ids: new Set(), anchorId: null, parentId: null };
}

export function anchorTabSelection(parentId: string | null, id: string): TabSelectionState {
	return { ids: new Set(), anchorId: id, parentId };
}

export function replaceTabSelection(parentId: string | null, id: string): TabSelectionState {
	return { ids: new Set([id]), anchorId: id, parentId };
}

export function toggleTabSelection(
	selection: TabSelectionState,
	parentId: string | null,
	id: string
): TabSelectionState {
	if (selection.parentId !== parentId || selection.ids.size === 0) {
		return replaceTabSelection(parentId, id);
	}

	const ids = new Set(selection.ids);
	if (ids.has(id)) ids.delete(id);
	else ids.add(id);

	if (ids.size === 0) return emptyTabSelection();
	const anchorId = ids.has(selection.anchorId ?? '') ? selection.anchorId : [...ids][0];
	return { ids, anchorId, parentId };
}

export function rangeTabSelection(
	selection: TabSelectionState,
	visible: readonly TabSelectionEntry[],
	parentId: string | null,
	id: string
): TabSelectionState {
	const siblings = visible.filter((entry) => entry.parentId === parentId);
	const targetIndex = siblings.findIndex((entry) => entry.id === id);
	if (
		selection.parentId !== parentId ||
		!selection.anchorId ||
		!siblings.some((entry) => entry.id === selection.anchorId) ||
		targetIndex < 0
	) {
		return replaceTabSelection(parentId, id);
	}

	const anchorIndex = siblings.findIndex((entry) => entry.id === selection.anchorId);
	const from = Math.min(anchorIndex, targetIndex);
	const to = Math.max(anchorIndex, targetIndex);
	return {
		ids: new Set(siblings.slice(from, to + 1).map((entry) => entry.id)),
		anchorId: selection.anchorId,
		parentId,
	};
}

export function pruneTabSelection(
	selection: TabSelectionState,
	visible: readonly TabSelectionEntry[]
): TabSelectionState {
	const visibleById = new Map(visible.map((entry) => [entry.id, entry]));
	const anchorIsVisible =
		selection.anchorId &&
		visibleById.get(selection.anchorId)?.parentId === selection.parentId;
	if (selection.ids.size === 0) {
		return anchorIsVisible
			? anchorTabSelection(selection.parentId, selection.anchorId as string)
			: emptyTabSelection();
	}

	const ids = new Set(
		[...selection.ids].filter(
			(id) =>
				visibleById.has(id) &&
				visibleById.get(id)?.parentId === selection.parentId
		)
	);
	if (ids.size === 0) {
		return anchorIsVisible
			? anchorTabSelection(selection.parentId, selection.anchorId as string)
			: emptyTabSelection();
	}

	const anchorId = selection.anchorId && ids.has(selection.anchorId)
		? selection.anchorId
		: [...ids][0];
	return { ids, anchorId, parentId: selection.parentId };
}

export function orderedSelectedTabIds(
	selection: TabSelectionState,
	visible: readonly TabSelectionEntry[]
): string[] {
	return visible
		.filter(
			(entry) =>
				entry.parentId === selection.parentId &&
				selection.ids.has(entry.id)
		)
		.map((entry) => entry.id);
}

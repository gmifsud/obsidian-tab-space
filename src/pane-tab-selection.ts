export interface PaneTabMove<TTab, TLeaf> {
	tab: TTab;
	leaf: TLeaf;
}

export function selectedPaneTabMoves<THeader, TLeaf, TTab extends { id: string }>(
	selectedHeaders: Iterable<THeader>,
	leafByHeader: ReadonlyMap<THeader, TLeaf>,
	tabForLeaf: (leaf: TLeaf) => TTab | undefined
): PaneTabMove<TTab, TLeaf>[] {
	const seen = new Set<string>();
	const moves: PaneTabMove<TTab, TLeaf>[] = [];
	for (const header of selectedHeaders) {
		const leaf = leafByHeader.get(header);
		if (leaf === undefined) continue;
		const tab = tabForLeaf(leaf);
		if (!tab || seen.has(tab.id)) continue;
		seen.add(tab.id);
		moves.push({ tab, leaf });
	}
	return moves;
}

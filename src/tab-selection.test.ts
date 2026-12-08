import { describe, expect, it } from 'vitest';
import {
	anchorTabSelection,
	emptyTabSelection,
	orderedSelectedTabIds,
	pruneTabSelection,
	rangeTabSelection,
	replaceTabSelection,
	toggleTabSelection,
	type TabSelectionEntry,
} from './tab-selection';

const visible: TabSelectionEntry[] = [
	{ id: 'a', parentId: 'one' },
	{ id: 'b', parentId: 'one' },
	{ id: 'c', parentId: 'one' },
	{ id: 'd', parentId: 'two' },
	{ id: 'e', parentId: 'two' },
];

describe('tab selection', () => {
	it('toggles tabs inside one parent without carrying selection across groups', () => {
		let selection = toggleTabSelection(emptyTabSelection(), 'one', 'a');
		selection = toggleTabSelection(selection, 'one', 'b');
		expect([...selection.ids]).toEqual(['a', 'b']);

		selection = toggleTabSelection(selection, 'two', 'd');
		expect([...selection.ids]).toEqual(['d']);
		expect(selection.parentId).toBe('two');
	});

	it('selects a visible Shift range while retaining the anchor', () => {
		const selection = rangeTabSelection(replaceTabSelection('one', 'a'), visible, 'one', 'c');
		expect([...selection.ids]).toEqual(['a', 'b', 'c']);
		expect(selection.anchorId).toBe('a');
	});

	it('retains an unselected normal-click anchor through pruning', () => {
		const pruned = pruneTabSelection(anchorTabSelection('one', 'b'), visible);
		const selection = rangeTabSelection(pruned, visible, 'one', 'c');
		expect([...selection.ids]).toEqual(['b', 'c']);
	});

	it('replaces selection when a Shift range crosses parents or has no valid anchor', () => {
		let selection = replaceTabSelection('one', 'b');
		selection = rangeTabSelection(selection, visible, 'two', 'e');
		expect([...selection.ids]).toEqual(['e']);
		expect(selection.parentId).toBe('two');
	});

	it('returns selected ids in visible order rather than click order', () => {
		let selection = toggleTabSelection(emptyTabSelection(), 'one', 'c');
		selection = toggleTabSelection(selection, 'one', 'a');
		expect(orderedSelectedTabIds(selection, visible)).toEqual(['a', 'c']);
	});

	it('prunes closed, hidden, and moved tabs and replaces an invalid anchor', () => {
		const selection = rangeTabSelection(replaceTabSelection('one', 'a'), visible, 'one', 'c');
		const pruned = pruneTabSelection(selection, [
			{ id: 'b', parentId: 'one' },
			{ id: 'c', parentId: 'two' },
		]);
		expect([...pruned.ids]).toEqual(['b']);
		expect(pruned.anchorId).toBe('b');
	});
});

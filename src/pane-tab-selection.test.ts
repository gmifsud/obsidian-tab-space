import { describe, expect, it } from 'vitest';
import { selectedPaneTabMoves } from './pane-tab-selection';

describe('pane tab selection', () => {
	it('keeps only selected headers from the clicked pane in header order', () => {
		const paneOneHeaders = ['one-a', 'one-b'];
		const leafByHeader = new Map([
			['one-a', { id: 'leaf-a' }],
			['one-b', { id: 'leaf-b' }],
			['two-a', { id: 'leaf-c' }],
		]);
		const tabByLeaf = new Map([
			['leaf-a', { id: 'tab-a' }],
			['leaf-b', { id: 'tab-b' }],
			['leaf-c', { id: 'tab-c' }],
		]);

		const moves = selectedPaneTabMoves(
			paneOneHeaders,
			leafByHeader,
			(leaf) => tabByLeaf.get(leaf.id)
		);

		expect(moves.map((move) => move.tab.id)).toEqual(['tab-a', 'tab-b']);
	});

	it('skips unresolved headers and duplicate tab records without losing exact leaves', () => {
		const first = { id: 'leaf-a' };
		const second = { id: 'leaf-b' };
		const moves = selectedPaneTabMoves(
			['missing', 'first', 'second'],
			new Map([
				['first', first],
				['second', second],
			]),
			() => ({ id: 'same-tab' })
		);

		expect(moves).toEqual([{ tab: { id: 'same-tab' }, leaf: first }]);
	});
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import type { SpaceNode } from './types';

const noticeMessages = vi.hoisted(() => [] as string[]);

vi.mock('obsidian', () => ({
	Menu: class {},
	Notice: class {
		constructor(message: string) {
			noticeMessages.push(message);
		}
	},
	TFile: class {},
	WorkspaceLeaf: class {},
}));

import { LeafSync, type TabMoveReference } from './leaf-sync';

function group(id: string, homePaneId?: string): SpaceNode {
	return { id, type: 'group', title: id, parentId: null, order: 0, homePaneId };
}

function tab(id: string, parentId: string, key: string, order: number): SpaceNode {
	return { id, type: 'tab', title: key, parentId, order, tabKey: key };
}

function fakeLeaf(parentId: string, onDetach = () => undefined) {
	const detach = vi.fn(onDetach);
	const leaf = {
		parent: { id: parentId },
		detach,
	} as unknown as WorkspaceLeaf;
	return { leaf, detach };
}

describe('LeafSync exact bulk moves', () => {
	let items: SpaceNode[];

	beforeEach(() => {
		noticeMessages.length = 0;
		items = [
			group('source', 'source-pane'),
			group('target', 'target-pane'),
			tab('a', 'source', 'same.md', 0),
			tab('b', 'source', 'same.md', 1),
		];
	});

	function createSync() {
		const store = {
			items,
			find: (id: string) => items.find((item) => item.id === id),
			children: (parentId: string | null) =>
				items.filter((item) => item.parentId === parentId).sort((a, b) => a.order - b.order),
			batch: async <T>(action: () => Promise<T>) => action(),
			clearOrigin: async (id: string) => {
				const item = items.find((candidate) => candidate.id === id);
				if (!item) return;
				item.originGroupId = undefined;
				item.originOrder = undefined;
			},
			moveInto: async (id: string, parentId: string, index: number) => {
				const item = items.find((candidate) => candidate.id === id);
				if (!item) return;
				item.parentId = parentId;
				item.order = index;
			},
		};
		const plugin = { app: { workspace: {} } };
		const sync = new LeafSync(
			plugin as never,
			store as never
		);
		const source = items[0];
		const targetLeaf = fakeLeaf('target-pane').leaf;
		Object.assign(sync as unknown as Record<string, unknown>, {
			findLeafInPane: (paneId: string) =>
				paneId === 'target-pane' ? targetLeaf : undefined,
			groupForLeaf: () => source,
		});
		return sync;
	}

	it('reparents the exact supplied leaf for every selected record', async () => {
		const sync = createSync();
		const firstLeaf = fakeLeaf('source-pane').leaf;
		const secondLeaf = fakeLeaf('source-pane').leaf;
		const relocated: Array<{ tabId: string; leaf: WorkspaceLeaf }> = [];
		Object.assign(sync as unknown as Record<string, unknown>, {
			relocateLiveLeaf: async (tab: SpaceNode, leaf: WorkspaceLeaf) => {
				relocated.push({ tabId: tab.id, leaf });
			},
		});
		const moves: TabMoveReference[] = [
			{ tab: items[2], leaf: firstLeaf },
			{ tab: items[3], leaf: secondLeaf },
		];

		await sync.sendTabMovesToGroup(moves, 'target');

		expect(relocated.map((move) => move.tabId)).toEqual(['a', 'b']);
		expect(relocated[0].leaf).toBe(firstLeaf);
		expect(relocated[1].leaf).toBe(secondLeaf);
		expect(items[2].parentId).toBe('target');
		expect(items[3].parentId).toBe('target');
	});

	it('detaches only the exact supplied leaves when the destination is dormant', async () => {
		items[1].homePaneId = undefined;
		const sync = createSync();
		const first = fakeLeaf('source-pane');
		const second = fakeLeaf('source-pane');

		await sync.sendTabMovesToGroup(
			[
				{ tab: items[2], leaf: first.leaf },
				{ tab: items[3], leaf: second.leaf },
			],
			'target'
		);

		expect(first.detach).toHaveBeenCalledOnce();
		expect(second.detach).toHaveBeenCalledOnce();
		expect(items[2].parentId).toBe('target');
		expect(items[3].parentId).toBe('target');
	});

	it('expands and confirms a successful pool move, including a same-pool no-op', async () => {
		const section: SpaceNode = {
			id: 'pool',
			type: 'section',
			title: 'Adhoc',
			parentId: null,
			order: 0,
			collapsed: true,
		};
		items.push(section);
		const sync = createSync();
		const poolCalls = vi.fn(async (id: string, sectionId: string) => {
			const node = items.find((item) => item.id === id);
			if (!node || node.parentId === sectionId) return false;
			node.parentId = sectionId;
			return true;
		});
		Object.assign(sync, {
			store: {
				find: (id: string) => items.find((item) => item.id === id),
				batch: async <T>(action: () => Promise<T>) => action(),
				parkInPool: poolCalls,
				setCollapsed: async (id: string, collapsed: boolean) => {
					const node = items.find((item) => item.id === id);
					if (node) node.collapsed = collapsed;
				},
			},
		});

		await sync.sendToPool([items[2]], 'pool');
		section.collapsed = true;
		await sync.sendToPool([items[2]], 'pool');

		expect(section.collapsed).toBe(false);
		expect(poolCalls).toHaveBeenCalledTimes(2);
		expect(noticeMessages).toEqual([
			'Moved 1 tab to the Adhoc pool. The tab stays open.',
			'1 tab is already in the Adhoc pool. The pool is now open.',
		]);
	});
});

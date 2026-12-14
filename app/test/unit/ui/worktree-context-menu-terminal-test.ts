import assert from 'node:assert'
import { describe, it } from 'node:test'
import { IMenuItem } from '../../../src/lib/menu-item'
import { generateWorktreeContextMenuItems } from '../../../src/ui/worktrees/worktree-list-item-context-menu'

const worktreePath = '/repos/main/.git/worktrees/linked'

function labelOf(item: IMenuItem): string | undefined {
  return 'label' in item && typeof item.label === 'string'
    ? item.label
    : undefined
}

function buildItems(onOpenInTerminal: () => void): ReadonlyArray<IMenuItem> {
  return generateWorktreeContextMenuItems({
    path: worktreePath,
    isMainWorktree: false,
    isLocked: false,
    onRenameWorktree: () => {},
    onRemoveWorktree: () => {},
    onLockWorktree: () => {},
    onUnlockWorktree: () => {},
    onOpenInTerminal,
  })
}

function findTerminalItem(
  items: ReadonlyArray<IMenuItem>
): IMenuItem | undefined {
  return items.find(item => labelOf(item)?.toLowerCase() === 'open in terminal')
}

describe('worktree context menu terminal item', () => {
  it('is labelled Open in Terminal on macOS and Open in terminal elsewhere', () => {
    const originalDarwin = __DARWIN__
    try {
      Object.assign(globalThis, { __DARWIN__: true })
      const darwinItems = buildItems(() => {})
      assert.ok(
        darwinItems.some(item => labelOf(item) === 'Open in Terminal'),
        'expected an "Open in Terminal" item on macOS'
      )

      Object.assign(globalThis, { __DARWIN__: false })
      const otherItems = buildItems(() => {})
      assert.ok(
        otherItems.some(item => labelOf(item) === 'Open in terminal'),
        'expected an "Open in terminal" item on non-macOS platforms'
      )
    } finally {
      Object.assign(globalThis, { __DARWIN__: originalDarwin })
    }
  })

  it('sits after the copy path item and before the separator leading into the lock section', () => {
    const items = buildItems(() => {})
    const labels = items.map(labelOf)
    const copyPathLabel = __DARWIN__
      ? 'Copy Worktree Path'
      : 'Copy worktree path'
    const copyPathIndex = labels.indexOf(copyPathLabel)
    const terminalIndex = items.findIndex(
      item => labelOf(item)?.toLowerCase() === 'open in terminal'
    )

    assert.notStrictEqual(copyPathIndex, -1)
    assert.notStrictEqual(terminalIndex, -1)
    assert.strictEqual(terminalIndex, copyPathIndex + 1)

    const separator = items[terminalIndex + 1]
    assert.ok(
      separator !== undefined && separator.type === 'separator',
      'expected a separator immediately after the terminal item'
    )

    const lockIndex = labels.findIndex(label => label?.startsWith('Lock'))
    assert.ok(
      lockIndex > terminalIndex,
      'expected the terminal item before the lock item'
    )
  })

  it('invokes the injected onOpenInTerminal callback when the item is chosen', () => {
    let calls = 0
    const items = generateWorktreeContextMenuItems({
      path: worktreePath,
      isMainWorktree: false,
      isLocked: false,
      onOpenInTerminal: () => {
        calls += 1
      },
    })

    const terminalItem = findTerminalItem(items)
    assert.ok(terminalItem, 'expected the terminal item to be present')
    assert.strictEqual(typeof terminalItem.action, 'function')

    terminalItem.action?.()
    assert.strictEqual(calls, 1)
  })
})

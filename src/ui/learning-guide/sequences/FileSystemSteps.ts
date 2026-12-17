import { AllocationStrategy } from '../../../simulations/filesystem/FileSystemSimulation';
import { ProgressiveStep } from '../../../simulations/common/StepExecutionEngine';

export interface FileSystemStepState {
  strategy: AllocationStrategy;
  totalBlocks: number;
  blockMap: Array<string | null>;
  inode: number | null;
  indexBlock: number | null;
  dataBlocks: number[];
  activeFile: string | null;
  accessedBlock: number | null;
  note: string;
}

export function buildFileSystemSteps(
  strategy: AllocationStrategy
): Array<ProgressiveStep<FileSystemStepState, string>> {
  const emptyBlocks: Array<string | null> = Array(16).fill(null);
  const preOccupied: Array<string | null> = Array(16).fill(null);
  preOccupied[0] = '/sys';
  preOccupied[1] = '/sys';
  preOccupied[4] = '/log';

  const base: FileSystemStepState = {
    strategy,
    totalBlocks: 16,
    blockMap: emptyBlocks,
    inode: null,
    indexBlock: null,
    dataBlocks: [],
    activeFile: null,
    accessedBlock: null,
    note: 'Storage uninitialized'
  };
  const initialized: FileSystemStepState = { ...base, blockMap: [...preOccupied], note: '13 of 16 blocks free' };
  const fileCreated: FileSystemStepState = { ...initialized, activeFile: '/kernel/app.bin', note: 'Pending block allocation for /kernel/app.bin (3 blocks)' };
  const withInode: FileSystemStepState = { ...fileCreated, inode: 4, note: 'Allocated Inode #4 (rw-r--r--)' };
  const withIdx: FileSystemStepState =
    strategy === 'indexed'
      ? { ...withInode, indexBlock: 2, blockMap: preOccupied.map((v, i) => (i === 2 ? '/kernel/app.bin#idx' : v)), note: 'Allocated Index Block B2' }
      : { ...withInode, note: `${strategy.toUpperCase()} needs no separate index block` };

  const targetData = strategy === 'contiguous' ? [5, 6, 7] : [3, 5, 6];
  const withDataSelected: FileSystemStepState = { ...withIdx, dataBlocks: targetData, note: `Selected free data blocks [${targetData.join(', ')}]` };

  const afterAllocMap = [...withIdx.blockMap];
  for (const b of targetData) afterAllocMap[b] = '/kernel/app.bin';
  const allocatedState: FileSystemStepState = { ...withDataSelected, blockMap: afterAllocMap, note: `Allocated blocks [${targetData.join(', ')}] to /kernel/app.bin` };
  const accessedState: FileSystemStepState = { ...allocatedState, accessedBlock: targetData[1], note: `Read block #1 → direct jump to physical block B${targetData[1]}` };
  const deletedMap = afterAllocMap.map((v) => (v?.startsWith('/kernel/app.bin') ? null : v));
  const deletedState: FileSystemStepState = {
    ...allocatedState,
    blockMap: deletedMap,
    activeFile: null,
    inode: null,
    indexBlock: null,
    dataBlocks: [],
    accessedBlock: null,
    note: 'Deleted /kernel/app.bin and freed all allocated blocks'
  };

  return [
    { id: 'fs_1', stageKind: 'INTRODUCTION', title: `Step 1: Introduce File Storage (${strategy.toUpperCase()})`, explanation: `Learn how ${strategy} allocation maps files and Inodes onto physical disk blocks.`, visualAction: 'Prepare 16-block storage array', initialState: base, expectedState: base, durationMs: 0, isComplete: () => true, nextStepId: 'fs_2' },
    { id: 'fs_2', stageKind: 'INITIAL_STATE', title: 'Step 2: Initialize Available Disk Blocks', explanation: 'Blocks B0, B1 (/sys) and B4 (/log) are occupied; 13 blocks are free.', visualAction: 'Initialize 16-block bitmap', initialState: base, expectedState: initialized, durationMs: 320, isComplete: () => true, nextStepId: 'fs_3' },
    { id: 'fs_3', stageKind: 'SIMULATION_TASK', title: 'Step 3: Create File /kernel/app.bin', explanation: 'Request creation of a 3-block executable file /kernel/app.bin.', visualAction: 'Create directory entry /kernel/app.bin', initialState: initialized, expectedState: fileCreated, durationMs: 320, isComplete: (s) => s.activeFile !== null, nextStepId: 'fs_4' },
    { id: 'fs_4', stageKind: 'SIMULATION_TASK', title: 'Step 4: Allocate Inode #4', explanation: 'OS assigns Inode #4 to store permissions, file size, and block pointers.', visualAction: 'Allocate Inode #4', initialState: fileCreated, expectedState: withInode, durationMs: 320, isComplete: (s) => s.inode === 4, nextStepId: 'fs_5' },
    { id: 'fs_5', stageKind: 'SIMULATION_TASK', title: strategy === 'indexed' ? 'Step 5: Allocate Index Block B2' : 'Step 5: Prepare Strategy Metadata', explanation: strategy === 'indexed' ? 'Reserve Block B2 as the index block holding pointers to all data blocks.' : `${strategy.toUpperCase()} tracks ${strategy === 'contiguous' ? 'start block + length' : 'next-block pointers'}.`, visualAction: strategy === 'indexed' ? 'Mark B2 as Index Block' : 'Configure Inode pointer mode', initialState: withInode, expectedState: withIdx, durationMs: 360, isComplete: () => true, nextStepId: 'fs_6' },
    {
      id: 'fs_6',
      stageKind: 'PLAYER_ACTION',
      title: 'Step 6: Select Free Data Blocks (Player Action)',
      explanation: `Choose a valid 3-block ${strategy} set from the free disk bitmap.`,
      visualAction: 'Player confirms block selection',
      requiresPlayerAction: true,
      actionPrompt: `Click "Allocate Selected Free Blocks [${targetData.join(', ')}]" to reserve storage for /kernel/app.bin.`,
      initialState: withIdx,
      expectedState: withDataSelected,
      durationMs: 0,
      validateAction: (act) => {
        if (act === 'confirm_blocks') {
          return { valid: true, feedback: `Selected [${targetData.join(', ')}] cleanly!`, nextState: withDataSelected };
        }
        return { valid: false, feedback: 'Click "Allocate Selected Free Blocks" to reserve the free blocks.' };
      },
      isComplete: (s) => s.dataBlocks.length === 3,
      nextStepId: 'fs_7'
    },
    { id: 'fs_7', stageKind: 'SIMULATION_TASK', title: 'Step 7: Animate Block Allocation', explanation: `Write file ownership into blocks [${targetData.join(', ')}].`, visualAction: 'Color allocated data blocks', initialState: withDataSelected, expectedState: allocatedState, durationMs: 380, isComplete: (s) => s.blockMap[targetData[0]] === '/kernel/app.bin', nextStepId: 'fs_8' },
    { id: 'fs_8', stageKind: 'SIMULATION_TASK', title: 'Step 8: Update Index / Allocation Map', explanation: strategy === 'indexed' ? `Index Block B2 now points to [${targetData.join(', ')}].` : `Inode #4 records ${strategy} block layout [${targetData.join(', ')}].`, visualAction: 'Update Inode/Index block pointers', initialState: allocatedState, expectedState: allocatedState, durationMs: 320, isComplete: () => true, nextStepId: 'fs_9' },
    { id: 'fs_9', stageKind: 'SIMULATION_TASK', title: 'Step 9: File-to-Block Relationship', explanation: `File /kernel/app.bin (Inode #4) maps cleanly to [${targetData.join(', ')}].`, visualAction: 'Highlight file-to-block links', initialState: allocatedState, expectedState: allocatedState, durationMs: 320, isComplete: () => true, nextStepId: 'fs_10' },
    { id: 'fs_10', stageKind: 'SIMULATION_TASK', title: 'Step 10: Demonstrate File Access', explanation: `Reading logical block #1 jumps to physical block B${targetData[1]}.`, visualAction: `Highlight read on block B${targetData[1]}`, initialState: allocatedState, expectedState: accessedState, durationMs: 360, isComplete: (s) => s.accessedBlock !== null, nextStepId: 'fs_11' },
    { id: 'fs_11', stageKind: 'SIMULATION_TASK', title: 'Step 11: Demonstrate File Deletion', explanation: 'Unlink /kernel/app.bin from directory tree and reclaim its Inode.', visualAction: 'Mark /kernel/app.bin for deletion', initialState: accessedState, expectedState: accessedState, durationMs: 300, isComplete: () => true, nextStepId: 'fs_12' },
    { id: 'fs_12', stageKind: 'SIMULATION_TASK', title: 'Step 12: Release Allocated Blocks', explanation: 'All data blocks (and index block if used) are returned to the free bitmap.', visualAction: 'Clear freed blocks back to Free', initialState: accessedState, expectedState: deletedState, durationMs: 380, isComplete: (s) => s.activeFile === null, nextStepId: 'fs_13' },
    { id: 'fs_13', stageKind: 'RESULT', title: 'Step 13: Final Storage Utilization', explanation: 'Storage reclaimed: 3/16 blocks used (/sys, /log), 13/16 blocks free.', visualAction: 'Display final utilization summary', initialState: deletedState, expectedState: deletedState, durationMs: 0, isComplete: () => true, nextStepId: null }
  ];
}

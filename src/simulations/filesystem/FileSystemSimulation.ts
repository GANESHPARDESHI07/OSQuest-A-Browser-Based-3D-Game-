import { ISimulationEngine } from '../common/SimulationEngine';
import { SimulationEngineResult, SimulationStepEvent } from '../common/SimulationEvents';

export type AllocationStrategy = 'contiguous' | 'linked' | 'indexed';

export interface FileOperation {
  op: 'create' | 'mkdir' | 'move' | 'chmod' | 'delete';
  path: string;
  targetPath?: string;
  sizeBlocks?: number;
  permissions?: string; // e.g., 'rwxr-xr-x'
}

export interface FileEntry {
  name: string;
  path: string;
  type: 'file' | 'dir';
  inode: number;
  sizeBlocks: number;
  blocks: number[];
  indexBlock?: number;
  permissions: string;
}

export interface FileSystemInput {
  strategy: AllocationStrategy;
  totalBlocks?: number;
  operations: FileOperation[];
}

export interface FileSystemState {
  strategy: AllocationStrategy;
  totalBlocks: number;
  blockMap: Array<string | null>; // File path occupying each disk block
  files: FileEntry[];
}

export interface FileSystemMetrics {
  usedBlocks: number;
  freeBlocks: number;
  fileCount: number;
  fragmentationFragments: number;
  failedOperations: number;
  [key: string]: number | string;
}

/**
 * Deterministic File System & Disk Block Allocation Simulation Engine.
 * Supports Contiguous, Linked, and Indexed allocation, inodes, directories, and POSIX permissions.
 */
export class FileSystemSimulation
  implements ISimulationEngine<FileSystemInput, FileSystemState, FileSystemMetrics>
{
  public readonly id = 'file_system';
  public readonly name = 'File System & Inode Simulator';

  run(input: FileSystemInput): SimulationEngineResult<FileSystemState, FileSystemMetrics> {
    const totalBlocks = Math.max(8, Math.min(64, Math.floor(input.totalBlocks ?? 16)));
    const blockMap: Array<string | null> = Array(totalBlocks).fill(null);
    const files: FileEntry[] = [
      {
        name: '/',
        path: '/',
        type: 'dir',
        inode: 1,
        sizeBlocks: 0,
        blocks: [],
        permissions: 'rwxr-xr-x'
      }
    ];
    let nextInode = 2;
    let failedOperations = 0;
    const events: SimulationStepEvent<FileSystemState>[] = [];

    const cloneState = (): FileSystemState => ({
      strategy: input.strategy,
      totalBlocks,
      blockMap: [...blockMap],
      files: files.map((f) => ({ ...f, blocks: [...f.blocks] }))
    });

    const initialState = cloneState();

    input.operations.forEach((op, idx) => {
      let desc = '';
      if (op.op === 'mkdir') {
        if (files.some((f) => f.path === op.path)) {
          failedOperations++;
          desc = `mkdir failed: ${op.path} already exists`;
        } else {
          files.push({
            name: op.path.split('/').pop() || op.path,
            path: op.path,
            type: 'dir',
            inode: nextInode++,
            sizeBlocks: 0,
            blocks: [],
            permissions: op.permissions ?? 'rwxr-xr-x'
          });
          desc = `Created directory ${op.path} (inode ${nextInode - 1})`;
        }
      } else if (op.op === 'create') {
        const size = Math.max(1, Math.floor(op.sizeBlocks ?? 2));
        const allocated = this.allocateBlocks(blockMap, input.strategy, size);
        if (!allocated || files.some((f) => f.path === op.path)) {
          failedOperations++;
          desc = `create ${op.path} (${size} blocks) failed: insufficient ${input.strategy} space or duplicate`;
        } else {
          for (const b of allocated.dataBlocks) blockMap[b] = op.path;
          if (allocated.indexBlock !== undefined) blockMap[allocated.indexBlock] = `${op.path}#idx`;
          files.push({
            name: op.path.split('/').pop() || op.path,
            path: op.path,
            type: 'file',
            inode: nextInode++,
            sizeBlocks: size,
            blocks: allocated.dataBlocks,
            indexBlock: allocated.indexBlock,
            permissions: op.permissions ?? 'rw-r--r--'
          });
          desc = `Created ${op.path} via ${input.strategy} allocation: blocks [${allocated.dataBlocks.join(',')}]`;
        }
      } else if (op.op === 'chmod') {
        const entry = files.find((f) => f.path === op.path);
        if (!entry || !op.permissions) {
          failedOperations++;
          desc = `chmod failed for ${op.path}`;
        } else {
          entry.permissions = op.permissions;
          desc = `Updated permissions on ${op.path} to ${op.permissions}`;
        }
      } else if (op.op === 'move') {
        const entry = files.find((f) => f.path === op.path);
        if (!entry || !op.targetPath || files.some((f) => f.path === op.targetPath)) {
          failedOperations++;
          desc = `move ${op.path} -> ${op.targetPath ?? ''} failed`;
        } else {
          for (let i = 0; i < blockMap.length; i++) {
            if (blockMap[i] === entry.path) blockMap[i] = op.targetPath;
            if (blockMap[i] === `${entry.path}#idx`) blockMap[i] = `${op.targetPath}#idx`;
          }
          entry.path = op.targetPath;
          entry.name = op.targetPath.split('/').pop() || op.targetPath;
          desc = `Moved ${op.path} -> ${op.targetPath} (inode ${entry.inode} preserved)`;
        }
      } else if (op.op === 'delete') {
        const fIdx = files.findIndex((f) => f.path === op.path && f.path !== '/');
        if (fIdx === -1) {
          failedOperations++;
          desc = `delete failed: ${op.path} not found`;
        } else {
          const [removed] = files.splice(fIdx, 1);
          for (const b of removed.blocks) blockMap[b] = null;
          if (removed.indexBlock !== undefined) blockMap[removed.indexBlock] = null;
          desc = `Deleted ${op.path}, freed ${removed.blocks.length} data block(s)`;
        }
      }

      events.push({
        stepIndex: idx,
        time: idx,
        description: desc,
        state: cloneState()
      });
    });

    const usedBlocks = blockMap.filter((b) => b !== null).length;
    const freeBlocks = totalBlocks - usedBlocks;
    let fragmentationFragments = 0;
    for (const f of files) {
      for (let i = 1; i < f.blocks.length; i++) {
        if (f.blocks[i] !== f.blocks[i - 1] + 1) fragmentationFragments++;
      }
    }

    return {
      simulationType: this.id,
      algorithm: input.strategy,
      initialState,
      finalState: cloneState(),
      metrics: {
        usedBlocks,
        freeBlocks,
        fileCount: files.filter((f) => f.type === 'file').length,
        fragmentationFragments,
        failedOperations
      },
      events,
      explanation: `${input.strategy.toUpperCase()} allocation executed ${input.operations.length} operation(s): ${usedBlocks}/${totalBlocks} disk blocks used, ${failedOperations} failed.`
    };
  }

  private allocateBlocks(
    blockMap: Array<string | null>,
    strategy: AllocationStrategy,
    count: number
  ): { dataBlocks: number[]; indexBlock?: number } | null {
    if (strategy === 'contiguous') {
      let run = 0;
      for (let i = 0; i < blockMap.length; i++) {
        if (blockMap[i] === null) {
          run++;
          if (run === count) {
            const start = i - count + 1;
            return { dataBlocks: Array.from({ length: count }, (_, k) => start + k) };
          }
        } else {
          run = 0;
        }
      }
      return null;
    }

    const freeIndices: number[] = [];
    for (let i = 0; i < blockMap.length; i++) {
      if (blockMap[i] === null) freeIndices.push(i);
    }

    if (strategy === 'indexed') {
      if (freeIndices.length < count + 1) return null;
      const indexBlock = freeIndices[0];
      return {
        indexBlock,
        dataBlocks: freeIndices.slice(1, count + 1)
      };
    }

    // Linked allocation
    if (freeIndices.length < count) return null;
    return {
      dataBlocks: freeIndices.slice(0, count)
    };
  }
}

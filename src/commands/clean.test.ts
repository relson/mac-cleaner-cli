import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanCommand } from './clean.js';
import * as scanners from '../scanners/index.js';
import * as inquirerConfirm from '@inquirer/confirm';
import * as inquirerCheckbox from '@inquirer/checkbox';
import type { Category } from '../types.js';

vi.mock('../scanners/index.js', () => ({
  runAllScans: vi.fn(),
  getScanner: vi.fn(),
  getAllScanners: vi.fn(() => []),
}));

vi.mock('@inquirer/confirm', () => ({
  default: vi.fn(),
}));

vi.mock('@inquirer/checkbox', () => ({
  default: vi.fn(),
}));

const inquirerPrompts = {
  confirm: inquirerConfirm.default,
  checkbox: inquirerCheckbox.default,
};

const trashCategory: Category = {
  id: 'trash',
  name: 'Trash',
  group: 'Storage',
  description: 'Trash',
  safetyLevel: 'safe',
};

const downloadsCategory: Category = {
  id: 'downloads',
  name: 'Old Downloads',
  group: 'Storage',
  description: 'Downloads',
  safetyLevel: 'risky',
  safetyNote: 'May contain important files',
};

const riskyNoNoteCategory: Category = {
  id: 'ios-backups',
  name: 'iOS Backups',
  group: 'Storage',
  description: 'iOS device backups',
  safetyLevel: 'risky',
};

const largeFilesCategory: Category = {
  id: 'large-files',
  name: 'Large Files',
  group: 'Large Files',
  description: 'Large files',
  safetyLevel: 'risky',
};

describe('clean command', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return null when nothing to clean', async () => {
    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [],
      totalSize: 0,
      totalItems: 0,
    });

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({});

    expect(result).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('already clean'));

    consoleSpy.mockRestore();
  });

  it('should skip risky categories without --unsafe', async () => {
    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: downloadsCategory,
          items: [{ path: '/test', size: 1000, name: 'test.zip', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ all: true, yes: true });

    expect(result).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Skipping risky'));

    consoleSpy.mockRestore();
  });

  it('should skip risky categories without safety note', async () => {
    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: riskyNoNoteCategory,
          items: [{ path: '/test', size: 1000, name: 'backup', isDirectory: true }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ all: true, yes: true });

    expect(result).toBeNull();

    consoleSpy.mockRestore();
  });

  it('should perform dry run', async () => {
    const mockScanner = {
      category: trashCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: trashCategory,
        cleanedItems: 1,
        freedSpace: 1000,
        errors: [],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: trashCategory,
          items: [{ path: '/test', size: 1000, name: 'test', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ all: true, yes: true, dryRun: true });

    expect(result).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('DRY RUN'));

    consoleSpy.mockRestore();
  });

  it('should clean safe categories with --all --yes', async () => {
    const mockScanner = {
      category: trashCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: trashCategory,
        cleanedItems: 1,
        freedSpace: 1000,
        errors: [],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: trashCategory,
          items: [{ path: '/test', size: 1000, name: 'test', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ all: true, yes: true });

    expect(result).not.toBeNull();
    expect(result?.totalFreedSpace).toBe(1000);
    expect(mockScanner.clean).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });

  it('should cancel when user declines confirmation', async () => {
    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: trashCategory,
          items: [{ path: '/test', size: 1000, name: 'test', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (inquirerPrompts.confirm as vi.Mock).mockResolvedValue(false);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ all: true });

    expect(result).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('cancelled'));

    consoleSpy.mockRestore();
  });

  it('should return null when no items selected interactively', async () => {
    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: trashCategory,
          items: [{ path: '/test', size: 1000, name: 'test', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (inquirerPrompts.checkbox as vi.Mock).mockResolvedValue([]);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({});

    expect(result).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('No items selected'));

    consoleSpy.mockRestore();
  });

  it('should handle cleaning with errors', async () => {
    const mockScanner = {
      category: trashCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: trashCategory,
        cleanedItems: 0,
        freedSpace: 0,
        errors: ['Permission denied'],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: trashCategory,
          items: [{ path: '/test', size: 1000, name: 'test', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ all: true, yes: true });

    expect(result).not.toBeNull();
    expect(result?.totalErrors).toBe(1);

    consoleSpy.mockRestore();
  });

  it('should handle interactive selection for large-files category', async () => {
    const mockScanner = {
      category: largeFilesCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: largeFilesCategory,
        cleanedItems: 1,
        freedSpace: 1000,
        errors: [],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: largeFilesCategory,
          items: [{ path: '/test/large.bin', size: 1000, name: 'large.bin', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);
    (inquirerPrompts.checkbox as vi.Mock)
      .mockResolvedValueOnce(['large-files'])
      .mockResolvedValueOnce(['/test/large.bin']);
    (inquirerPrompts.confirm as vi.Mock).mockResolvedValue(true);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ unsafe: true });

    expect(result).not.toBeNull();
    expect(result?.totalFreedSpace).toBe(1000);

    consoleSpy.mockRestore();
  });

  it('should handle interactive selection for risky category with safetyNote', async () => {
    const mockScanner = {
      category: downloadsCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: downloadsCategory,
        cleanedItems: 1,
        freedSpace: 1000,
        errors: [],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: downloadsCategory,
          items: [{ path: '/test/file.zip', size: 1000, name: 'file.zip', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);
    (inquirerPrompts.checkbox as vi.Mock)
      .mockResolvedValueOnce(['downloads'])
      .mockResolvedValueOnce(['/test/file.zip']);
    (inquirerPrompts.confirm as vi.Mock).mockResolvedValue(true);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ unsafe: true });

    expect(result).not.toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('WARNING'));

    consoleSpy.mockRestore();
  });

  it('should skip items when none selected from risky category', async () => {
    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: largeFilesCategory,
          items: [{ path: '/test/large.bin', size: 1000, name: 'large.bin', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (inquirerPrompts.checkbox as vi.Mock)
      .mockResolvedValueOnce(['large-files'])
      .mockResolvedValueOnce([]);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({ unsafe: true });

    expect(result).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('No items selected'));

    consoleSpy.mockRestore();
  });

  it('should select safe categories by default in interactive mode', async () => {
    const mockScanner = {
      category: trashCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: trashCategory,
        cleanedItems: 1,
        freedSpace: 1000,
        errors: [],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: trashCategory,
          items: [{ path: '/test', size: 1000, name: 'test', isDirectory: false }],
          totalSize: 1000,
        },
      ],
      totalSize: 1000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);
    (inquirerPrompts.checkbox as vi.Mock).mockResolvedValue(['trash']);
    (inquirerPrompts.confirm as vi.Mock).mockResolvedValue(true);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({});

    expect(result).not.toBeNull();

    consoleSpy.mockRestore();
  });

  it('should handle ios-backups category with item selection', async () => {
    const iosCategory: Category = {
      id: 'ios-backups',
      name: 'iOS Backups',
      group: 'Storage',
      description: 'iOS device backups',
      safetyLevel: 'moderate',
    };

    const mockScanner = {
      category: iosCategory,
      scan: vi.fn(),
      clean: vi.fn().mockResolvedValue({
        category: iosCategory,
        cleanedItems: 1,
        freedSpace: 5000,
        errors: [],
      }),
    };

    (scanners.runAllScans as vi.Mock).mockResolvedValue({
      results: [
        {
          category: iosCategory,
          items: [{ path: '/test/backup', size: 5000, name: 'iPhone Backup', isDirectory: true }],
          totalSize: 5000,
        },
      ],
      totalSize: 5000,
      totalItems: 1,
    });

    (scanners.getScanner as vi.Mock).mockReturnValue(mockScanner as unknown as ReturnType<typeof scanners.getScanner>);
    (inquirerPrompts.checkbox as vi.Mock)
      .mockResolvedValueOnce(['ios-backups'])
      .mockResolvedValueOnce(['/test/backup']);
    (inquirerPrompts.confirm as vi.Mock).mockResolvedValue(true);

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await cleanCommand({});

    expect(result).not.toBeNull();
    expect(result?.totalFreedSpace).toBe(5000);

    consoleSpy.mockRestore();
  });
});

import fs from 'fs';
import path from 'path';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

export interface FileReference {
  table: string;
  id: number;
  name: string;
}

export interface DeleteFileResult {
  deleted: boolean;
  reason?: 'referenced' | 'not_found' | 'error';
  references: FileReference[];
  message: string;
}

/**
 * 规范化文件相对路径，提取如 "/uploads/images/xxx.png"
 */
export function normalizeFileUrl(url: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  const match = trimmed.match(/\/uploads\/[^\s"')]+/i);
  if (match) return match[0];
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * 查找指定文件 URL 是否被其它业务数据引用
 */
export async function findFileReferences(
  fileUrl: string,
  excludeContext?: { table: string; id: number }
): Promise<FileReference[]> {
  const normUrl = normalizeFileUrl(fileUrl);
  if (!normUrl || !normUrl.includes('/uploads/')) {
    return [];
  }

  const results: FileReference[] = [];

  try {
    // 1. 证件库 FamilyFile
    const files = await prisma.familyFile.findMany({
      where: {
        fileUrl: { contains: normUrl },
        ...(excludeContext?.table === 'FamilyFile' ? { id: { not: excludeContext.id } } : {}),
      },
      select: { id: true, name: true },
    });
    for (const f of files) {
      results.push({ table: 'FamilyFile', id: f.id, name: `证件文件: ${f.name}` });
    }

    // 2. 资产 FamilyAsset (pics 字段)
    const assets = await prisma.familyAsset.findMany({
      where: {
        pics: { contains: normUrl },
        ...(excludeContext?.table === 'FamilyAsset' ? { id: { not: excludeContext.id } } : {}),
      },
      select: { id: true, name: true },
    });
    for (const a of assets) {
      results.push({ table: 'FamilyAsset', id: a.id, name: `家庭资产: ${a.name}` });
    }

    // 3. 记账记录 AccountingRecord (pics 字段)
    const records = await prisma.accountingRecord.findMany({
      where: {
        pics: { contains: normUrl },
        ...(excludeContext?.table === 'AccountingRecord' ? { id: { not: excludeContext.id } } : {}),
      },
      select: { id: true, remark: true },
    });
    for (const r of records) {
      results.push({ table: 'AccountingRecord', id: r.id, name: `记账记录: ${r.remark || '支出/收入'}` });
    }

    // 4. 用户头像 User (avatar 字段)
    const users = await prisma.user.findMany({
      where: {
        avatar: { contains: normUrl },
        ...(excludeContext?.table === 'User' ? { id: { not: excludeContext.id } } : {}),
      },
      select: { id: true, nickname: true },
    });
    for (const u of users) {
      results.push({ table: 'User', id: u.id, name: `用户头像: ${u.nickname}` });
    }

    // 5. 实体元信息 Entity (meta 字段包含图片或属性)
    const entities = await prisma.entity.findMany({
      where: {
        meta: { contains: normUrl },
        ...(excludeContext?.table === 'Entity' ? { id: { not: excludeContext.id } } : {}),
      },
      select: { id: true, name: true, type: true },
    });
    for (const e of entities) {
      results.push({ table: 'Entity', id: e.id, name: `实体(${e.type}): ${e.name}` });
    }

    // 6. 家庭动态日志 FamilyLog (pics 字段)
    const logs = await prisma.familyLog.findMany({
      where: {
        pics: { contains: normUrl },
        ...(excludeContext?.table === 'FamilyLog' ? { id: { not: excludeContext.id } } : {}),
      },
      select: { id: true, title: true },
    });
    for (const l of logs) {
      results.push({ table: 'FamilyLog', id: l.id, name: `家庭日志: ${l.title}` });
    }
  } catch (err) {
    logger.error(`Error finding file references for ${normUrl}: ${err}`);
  }

  return results;
}

/**
 * 物理磁盘路径安全解析（防止路径遍历漏洞）
 */
export function resolveDiskFilePath(fileUrl: string): string | null {
  const normUrl = normalizeFileUrl(fileUrl);
  if (!normUrl || !normUrl.startsWith('/uploads/')) return null;

  const rel = normUrl.replace(/^\/uploads\//, '');
  const rootUploads = path.resolve(process.cwd(), 'uploads');
  const targetPath = path.resolve(rootUploads, rel);

  // 安全检查：确保目标路径在 uploads 目录内
  if (!targetPath.startsWith(rootUploads)) {
    logger.warn(`Security warning: Path traversal attempt with ${fileUrl}`);
    return null;
  }

  return targetPath;
}

/**
 * 安全删除物理磁盘文件：
 * 只有当且仅当该文件未被其它业务数据引用时才执行物理 unlink；
 * 若被其它数据引用，则保留磁盘文件，并返回引用列表及友好提示。
 */
export async function safeDeleteDiskFile(
  fileUrl: string,
  excludeContext?: { table: string; id: number }
): Promise<DeleteFileResult> {
  const normUrl = normalizeFileUrl(fileUrl);
  if (!normUrl) {
    return { deleted: false, reason: 'not_found', references: [], message: '文件地址为空' };
  }

  // 1. 跨表检查引用
  const references = await findFileReferences(normUrl, excludeContext);
  if (references.length > 0) {
    const refNames = references.slice(0, 3).map((r) => r.name).join('、');
    const extra = references.length > 3 ? ` 等共 ${references.length} 处` : '';
    return {
      deleted: false,
      reason: 'referenced',
      references,
      message: `检测到该文件还被「${refNames}${extra}」引用，已安全保留磁盘文件。`,
    };
  }

  // 2. 无其它引用，安全从磁盘删除
  const diskPath = resolveDiskFilePath(normUrl);
  if (!diskPath || !fs.existsSync(diskPath)) {
    return {
      deleted: true,
      references: [],
      message: '数据库记录已清理（磁盘物理文件不存在或已被清除）',
    };
  }

  try {
    fs.unlinkSync(diskPath);
    logger.info(`Successfully unlinked exclusive file from disk: ${diskPath}`);
    return {
      deleted: true,
      references: [],
      message: '关联的磁盘物理文件已安全彻底清理',
    };
  } catch (err) {
    logger.error(`Failed to unlink file ${diskPath}: ${err}`);
    return {
      deleted: false,
      reason: 'error',
      references: [],
      message: '磁盘文件删除时发生 IO 错误',
    };
  }
}

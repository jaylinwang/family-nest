import { Redis as UpstashRedis } from '@upstash/redis';
import { createClient, type RedisClientType } from 'redis';
import fs from 'fs/promises';
import path from 'path';
import { createDefaultWalletData, normalizeWalletData } from './default-data';
import type { StorageMode, UserRole, WalletData, WalletSnapshot } from './types';

const CURRENT_KEY = 'family-nest:wallet:current:v2';
const HISTORY_KEY = 'family-nest:wallet:history:v2';
const MAX_HISTORY = 20;

interface LocalStoreFile {
  current: WalletData;
  history: WalletSnapshot[];
}

function getDataFilePath(): string {
  if (process.env.DATA_FILE_PATH?.trim()) {
    return path.resolve(process.env.DATA_FILE_PATH.trim());
  }
  return path.join(process.cwd(), '.family-nest-data.json');
}

function getUpstashClient(): UpstashRedis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new UpstashRedis({ url, token });
}

let tcpRedisClient: RedisClientType | null = null;
let tcpRedisConnecting: Promise<RedisClientType> | null = null;

async function getTcpRedisClient(): Promise<RedisClientType | null> {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (tcpRedisClient?.isOpen) return tcpRedisClient;
  if (!tcpRedisConnecting) {
    const client = createClient({ url }) as RedisClientType;
    client.on('error', (err) => {
      console.error('[family-nest:redis] connection error:', err);
    });
    tcpRedisConnecting = client
      .connect()
      .then(() => {
        tcpRedisClient = client;
        return client;
      })
      .finally(() => {
        tcpRedisConnecting = null;
      });
  }
  return tcpRedisConnecting;
}

/**
 * 自动探测存储模式：
 * 1. 配置了 Upstash REST -> upstash（推荐 Vercel 免费持久化）
 * 2. 配置了 REDIS_URL -> redis（Docker / 自建 Redis）
 * 3. 配置了 DATA_FILE_PATH 或非 Vercel/无服务器环境 -> file（NAS / 本地）
 * 4. 在 Vercel 上未配置任何数据库，或显式开启 DEMO 模式 -> browser（纯浏览器 LocalStorage）
 */
export function getStorageMode(): StorageMode {
  if (
    process.env.NEXT_PUBLIC_DEMO_MODE === '1' ||
    process.env.NEXT_PUBLIC_BROWSER_ONLY === '1'
  ) {
    return 'browser';
  }
  if (getUpstashClient()) return 'upstash';
  if (process.env.REDIS_URL) return 'redis';
  if (process.env.DATA_FILE_PATH?.trim()) return 'file';
  if (process.env.VERCEL === '1') return 'browser';
  return 'file';
}

async function readLocalStore(): Promise<LocalStoreFile> {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStoreFile>;
    return {
      current: parsed.current ? normalizeWalletData(parsed.current) : createDefaultWalletData(),
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return {
      current: createDefaultWalletData(),
      history: [],
    };
  }
}

async function writeLocalStore(store: LocalStoreFile): Promise<void> {
  const filePath = getDataFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(store, null, 2), 'utf8');
}

export async function loadWalletData(): Promise<WalletData> {
  const mode = getStorageMode();
  if (mode === 'browser') {
    return createDefaultWalletData();
  }

  if (mode === 'upstash') {
    const upstash = getUpstashClient()!;
    const existing = await upstash.get<unknown>(CURRENT_KEY);
    if (existing) {
      return normalizeWalletData(existing);
    }
    const initial = createDefaultWalletData();
    await upstash.set(CURRENT_KEY, initial);
    return initial;
  }

  if (mode === 'redis') {
    const tcpRedis = await getTcpRedisClient();
    if (tcpRedis) {
      const raw = await tcpRedis.get(CURRENT_KEY);
      if (raw) {
        return normalizeWalletData(JSON.parse(raw));
      }
      const initial = createDefaultWalletData();
      await tcpRedis.set(CURRENT_KEY, JSON.stringify(initial));
      return initial;
    }
  }

  const local = await readLocalStore();
  return local.current;
}

export async function saveWalletData(
  nextData: WalletData,
  actor: UserRole,
  summary = '更新账本'
): Promise<WalletData> {
  const stamped: WalletData = {
    ...normalizeWalletData(nextData, nextData.onboardingDone),
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };

  const mode = getStorageMode();
  if (mode === 'browser') {
    return stamped;
  }

  if (mode === 'upstash') {
    const upstash = getUpstashClient()!;
    const prev = await upstash.get<unknown>(CURRENT_KEY);
    if (prev) {
      const snap: WalletSnapshot = {
        id: 'snap_' + Date.now(),
        savedAt: new Date().toISOString(),
        savedBy: actor,
        summary,
        data: normalizeWalletData(prev),
      };
      await upstash.lpush(HISTORY_KEY, snap);
      await upstash.ltrim(HISTORY_KEY, 0, MAX_HISTORY - 1);
    }
    await upstash.set(CURRENT_KEY, stamped);
    return stamped;
  }

  if (mode === 'redis') {
    const tcpRedis = await getTcpRedisClient();
    if (tcpRedis) {
      const prevRaw = await tcpRedis.get(CURRENT_KEY);
      if (prevRaw) {
        const prev = normalizeWalletData(JSON.parse(prevRaw));
        const snap: WalletSnapshot = {
          id: 'snap_' + Date.now(),
          savedAt: new Date().toISOString(),
          savedBy: actor,
          summary,
          data: prev,
        };
        await tcpRedis.lPush(HISTORY_KEY, JSON.stringify(snap));
        await tcpRedis.lTrim(HISTORY_KEY, 0, MAX_HISTORY - 1);
      }
      await tcpRedis.set(CURRENT_KEY, JSON.stringify(stamped));
      return stamped;
    }
  }

  const local = await readLocalStore();
  const snap: WalletSnapshot = {
    id: 'snap_' + Date.now(),
    savedAt: new Date().toISOString(),
    savedBy: actor,
    summary,
    data: local.current,
  };
  local.history = [snap, ...local.history].slice(0, MAX_HISTORY);
  local.current = stamped;
  await writeLocalStore(local);
  return stamped;
}

export async function listWalletHistory(): Promise<WalletSnapshot[]> {
  const mode = getStorageMode();
  if (mode === 'browser') return [];

  if (mode === 'upstash') {
    const upstash = getUpstashClient()!;
    const items = await upstash.lrange<WalletSnapshot>(HISTORY_KEY, 0, MAX_HISTORY - 1);
    return Array.isArray(items) ? items : [];
  }

  if (mode === 'redis') {
    const tcpRedis = await getTcpRedisClient();
    if (tcpRedis) {
      const rawItems = await tcpRedis.lRange(HISTORY_KEY, 0, MAX_HISTORY - 1);
      return rawItems
        .map((s) => {
          try {
            return JSON.parse(s) as WalletSnapshot;
          } catch {
            return null;
          }
        })
        .filter((x): x is WalletSnapshot => x !== null);
    }
  }

  const local = await readLocalStore();
  return local.history;
}

export async function restoreWalletSnapshot(
  snapshotId: string,
  actor: UserRole
): Promise<WalletData | null> {
  const history = await listWalletHistory();
  const target = history.find((h) => h.id === snapshotId);
  if (!target) return null;
  return saveWalletData(target.data, actor, `回滚到 ${target.savedAt.slice(0, 16)}`);
}

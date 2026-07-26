import NodeCache from 'node-cache';
import { config } from '../config';

// Separate caches for different data types with different TTLs
export const stakerCache = new NodeCache({
  stdTTL: config.cache.stakerTtl,
  checkperiod: 60,
  useClones: false,
});

export const disputeCache = new NodeCache({
  stdTTL: config.cache.disputeTtl,
  checkperiod: 30,
  useClones: false,
});

export const subgraphCache = new NodeCache({
  stdTTL: 120, // 2 minutes for subgraph data
  checkperiod: 30,
  useClones: false,
});

// Helper function to get or set cache
export async function getOrSet<T>(
  cache: NodeCache,
  key: string,
  fetchFn: () => Promise<T>,
  ttl?: number
): Promise<T> {
  const cached = cache.get<T>(key);
  if (cached !== undefined) {
    return cached;
  }

  const value = await fetchFn();
  if (ttl !== undefined) {
    cache.set(key, value, ttl);
  } else {
    cache.set(key, value);
  }
  return value;
}

// Clear all caches
export function clearAllCaches(): void {
  stakerCache.flushAll();
  disputeCache.flushAll();
  subgraphCache.flushAll();
}

// Get cache stats
export function getCacheStats() {
  return {
    staker: stakerCache.getStats(),
    dispute: disputeCache.getStats(),
    subgraph: subgraphCache.getStats(),
  };
}

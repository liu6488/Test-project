/**
 * 确定性随机：PRD 6.4 要求相同 theme+seed 生成相同题目集合与顺序。
 * Mulberry32 是业界公开的 32 位 PRNG；FNV-1a 用于把字符串种子散列成整数。
 * 二者均为标准算法，可独立交叉验证，不依赖任何第三方包。
 */

/** Mulberry32：返回一个每次调用产出 [0,1) 的确定性随机函数。 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** FNV-1a 32 位散列：把任意字符串（如 theme+seed 组合）稳定映射为整数种子。 */
export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

/** Fisher-Yates 洗牌：使用传入的确定性 rng，保持可复现。返回新数组，不改原数组。 */
export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

/** 从 URL 解析 seed 参数：合法整数直接用，其余返回 null（由调用方生成随机种子）。 */
export function parseSeed(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') return null
  const n = Number(raw)
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return null
  return n >>> 0
}

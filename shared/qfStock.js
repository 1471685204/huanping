/**
 * 库存计算（APP 与后台共用）
 *
 * 有规格（skus）的产品：每个规格单独有 stock / locked；
 * 产品上的 stock / locked 是各规格之和，后台「库存管理」继续按产品看总数。
 * 没有规格的产品（旧数据）：直接用产品上的 stock / locked。
 *
 * 订单行、订单库行上用 skuId 记录选的是哪个规格。
 */
// 2026-12-04 起规格至少一项：原来无规格的产品迁成了一条规格 s1；
// 旧订单库 / 订单行的 skuId 是空串，只有一条规格时就当作这一条，库存、价格才对得上
export const skuOf = (p, skuId) => {
  if (!p?.skus?.length) return null
  if (!skuId) return p.skus.length === 1 ? p.skus[0] : null
  return p.skus.find((s) => s.id === skuId) || null
}

/** 可用库存 = 实际库存 - 锁定 */
export const availOf = (p, skuId) => {
  const t = skuOf(p, skuId) || p
  return t ? t.stock - (t.locked || 0) : 0
}

/**
 * 规格库存状态（12-07 统一：顶部「库存不足」按钮、库存管理列表、统计卡片都用这一个）
 * out 无货：可用 ≤ 0；low 库存预警：设了预警值且可用低于预警值；ok 正常
 * 「库存不足」= out + low
 * @param {{ stock: number, locked?: number, warn?: number }} k 规格
 * @returns {'out'|'low'|'ok'}
 */
export const stockState = (k) => {
  const avail = (k?.stock || 0) - (k?.locked || 0)
  if (avail <= 0) return 'out'
  return k.warn > 0 && avail < k.warn ? 'low' : 'ok'
}

/** 锁定 / 释放（qty 为负数即释放）：下单、改单、取消、驳回 */
export const lockStock = (p, skuId, qty) => {
  const s = skuOf(p, skuId)
  if (s) s.locked = (s.locked || 0) + qty
  p.locked = (p.locked || 0) + qty
}

/** 出库：实际库存和锁定同时减少 */
export const shipStock = (p, skuId, qty) => {
  const s = skuOf(p, skuId)
  if (s) {
    s.stock -= qty
    s.locked = (s.locked || 0) - qty
  }
  p.stock -= qty
  p.locked = (p.locked || 0) - qty
}

/** 入库：加到指定规格；不指定规格时加到产品上 */
export const addStock = (p, skuId, qty) => {
  const s = skuOf(p, skuId)
  if (s) s.stock += qty
  p.stock += qty
}

/** 单价：有颜色款式时按颜色定价（业务确认：不同颜色可以不同价） */
export const unitPrice = (p, skuId, level) => {
  const t = skuOf(p, skuId) || p
  return level === 'vip' ? t.priceVip : t.priceNormal
}

/** 默认包装选项（通用字段 product.pack.type）；后台也可以手填其它 */
export const PACK_TYPES = ['中性白盒', '彩盒', 'PE 透明袋', '吸塑', '无包装']

// @ts-nocheck
/**
 * 订单商品展示用：按商品分组、判断定制要求是否全单统一
 * 订单详情和打印单共用，订单数据结构不变（order.items 仍是一行一个规格）
 */

// 定制要求相关字段：这些都一样，就算「要求相同」
const REQ_KEYS = ['logoOn', 'logoImg', 'boxOn', 'boxImg', 'bagOn', 'bagReq', 'remark', 'shipDate']
const reqKey = (i) => JSON.stringify(REQ_KEYS.map((k) => i[k] || ''))

/** 这一行有没有任何定制要求 */
export const hasReq = (i) => !!(i.logoOn || i.boxOn || i.bagOn || i.remark || i.shipDate)

/** 几行的定制要求是否完全一样 */
export const sameReq = (rows) => rows.length > 0 && rows.every((r) => reqKey(r) === reqKey(rows[0]))

/**
 * 全单统一要求：所有规格要求完全一样且确实有要求时，返回第一行（当作统一要求展示）；否则 null
 * 客户在 APP 确认订单页用「整批统一要求」填的就是这种
 * @param items order.items
 */
export const commonReq = (items) => (items.length > 1 && sameReq(items) && hasReq(items[0]) ? items[0] : null)

/**
 * 按商品（pid）分组，保持下单顺序；每组带件数合计、金额合计
 * @param items order.items
 * @returns [{ pid, code, name, rows, qty, amount, sameReq }]
 */
export const groupItems = (items) => {
  const map = new Map()
  items.forEach((i) => {
    if (!map.has(i.pid)) map.set(i.pid, { pid: i.pid, code: i.code, name: i.name, rows: [] })
    map.get(i.pid).rows.push(i)
  })
  return [...map.values()].map((g) => ({
    ...g,
    qty: g.rows.reduce((a, r) => a + r.qty, 0),
    amount: +g.rows.reduce((a, r) => a + r.amount, 0).toFixed(2),
    sameReq: sameReq(g.rows)
  }))
}

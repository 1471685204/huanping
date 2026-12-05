/**
 * 商品 ID / SKU ID（2026-12-05 用户定，只在后台显示，APP 不显示）
 *
 * - 商品 ID p.gid：8 位数字，从 10000001 起按顺序发，存在 db.goodsSeq；新增商品保存时生成，之后不变、不复用
 * - SKU ID k.sid：商品 ID + 3 位规格序号，如 10000001001；每个商品从 001 起按顺序发（p.sidSeq），删掉的不复用
 * - 货号 code 是业务填的编码（可改）；商品 ID 是系统生成的（不可改），两者都保留
 * - 内部关联仍用 p.id / k.id（订单、订单库、路由都在用），gid / sid 只用来显示和搜索
 * - 订单行下单时记下 gid / sid，商品删了也能查
 */

const GID_START = 10000000

/**
 * 给一个商品补 SKU ID：已有且不重复的不动；没有或重复的按 p.sidSeq 往后发
 * p.sidSeq 记这个商品发到第几号，删掉的规格号不复用
 */
export const fillSkuIds = (p) => {
  if (!p.gid) return
  // sidVer 不是 2 = 还没按这套规则发过号（12-05 头两版按规格内部 id 推算，号码不连续）：清掉从 001 重发一次
  // 12-05 当天才开始有 SKU ID，还没人用它对账，重发不影响业务
  if (p.sidVer !== 2) {
    ;(p.skus || []).forEach((k) => delete k.sid)
    p.sidSeq = 0
    p.sidVer = 2
  }
  const seqOf = (sid) => Number(String(sid).slice(p.gid.length)) || 0
  const used = new Set()
  const keep = (p.skus || []).map((k) => {
    const ok = k.sid && String(k.sid).startsWith(p.gid) && String(k.sid).length === p.gid.length + 3 && !used.has(k.sid)
    if (ok) used.add(k.sid)
    return ok
  })
  let max = Math.max(p.sidSeq || 0, ...[...used].map(seqOf))
  // 新规格一律往后发号（不按规格内部 id 推算，避免和删掉的规格撞号）
  ;(p.skus || []).forEach((k, i) => {
    if (keep[i]) return
    k.sid = `${p.gid}${String(++max).padStart(3, '0')}`
    used.add(k.sid)
  })
  p.sidSeq = max
}

/**
 * 给商品发商品 ID（已有的不动），并补 SKU ID
 * @param {object} db 共用数据（用 db.goodsSeq 记已发到第几号）
 * @param {object} p 商品
 */
export const assignIds = (db, p) => {
  if (!p.gid) {
    const used = (db.products || []).reduce((m, x) => Math.max(m, Number(x.gid) || 0), GID_START)
    db.goodsSeq = Math.max(db.goodsSeq || GID_START, used) + 1
    p.gid = String(db.goodsSeq)
  }
  fillSkuIds(p)
  return p
}

/**
 * 存量数据补号：没有 ID 的商品按原来的顺序（id 从小到大）发号；订单行补上下单商品的 gid / sid
 * @returns {boolean} 有没有改动（服务端据此决定要不要写回文件）
 */
export const backfillIds = (db) => {
  let changed = false
  // goodsSeq 要在顶层存在，前端同步才会把它提交回来（只提交服务端已有的字段）
  if (db.goodsSeq === undefined) {
    db.goodsSeq = (db.products || []).reduce((m, x) => Math.max(m, Number(x.gid) || 0), GID_START)
    changed = true
  }
  const ps = [...(db.products || [])].sort((a, b) => a.id - b.id)
  ps.forEach((p) => {
    const before = JSON.stringify([p.gid, p.sidSeq, (p.skus || []).map((k) => k.sid)])
    assignIds(db, p)
    if (JSON.stringify([p.gid, p.sidSeq, (p.skus || []).map((k) => k.sid)]) !== before) changed = true
  })
  // 订单行跟商品当前的 ID 对齐（商品删了就保留订单行上原来记的）
  ;(db.orders || []).forEach((o) => (o.items || []).forEach((i) => {
    const p = (db.products || []).find((x) => x.id === i.pid)
    if (!p) return
    const k = (p.skus || []).find((x) => x.id === i.skuId) || (p.skus?.length === 1 ? p.skus[0] : null)
    if (i.gid !== p.gid || (k && i.sid !== k.sid)) {
      i.gid = p.gid
      if (k) i.sid = k.sid
      changed = true
    }
  }))
  return changed
}

/**
 * 运费模板（APP 与后台共用）—— 2026-12-04 用户定「按国家设运费」，做法照速卖通 / 阿里国际站的运费模板：
 * 先在后台「运费模板」里按国家配好，再给每个产品选一个模板；APP 按客户所在国家取对应运费。
 *
 * db.shipTemplates：[{ id, name, from 发货地, def: { perPiece, minFee } 没单独列的国家用这个,
 *                     rules: [{ country, perPiece, minFee, noShip 该国不发货 }] }]
 * product.shipTpl：选用的模板 id；没选就不算运费（旧数据的 product.ship 仍兼容）
 * 金额都是人民币，数量 × 每个运费，低于起步价按起步价
 */

/**
 * 取某个产品发往某个国家的运费规则
 * @param {object} state 共用状态（含 shipTemplates）
 * @param {object} p 产品
 * @param {string} country 客户所在国家；空串时用默认运费
 * @returns {{ from: string, perPiece: number, minFee: number, noShip: boolean, tplName: string } | null} 没有运费返回 null
 */
export function shipRule(state, p, country) {
  if (!p) return null
  const tpl = p.shipTpl ? (state?.shipTemplates || []).find((t) => t.id === p.shipTpl) : null
  if (tpl) {
    const r = (tpl.rules || []).find((x) => x.country === country)
    const v = r || tpl.def || { perPiece: 0, minFee: 0 }
    return { from: tpl.from || '', perPiece: +v.perPiece || 0, minFee: +v.minFee || 0, noShip: !!r?.noShip, tplName: tpl.name }
  }
  // 旧数据：产品上直接存的 ship（不分国家）
  if (p.ship && (p.ship.perPiece || p.ship.minFee)) return { from: p.ship.from || '', perPiece: +p.ship.perPiece || 0, minFee: +p.ship.minFee || 0, noShip: false, tplName: '' }
  return null
}

/**
 * 运费金额（人民币）
 * @returns {number} 不发货或没有运费时返回 0（不发货另外用 shipRule().noShip 判断）
 */
export function shipFeeOf(state, p, country, qty) {
  const r = shipRule(state, p, country)
  if (!r || r.noShip || !qty) return 0
  return Math.max(r.minFee, +(qty * r.perPiece).toFixed(2))
}

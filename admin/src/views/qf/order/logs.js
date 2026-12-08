/**
 * 订单操作记录的分类（12-07 用户定：操作记录不常驻页面，收进抽屉；中途出状况的单独标出来）
 * 正常流程（提交、审核通过、出库、发货、物流更新）看顶部进度条就够；
 * 下面这几种是「中途出状况」，客户来问为什么改价、少发货时要查，在订单号旁边提示次数、抽屉里标橙
 */
export const ABNORMAL = [
  { key: 'edit', label: '改单', kw: '修改订单' },
  { key: 'back', label: '退回待审核', kw: '退回待审核' },
  { key: 'undo', label: '撤销出库', kw: '撤销出库' },
  { key: 'rest', label: '结束剩余', kw: '结束剩余' },
  { key: 'reject', label: '驳回', kw: '驳回订单' },
  { key: 'cancel', label: '取消', kw: '取消订单' }
]

/**
 * 一条记录属于哪种状况，正常流程返回 null
 * @param {{ text: string }} l 操作记录
 */
export const abnormalOf = (l) => {
  // 去掉开头的「[管理员] 」再按开头匹配：记录里拼了用户填的原因、物流说明，整句搜会误判（如原因写了「修改订单」）
  const body = String(l?.text || '').replace(/^\[.+?\]\s*/, '')
  return ABNORMAL.find((a) => body.startsWith(a.kw)) || null
}

/**
 * 订单号旁边的提示文字，如「含改单 2 次、撤销出库 1 次」；没出过状况返回空串
 * @param {Array<{ text: string }>} logs 操作记录
 */
export const abnormalSummary = (logs) =>
  ABNORMAL.map((a) => ({ a, n: (logs || []).filter((l) => abnormalOf(l)?.key === a.key).length }))
    .filter((x) => x.n)
    .map((x) => `${x.a.label} ${x.n} 次`)
    .join('、')

/**
 * 订单出库 / 发货（APP 与后台、mock 服务端共用）
 *
 * 2026-12-05 用户定：支持分批出库、分批发货。
 * - 订单行 item.shipped：这一行已出库的数量（没有就是 0）
 * - 订单 o.shipments：出库单列表，仓库每点一次「确认出库」生成一张
 *   { no 订单编号-序号, time, by, items:[{ id 订单行 id, qty }], photos 出库/装箱照片, boxes 箱数, weight 毛重 kg, note 给客户的说明, logistics 发货信息 | null }
 * - o.shipSeq：出库单序号，撤销后不复用
 * - 不叫「批次」：「一次下单 = 一个批次」已经用在对账上
 *
 * 订单状态（键名沿用旧的）：
 * pending 待审核 → approved 待出库 → partial 部分出库 → shipped 已出库 → sent 已发货
 * 另有 cancelled 已取消、rejected 已驳回
 */

/** 这一行还没出库的数量 */
export const leftOf = (i) => i.qty - (i.shipped || 0)
/** 整单已出库 / 订购总数 */
export const shippedQty = (o) => (o.items || []).reduce((a, i) => a + (i.shipped || 0), 0)
export const orderQty = (o) => (o.items || []).reduce((a, i) => a + i.qty, 0)
/** 出库单合计数量 */
export const shipmentQty = (sh) => (sh.items || []).reduce((a, x) => a + x.qty, 0)

/**
 * 按出库情况重算状态（只在 待出库 / 部分出库 / 已出库 / 已发货 之间变）
 * 全部出库且每张出库单都填了发货信息 = 已发货
 */
export const refreshShipStatus = (o) => {
  if (!['approved', 'partial', 'shipped', 'sent'].includes(o.status)) return
  const done = shippedQty(o)
  const total = orderQty(o)
  const list = o.shipments || []
  if (!done) o.status = 'approved'
  else if (done < total) o.status = 'partial'
  else o.status = list.every((sh) => sh.logistics) ? 'sent' : 'shipped'
}

/**
 * 旧订单（SCHEMA 35 前）转成出库单结构：
 * 已出库 / 已发货的旧订单整单算一张出库单，原 o.logistics 挪到出库单上，装箱照片挪到出库单 photos
 */
export const normalizeOrder = (o) => {
  if (Array.isArray(o.shipments)) return o
  const old = ['shipped', 'sent'].includes(o.status)
  o.items.forEach((i) => (i.shipped = old ? i.qty : 0))
  o.shipments = []
  o.shipSeq = 0
  if (old) {
    const out = (o.logs || []).find((l) => l.text.includes('出库完成'))
    const lg = o.logistics ? { ...o.logistics } : null
    const photos = lg?.photos || []
    if (lg) delete lg.photos
    o.shipSeq = 1
    o.shipments.push({
      no: `${o.no}-1`, time: out?.time || o.time, by: '仓库',
      items: o.items.map((i) => ({ id: i.id, qty: i.qty })),
      photos, boxes: null, weight: null, note: out?.note || '', logistics: lg
    })
  }
  delete o.logistics
  return o
}

/**
 * 物流登记与物流轨迹（APP、后台共用）—— 2026-12-05 用户定：海运、快递都有，谁手上有单号谁填
 *
 * 一张出库单 sh 上：
 * - sh.mode：sea 海运（货交货代，船开后才有提单号）/ express 快递·空运（快递员取件就有运单号）
 * - sh.handover：交接记录 { carrier 货代或快递公司, date 交货日期, inNo 入仓单号（海运选填）, photos, by, time }
 *   有了 handover 而还没 logistics = 「已交货代，待开船」
 * - sh.logistics：发货信息（沿用旧字段，有它 = 这张出库单已发货；订单状态、撤销出库、APP 都按它判断）
 *   { forwarder 货代/快递公司, billNo 提单号/运单号, containerNo 柜号, etd, eta, bills 提单扫描件, remark }
 * - sh.track：物流轨迹 [{ time, node, text, by }]，交接、补提单、更新节点都往里追加，后台和 APP 按时间倒序回显
 *
 * 流程：
 * - 快递：仓库交接时填快递公司 + 运单号 → 直接写 logistics（已发货）
 * - 海运：仓库交接时填货代 + 交货日期 → 写 handover（已交货代）；业务员拿到提单号后补填 → 写 logistics（已发货）
 * - 之后谁都可以追加节点：已开船、已到港、清关中、已提货等，写进 track
 */

/** 运输方式 */
export const MODES = { sea: '海运', express: '快递 / 空运' }

/** 常用快递（可手填其它） */
export const EXPRESS = ['DHL', 'FedEx', 'UPS', 'TNT', '顺丰国际', 'EMS']

/**
 * 可追加的物流节点（海运、快递各一套），done 表示走到这一步就结束了
 * 第一个节点由交接 / 补提单自动写，这里列的是之后手动更新的
 */
export const NODES = {
  sea: ['已装柜', '已开船', '中转', '已到港', '清关中', '已清关', '客户已提货'],
  express: ['运输中', '到达目的国', '清关中', '派送中', '已签收']
}
export const DONE_NODES = ['客户已提货', '已签收']

const pad = (n) => String(n).padStart(2, '0')
export const nowStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/**
 * 出库单的物流阶段（后台标签、APP 状态都用这个）
 * @returns {{ key: 'wait'|'handed'|'sent'|'done', text: string, type: string }}
 *   wait 待交接（刚出库）/ handed 已交货代待开船（海运）/ sent 已发货（有单号）/ done 已签收·已提货
 */
export function stageOf(sh) {
  const last = (sh.track || [])[sh.track?.length - 1]
  if (sh.logistics && last && DONE_NODES.includes(last.node)) return { key: 'done', text: last.node, type: 'success' }
  if (sh.logistics) return { key: 'sent', text: last?.node && last.node !== '已发货' ? last.node : '已发货', type: 'success' }
  if (sh.handover) return { key: 'handed', text: '已交货代，待开船', type: 'primary' }
  // 12-07 用户：「交接」改叫「登记物流」
  return { key: 'wait', text: '待登记物流', type: 'warning' }
}

/**
 * 轨迹倒序（最新的在上，后台和 APP 回显用）：按登记顺序倒过来，不按时间排序——
 * 节点日期可以补填（比如今天才登记前天开船），按日期排会把后登记的节点排到前面去，和实际进度对不上
 * 没有 track 的旧数据按 logistics 补一条
 */
export function trackOf(sh) {
  const list = [...(sh.track || [])]
  if (!list.length && sh.logistics) list.push({ time: sh.time, node: '已发货', text: `${sh.logistics.forwarder} 提单号 / 运单号 ${sh.logistics.billNo}`, by: '' })
  return list.reverse()
}

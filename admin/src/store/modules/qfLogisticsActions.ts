// @ts-nocheck
/**
 * 物流登记的写操作（12-05 用户定：海运、快递都有，谁手上有单号谁填）—— 规则见 shared/qfLogistics.js
 * 从 qfDemo.ts 拆出来（那个文件快 500 行了），由 qfDemo store 调用 logisticsActions(ctx) 挂上
 */
import { refreshShipStatus } from '../../../../shared/qfOrder'
import { MODES, nowStr } from '../../../../shared/qfLogistics'

/**
 * @param ctx { roleName 当前演示角色名, log(o, text, note) 写操作记录, notify(o, title, note) 给客户发消息 }
 */
export function logisticsActions(ctx) {
  const shOf = (o, shNo) => {
    const sh = (o.shipments || []).find((x) => x.no === shNo)
    if (!sh) throw new Error('出库单不存在')
    return sh
  }
  const push = (sh, node, text) => {
    if (!sh.track) sh.track = []
    sh.track.push({ time: nowStr(), node, text, by: ctx.roleName() })
  }
  // 写 logistics（= 已发货）并刷新订单状态、通知客户
  const markSent = (o, sh, info, first) => {
    sh.logistics = info
    refreshShipStatus(o)
    const all = o.status === 'sent'
    const title = !first ? '物流信息已更新' : all ? '订单已发货' : '订单部分发货'
    ctx.notify(o, title, `出库单 ${sh.no}，${info.forwarder} 单号 ${info.billNo}${info.eta ? `，预计 ${info.eta} 到达` : ''}`)
  }

  /**
   * 交接（仓库出库后把货交出去）：
   * - 快递：要快递公司 + 运单号，交接即已发货
   * - 海运：要货代 + 交货日期，入仓单号选填；之后业务员补提单号
   * @param f { mode, carrier, date, inNo, billNo, photos, remark }
   */
  const handover = (o, shNo, f) => {
    const sh = shOf(o, shNo)
    if (sh.logistics) throw new Error('这张出库单已发货，要改请用「补填 / 修改发货信息」')
    if (!MODES[f.mode]) throw new Error('请选择运输方式')
    const carrier = String(f.carrier || '').trim()
    if (!carrier) throw new Error(f.mode === 'sea' ? '请填写货代公司' : '请填写快递公司')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.date || ''))) throw new Error('请选择交货日期')
    const billNo = String(f.billNo || '').trim()
    if (f.mode === 'express' && !billNo) throw new Error('快递请填写运单号')
    sh.mode = f.mode
    sh.handover = { carrier, date: f.date, inNo: String(f.inNo || '').trim(), photos: f.photos || [], by: ctx.roleName(), time: nowStr() }
    if (f.mode === 'express') {
      push(sh, '已发货', `${carrier} 已取件，运单号 ${billNo}`)
      ctx.log(o, `登记物流·快递（出库单 ${sh.no}）：${carrier} 运单号 ${billNo}`, f.remark)
      markSent(o, sh, { forwarder: carrier, billNo, containerNo: '', etd: '', eta: '', bills: [], remark: String(f.remark || '').trim() }, true)
    } else {
      push(sh, '已交货代', `${f.date} 交给货代 ${carrier}${sh.handover.inNo ? `，入仓单号 ${sh.handover.inNo}` : ''}，等待开船`)
      ctx.log(o, `登记物流·交货代（出库单 ${sh.no}）：${carrier}，${f.date}`, f.remark)
      ctx.notify(o, '已交货代', `出库单 ${sh.no} 已交给货代 ${carrier}，开船后会更新提单号`)
    }
  }

  /**
   * 补填 / 修改发货信息（海运拿到提单号后由业务员填；快递要改单号也走这里）
   * @param info { forwarder, billNo, containerNo, etd, eta, bills, remark }
   */
  const sendOrder = (o, shNo, info) => {
    const sh = shOf(o, shNo)
    if (!String(info.forwarder || '').trim() || !String(info.billNo || '').trim()) throw new Error('请填写货代 / 快递公司和提单号 / 运单号')
    const first = !sh.logistics
    if (!sh.mode) sh.mode = 'sea'
    const old = sh.logistics?.billNo
    push(sh, first ? '已发货' : '信息更新', first
      ? `提单号 ${info.billNo}${info.containerNo ? `，柜号 ${info.containerNo}` : ''}${info.etd ? `，预计 ${info.etd} 开船` : ''}${info.eta ? `，预计 ${info.eta} 到港` : ''}`
      : `${old !== info.billNo ? `单号改为 ${info.billNo}；` : ''}${info.eta ? `预计到达 ${info.eta}` : '发货信息已更新'}`)
    ctx.log(o, `${first ? '填写发货信息，订单已发货' : '修改发货信息'}（出库单 ${sh.no}）：${info.forwarder} 单号 ${info.billNo}`, info.remark)
    markSent(o, sh, info, first)
  }

  /**
   * 更新物流节点（已开船、已到港、清关中、已签收等），写进轨迹并通知客户
   * @param f { node 节点名, date 发生日期（选填，默认今天）, text 说明（选填） }
   */
  const addTrack = (o, shNo, f) => {
    const sh = shOf(o, shNo)
    if (!sh.logistics) throw new Error('还没发货（没有单号），先填发货信息')
    const node = String(f.node || '').trim()
    if (!node) throw new Error('请选择物流节点')
    const text = String(f.text || '').trim()
    push(sh, node, text)
    if (f.date) sh.track[sh.track.length - 1].time = `${f.date} ${nowStr().slice(11)}`
    ctx.log(o, `更新物流（出库单 ${sh.no}）：${node}${text ? `，${text}` : ''}`)
    ctx.notify(o, '物流状态更新', `出库单 ${sh.no}：${node}${text ? `，${text}` : ''}`)
  }

  return { handover, sendOrder, addTrack }
}

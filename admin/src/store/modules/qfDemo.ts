// @ts-nocheck
/**
 * 奇峰机车配件 - 后台演示数据与业务逻辑（P0 demo）
 * 通过 createSync 与 APP 共享 shared/data/db.json，APP、后台无缝协作
 * 库存三个数：实际库存 stock / 锁定 locked / 可用 = stock - locked
 */
import { defineStore } from 'pinia'
import { reactive, computed, watch } from 'vue'
import { createSync, api } from '@/utils/qfSync'
import { seed } from '../../../../shared/qfSeed'
import { availOf, lockStock, shipStock, addStock, skuOf, stockState } from '../../../../shared/qfStock'
import { leftOf, refreshShipStatus, shipmentQty } from '../../../../shared/qfOrder'
import { assignIds } from '../../../../shared/qfIds'
import { syncBill } from '../../../../shared/qfFinance'
import { stateOf, stateMsg } from '../../../../shared/qfAccountState.js'
import { financeActions } from './qfFinanceActions'
import { logisticsActions } from './qfLogisticsActions'

export const CATEGORIES = ['点火器', '整流器', '继电器', '闪光器', '高压包']
export const COUNTRIES = ['尼日利亚', '肯尼亚', '埃及', '巴西', '阿根廷', '哥伦比亚']
export const ORDER_STATUS = {
  pending: { text: '待审核', type: 'warning' },
  // 照甲方清单：待审核 → 仓库确认 → 已出库 → 已发货（status 键名沿用旧的）
  // 2026-12-05：shipped 改叫「已出库」；支持分批出库，加 partial 部分出库（见 shared/qfOrder.js）
  approved: { text: '仓库确认', type: 'primary' },
  partial: { text: '部分出库', type: 'warning' },
  // 12-07：已出库原来也是橙色，和待审核分不开；改成蓝色描边（effect: plain），和实心蓝的「仓库确认」也分开
  shipped: { text: '已出库', type: 'primary', effect: 'plain' },
  sent: { text: '已发货', type: 'success' },
  cancelled: { text: '已取消', type: 'info' },
  rejected: { text: '已驳回', type: 'danger' }
}
/** 订单行上的定制要求字段（改单时待审核可改） */
export const REQ_KEYS = ['logoOn', 'logoImg', 'boxOn', 'boxImg', 'bagOn', 'bagReq', 'bagColor', 'remark', 'shipDate']
/** 三种后台角色（功能点 49），按钮级权限 */
export const ROLES = {
  // finance = 财务对账（登记收款、核销、销账、改汇率）；仓库没有，看不到财务对账菜单里的操作按钮
  admin: { name: '管理员', perms: ['product', 'stock', 'customer', 'order', 'print', 'ship', 'finance'] },
  warehouse: { name: '仓库', perms: ['stock', 'print', 'ship', 'orderView'] },
  finance: { name: '财务', perms: ['orderView', 'customerView', 'finance'] }
}

const COLORS = ['#165DFF', '#00a870', '#ff7d00', '#7b61ff', '#f53f3f']
export const ph = (text, bg = '#165DFF') =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${bg}"/><text x="150" y="160" font-size="30" fill="#fff" text-anchor="middle" font-family="sans-serif">${text}</text></svg>`
  )
// 统一时间格式：2026-12-02 06:35:43（和初始数据一致）
const now = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export const useQfStore = defineStore('qfAdmin', () => {
  // 业务数据与 APP 共用；role（当前演示角色）只存在本机，不同步
  const s = reactive({ ...seed(), role: localStorage.getItem('qf_admin_role') || 'admin' })
  watch(() => s.role, (v) => localStorage.setItem('qf_admin_role', v))
  const { ready, online, loaded } = createSync(s)

  const reset = async () => {
    await api.reset()
    location.reload()
  }

  // ---------- 角色权限 ----------
  const can = (perm) => ROLES[s.role].perms.includes(perm)

  // ---------- 商品 ----------
  const getProduct = (id) => s.products.find((p) => p.id === id)
  // 可用库存：传规格看该规格，不传看商品合计
  const avail = (p, skuId) => availOf(p, skuId)
  /**
   * 后台改商品价（即「¥x 起」的最低规格价）时，各规格价按同一比例调整，APP 成交价跟着变
   * @param skus 要调整的规格列表
   * @param old 改价前的商品
   * @param next 改价后的商品字段
   */
  const syncSkuPrice = (skus, old, next) => {
    if (!skus?.length) return
    ;['priceNormal', 'priceVip'].forEach((key) => {
      const nv = Number(next[key])
      const ov = Number(old[key])
      if (!Number.isFinite(nv) || nv < 0 || nv === ov) return
      // 原价为 0 无法算比例，直接统一成新价
      skus.forEach((sk) => {
        sk[key] = ov > 0 ? Math.round(((sk[key] * nv) / ov) * 100) / 100 : nv
      })
    })
  }
  const saveProduct = (f) => {
    if (s.products.some((p) => p.code === f.code && p.id !== f.id)) throw new Error(`货号 ${f.code} 已存在`)
    // 表单里的 skus 是编辑前的副本，先在副本上同步规格价，再整体写回
    // 有规格时，商品上的价格 = 最低规格价（APP 列表显示「¥x 起」），库存 = 各规格之和
    if (f.skus?.length) {
      f.priceNormal = Math.min(...f.skus.map((k) => k.priceNormal))
      f.priceVip = Math.min(...f.skus.map((k) => k.priceVip))
      f.stock = f.skus.reduce((a, k) => a + (k.stock || 0), 0)
      f.locked = f.skus.reduce((a, k) => a + (k.locked || 0), 0)
    }
    if (f.id) {
      const p = getProduct(f.id)
      // 编辑时库存不从表单写回：用商品上最新的库存 / 锁定（表单打开期间可能有人下单、出库、入库）
      f.skus.forEach((k) => {
        const live = p.skus?.find((x) => x.id === k.id)
        k.stock = live ? live.stock : 0
        k.locked = live ? live.locked || 0 : 0
      })
      f.stock = f.skus.reduce((a, k) => a + (k.stock || 0), 0)
      f.locked = f.skus.reduce((a, k) => a + (k.locked || 0), 0)
      // 规格全删掉后变成无规格商品，要把旧的 skus 字段去掉；可选字段在表单里清空后 f 里没有，商品上的旧值也要删掉
      ;['skus', 'ship', 'shipTpl', 'video', 'sizes', 'detailImages', 'leadDays', 'type'].forEach((k) => {
        if (!(k in f)) delete p[k]
      })
      Object.assign(p, f)
      // 编辑时新加的规格补 SKU ID；商品 ID 不变
      assignIds(s, p)
      return p
    } else {
      const p = { ...f, id: Date.now(), createdAt: now(), images: f.images?.length ? f.images : [ph(f.code)] }
      // 新增商品保存成功即生成商品 ID（草稿也发号），各规格生成 SKU ID
      delete p.gid
      delete p.sidSeq
      delete p.sidVer
      ;(p.skus || []).forEach((k) => delete k.sid)
      assignIds(s, p)
      s.products.unshift(p)
      // 新增时填的初始库存：每个规格记一条入库（库存只能走入库 / 出库 / 盘点，有据可查）
      p.skus.filter((k) => k.stock > 0).forEach((k) => {
        s.stockLogs.unshift({ time: now(), code: p.code, sid: k.sid || '', name: `${p.name} · ${k.name}`, type: '入库', qty: k.stock, remark: '新品初始库存' })
      })
      return p
    }
  }
  const removeProduct = (id) => {
    // 待审核、仓库确认、部分出库、已出库都算没完成（已出库还没交给货代）
    if (s.orders.some((o) => ['pending', 'approved', 'partial', 'shipped'].includes(o.status) && o.items.some((i) => i.pid === id)))
      throw new Error('该商品有未完成订单，不能删除，可先下架')
    s.products.splice(s.products.findIndex((p) => p.id === id), 1)
  }
  /** Excel 导入：按货号匹配，有则更新、无则新增 */
  const importProducts = (rows) => {
    let add = 0, upd = 0
    rows.forEach((r) => {
      const ex = s.products.find((p) => p.code === r.code)
      if (ex) {
        syncSkuPrice(ex.skus, ex, r)
        Object.assign(ex, r)
        upd++
      } else {
        // 规格至少一项：Excel 一行 = 一个商品 + 一条规格（规格名用「规格」列，价格用表里的价格），库存走入库
        const sku = { id: 's1', name: r.spec || '标准款', code: '', img: '', priceNormal: r.priceNormal || 0, priceVip: r.priceVip || 0, stock: 0, locked: 0, warn: 100 }
        s.products.unshift({
          countries: [], onShelf: false, images: [ph(r.code)], pack: { type: '中性白盒' }, customizable: true,
          ...r, skus: [sku], skuSeq: 1, id: Date.now() + add, stock: 0, locked: 0, draft: false, createdAt: now()
        })
        assignIds(s, s.products[0])
        add++
      }
    })
    return { add, upd }
  }

  // ---------- 库存 ----------
  /**
   * 编辑库存（12-05 用户定，照抖店「编辑库存」，替代原来的单规格入库 / 盘点调整）：一次改一个商品的多个规格
   * 全部校验通过才写入（不会改一半）；每个有变化的规格记一条流水
   * @param pid 商品 id
   * @param changes [{ skuId, qty 增减数，正数加、负数减 }]，qty 为 0 的忽略
   * @param type 变更类型：'入库'（只能增加）或 '盘点'（可增可减，原因必填）
   * @param remark 备注 / 原因
   * @returns 实际改动的规格数
   */
  const stockBatch = (pid, changes, type, remark = '') => {
    const p = getProduct(pid)
    if (!p) throw new Error('商品不存在')
    if (!['入库', '盘点'].includes(type)) throw new Error('请选择变更类型')
    const note = String(remark || '').trim()
    if (type === '盘点' && !note) throw new Error('盘点调整请填写原因')
    const list = (changes || []).map((c) => ({ sk: skuOf(p, c.skuId), qty: Math.trunc(Number(c.qty) || 0) })).filter((c) => c.qty)
    if (!list.length) throw new Error('没有改动')
    list.forEach(({ sk, qty }) => {
      if (!sk) throw new Error('规格不存在')
      if (type === '入库' && qty < 0) throw new Error(`「${sk.name}」是减少，入库只能增加，减少请选「盘点调整」`)
      // 实际库存不能低于已锁定数（锁定的是客户已下单、还没出库的货）
      if (sk.stock + qty < (sk.locked || 0)) throw new Error(`「${sk.name}」改后实际库存 ${sk.stock + qty} 少于已锁定 ${sk.locked}，请先处理订单`)
    })
    list.forEach(({ sk, qty }) => {
      addStock(p, sk.id, qty)
      s.stockLogs.unshift({ time: now(), code: p.code, sid: sk.sid || '', name: `${p.name} · ${sk.name}`, type, qty, remark: note })
    })
    return list.length
  }
  /** 库存不足：可用库存低于预警值的规格（功能点 89，甲方清单「库存不足预警提醒」） */
  const lowStock = computed(() =>
    // 草稿还没发布、没入过库，不算库存不足
    s.products.filter((p) => !p.draft).flatMap((p) =>
      // 12-07 统一规则（shared/qfStock.js stockState）：无货 + 低于预警都算，和库存管理列表一致
      (p.skus || []).filter((k) => stockState(k) !== 'ok').map((k) => ({ p, k, avail: k.stock - (k.locked || 0) }))
    )
  )

  // ---------- 客户 ----------
  const pendingCustomers = computed(() => s.customers.filter((c) => c.status === 'pending'))
  const auditCustomer = (id, pass, level, reason, groups = []) => {
    const c = s.customers.find((x) => x.id === id)
    c.status = pass ? 'approved' : 'refused'
    c.level = level || c.level
    // auditLevel：审核时定的等级，注册审核页只展示它；P1 在「客户管理」改的是 level，不影响这里
    if (pass) c.auditLevel = c.level
    // 审核通过时可以顺便分组（商品可见范围按分组设时用）
    if (pass) c.groups = [...new Set([...(c.groups || []), ...groups])]
    c.auditTime = now()
    c.refuseReason = reason || ''
  }
  const unread = computed(() => s.notices.filter((n) => !n.read).length)

  // ---------- 订单 ----------
  const getOrder = (no) => s.orders.find((o) => o.no === no)
  // note：给客户看的说明，APP「订单记录」对应环节下面显示；text 是后台操作记录，客户看不到
  // 每个改订单状态 / 金额的操作（审核、改单、退回、取消、驳回、出库、结束剩余）最后都会写一条操作记录，
  // 账单在这里统一同步（shared/qfFinance.js syncBill：审核通过后生成、金额跟订单走、取消作废），不用每处各调一次
  const log = (o, text, note = '') => {
    o.logs.push({ time: now(), text: `[${ROLES[s.role].name}] ${text}`, ...(note ? { note } : {}) })
    syncBill(s, o)
  }
  /**
   * 给下单客户发一条 APP 消息（出库提醒类），存在 s.msgs[客户账号]，APP「我的 → 最新消息」显示
   * @param o 订单
   * @param title 标题，如「订单已确认」
   * @param note 后台写给客户的说明，有就接在正文后面
   */
  const notify = (o, title, note = '') => {
    if (!s.msgs) s.msgs = {}
    if (!s.msgs[o.account]) s.msgs[o.account] = []
    const text = {
      订单已确认: '业务员已确认加工要求，仓库开始备货',
      订单已修改: '业务员修改了订单',
      订单退回确认: '订单退回业务员重新确认',
      订单部分出库: '部分货物已出仓，其余的仓库继续备货',
      // 12-07：快递单也走这条，不写「交接货代」
      订单已出库: '货物已全部出仓，正在安排发货',
      出库已撤销: '仓库撤销了一次出库',
      订单剩余已取消: '订单有调整',
      订单部分发货: '部分货物已发出，可在订单详情查看提单号',
      订单已发货: '货物已全部发出，可在订单详情查看提单号和预计到港日期',
      物流信息已更新: '发货信息有更新，请在订单详情查看',
      已交货代: '货物已交给货代，等待开船',
      物流状态更新: '物流有新进展，请在订单详情查看',
      订单被驳回: '订单未通过确认',
      订单已取消: '订单已取消，如有疑问请联系业务员'
    }[title] || ''
    s.msgs[o.account].unshift({ id: Date.now(), type: 'order', title, text: note ? `${text}。${note}` : text, no: o.no, time: now(), read: false })
  }
  const recalc = (o) => { o.items.forEach((i) => (i.amount = +(i.price * i.qty).toFixed(2))); const goods = +o.items.reduce((a, i) => a + i.amount, 0).toFixed(2); if (o.shipFee != null) o.goodsAmount = goods; o.amount = +(goods + (o.shipFee || 0)).toFixed(2) }
  const approveOrder = (o, note = '') => {
    // 运费不能为 0（12-05 用户定）：先用「修改订单」填上运费再审核
    if (o.shipFee != null && !(o.shipFee > 0)) throw new Error('这张订单运费是 0，请先点「修改订单」填写运费再审核')
    o.status = 'approved'
    log(o, '审核通过，进入待出库', note)
    notify(o, '订单已确认', note)
  }
  /**
   * 后台备注（内部，客户看不到）：追加一条记录，带备注人和时间；仓库在订单详情、拣货单、装箱单上能看到
   * 演示系统没有真实登录账号，备注人取当前演示角色名（管理员 / 仓库 / 财务）
   * @param o 订单
   * @param text 备注内容
   */
  const addRemark = (o, text) => {
    if (!o.remarks) o.remarks = []
    o.remarks.push({ by: ROLES[s.role].name, time: now(), text })
  }
  /**
   * 改单（69 / 87），2026-12-05 用户定分两段：
   * - 待审核：数量（可加可减）、删行、单价、定制要求、出货日期、运费、收货地址都能改
   * - 待出库 / 部分出库：只能减数量或删行（不能低于已出库数）；要加量、改价先「退回待审核」
   * 每次修改都给客户发 APP 消息，写明改了什么
   * @param o 订单
   * @param next { items: 改后的订单行, shipFee 运费, addr 收货地址 }
   * @param reason 修改原因（选填，客户能看到）
   */
  const editOrder = (o, next, reason = '') => {
    const full = o.status === 'pending'
    const changes = []
    const lockDiff = []
    o.items.forEach((old) => {
      const n = next.items.find((x) => x.id === old.id)
      const p = getProduct(old.pid)
      const nq = n ? n.qty : 0
      const tag = `${old.code}${old.skuName ? `（${old.skuName}）` : ''}`
      const done = old.shipped || 0
      if (!full && nq > old.qty) throw new Error(`${tag} 待出库只能减少数量，加量请先退回待审核`)
      if (nq < done) throw new Error(`${tag} 已出库 ${done} 个，数量不能少于 ${done}`)
      if (nq > old.qty && nq - old.qty > avail(p, old.skuId)) throw new Error(`${tag} 可用库存不足`)
      if (nq !== old.qty) {
        lockDiff.push([p, old.skuId, nq - old.qty])
        changes.push(nq === 0 ? `删除 ${tag}` : `${tag} 数量 ${old.qty} → ${nq}`)
      }
      if (!n || !nq) return
      if (!full && Number(n.price) !== Number(old.price)) throw new Error(`${tag} 待出库不能改价，请先退回待审核`)
      if (full && Number(n.price) !== Number(old.price)) changes.push(`${tag} 单价 ${old.price} → ${n.price}`)
      if (full && REQ_KEYS.some((k) => (n[k] || '') !== (old[k] || ''))) changes.push(`${tag} 定制要求已调整`)
    })
    // 旧订单没有运费字段（shipFee 为空）时不改运费
    if (full && o.shipFee != null && next.shipFee != null && !(Number(next.shipFee) > 0)) throw new Error('运费不能为 0，请填写实际运费')
    if (full && o.shipFee != null && next.shipFee != null && Number(next.shipFee) !== Number(o.shipFee)) changes.push(`运费 ${o.shipFee} → ${next.shipFee}`)
    const addrKey = (a) => [a?.name, a?.phone, a?.country, a?.detail].join('|')
    if (full && next.addr && addrKey(next.addr) !== addrKey(o.addr)) changes.push('收货地址已修改')
    if (!changes.length) return false
    // 全部校验通过再改数据，避免改到一半报错
    lockDiff.forEach(([p, sku, q]) => lockStock(p, sku, q))
    const pick = (old, n) => (full ? { ...old, qty: n.qty, price: Number(n.price), ...Object.fromEntries(REQ_KEYS.map((k) => [k, n[k] ?? old[k]])) } : { ...old, qty: n.qty })
    o.items = o.items.map((old) => { const n = next.items.find((x) => x.id === old.id); return n ? pick(old, n) : { ...old, qty: 0 } }).filter((i) => i.qty > 0)
    if (full && next.shipFee != null && o.shipFee != null) o.shipFee = Number(next.shipFee)
    if (full && next.addr) o.addr = { ...o.addr, ...next.addr }
    recalc(o)
    refreshShipStatus(o)
    const why = reason ? `（原因：${reason}）` : ''
    log(o, `修改订单：${changes.join('；')}${why}`, `${changes.join('；')}${why}`)
    notify(o, '订单已修改', `${changes.join('；')}${why}`)
    return true
  }
  /** 待出库 → 退回待审核：要加量、改价时用，客户 APP 显示回「待确认」 */
  const backToPending = (o, reason) => {
    if (o.status !== 'approved') throw new Error('只有待出库且还没出过库的订单能退回待审核')
    o.status = 'pending'
    log(o, `退回待审核（原因：${reason}）`, reason)
    notify(o, '订单退回确认', `原因：${reason}`)
  }
  /**
   * 取消 / 驳回（103 / 87）：释放锁定库存
   * 只能在待审核（驳回、取消）、待出库（取消）时用；部分出库后用「结束剩余」
   */
  const closeOrder = (o, type, reason) => {
    const ok = type === 'rejected' ? o.status === 'pending' : ['pending', 'approved'].includes(o.status)
    if (!ok) throw new Error(type === 'rejected' ? '只有待审核的订单能驳回' : '已有货物出库，不能整单取消，请用「结束剩余」')
    o.items.forEach((i) => lockStock(getProduct(i.pid), i.skuId, -i.qty))
    o.status = type
    // 驳回 / 取消的原因客户能在 APP 订单记录里看到
    log(o, `${type === 'rejected' ? '驳回' : '取消'}订单，锁定库存已释放（原因：${reason}）`, reason)
    notify(o, type === 'rejected' ? '订单被驳回' : '订单已取消', `原因：${reason}`)
  }
  const lineName = (i, p) => (p?.name || i.name) + (i.skuName ? ` · ${i.skuName}` : '')
  const skuSid = (i, p) => i.sid || skuOf(p, i.skuId)?.sid || ''
  /**
   * 出库（70 / 86），支持分批：每次生成一张出库单，扣减实际库存 + 释放锁定
   * @param o 订单
   * @param form { items:[{ id 订单行 id, qty 本次出库数 }], photos 出库/装箱照片, boxes 箱数, weight 毛重 kg, note 给客户的说明 }
   */
  const shipOrder = (o, form) => {
    if (!['approved', 'partial'].includes(o.status)) throw new Error('当前状态不能出库')
    const lines = (form.items || []).filter((x) => x.qty > 0)
    if (!lines.length) throw new Error('请填写本次出库数量')
    lines.forEach((x) => {
      const i = o.items.find((y) => y.id === x.id)
      if (!i || x.qty > leftOf(i)) throw new Error(`${i?.code || ''} 本次出库数超过未出库数 ${i ? leftOf(i) : 0}`)
    })
    if (!o.shipments) o.shipments = []
    o.shipSeq = (o.shipSeq || 0) + 1
    const no = `${o.no}-${o.shipSeq}`
    lines.forEach((x) => {
      const i = o.items.find((y) => y.id === x.id)
      const p = getProduct(i.pid)
      shipStock(p, i.skuId, x.qty)
      i.shipped = (i.shipped || 0) + x.qty
      // sid 规格的 SKU ID、no 关联订单编号（流水里点了进订单详情）
      s.stockLogs.unshift({ time: now(), code: i.code, sid: skuSid(i, p), name: lineName(i, p), type: '出库', qty: -x.qty, remark: no, no: o.no })
    })
    const sh = {
      no, time: now(), by: ROLES[s.role].name, items: lines.map((x) => ({ id: x.id, qty: x.qty })),
      photos: form.photos || [], boxes: form.boxes || null, weight: form.weight || null, note: form.note || '', logistics: null
    }
    o.shipments.push(sh)
    refreshShipStatus(o)
    const part = o.status === 'partial'
    log(o, `仓库出库完成（出库单 ${no}，${shipmentQty(sh)} 个${part ? '，还有货未出库' : ''}），已扣减库存`, sh.note)
    notify(o, part ? '订单部分出库' : '订单已出库', `出库单 ${no}，本次 ${shipmentQty(sh)} 个${sh.note ? `。${sh.note}` : ''}`)
    return sh
  }
  /**
   * 撤销出库：只能撤还没填发货信息的出库单；库存加回实际库存并重新锁定，订单状态按剩余出库单重算
   * @param o 订单
   * @param shNo 出库单号
   * @param reason 撤销原因（必填，内部记录）
   */
  const undoShipment = (o, shNo, reason) => {
    const k = (o.shipments || []).findIndex((x) => x.no === shNo)
    const sh = o.shipments[k]
    if (!sh) throw new Error('出库单不存在')
    if (sh.logistics) throw new Error('这张出库单已填发货信息，不能撤销')
    if (sh.handover) throw new Error('这张出库单已交给货代，不能撤销')
    sh.items.forEach((x) => {
      const i = o.items.find((y) => y.id === x.id)
      const p = getProduct(i.pid)
      // 出库的反向：实际库存加回，同时重新锁定给这张订单
      addStock(p, i.skuId, x.qty)
      lockStock(p, i.skuId, x.qty)
      i.shipped = (i.shipped || 0) - x.qty
      s.stockLogs.unshift({ time: now(), code: i.code, sid: skuSid(i, p), name: lineName(i, p), type: '撤销出库', qty: x.qty, remark: `${sh.no}：${reason}`, no: o.no })
    })
    o.shipments.splice(k, 1)
    // 结束剩余后又撤销：订单回到可继续出库的状态
    if (o.status === 'sent' || o.status === 'shipped' || o.status === 'partial') refreshShipStatus(o)
    log(o, `撤销出库单 ${sh.no}，库存已退回并重新锁定（原因：${reason}）`)
    notify(o, '出库已撤销', `出库单 ${sh.no} 已撤销，仓库会重新安排出库`)
  }
  /**
   * 结束剩余：部分出库后，没出库的数量不再发，订单数量改成已出库数并释放锁定
   * @param o 订单
   * @param reason 原因（客户能看到）
   */
  const closeRest = (o, reason) => {
    if (o.status !== 'partial') throw new Error('只有部分出库的订单能结束剩余')
    const cut = []
    o.items.forEach((i) => {
      const left = leftOf(i)
      if (!left) return
      lockStock(getProduct(i.pid), i.skuId, -left)
      cut.push(`${i.code}${i.skuName ? `（${i.skuName}）` : ''} ${i.qty} → ${i.shipped || 0}`)
      i.qty = i.shipped || 0
    })
    o.items = o.items.filter((i) => i.qty > 0)
    recalc(o)
    refreshShipStatus(o)
    log(o, `结束剩余，未出库数量作废、锁定库存已释放：${cut.join('；')}（原因：${reason}）`, `剩余未出库的货不再发出。原因：${reason}`)
    notify(o, '订单剩余已取消', `剩余未出库的货不再发出，订单金额已按实际出库重算。原因：${reason}`)
  }
  // ---------- 物流（qfLogisticsActions.ts）：交接（海运 / 快递）、补填发货信息、更新物流节点 ----------
  const lgs = logisticsActions({ roleName: () => ROLES[s.role].name, log, notify })

  // ---------- 财务对账（qfFinanceActions.ts）：收款、核销、销账、汇率 ----------
  const fin = financeActions(s, {
    now,
    roleName: () => ROLES[s.role].name,
    // 对账类消息（type: bill），APP 点开进「对账账单」
    notifyAccount: (account, title, text, no = '') => {
      if (!s.msgs) s.msgs = {}
      if (!s.msgs[account]) s.msgs[account] = []
      s.msgs[account].unshift({ id: Date.now(), type: 'bill', title, text, no, time: now(), read: false })
    }
  })

  // ---------- 客户账户状态（12-07）：正常 / 暂停下单 / 停用，手动切换 ----------
  /**
   * 改客户账户状态：记一条状态记录，给客户发 APP 消息（原因只记在后台，不发给客户）
   * @param c 客户（qf.s.customers 里的对象）
   * @param to 新状态 active / hold / disabled
   * @param reason 原因，暂停、停用时必填
   */
  const setAccountState = (c, to, reason = '') => {
    const from = stateOf(c)
    if (from === to) return
    c.accountState = to
    c.stateLogs = [{ time: now(), from, to, reason, by: ROLES[s.role].name }, ...(c.stateLogs || [])]
    const m = stateMsg(to)
    if (!s.msgs) s.msgs = {}
    if (!s.msgs[c.account]) s.msgs[c.account] = []
    s.msgs[c.account].unshift({ id: Date.now(), type: 'account', title: m.title, text: m.text, no: '', time: now(), read: false })
  }

  return { s, ready, online, loaded, reset, can, setAccountState, getProduct, avail, saveProduct, removeProduct, importProducts, stockBatch, lowStock, pendingCustomers, auditCustomer, unread, getOrder, approveOrder, addRemark, editOrder, backToPending, closeOrder, shipOrder, undoShipment, closeRest, log, ...lgs, ...fin }
})

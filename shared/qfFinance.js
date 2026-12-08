/**
 * 财务对账（APP、后台、mock 服务端共用）—— 2026-12-05 用户定，P1
 *
 * 付款全走线下，系统只记账：账单（应收）、收款、核销、销账。
 * - 记账币种：美元。汇率 db.finance.usdRate（1 美元 = 多少人民币），后台可改
 * - 账单 o.bill：订单审核通过时生成，按当时汇率把人民币金额换成美元，汇率锁在账单上
 *   { no 订单编号, time 生成时间, rate 汇率, usd 美元金额, void 已作废 }
 *   金额跟订单走（改单、结束剩余后按锁定汇率重算）；订单取消 / 驳回 / 退回待审核 → 作废
 * - 收款 db.payments：[{ id, no 收款编号, account, kind, date 到账日, time 登记时间,
 *   usd, method, ref 银行流水号, imgs 凭证, note, by, allocs:[{ no 订单编号, usd }], void, voidReason }]
 *   kind：pay 收款 / writeoff 销账（手续费、抹零，只能核销到一张账单，原因必填）
 * - 核销：默认按账单生成时间从早到晚抵，财务可手改；收款没抵完的部分 = 预收余额
 * - 月度对账单按自然月：期初欠款 + 本月账单 − 本月收款 − 本月销账 = 期末欠款
 */

/** 默认美元汇率（演示值，后台「财务对账」里可改） */
export const DEFAULT_USD_RATE = 7.1

/** 生成账单的订单状态：审核通过之后 */
export const BILLED = ['approved', 'partial', 'shipped', 'sent']

/** 收款方式（演示选项，可手填其它） */
export const PAY_METHODS = ['电汇 T/T', '西联 Western Union', '人民币转账', '现金', '其它']

const EPS = 0.005
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100

const pad = (n) => String(n).padStart(2, '0')
const nowStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 当前美元汇率 */
export const usdRateOf = (st) => Number(st?.finance?.usdRate) > 0 ? Number(st.finance.usdRate) : DEFAULT_USD_RATE

/** 有效的收款（没作废的） */
const livePays = (st) => (st?.payments || []).filter((p) => !p.void)

/** 账单是否有效（生成过且没作废） */
export const billLive = (o) => !!o?.bill && !o.bill.void

/**
 * 按订单状态同步账单：审核通过后生成（锁汇率）、金额跟订单走；取消 / 驳回 / 退回待审核作废
 * 订单状态、金额每次变化后调用；已作废的账单重新审核通过时按新汇率重新生成
 * @param {object} st 共用数据
 * @param {object} o 订单
 * @returns {boolean} 账单有没有变化
 */
export function syncBill(st, o) {
  const before = JSON.stringify(o.bill || null)
  if (BILLED.includes(o.status)) {
    if (!o.bill || o.bill.void) o.bill = { no: o.no, time: nowStr(), rate: usdRateOf(st), usd: 0, void: false }
    o.bill.usd = r2((o.amount || 0) / o.bill.rate)
  } else if (o.bill && !o.bill.void) {
    o.bill.void = true
    o.bill.voidTime = nowStr()
    // 已经收过的钱退回成预收余额（定金收了、订单又取消的情况）
    o.bill.released = releaseAllocs(st, o.no)
  }
  return JSON.stringify(o.bill || null) !== before
}

/** 某张账单已核销（已付 + 已销账）的美元金额 */
export const paidOf = (st, no) =>
  r2(livePays(st).reduce((a, p) => a + (p.allocs || []).filter((x) => x.no === no).reduce((b, x) => b + (Number(x.usd) || 0), 0), 0))

/** 一笔收款还没抵掉的金额（预收） */
export const leftOfPay = (p) => r2((Number(p.usd) || 0) - (p.allocs || []).reduce((a, x) => a + (Number(x.usd) || 0), 0))

/**
 * 账单作废时，抵在它上面的核销撤掉：收款退回成预收余额，销账整笔作废（销账只对应一张账单）
 * 不撤的话这部分钱在月度对账单里算收款、在客户汇总里却既不算欠款也不算预收，两边对不上
 * @returns {string[]} 被撤掉核销的收款编号
 */
export function releaseAllocs(st, no) {
  const hit = []
  ;(st?.payments || []).filter((p) => !p.void && (p.allocs || []).some((x) => x.no === no)).forEach((p) => {
    if (p.kind === 'writeoff') Object.assign(p, { void: true, voidReason: `账单 ${no} 已作废`, voidTime: nowStr(), voidBy: '系统' })
    else p.allocs = p.allocs.filter((x) => x.no !== no)
    hit.push(p.no)
  })
  return hit
}

/**
 * 账单状态：unpaid 未付款 / part 部分付款 / paid 已结清 / void 已作废 / over 多收（改单后金额变少）
 * @returns {{ usd, paid, due, state }}
 */
export function billInfo(st, o) {
  const usd = billLive(o) ? o.bill.usd : 0
  const paid = paidOf(st, o.no)
  const due = r2(usd - paid)
  let state = 'unpaid'
  if (!billLive(o)) state = 'void'
  else if (due < -EPS) state = 'over'
  else if (Math.abs(due) <= EPS) state = 'paid'
  else if (paid > EPS) state = 'part'
  return { usd, paid, due: Math.max(0, due), state }
}

export const BILL_STATE = {
  unpaid: { text: '未付款', type: 'danger' },
  part: { text: '部分付款', type: 'warning' },
  paid: { text: '已结清', type: 'success' },
  over: { text: '多收待退', type: 'warning' },
  void: { text: '已作废', type: 'info' }
}

/** 某客户还没结清的账单，按生成时间从早到晚（自动核销的顺序） */
export const openBills = (st, account) =>
  (st?.orders || [])
    .filter((o) => o.account === account && billLive(o))
    .map((o) => ({ o, ...billInfo(st, o) }))
    .filter((b) => b.due > EPS)
    .sort((a, b) => String(a.o.bill.time).localeCompare(String(b.o.bill.time)))

/**
 * 自动核销建议：把 usd 按账单从早到晚依次抵（不改数据，返回 allocs 给弹窗显示，财务可再改）
 * @param {number} usd 要分配的金额
 * @param {string} [exceptPayId] 编辑已有收款时，先不算这笔原来的核销
 */
export function suggestAllocs(st, account, usd, exceptPayId) {
  const tmp = { ...st, payments: (st.payments || []).filter((p) => p.id !== exceptPayId) }
  let left = r2(usd)
  const out = []
  for (const b of openBills(tmp, account)) {
    if (left <= EPS) break
    const take = r2(Math.min(left, b.due))
    out.push({ no: b.o.no, usd: take })
    left = r2(left - take)
  }
  return out
}

/**
 * 校验一笔收款的核销分配：每张都要是这个客户的有效账单，不能超过它的未付金额，合计不能超过收款金额
 * 销账只能核销到一张账单
 * @throws Error 不通过时
 */
export function checkAllocs(st, pay, exceptPayId) {
  const tmp = { ...st, payments: (st.payments || []).filter((p) => p.id !== exceptPayId) }
  const list = (pay.allocs || []).filter((x) => Number(x.usd) > EPS)
  const sum = r2(list.reduce((a, x) => a + Number(x.usd), 0))
  if (sum - Number(pay.usd) > EPS) throw new Error(`核销合计 $${sum} 超过${pay.kind === 'writeoff' ? '销账' : '收款'}金额 $${r2(pay.usd)}`)
  if (pay.kind === 'writeoff' && list.length !== 1) throw new Error('销账只能对应一张账单')
  // 销账不能留余额（不像收款可以转预收）：没抵完的部分月度对账单算扣减、客户汇总却哪边都不算，两边会对不上
  if (pay.kind === 'writeoff' && Math.abs(sum - Number(pay.usd)) > EPS) throw new Error(`销账金额 $${r2(pay.usd)} 要等于核销到账单的金额 $${sum}`)
  const seen = new Set()
  list.forEach((x) => {
    if (seen.has(x.no)) throw new Error(`账单 ${x.no} 重复了`)
    seen.add(x.no)
    const o = (st.orders || []).find((y) => y.no === x.no)
    if (!o || o.account !== pay.account || !billLive(o)) throw new Error(`账单 ${x.no} 不是这个客户的有效账单`)
    const due = billInfo(tmp, o).due
    if (Number(x.usd) - due > EPS) throw new Error(`账单 ${x.no} 只欠 $${due}，核销了 $${r2(x.usd)}`)
  })
  return list.map((x) => ({ no: x.no, usd: r2(x.usd) }))
}

/**
 * 客户账款汇总（美元）
 * @returns {{ billed 累计应收, paid 累计已付（收款）, writeoff 累计销账, due 未付欠款, prepaid 预收余额, open 未结清账单数 }}
 */
export function customerSummary(st, account) {
  const bills = (st?.orders || []).filter((o) => o.account === account && billLive(o))
  const pays = livePays(st).filter((p) => p.account === account)
  const billed = r2(bills.reduce((a, o) => a + o.bill.usd, 0))
  const paid = r2(pays.filter((p) => p.kind !== 'writeoff').reduce((a, p) => a + p.usd, 0))
  const writeoff = r2(pays.filter((p) => p.kind === 'writeoff').reduce((a, p) => a + p.usd, 0))
  const infos = bills.map((o) => billInfo(st, o))
  const due = r2(infos.reduce((a, b) => a + b.due, 0))
  // 预收 = 收款没抵完的 + 账单多收的（付完款后改单减量，账单变少，多出来的也算客户的余额）
  const over = r2(infos.reduce((a, b) => a + Math.max(0, b.paid - b.usd), 0))
  const prepaid = r2(pays.filter((p) => p.kind !== 'writeoff').reduce((a, p) => a + Math.max(0, leftOfPay(p)), 0) + over)
  return { billed, paid, writeoff, due, prepaid, open: infos.filter((b) => b.due > EPS).length }
}

/** 'YYYY-MM-DD hh:mm:ss' 或 'YYYY-MM-DD' 取月份 'YYYY-MM' */
const monthOf = (t) => String(t || '').slice(0, 7)

/**
 * 往来排序（月度对账单、客户账单往来共用）：按日期；同一天账单排在收款 / 销账前面
 * 账单时间带时分秒、收款只有到账日期，直接按字符串排会把当天的收款排到账单前面，中间几行余额显示成负数（预收）
 */
const byTimeBillFirst = (a, b) => {
  const d = String(a.time).slice(0, 10).localeCompare(String(b.time).slice(0, 10))
  if (d) return d
  if ((a.kind === 'bill') !== (b.kind === 'bill')) return a.kind === 'bill' ? -1 : 1
  return String(a.time).localeCompare(String(b.time))
}

/**
 * 月度对账单（自然月）：期初欠款 + 本月账单 − 本月收款 − 本月销账 = 期末欠款（负数 = 预收）
 * 账单按生成时间算月份，收款 / 销账按到账日期算月份；已作废的账单、收款不算
 * @param {string} month 'YYYY-MM'
 * @returns {{ month, open 期初, billed, paid, writeoff, close 期末, rows 明细（按时间） }}
 */
export function monthStatement(st, account, month) {
  const bills = (st?.orders || []).filter((o) => o.account === account && billLive(o))
  const pays = livePays(st).filter((p) => p.account === account)
  const before = (m) => m < month
  const sumB = (f) => r2(bills.filter((o) => f(monthOf(o.bill.time))).reduce((a, o) => a + o.bill.usd, 0))
  const sumP = (f, kind) => r2(pays.filter((p) => (kind === 'writeoff') === (p.kind === 'writeoff') && f(monthOf(p.date))).reduce((a, p) => a + p.usd, 0))
  const open = r2(sumB(before) - sumP(before, 'pay') - sumP(before, 'writeoff'))
  const inM = (m) => m === month
  const billed = sumB(inM)
  const paid = sumP(inM, 'pay')
  const writeoff = sumP(inM, 'writeoff')
  const rows = [
    ...bills.filter((o) => inM(monthOf(o.bill.time))).map((o) => ({ time: o.bill.time, kind: 'bill', no: o.no, text: `订单 ${o.no}`, debit: o.bill.usd, credit: 0, rate: o.bill.rate, cny: o.amount })),
    // sub：给客户看的简短说明（APP 用）：销账写原因，收款写方式
    ...pays.filter((p) => inM(monthOf(p.date))).map((p) => ({ time: p.date, kind: p.kind, no: p.no, sub: p.kind === 'writeoff' ? p.note : p.method, text: p.kind === 'writeoff' ? `销账 ${p.no}（${p.note || ''}）` : `收款 ${p.no}（${p.method || ''}${p.ref ? ' ' + p.ref : ''}）`, debit: 0, credit: p.usd }))
  ].sort(byTimeBillFirst)
  let bal = open
  rows.forEach((r) => (r.balance = bal = r2(bal + r.debit - r.credit)))
  return { month, open, billed, paid, writeoff, close: r2(open + billed - paid - writeoff), rows }
}

/**
 * 客户全部账单往来（不分月，后台客户详情用）：账单、收款、销账按时间排，每行带当时的欠款余额
 * @returns {Array<{ time, kind: 'bill'|'pay'|'writeoff', no, text, debit, credit, balance }>} 新的在前
 */
export function customerLedger(st, account) {
  const bills = (st?.orders || []).filter((o) => o.account === account && billLive(o))
  const pays = livePays(st).filter((p) => p.account === account)
  const rows = [
    ...bills.map((o) => ({ time: o.bill.time, kind: 'bill', no: o.no, text: `订单 ${o.no} 生成账单`, debit: o.bill.usd, credit: 0 })),
    ...pays.map((p) => ({ time: p.date, kind: p.kind === 'writeoff' ? 'writeoff' : 'pay', no: p.no, text: p.kind === 'writeoff' ? `销账：${p.note || ''}` : `收款：${p.method || ''}${p.ref ? ' ' + p.ref : ''}`, debit: 0, credit: p.usd }))
  ].sort(byTimeBillFirst)
  let bal = 0
  rows.forEach((r) => (r.balance = bal = r2(bal + r.debit - r.credit)))
  return rows.reverse()
}

/** 有账单或收款的月份（新的在前），给月份下拉用；没有就给当前月 */
export function monthsOf(st, account) {
  const set = new Set()
  ;(st?.orders || []).filter((o) => (!account || o.account === account) && o.bill).forEach((o) => set.add(monthOf(o.bill.time)))
  livePays(st).filter((p) => !account || p.account === account).forEach((p) => set.add(monthOf(p.date)))
  const d = new Date()
  set.add(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`)
  return [...set].filter(Boolean).sort().reverse()
}

/**
 * 存量数据补齐：没有 finance / payments 的补上；审核通过过的旧订单补生成账单
 * 旧订单补账单时生成时间用审核通过那条记录的时间（没有就用下单时间），月度对账单才对得上
 * @returns {boolean} 有没有改动（服务端据此决定要不要写回文件）
 */
export function backfillFinance(st) {
  let changed = false
  if (!st.finance) {
    st.finance = { usdRate: DEFAULT_USD_RATE }
    changed = true
  }
  if (!Array.isArray(st.payments)) {
    st.payments = []
    changed = true
  }
  if (st.paySeq === undefined) {
    st.paySeq = 1
    changed = true
  }
  ;(st.orders || []).forEach((o) => {
    const fresh = !o.bill
    if (syncBill(st, o)) changed = true
    if (fresh && o.bill) {
      // 取最后一次审核通过（退回待审核后会再审一次）
      const pass = [...(o.logs || [])].reverse().find((l) => l.text.includes('审核通过'))
      o.bill.time = pass?.time || o.time
    }
  })
  return changed
}

/** 美元显示：$1,234.50 */
export const usd = (n) => `$${r2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

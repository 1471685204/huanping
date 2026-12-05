/**
 * 客户账款统计：本月累计、占用额度、超额判断（APP 确认订单页、后台订单审核页共用）
 * 付款全走线下、月底出账单（2026-12-03 定）；授信额度存在 customer.creditLimit（人民币，空 = 不限额）
 *
 * 计入的订单状态（2026-12-05 用户定）：待审核、仓库确认、出库中、已发货；已驳回、已取消不算
 * 12-05 财务对账做完：调用时传 opt.st（共用数据，含 payments），占用 = 订单金额 − 已核销（见 shared/qfFinance.js）
 */
import { paidOf } from './qfFinance.js'

/** 计入统计的订单状态 */
export const COUNTED = ['pending', 'approved', 'partial', 'shipped', 'sent']

/** 接近额度的提醒线：占用超过额度的 80% */
export const WARN_RATE = 0.8

const round2 = (n) => Math.round(n * 100) / 100

/**
 * 某客户的账款汇总
 * @param {Array} orders 全部订单
 * @param {string} account 客户账号
 * @param {object} [opt] { month: 'YYYY-MM' 统计哪个月（默认当前月）, exclude: 不计入的订单编号（审核页传本单，避免重复算） }
 * @returns {{ monthCnt: number, monthAmt: number, used: number }} 本月笔数、本月金额、占用额度（所有计入订单）
 */
export function accountSummary(orders, account, opt = {}) {
  const d = new Date()
  const month = opt.month || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  const mine = (orders || []).filter((o) => o.account === account && COUNTED.includes(o.status) && o.no !== opt.exclude)
  const thisMonth = mine.filter((o) => String(o.time || '').startsWith(month))
  // 占用额度（12-05 财务对账做完后）：传了 opt.st（含 payments）就减去已核销的部分，按未付欠款算；
  // 已付金额是美元，按这张账单锁定的汇率换回人民币（额度是人民币）
  const paidCny = (o) => (opt.st && o.bill && !o.bill.void ? paidOf(opt.st, o.no) * o.bill.rate : 0)
  return {
    monthCnt: thisMonth.length,
    monthAmt: round2(thisMonth.reduce((a, o) => a + (o.amount || 0), 0)),
    used: round2(mine.reduce((a, o) => a + Math.max(0, (o.amount || 0) - paidCny(o)), 0))
  }
}

/**
 * 加上本单后的额度状态
 * @param {number|undefined} limit 授信额度（空或 0 = 不限额）
 * @param {number} used 本单以外的占用
 * @param {number} amount 本单金额
 * @returns {{ level: 'none'|'ok'|'warn'|'over', after: number, over: number, rate: number }}
 *   level：none 不限额 / ok 正常 / warn 超过 80% / over 超额；after 加本单后占用；over 超出金额
 */
export function creditCheck(limit, used, amount) {
  const after = round2(used + amount)
  if (!(limit > 0)) return { level: 'none', after, over: 0, rate: 0 }
  const rate = after / limit
  const over = round2(Math.max(0, after - limit))
  return { level: over > 0 ? 'over' : rate >= WARN_RATE ? 'warn' : 'ok', after, over, rate }
}

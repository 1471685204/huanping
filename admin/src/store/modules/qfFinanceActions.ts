// @ts-nocheck
/**
 * 财务对账的写操作（登记收款 + 核销、改核销、作废收款、销账、改汇率）
 * 从 qfDemo.ts 拆出来（那个文件快 500 行了），由 qfDemo store 调用 financeActions(s, ctx) 挂上
 * 计算都在 shared/qfFinance.js，这里只管校验、写数据、发客户消息
 */
import { checkAllocs, r2, usd } from '../../../../shared/qfFinance'

/**
 * @param s 后台 store 的共用数据
 * @param ctx { now 取当前时间, roleName 当前演示角色名, notifyAccount(account, title, text, no) 给客户发 APP 消息 }
 */
export function financeActions(s, ctx) {
  const pad = (n) => String(n).padStart(4, '0')
  // 收款编号：SK + 到账日期 + 4 位流水，如 SK202612050002
  const nextNo = (date) => `SK${String(date).replace(/-/g, '')}${pad(s.paySeq++)}`

  /** 校验表单里的金额、日期 */
  const checkBase = (f) => {
    if (!s.customers.some((c) => c.account === f.account)) throw new Error('请选择客户')
    if (!(Number(f.usd) > 0)) throw new Error('金额要大于 0')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.date || ''))) throw new Error('请选择到账日期')
    if (f.kind === 'writeoff' && !String(f.note || '').trim()) throw new Error('销账请填写原因，如：电汇手续费、尾款抹零')
  }

  /**
   * 登记收款（kind=pay）或销账（kind=writeoff），同时核销到账单
   * @param f { account, kind, date, usd, method, ref, imgs, note, allocs:[{ no, usd }] }
   * @returns 新收款记录
   */
  const addPayment = (f) => {
    checkBase(f)
    const pay = { ...f, usd: r2(f.usd), note: String(f.note || '').trim(), ref: String(f.ref || '').trim() }
    pay.allocs = checkAllocs(s, pay)
    Object.assign(pay, { id: `pay${Date.now()}`, no: nextNo(pay.date), time: ctx.now(), by: ctx.roleName(), void: false })
    s.payments.unshift(pay)
    const left = r2(pay.usd - pay.allocs.reduce((a, x) => a + x.usd, 0))
    const to = pay.allocs.map((x) => x.no).join('、')
    if (pay.kind === 'writeoff') ctx.notifyAccount(pay.account, '账单已调整', `${to} 销账 ${usd(pay.usd)}（${pay.note}）`, pay.allocs[0]?.no)
    else ctx.notifyAccount(pay.account, '收款已确认', `已收到 ${usd(pay.usd)}（${pay.date} 到账）${to ? `，已抵 ${to}` : ''}${left > 0 ? `，${usd(left)} 转为预收余额` : ''}`, pay.allocs[0]?.no)
    return pay
  }

  /** 改一笔收款的核销分配（金额、日期不改；要改金额就作废重登） */
  const reallocPayment = (id, allocs) => {
    const pay = s.payments.find((p) => p.id === id)
    if (!pay || pay.void) throw new Error('收款记录不存在或已作废')
    pay.allocs = checkAllocs(s, { ...pay, allocs }, id)
  }

  /** 作废收款（登记错了）：核销一起撤掉，账单恢复未付；原因必填 */
  const voidPayment = (id, reason) => {
    const pay = s.payments.find((p) => p.id === id)
    if (!pay || pay.void) throw new Error('收款记录不存在或已作废')
    if (!String(reason || '').trim()) throw new Error('请填写作废原因')
    Object.assign(pay, { void: true, voidReason: String(reason).trim(), voidTime: ctx.now(), voidBy: ctx.roleName() })
    ctx.notifyAccount(pay.account, '账单已调整', `${pay.kind === 'writeoff' ? '销账' : '收款'} ${pay.no}（${usd(pay.usd)}）已作废：${pay.voidReason}`, pay.allocs[0]?.no)
  }

  /** 改美元汇率：只影响之后审核通过的订单，已生成的账单汇率不变 */
  const setUsdRate = (v) => {
    const n = Number(v)
    if (!(n > 0 && n < 100)) throw new Error('汇率填 1 美元兑多少人民币，如 7.1')
    s.finance = { ...(s.finance || {}), usdRate: Math.round(n * 10000) / 10000 }
  }

  return { addPayment, reallocPayment, voidPayment, setUsdRate }
}

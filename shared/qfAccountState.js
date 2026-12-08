/**
 * 客户账户状态（12-07 用户定，做法参照 B2B 常见的「信用冻结 credit hold」：欠款不付时暂停下单，账户保留）
 * customer.accountState：
 *   active   正常（没有这个字段的旧数据都按正常）
 *   hold     暂停下单：能登录、看商品、查账单、加订单库，不能提交订单
 *   disabled 停用：不能登录（不再合作）
 * customer.stateLogs = [{ time, from, to, reason, by }]：改状态的记录，原因只给后台看
 * 只做手动切换；按逾期天数 / 超额度自动暂停等账期定了再做
 * 已提交的订单不受影响，照常审核、出库
 */
export const ACCOUNT_STATES = [
  { value: 'active', label: '正常', tag: 'success' },
  { value: 'hold', label: '暂停下单', tag: 'warning' },
  { value: 'disabled', label: '停用', tag: 'info' }
]

/** 客户当前状态，旧数据没有字段按正常 */
export const stateOf = (c) => (ACCOUNT_STATES.some((s) => s.value === c?.accountState) ? c.accountState : 'active')

/** 状态的中文名 */
export const stateLabel = (v) => ACCOUNT_STATES.find((s) => s.value === v)?.label || '正常'

/** 能不能提交新订单 */
export const canOrder = (c) => stateOf(c) === 'active'

/** 发给客户的 APP 消息文字（不含后台填的原因） */
export const stateMsg = (to) =>
  ({
    active: { title: '账户已恢复', text: '您的账户已恢复正常，可以继续下单' },
    hold: { title: '账户已暂停下单', text: '您的账户已暂停下单，可以继续查看商品和账单。如有疑问请联系业务员' },
    disabled: { title: '账户已停用', text: '您的账户已停用，如有疑问请联系业务员' }
  })[to]

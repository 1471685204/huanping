/**
 * 产品可见范围（甲方清单：全部客户 / 指定客户分组 / 指定单个客户；用户 2026-12-04 定三种都做）
 * 做法参照 Shopify B2B「商品目录分配给客户公司 / 客户组」：后台给产品设可见范围，APP 只显示客户能看的
 *
 * product.visibility = { mode: "all" | "limit", groups: [分组 id], customers: [客户 id] }
 *   - 没有 visibility 或 mode = all：所有已审核客户可见（旧数据都按这个）
 *   - mode = limit：客户在任一指定分组里，或客户本人在名单里，才可见（两种条件满足一个就行）
 * db.customerGroups = [{ id, name, desc }]；customer.groups = [分组 id]
 * 下架（onShelf = false）对所有客户隐藏，和可见范围无关，两个条件都满足才显示
 */

/**
 * 某客户能不能看到某产品（不管上下架）
 * @param {object} p 产品
 * @param {object} customer 客户（含 id、groups）；没登录传 null
 * @returns {boolean}
 */
export function canSee(p, customer) {
  const v = p?.visibility
  if (!v || v.mode !== 'limit') return true
  if (!customer) return false
  if ((v.customers || []).includes(customer.id)) return true
  return (customer.groups || []).some((g) => (v.groups || []).includes(g))
}

/**
 * 可见范围的文字说明（后台列表、编辑页显示用），如「全部客户」「VIP 大客户组 + 2 个客户」
 * @param {object} state 共用状态（含 customerGroups）
 * @param {object} p 产品
 */
export function visText(state, p) {
  const v = p?.visibility
  if (!v || v.mode !== 'limit') return '全部客户'
  const gs = (v.groups || []).map((id) => (state?.customerGroups || []).find((g) => g.id === id)?.name).filter(Boolean)
  const n = (v.customers || []).length
  const parts = [...gs, n ? `${n} 个指定客户` : '']
  return parts.filter(Boolean).join(' + ') || '未指定（谁都看不到）'
}

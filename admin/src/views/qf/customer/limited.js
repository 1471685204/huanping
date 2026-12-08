/**
 * 客户能看到的限定商品（可见范围是「指定」的；全部客户可见的不算），客户管理列表、详情、小抽屉共用
 */
import { canSee } from '../../../../../shared/qfVisible.js'

/**
 * 某客户能看到的限定商品
 * @param {object} s 共用状态
 * @param {object} c 客户（含 id、groups）
 */
export const limitedFor = (s, c) => (s.products || []).filter((p) => p.visibility?.mode === 'limit' && canSee(p, c))

/**
 * 能看到的原因：单独指定 + 通过哪些分组（两种都有就都列出来）
 * @param {object} s 共用状态
 * @param {object} c 客户
 * @param {object} p 商品
 */
export const reasonFor = (s, c, p) => {
  const parts = (p.visibility.customers || []).includes(c.id) ? ['单独指定'] : []
  const via = (s.customerGroups || []).filter((g) => (c.groups || []).includes(g.id) && (p.visibility.groups || []).includes(g.id)).map((g) => g.name)
  if (via.length) parts.push(`分组：${via.join('、')}`)
  return parts.join(' + ')
}

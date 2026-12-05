/**
 * 品类参数模板（APP 与后台共用）
 *
 * 模板存在 db.json 的 categoryTemplates：{ 品类名: [{ name, type, options, unit, required }] }
 * 商品的参数值仍存在 product.params：[[字段名, 值], ...]
 * 显示时按模板的字段顺序取值；模板里删掉的字段，商品上的旧值保留但不显示
 */
import { CATEGORY_TEMPLATES, MOVED_TO_COMMON } from './qfCatalog.js'

/**
 * 取某个品类的参数模板。db.json 还没有模板（旧数据）时用初始模板
 * @param {object} state 共用状态（含 categoryTemplates）
 * @param {string} cat 品类名
 * @returns {Array<{name: string, type: string, options: string[], unit: string, required: boolean}> | null} 没有模板时返回 null
 */
export function templateOf(state, cat) {
  const t = state?.categoryTemplates?.[cat] || CATEGORY_TEMPLATES[cat] || null
  // 本地 db.json 里旧模板还带「适用车型」，这里统一去掉（已改成通用字段 product.models），避免详情页显示两遍
  return t ? t.filter((f) => !MOVED_TO_COMMON.includes(f.name)) : null
}

/**
 * 按模板把商品参数整理成 [字段名, 显示值]，值后面补单位（值里已经带了同样的单位就不补）
 * @param {object} state 共用状态
 * @param {object} p 商品
 * @returns {Array<[string, string]>} 没有模板时原样返回商品参数
 */
export function paramRows(state, p) {
  const fields = templateOf(state, p?.category)
  if (!fields) return p?.params || []
  const m = new Map(p?.params || [])
  return fields.map((f) => {
    const v = m.get(f.name)
    const s = v === undefined || v === null ? '' : String(v)
    return [f.name, s && f.unit && !s.endsWith(f.unit) ? s + f.unit : s]
  })
}

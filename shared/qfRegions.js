/**
 * 国家/地区：内置字典（qfCountryList.js，只读）+ 后台开关（db.regions）
 * 2026-12-07 用户定：国家/地区按 ISO 标准内置，名称、区号、币种不让后台改；
 * 后台只管「开放注册」「可售卖」、排序和汇率。币种跟客户注册国家走，价格仍按人民币存，APP 按汇率换算显示。
 *
 * db.regions = [{ name, reg, sell, rate, mode, rateAt }]，数组顺序就是排序（APP 注册页、商品售卖地区都按这个顺序）
 *   name 中文名（全库目前用中文名当国家标识，名称不重复）；rate：1 元人民币 = 多少当地货币，空 = 没设汇率，APP 显示人民币
 * db.countries 仍保留，内容 = 可售卖国家名（按排序），商品售卖地区、运费模板、APP 按国家分类都读它，后台保存时同步生成
 * 不在 db.regions 里的国家 = 不开放注册、不可售卖
 */
import { COUNTRY_LIST } from './qfCountryList.js'

export { COUNTRY_LIST }

/** 按中文名查字典，查不到返回 null */
export const countryOf = (name) => COUNTRY_LIST.find((c) => c.name === name) || null

/** 初始开关：6 个主要市场都开放注册和售卖，汇率是演示值（原 qfSeed.js 的 RATES） */
export const DEFAULT_REGIONS = [
  { name: '尼日利亚', reg: true, sell: true, rate: 212 },
  { name: '肯尼亚', reg: true, sell: true, rate: 18.1 },
  { name: '埃及', reg: true, sell: true, rate: 6.8 },
  { name: '巴西', reg: true, sell: true, rate: 0.79 },
  { name: '阿根廷', reg: true, sell: true, rate: 138 },
  { name: '哥伦比亚', reg: true, sell: true, rate: 560 }
]
export const defaultRegions = () => DEFAULT_REGIONS.map((r) => ({ ...r, mode: 'auto', rateAt: null }))

const regionsOf = (s) => (Array.isArray(s?.regions) ? s.regions : DEFAULT_REGIONS)

/** 可售卖国家名（按排序） */
export const sellNames = (s) => regionsOf(s).filter((r) => r.sell && countryOf(r.name)).map((r) => r.name)

/** 开放注册的国家（字典条目，按排序） */
export const regCountries = (s) => regionsOf(s).filter((r) => r.reg).map((r) => countryOf(r.name)).filter(Boolean)

/** 全部国家，开放注册的排前面（登录、找回密码用：老客户的国家后来关了注册，也要能登录） */
export const allCountries = (s) => {
  const open = regCountries(s)
  return [...open, ...COUNTRY_LIST.filter((c) => !open.includes(c))]
}

/**
 * 某国家的币种和汇率，APP 显示金额用
 * @returns {{ code, symbol, rate } | null} 没设汇率返回 null（APP 显示人民币）
 */
export const currencyOf = (s, name) => {
  const c = countryOf(name)
  const r = regionsOf(s).find((x) => x.name === name)
  if (!c || !(r?.rate > 0)) return null
  return { code: c.cur, symbol: c.sym, rate: r.rate }
}

/**
 * 汇率自动更新（12-07 用户定，做法参照 Shopify：默认自动、可改成固定）
 * region.mode：auto 自动（每天从 Frankfurter 拉，frankfurter.dev，免费、无需 key，汇总各国央行参考汇率）/ fixed 固定（手填，不跟市场变）
 * region.rateAt：汇率最后更新时间；db.rateSync = { at, ok, msg }：最近一次自动拉取的结果
 * 拉取在 qfMockServer.js 里做（正式环境换成后端定时任务）；拉不到时沿用上一次的汇率，不会变成空
 */
export const RATE_API = 'https://api.frankfurter.dev/v2/rates'
/** 超过这么多天没更新，后台标红 */
export const STALE_DAYS = 3

/** 需要自动更新的币种（已启用、自动模式） */
export const autoCurrencies = (s) => [...new Set(regionsOf(s).filter((r) => r.mode !== 'fixed').map((r) => countryOf(r.name)?.cur).filter(Boolean))]

/**
 * 把拉到的汇率写进 regions
 * @param {object} db 数据
 * @param {Record<string, number>} rates { NGN: 206.95, ... }，1 元人民币 = 多少当地货币
 * @param {string} at 更新时间
 * @returns {number} 更新了几个国家
 */
export function applyRates(db, rates, at) {
  let n = 0
  ;(db.regions || []).forEach((r) => {
    const v = rates[countryOf(r.name)?.cur]
    if (r.mode === 'fixed' || !(v > 0)) return
    r.rate = v
    r.rateAt = at
    n++
  })
  return n
}

/** 汇率是不是太久没更新（自动模式才看） */
export const isStale = (r, today = new Date()) => {
  if (r.mode === 'fixed') return false
  if (!r.rateAt) return true
  return (today - new Date(r.rateAt.replace(' ', 'T'))) / 864e5 > STALE_DAYS
}

/** 旧 db.json 没有 regions：用初始开关补上，并按它生成 countries。不升 SCHEMA，幂等 */
export function backfillRegions(db) {
  if (Array.isArray(db.regions)) {
    // 12-07 加汇率模式：旧数据没有 mode 的都按自动
    let changed = false
    db.regions.forEach((r) => { if (!r.mode) { r.mode = 'auto'; r.rateAt = r.rateAt || null; changed = true } })
    return changed
  }
  db.regions = defaultRegions()
  // 旧数据里后台加过的国家（字典里有的）补成可售卖，免得商品上的售卖地区丢失
  ;(db.countries || []).forEach((n) => {
    if (countryOf(n) && !db.regions.some((r) => r.name === n)) db.regions.push({ name: n, reg: true, sell: true, rate: null, mode: 'auto', rateAt: null })
  })
  db.countries = sellNames(db)
  return true
}

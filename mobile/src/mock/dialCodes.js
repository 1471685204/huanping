/**
 * 国家 + 国际区号（注册、登录、找回密码、收货地址共用）
 * 2026-12-07 起数据来自共用字典 shared/qfCountryList.js（ISO 3166-1，约 247 个），不再在 APP 里写死
 * 选国家就确定区号，不允许手填区号，避免「区号 +86、国家选尼日利亚」这种对不上的情况
 * 列表范围：注册页只列后台「国家/地区」里开放注册的国家；登录、找回密码、收货地址列全部（开放注册的排前面）
 * iso 小写用来显示国旗（图片在 src/assets/flags，来自开源库 flag-icons，MIT 协议）
 */
import { COUNTRY_LIST, countryOf } from '../../../shared/qfRegions.js'

const toDial = (c) => ({ name: c.name, iso: c.iso.toLowerCase(), en: c.en, dial: c.dial })
export const ALL_DIAL = COUNTRY_LIST.map(toDial)

/** 查不到时（旧数据、国家名写错）给尼日利亚，保证区号始终有值 */
export const getCountry = (name) => {
  const c = countryOf(name) || countryOf('尼日利亚')
  return toDial(c)
}
export const toDialList = (list) => list.map(toDial)

/** 国旗图片地址（Vite 打包时一起带上，不依赖外网；Windows 不显示国旗 emoji，所以用图片） */
const FLAGS = import.meta.glob('../assets/flags/*.svg', { eager: true, query: '?url', import: 'default' })
export const flagUrl = (iso) => FLAGS[`../assets/flags/${iso}.svg`] || ''

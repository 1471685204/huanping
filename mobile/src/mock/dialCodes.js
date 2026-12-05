/**
 * 国家 + 国际区号（注册、登录、找回密码、收货地址共用）
 * 选国家就确定区号，不允许手填区号，避免「区号 +86、国家选尼日利亚」这种对不上的情况
 * 排序：业务主要市场在前，其余按地区
 * iso：ISO 3166 两位代码，用来显示国旗（图片在 src/assets/flags，来自开源库 flag-icons，MIT 协议）
 * 正式开发建议用完整的 ISO 3166 国家表（约 240 个），后台可维护
 */
export const DIAL_COUNTRIES = [
  // 主要市场
  { name: '尼日利亚', iso: 'ng', en: 'Nigeria', dial: '+234' },
  { name: '肯尼亚', iso: 'ke', en: 'Kenya', dial: '+254' },
  { name: '埃及', iso: 'eg', en: 'Egypt', dial: '+20' },
  { name: '巴西', iso: 'br', en: 'Brazil', dial: '+55' },
  { name: '阿根廷', iso: 'ar', en: 'Argentina', dial: '+54' },
  { name: '哥伦比亚', iso: 'co', en: 'Colombia', dial: '+57' },
  { name: '中国', iso: 'cn', en: 'China', dial: '+86' },
  // 非洲
  { name: '加纳', iso: 'gh', en: 'Ghana', dial: '+233' },
  { name: '坦桑尼亚', iso: 'tz', en: 'Tanzania', dial: '+255' },
  { name: '乌干达', iso: 'ug', en: 'Uganda', dial: '+256' },
  { name: '埃塞俄比亚', iso: 'et', en: 'Ethiopia', dial: '+251' },
  { name: '南非', iso: 'za', en: 'South Africa', dial: '+27' },
  { name: '摩洛哥', iso: 'ma', en: 'Morocco', dial: '+212' },
  { name: '阿尔及利亚', iso: 'dz', en: 'Algeria', dial: '+213' },
  { name: '喀麦隆', iso: 'cm', en: 'Cameroon', dial: '+237' },
  { name: '科特迪瓦', iso: 'ci', en: "Côte d'Ivoire", dial: '+225' },
  // 拉美
  { name: '墨西哥', iso: 'mx', en: 'Mexico', dial: '+52' },
  { name: '秘鲁', iso: 'pe', en: 'Peru', dial: '+51' },
  { name: '智利', iso: 'cl', en: 'Chile', dial: '+56' },
  { name: '厄瓜多尔', iso: 'ec', en: 'Ecuador', dial: '+593' },
  { name: '玻利维亚', iso: 'bo', en: 'Bolivia', dial: '+591' },
  { name: '巴拉圭', iso: 'py', en: 'Paraguay', dial: '+595' },
  { name: '危地马拉', iso: 'gt', en: 'Guatemala', dial: '+502' },
  // 亚洲 / 中东
  { name: '越南', iso: 'vn', en: 'Vietnam', dial: '+84' },
  { name: '泰国', iso: 'th', en: 'Thailand', dial: '+66' },
  { name: '印度尼西亚', iso: 'id', en: 'Indonesia', dial: '+62' },
  { name: '菲律宾', iso: 'ph', en: 'Philippines', dial: '+63' },
  { name: '马来西亚', iso: 'my', en: 'Malaysia', dial: '+60' },
  { name: '缅甸', iso: 'mm', en: 'Myanmar', dial: '+95' },
  { name: '柬埔寨', iso: 'kh', en: 'Cambodia', dial: '+855' },
  { name: '孟加拉国', iso: 'bd', en: 'Bangladesh', dial: '+880' },
  { name: '巴基斯坦', iso: 'pk', en: 'Pakistan', dial: '+92' },
  { name: '印度', iso: 'in', en: 'India', dial: '+91' },
  { name: '伊拉克', iso: 'iq', en: 'Iraq', dial: '+964' },
  { name: '沙特阿拉伯', iso: 'sa', en: 'Saudi Arabia', dial: '+966' },
  { name: '阿联酋', iso: 'ae', en: 'UAE', dial: '+971' },
  { name: '土耳其', iso: 'tr', en: 'Turkey', dial: '+90' },
  { name: '俄罗斯', iso: 'ru', en: 'Russia', dial: '+7' },
  { name: '美国', iso: 'us', en: 'United States', dial: '+1' }
]

export const getCountry = (name) => DIAL_COUNTRIES.find((c) => c.name === name) || DIAL_COUNTRIES[0]

/** 国旗图片地址（Vite 打包时一起带上，不依赖外网；Windows 不显示国旗 emoji，所以用图片） */
const FLAGS = import.meta.glob('../assets/flags/*.svg', { eager: true, query: '?url', import: 'default' })
export const flagUrl = (iso) => FLAGS[`../assets/flags/${iso}.svg`] || ''

/**
 * 奇峰机车配件 - APP 演示数据（P0 demo）
 * 纯前端模拟，正式开发时由后端接口返回
 * 注意：正式环境后端只返回当前客户等级对应的一种价格，这里两种价格都放在前端仅为演示
 */

/** 生成占位图（SVG，无需外网） */
export const ph = (text, bg = '#1171F8') =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${bg}"/><text x="150" y="160" font-size="30" fill="#fff" text-anchor="middle" font-family="sans-serif">${text}</text></svg>`
  )

/** 综合品类 */
export const CATEGORIES = [
  { key: 'ignitor', name: '点火器', color: '#1171F8' },
  { key: 'rectifier', name: '整流器', color: '#00a870' },
  { key: 'relay', name: '继电器', color: '#ff7d00' },
  { key: 'flasher', name: '闪光器', color: '#7b61ff' },
  { key: 'coil', name: '高压包', color: '#f53f3f' }
]

/** 国家分类（一级，直接是国家） */
export const COUNTRIES = ['尼日利亚', '肯尼亚', '埃及', '巴西', '阿根廷', '哥伦比亚']

const MODELS = ['CG125', 'GN125', 'YBR125', 'AX100', 'WAVE110', 'BOXER BM150']
const SPECS = ['DC 12V / 5针', 'AC 12V / 4针', 'DC 12V / 6针', '12V 3A / 2针']
const CODE = { ignitor: 'IG', rectifier: 'RE', relay: 'RL', flasher: 'FL', coil: 'HC' }

/** 生成产品 */
export function seedProducts() {
  const list = []
  let id = 1
  CATEGORIES.forEach((c, ci) => {
    for (let i = 0; i < 4; i++) {
      const model = MODELS[(ci + i) % MODELS.length]
      const base = 8 + ci * 3 + i * 1.5
      list.push({
        id: id++,
        code: `QF-${CODE[c.key]}-${String(i + 1).padStart(3, '0')}`,
        name: `${model} ${c.name}`,
        category: c.key,
        countries: [COUNTRIES[(ci + i) % 6], COUNTRIES[(ci + i + 2) % 6]],
        models: [model, MODELS[(ci + i + 1) % MODELS.length]],
        spec: SPECS[(ci + i) % SPECS.length],
        boxQty: [50, 100, 200][i % 3],
        priceNormal: +base.toFixed(2),
        priceVip: +(base * 0.9).toFixed(2),
        stock: i === 3 ? 30 : 2000 + i * 500,
        images: [ph(`${c.name} ${i + 1}`, c.color), ph(model, '#4e5969')],
        onShelf: true
      })
    }
  })
  return list
}

/** 演示登录口令（三个演示账号共用） */
export const DEMO_PWD = '123456'

/** 演示账号 */
export function seedUsers() {
  return [
    {
      account: '13800000001',
      pwd: DEMO_PWD,
      company: 'Lagos Moto Parts Ltd.',
      contact: 'Mr. Ade',
      contactPhone: '+234 803 000 0001',
      country: '尼日利亚',
      status: 'approved',
      level: 'normal'
    },
    {
      account: '13800000002',
      pwd: DEMO_PWD,
      company: 'São Paulo Motopeças',
      contact: 'Carlos',
      contactPhone: '+55 11 9000 0002',
      country: '巴西',
      status: 'approved',
      level: 'vip'
    },
    {
      account: '13800000003',
      pwd: DEMO_PWD,
      company: 'Nairobi Spares',
      contact: 'John',
      contactPhone: '+254 700 000 003',
      country: '肯尼亚',
      status: 'pending',
      level: 'normal'
    }
  ]
}

export const STATUS_TEXT = {
  // 客户看到的叫法：后台「待审核」在 APP 显示「待确认」
  pending: '待确认',
  // 照甲方清单：待审核 → 仓库确认 → 已出库 → 已发货（APP 对客户的叫法）
  // 2026-12-05：shipped 改叫「已出库」；支持分批出库，加 partial 部分出库
  approved: '待出库',
  partial: '部分出库',
  shipped: '已出库',
  sent: '已发货',
  cancelled: '已取消',
  rejected: '已驳回'
}
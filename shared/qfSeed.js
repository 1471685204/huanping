/**
 * 奇峰机车配件 - 初始演示数据（APP 与后台共用）
 * 第一次启动或点「重置演示数据」时写入 shared/data/db.json
 */
import { igniter, gy6Kit } from './qfDemoProducts.js'
import { CATALOG, CATEGORY_PARAMS, CATEGORY_TEMPLATES, detailExtra, catalogMedia } from './qfCatalog.js'
import { normalizeOrder } from './qfOrder.js'
import { backfillIds } from './qfIds.js'
import { backfillFinance } from './qfFinance.js'
const DEMO_PWD = String(123456)
/** 数据结构版本。改了初始数据格式就 +1，旧的 db.json 会自动重建（2：账号改为「区号 + 手机号」；3：待审核账号增加到 3 个） */
export const SCHEMA = 36 // 36：所有演示商品都选了运费模板（运费模板必填，12-05 用户定）；35：订单加出库单 shipments（分批出库 / 发货）、部分出库状态，旧订单自动转换；34：重新触发补授信额度（33 升级时补额度代码还没生效，旧客户没补上）；33：客户加授信额度 creditLimit（演示：001 1.2 万、002 20 万）；32：商品加 createdAt、draft（草稿），演示数据多一个草稿；31：客户分组 customerGroups、产品可见范围 visibility；30：无规格产品转成一条规格、规格加库存预警值 warn、默认包装改通用字段 pack；29：运费改为按国家的运费模板 shipTemplates，产品存 shipTpl；去掉「是否跨境出口」；28：加工定制改为通用开关 customizable；27：适配车型改为通用字段（模板去掉「适用车型」，SH125 / YBR125 车型写全）；26：新增客户 APP 消息 msgs；25：新增品类参数模板 categoryTemplates；24：高压包 ② 补「是否跨境出口：否」；23：高压包 ② 规格名加「高压包」后缀；22：高压包扩到 5 个，照 1688 属性改名称、型号、参数、件重尺；21：高压包第 1 个换成 3 张实拍主图 + 视频封面；20：闪光器前 2 个照 1688 属性改为巴西三针/二针、6-12V 通用，加件重尺；19：闪光器第 1 个换成 5 张实拍主图 + 视频封面；18：继电器前 3 个改成无规格（点开直接看库存、填数量）；17：继电器字段照 1688 整理，第 2、3 个换成 Sea-Doo、Yamaha YFM660 启动继电器；16：继电器第 1 个换成 KTM 启动继电器 + 4 张实拍图；15：整流器 Honda SH125 实拍商品移到整流器第 1 个；14：整流器参数补全（调节电压、电压、功率、用途、颜色、重量等）；13：整流器 Honda SH125（31600-KTF-641）换成实拍主图 + 视频封面；12：点火器前 5 个规格图换成实拍图；11：点火器主图换成用户提供的 5 张实拍图 + 新视频封面；10：点火器加工定制改为「是」；9：点火器详情照 1688 增加加工定制、适用场景、包装方式、材质、件重尺（体积、重量），去掉跨境信息；4：已通过客户增加 auditLevel、auditTime；5：点火器增加款式等；6：改为 1688 式规格（真实型号）+ GY6 套件，去掉颜色和服务标签；7：参数只保留参考图字段、运费按个（perPiece）、主图换成用户图片；8：5 个品类换成按 1688 写法的商品名称和规格，同品类参数项统一
export const CATEGORIES = ['点火器', '整流器', '继电器', '闪光器', '高压包']

/**
 * 汇率：1 元人民币 = 多少当地货币（演示数值，正式环境后台维护，每天更新）
 * 运费、价格都按人民币存，APP 按客户所在国家换算显示
 */
export const RATES = {
  尼日利亚: { code: 'NGN', symbol: '₦', rate: 212 },
  肯尼亚: { code: 'KES', symbol: 'KSh', rate: 18.1 },
  埃及: { code: 'EGP', symbol: 'E£', rate: 6.8 },
  巴西: { code: 'BRL', symbol: 'R$', rate: 0.79 },
  阿根廷: { code: 'ARS', symbol: 'AR$', rate: 138 },
  哥伦比亚: { code: 'COP', symbol: 'COL$', rate: 560 }
}

export const COUNTRIES = ['尼日利亚', '肯尼亚', '埃及', '巴西', '阿根廷', '哥伦比亚']
/**
 * 运费模板初始数据（演示值，人民币）：默认运费 + 按国家单独设置；产品上用 shipTpl 选模板
 * 模板 1 原来是 GY6 点火器的「每个 0.5 元、起步 60 元」，模板 2 原来是套件的「每个 1 元、起步 60 元」，作为默认运费保留
 */
const SHIP_TEMPLATES = [
  { id: 1, name: '小件电装 · 海运拼箱', from: '广东 广州', def: { perPiece: 0.5, minFee: 60 }, rules: [
    { country: '尼日利亚', perPiece: 0.6, minFee: 80, noShip: false },
    { country: '巴西', perPiece: 0.8, minFee: 100, noShip: false },
    { country: '阿根廷', perPiece: 0.9, minFee: 120, noShip: false }
  ] },
  { id: 2, name: '套件 · 海运拼箱', from: '广东 广州', def: { perPiece: 1, minFee: 60 }, rules: [
    { country: '巴西', perPiece: 1.5, minFee: 120, noShip: false },
    { country: '哥伦比亚', perPiece: 0, minFee: 0, noShip: true }
  ] }
]
const COLORS = ['#1171F8', '#00a870', '#ff7d00', '#7b61ff', '#f53f3f']
const ph = (text, bg = '#1171F8') =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${bg}"/><text x="150" y="160" font-size="30" fill="#fff" text-anchor="middle" font-family="sans-serif">${text}</text></svg>`
  )

/**
 * 生成 5 个品类的演示商品（清单见 qfCatalog.js），前 2 个用完整演示商品覆盖
 * @returns {object[]} 商品列表
 */
function buildProducts() {
  const codes = ['IG', 'RE', 'RL', 'FL', 'HC']
  const products = []
  let id = 1
  // 商品清单见 qfCatalog.js；VIP 价 = 普通价 9 折；每个品类第 4 个商品库存只有 30，用来演示库存不足
  CATEGORIES.forEach((c, ci) => {
    CATALOG[c].forEach(([name, model, models, spec, skuList, p1], i) => {
      // 规格列表写成单个数字 = 没有规格、只有一个价格（如继电器前 3 个）：详情页直接显示库存，填数量加购
      const noSku = typeof skuList === 'number'
      const per = i === 3 ? Math.ceil(30 / (noSku ? 1 : skuList.length)) : 2000 + i * 500
      // 有实拍图的商品（见 qfCatalog.js 的 MEDIA）用实拍主图、视频封面和规格图，其余用占位图
      const media = catalogMedia(c, i)
      const skus = noSku ? [] : skuList.map(([sn, pn], k) => ({
        id: `s${k + 1}`, name: sn, img: media.skuImgs?.[k] || '', priceNormal: pn, priceVip: +(pn * 0.9).toFixed(2), stock: per, locked: 0
      }))
      products.push({
        id: id++,
        code: `QF-${codes[ci]}-${String(i + 1).padStart(3, '0')}`,
        name,
        brand: '奇峰 QIFENG',
        model,
        category: c,
        countries: [COUNTRIES[(ci + i) % 6], COUNTRIES[(ci + i + 2) % 6]],
        models,
        spec,
        boxQty: [50, 100, 200][i % 3],
        // 没有规格的商品不带 skus 字段，APP 和后台都按「无规格」处理
        ...(noSku ? {} : { skus }),
        params: CATEGORY_PARAMS[c](p1, i),
        // 详情页补充字段：类型、件重尺（见 qfCatalog.js 的 DETAIL_EXTRA）
        ...detailExtra(c, i, skus),
        priceNormal: noSku ? skuList : Math.min(...skus.map((s) => s.priceNormal)),
        priceVip: noSku ? +(skuList * 0.9).toFixed(2) : Math.min(...skus.map((s) => s.priceVip)),
        stock: noSku ? per : skus.reduce((a, s) => a + s.stock, 0),
        locked: 0,
        onShelf: true,
        images: media.images || [ph(`${c} ${i + 1}`, COLORS[ci]), ph(model.slice(0, 14), '#4e5969')],
        ...(media.video ? { video: media.video } : {})
      })
    })
  })
  // 完整演示商品：QF-IG-001 点火器（7 个型号）、QF-IG-002 GY6 点火套件（套装 + 单配件）
  // 合计库存 = 各规格之和；默认价格 = 最低规格价（列表页显示「¥x 起」）
  const full = (p, d) => {
    Object.assign(p, d)
    p.stock = d.skus.reduce((a, s) => a + s.stock, 0)
    p.locked = 0
    p.priceNormal = Math.min(...d.skus.map((s) => s.priceNormal))
    p.priceVip = Math.min(...d.skus.map((s) => s.priceVip))
  }
  full(products[0], igniter())
  full(products[1], gy6Kit())
  return products
}

/**
 * 生成完整的初始演示数据：商品、客户、地址、通知和 3 张预置订单
 * @returns {object} 写入 db.json 的整库数据
 */
export function seed() {
  const products = buildProducts()
  // 「是否支持定制加工」改成通用字段：照各商品原来的参数「加工定制」值，只有写了「否」的才是不支持；没写的按支持
  products.forEach((p, pi) => {
    p.customizable = (p.params || []).find((r) => r[0] === '加工定制')?.[1] !== '否'
    // 原来写在产品上的运费（只有 2 个点火器有）改成选用运费模板：每个 0.5 元的用模板 1，每个 1 元的用模板 2
    if (p.ship) {
      p.shipTpl = p.ship.perPiece >= 1 ? 2 : 1
      delete p.ship
    }
    // 运费模板必填（2026-12-05 用户定，不能出现运费 0）：没选的演示商品都用模板 1「小件电装」
    if (!p.shipTpl) p.shipTpl = 1
    // 规格至少一项（2026-12-04 用户定）：原来无规格的产品转成一条规格 s1
    if (!p.skus?.length) {
      p.skus = [{
        id: 's1', name: p.spec || p.model || '标准款', code: '', img: '',
        priceNormal: p.priceNormal, priceVip: p.priceVip, stock: p.stock, locked: p.locked || 0
      }]
      if (p.sizes?.['']) p.sizes = { s1: p.sizes[''] }
    }
    // 库存预警值：可用库存低于这个数就提醒（演示值 100）
    p.skus.forEach((s) => (s.warn = s.warn ?? 100))
    // 默认包装改成通用字段 pack（原来只有点火器在参数「包装方式」里写了）
    const pk = (p.params || []).find((r) => r[0] === '包装方式')?.[1]
    p.pack = { type: pk === '中性白色纸盒' ? '中性白盒' : pk || '中性白盒', img: '' }
    // 创建时间（演示：按货号顺序从 2026-11-01 起每天一个）；draft = 草稿（没填完、没发布过，始终下架）
    p.createdAt = `2026-11-${String(1 + (pi % 28)).padStart(2, '0')} 09:${String(10 + pi).padStart(2, '0')}:00`
    p.draft = false
  })
  const customers = [
    { id: 1, company: 'Lagos Moto Parts Ltd.', contact: 'Mr. Ade', accountType: 'phone', account: '+234 8030000001', pwd: DEMO_PWD, phone: '+234 8030000001', country: '尼日利亚', status: 'approved', level: 'normal', auditLevel: 'normal', auditTime: '2026-11-02 14:00:00', creditLimit: 12000, regTime: '2026-11-02 10:20:00' },
    { id: 2, company: 'São Paulo Motopeças', contact: 'Carlos', accountType: 'phone', account: '+55 11900000002', pwd: DEMO_PWD, phone: '+55 11900000002', country: '巴西', status: 'approved', level: 'vip', auditLevel: 'vip', auditTime: '2026-11-05 16:30:00', creditLimit: 200000, regTime: '2026-11-05 15:02:00' },
    { id: 3, company: 'Nairobi Spares', contact: 'John', accountType: 'phone', account: '+254 700000003', pwd: DEMO_PWD, phone: '+254 700000003', country: '肯尼亚', status: 'pending', level: 'normal', regTime: '2026-11-29 09:12:00' },
    { id: 5, company: 'Abuja Motor Parts', contact: 'Musa', accountType: 'phone', account: '+234 8030000005', pwd: DEMO_PWD, phone: '+234 8030000005', country: '尼日利亚', status: 'pending', level: 'normal', regTime: '2026-12-01 11:05:00' },
    { id: 4, company: 'Cairo Bike Center', contact: 'Ahmed', accountType: 'email', account: 'ahmed@cairobike.com', pwd: DEMO_PWD, phone: '+20 1000000004', country: '埃及', status: 'pending', level: 'normal', regTime: '2026-11-30 08:45:00' }
  ]
  // 演示「已下架」：两个停产老款下架（客户看不到，后台「已下架」页签能看到）
  ;['QF-RL-003', 'QF-FL-003'].forEach((c) => (products.find((p) => p.code === c).onShelf = false))
  // 演示草稿：复制一个整流器做成「还没填完」的草稿（只有名称、货号），列表「草稿」页签能看到
  const d0 = products.find((p) => p.code === 'QF-RE-002')
  products.push({ ...JSON.parse(JSON.stringify(d0)), id: 9001, code: 'QF-RE-005', name: '摩托车整流器 GY6 150 新款（草稿，资料待补）', draft: true, onShelf: false, images: [], params: [], models: [], stock: 0, locked: 0, skus: [{ id: 's1', name: '', code: '', img: '', priceNormal: 0, priceVip: 0, stock: 0, locked: 0, warn: 100 }], sizes: {}, shipTpl: null, createdAt: '2026-12-03 16:20:00', visibility: { mode: 'all', groups: [], customers: [] } })
  // 客户分组（演示）：001 尼日利亚客户进「非洲经销商」，002 巴西 VIP 进「VIP 大客户」
  customers[0].groups = ['g1']
  customers[1].groups = ['g2']
  customers.slice(2).forEach((c) => (c.groups = []))
  // 可见范围（演示）：点火器 QF-IG-003 只给 VIP 大客户组（大客户专供）；高压包 QF-HC-005 只给 001 一个客户（新品保密）
  products.find((p) => p.code === 'QF-IG-003').visibility = { mode: 'limit', groups: ['g2'], customers: [] }
  products.find((p) => p.code === 'QF-HC-005').visibility = { mode: 'limit', groups: [], customers: [1] }

  const addr = {
    '+234 8030000001': [{ id: 1, name: 'Mr. Ade', phone: '+234 8030000001', country: '尼日利亚', detail: 'No. 18 Industrial Road, Ikeja, Lagos', isDefault: true }],
    '+55 11900000002': [{ id: 2, name: 'Carlos', phone: '+55 11900000002', country: '巴西', detail: 'Rua das Peças 200, São Paulo', isDefault: true }]
  }

  const st = {
    schema: SCHEMA,
    products, customers, orders: [], lib: {}, addr, stockLogs: [],
    notices: [
      { id: 1, text: '新客户 Nairobi Spares 注册，待审核', time: '2026-11-29 09:12:00', read: true },
      { id: 2, text: '新客户 Cairo Bike Center 注册，待审核', time: '2026-11-30 08:45:00', read: false },
      { id: 3, text: '新客户 Abuja Motor Parts 注册，待审核', time: '2026-12-01 11:05:00', read: false }
    ],
    categories: [...CATEGORIES], countries: [...COUNTRIES], seq: 1,
    // 客户 APP 消息（出库提醒；对账提醒等 P1 对账做完再加）：{ 客户账号: [{ id, type, title, text, no, time, read }] }
    msgs: {},
    // 运费模板（按国家设运费，2026-12-04 用户定）：金额是演示值，人民币
    // 客户分组（产品可见范围用，2026-12-04 加）
    customerGroups: [{ id: 'g1', name: '非洲经销商', desc: '尼日利亚、肯尼亚、埃及的经销商' }, { id: 'g2', name: 'VIP 大客户', desc: '年采购量大、有专供型号的客户' }],
    groupSeq: 2,
    shipTemplates: JSON.parse(JSON.stringify(SHIP_TEMPLATES)),
    // 品类参数模板：后台「分类维护」里配置，新增 / 编辑产品时按模板出参数表单
    categoryTemplates: JSON.parse(JSON.stringify(CATEGORY_TEMPLATES))
  }

  // 预置 3 张订单：已发货（带演示物流信息）/ 仓库确认 / 待审核（甲方清单：待审核 → 仓库确认 → 出库中 → 已发货）
  const mk = (cid, lines, status, time) => {
    const c = customers.find((x) => x.id === cid)
    const items = lines.map(([pid, qty, r = {}], k) => {
      const p = products.find((x) => x.id === pid)
      // 有规格的商品，预置订单默认用第一个规格
      const sku = p.skus ? p.skus[0] : null
      const t = sku || p
      const price = c.level === 'vip' ? t.priceVip : t.priceNormal
      return {
        id: k + 1, pid, skuId: sku?.id || '', skuName: sku?.name || '',
        code: p.code, name: p.name, spec: p.spec, boxQty: p.boxQty, img: sku?.img || p.images[0], qty, price,
        amount: +(price * qty).toFixed(2),
        logoOn: !!r.logo, logoImg: r.logo ? ph('LOGO', '#1d2129') : '',
        boxOn: !!r.box, boxImg: r.box ? ph('BOX', '#ff7d00') : '',
        bagOn: !!r.bag, bagReq: r.bag || '', remark: r.remark || ''
      }
    })
    const logs = [{ time, text: '客户提交订单' }]
    // 待审核、待出库都锁库存（下单即锁），出库才扣减
    items.forEach((i) => {
      const p = products.find((x) => x.id === i.pid)
      const sku = i.skuId ? p.skus.find((x) => x.id === i.skuId) : null
      if (status === 'shipped' || status === 'sent') {
        p.stock -= i.qty
        if (sku) sku.stock -= i.qty
        st.stockLogs.push({ time, code: p.code, name: p.name + (sku ? ` · ${sku.name}` : ''), type: '出库', qty: -i.qty, remark: '' })
      } else {
        p.locked += i.qty
        if (sku) sku.locked += i.qty
      }
    })
    if (status !== 'pending') logs.push({ time, text: '[管理员] 审核通过，进入待出库' })
    if (status === 'shipped' || status === 'sent') logs.push({ time, text: '[仓库] 仓库出库完成，已扣减库存' })
    // 已发货的预置订单带一份演示物流信息（货代、提单号等都是演示值）
    const logistics = status === 'sent'
      ? { forwarder: '深圳演示国际货运', billNo: 'DEMO-BL-20261127', containerNo: 'DEMO1234567', etd: '2026-11-28', eta: '2027-01-05', photos: [ph('装箱照片', '#4e5969')], bills: [ph('提单', '#86909c')], remark: '' }
      : null
    if (logistics) logs.push({ time, text: `[管理员] 填写发货信息，订单已发货：${logistics.forwarder} 提单号 ${logistics.billNo}` })
    const no = `QF20261128${String(st.seq++).padStart(4, '0')}`
    st.stockLogs.forEach((l) => !l.remark && (l.remark = no))
    st.orders.unshift({
      no, cid, account: c.account, company: c.company, level: c.level, items,
      amount: +items.reduce((s, i) => s + i.amount, 0).toFixed(2), status, note: '',
      addr: { ...addr[c.account][0] }, time, adminRemark: '', logs,
      ...(logistics ? { logistics } : {})
    })
    // 演示物流轨迹（12-05）：已发货那张走海运，交货代 → 已发货 → 已开船
    if (logistics) {
      Object.assign(st.orders[0], { _seedTrack: [
        { time: '2026-11-27 09:30:00', node: '已交货代', text: '交给货代 深圳演示国际货运，等待开船', by: '仓库' },
        { time: '2026-11-27 16:00:00', node: '已发货', text: `提单号 ${logistics.billNo}，柜号 ${logistics.containerNo}，预计 ${logistics.etd} 开船，预计 ${logistics.eta} 到港`, by: '管理员' },
        { time: '2026-11-28 20:00:00', node: '已开船', text: '船已离开深圳盐田港', by: '管理员' }
      ] })
    }
    // 转成出库单结构（shared/qfOrder.js）：已出库 / 已发货整单一张出库单
    normalizeOrder(st.orders[0])
    // 演示物流轨迹挂到出库单上（海运），临时字段删掉
    const seedTrack = st.orders[0]._seedTrack
    delete st.orders[0]._seedTrack
    const sh0 = st.orders[0].shipments?.[0]
    if (sh0 && seedTrack) Object.assign(sh0, { mode: 'sea', handover: { carrier: '深圳演示国际货运', date: '2026-11-27', inNo: 'DEMO-IN-1127', photos: [], by: '仓库', time: '2026-11-27 09:30:00' }, track: seedTrack })
  }
  mk(1, [[2, 200]], 'sent', '2026-11-26 14:10:00')
  mk(2, [[3, 1000, { logo: true, box: true }], [11, 300]], 'approved', '2026-11-28 16:40:00')
  // 最新一张放「待审核」，演示审核加工要求
  mk(1, [[1, 500, { logo: true, bag: 'PE 透明袋，每个单独套袋' }], [6, 200, { box: true, remark: '每箱贴唛头' }]], 'pending', '2026-11-30 10:30:00')
  // 客户 APP 消息：按预置订单的状态补出库提醒（后台审核 / 出库 / 驳回 / 取消时会自动追加，见 admin qfDemo.ts notify）
  st.orders.forEach((o, k) => {
    if (o.status === 'pending') return
    const list = (st.msgs[o.account] = st.msgs[o.account] || [])
    if (o.status === 'sent') list.push({ id: 100 + k * 2, type: 'order', title: '订单已发货', text: `货物已发出，可在订单详情查看提单号和预计到港日期。提单号 ${o.shipments[0].logistics.billNo}，预计 ${o.shipments[0].logistics.eta} 到港`, no: o.no, time: o.time, read: false })
    list.push({ id: 101 + k * 2, type: 'order', title: '订单已确认', text: '业务员已确认加工要求，仓库开始备货', no: o.no, time: o.time, read: true })
  })
  // 商品 ID / SKU ID：演示商品按 id 顺序从 10000001 发号，预置订单行记下 gid / sid
  backfillIds(st)
  // 财务对账：预置订单补账单（已发货、仓库确认两张）；已发货那张演示「付了 30% 定金」
  backfillFinance(st)
  const sent = st.orders.find((o) => o.status === 'sent')
  if (sent?.bill) {
    const dep = Math.round(sent.bill.usd * 0.3 * 100) / 100
    st.payments.push({
      id: 'pay1', no: 'SK202611260001', account: sent.account, kind: 'pay', date: '2026-11-26', time: '2026-11-26 15:00:00',
      usd: dep, method: '电汇 T/T', ref: 'DEMO-TT-1126', imgs: [], note: '30% 定金', by: '财务', allocs: [{ no: sent.no, usd: dep }], void: false
    })
    st.paySeq = 2
  }
  return st
}
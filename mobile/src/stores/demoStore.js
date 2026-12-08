/**
 * 奇峰机车配件 - APP 演示状态（P0 demo）
 * 通过 createSync 与后台共享 shared/data/db.json，APP、后台无缝协作
 */
import { defineStore } from 'pinia'
import { reactive, computed, watch } from 'vue'
import { showToast } from 'vant'
import { setToken, removeToken } from '@/utils/storage'
import { createSync, api } from '@/utils/qfSync'
import { DEMO_CODE } from '@/utils/account'
import { shipRule as shipRuleOf, shipFeeOf as calcShip } from '../../../shared/qfShip.js'
import { seed } from '../../../shared/qfSeed'
import { currencyOf, regCountries } from '../../../shared/qfRegions.js'
import { stateOf, canOrder } from '../../../shared/qfAccountState.js'
import { availOf, lockStock, unitPrice, skuOf } from '../../../shared/qfStock'
import { canSee } from '../../../shared/qfVisible.js'
const CUR_KEY = 'qf_app_current' // 当前登录账号只存在本机，不同步到后台
// 统一时间格式：2026-12-02 06:35:43（和后台、初始数据一致）
const now = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export const useDemoStore = defineStore('qfDemo', () => {
  // 字段与后台共用：products / customers / orders / lib / addr / notices / categories / countries / seq
  const state = reactive({ ...seed(), current: localStorage.getItem(CUR_KEY) || '', pickAddr: null })
  watch(() => state.current, (v) => localStorage.setItem(CUR_KEY, v))
  const { ready, online, loaded } = createSync(state)

  const resetDemo = async () => {
    await api.reset()
    location.reload()
  }

  // ========== 账号（1-3、6-8、92、93、95、96） ==========
  const user = computed(() => state.customers.find((u) => u.account === state.current) || null)
  const isApproved = computed(() => user.value?.status === 'approved')
  // 账户状态（12-07）：后台可以暂停下单或停用；暂停时 APP 照常浏览，只是不能提交订单
  const orderBlocked = computed(() => !!user.value && !canOrder(user.value))
  // 已登录的客户被后台停用：同步到就退出登录，回到登录页并提示
  watch(() => stateOf(user.value), (v) => {
    if (!user.value || v !== 'disabled') return
    logout()
    showToast('账户已停用，如有疑问请联系业务员')
    import('@/router').then(({ default: r }) => r.replace('/login'))
  })
  // 验证码：6 位数字。演示固定 123456；正式环境由后端发送，10 分钟有效，60 秒可重发
  const checkCode = (code) => {
    if (code !== DEMO_CODE) throw new Error(`验证码错误（演示验证码 ${DEMO_CODE}）`)
  }
  // 账号统一格式：手机号「+234 8030000001」（区号 + 空格 + 去掉开头 0 的号码），邮箱一律小写
  const findAccount = (account) => state.customers.find((x) => x.account === account)
  const hasAccount = (account) => !!findAccount(account)
  /** 注册后进入后台「注册审核」列表，并给后台发一条新注册提醒 */
  const register = (f) => {
    checkCode(f.code)
    if (hasAccount(f.account)) throw new Error(f.accountType === 'email' ? '该邮箱已注册，请直接登录' : '该手机号已注册，请直接登录')
    // 只能选后台开放注册的国家（12-07）；正式环境由后端校验
    if (!regCountries(state).some((c) => c.name === f.country)) throw new Error(`暂未开放「${f.country}」注册，请联系业务员`)
    state.customers.push({
      id: Date.now(), accountType: f.accountType, account: f.account, pwd: f.pwd, company: f.company, contact: f.contact,
      phone: f.phone, country: f.country, status: 'pending', level: 'normal', groups: [], regTime: now()
    })
    state.notices.unshift({ id: Date.now(), text: `新客户 ${f.company} 注册，待审核`, time: now(), read: false })
    login(f.account, f.pwd)
  }
  const login = (account, pwd) => {
    const u = findAccount(account)
    // 分开提示，方便客户自查（和 Google 一样）：账号不存在 / 密码不对
    if (!u) throw new Error(account.includes('@') ? '该邮箱未注册' : `${account} 未注册，请确认国家区号和号码`)
    if (u.pwd !== pwd) throw new Error('密码错误')
    // 停用的账户不能登录（12-07）
    if (stateOf(u) === 'disabled') throw new Error('账户已停用，如有疑问请联系业务员')
    state.current = u.account
    setToken(`qf_token_${u.account}`)
  }
  const resetPwd = (account, code, pwd) => {
    if (!hasAccount(account)) throw new Error('该账号未注册')
    checkCode(code)
    findAccount(account).pwd = pwd
  }
  const logout = () => {
    state.current = ''
    removeToken()
  }

  // ========== 价格（9、10：每个客户只看到自己等级的价格） ==========
  // skuId：规格。有规格的产品按规格定价（不同规格可以不同价）
  // ========== 后台编辑页的实时预览（/preview）：后台用 postMessage 发来还没保存的产品，id 固定为 0 ==========
  // country：后台选的「按哪个国家的客户看」，决定币种和运费
  const preview = reactive({ product: null, level: '', country: '' })
  const priceOf = (p, skuId) => unitPrice(p, skuId, preview.product ? preview.level : user.value?.level)
  const levelText = computed(() => (user.value?.level === 'vip' ? 'VIP 会员' : '普通会员'))

  // ========== 产品 ==========
  const getProduct = (id) => (preview.product && Number(id) === 0 ? preview.product : state.products.find((p) => p.id === Number(id)))
  /**
   * 当前客户能不能看到这个产品：已上架 + 在可见范围内（shared/qfVisible.js，后台 12-04 已做）
   * 分类、搜索、详情、订单库都走这里；后台预览不受限
   */
  const canView = (p) => !!p && (p === preview.product || (p.onShelf && canSee(p, user.value)))
  const shelf = computed(() => state.products.filter(canView))
  // 可用库存：传规格就看这个规格的，不传看产品合计
  const available = (p, skuId) => availOf(p, skuId)
  // 汇率换算：人民币 → 客户所在国家货币
  // 12-07 起币种来自国家字典、汇率来自后台「国家/地区」页（db.regions），见 shared/qfRegions.js
  const currency = computed(() => currencyOf(state, preview.product ? preview.country : user.value?.country))
  const local = (cny) => {
    const r = currency.value
    if (!r) return ''
    const v = cny * r.rate
    const n = v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)
    return `≈ ${r.symbol}${n}`
  }

  // ========== 订单库（22-34） ==========
  const lib = computed(() => {
    if (!state.lib[state.current]) state.lib[state.current] = []
    return state.lib[state.current]
  })
  /** 下架、或后台改了可见范围后看不到的产品，在订单库里隐藏不删（业务确认：隐藏不展示） */
  const libVisible = computed(() => lib.value.filter((i) => canView(getProduct(i.pid))))
  /**
   * 加入订单库。同一产品不同规格是两行；同一规格再加就累加数量。
   * opts：skuId 颜色，以及商品详情页填的定制要求（logoOn/boxOn/bagOn/bagColor/remark/shipDate）
   */
  const addToLib = (pid, qty, opts = {}) => {
    const skuId = opts.skuId || ''
    const exist = lib.value.find((i) => i.pid === pid && (i.skuId || '') === skuId)
    if (exist) {
      exist.qty += qty
      Object.assign(exist, opts)
    }
    else
      lib.value.unshift({
        id: Date.now() * 1000 + Math.floor(Math.random() * 1000), pid, qty, checked: true,
        logoOn: false, logoImg: '', boxOn: false, boxImg: '', bagOn: false, bagReq: '', bagColor: '', remark: '', shipDate: '',
        ...opts, skuId
      })
  }
  const removeFromLib = (id) => {
    const idx = lib.value.findIndex((i) => i.id === id)
    if (idx > -1) lib.value.splice(idx, 1)
  }
  const checkedItems = computed(() => libVisible.value.filter((i) => i.checked))
  const lineAmount = (i) => +(priceOf(getProduct(i.pid), i.skuId) * i.qty).toFixed(2)
  /**
   * 运费（人民币，仿真）：按产品选用的运费模板 + 收货国家算（2026-12-04 用户定「按国家设运费」）
   * 收货国家：确认订单页选的地址 → 默认地址 → 客户注册时的国家
   */
  const shipCountry = computed(() => {
    // 后台预览：按后台选的国家
    if (preview.product) return preview.country
    const a = addrList.value.find((x) => x.id === state.pickAddr) || defaultAddr.value
    return a?.country || user.value?.country || ''
  })
  const shipRule = (p) => shipRuleOf(state, p, shipCountry.value)
  const shipFee = (p, qty) => calcShip(state, p, shipCountry.value, qty)
  /** APP 上所有金额统一用客户所在国家的币种显示（后台价格按人民币录入，这里按汇率换算） */
  const symbol = computed(() => currency.value?.symbol || '¥')
  const toLocal = (cny) => (currency.value ? cny * currency.value.rate : +cny)
  const money = (cny) => localOnly(cny)
  /** 只显示当前客户国家的币种（不带「≈」，不显示人民币）；没有汇率时用人民币 */
  const localOnly = (cny) => {
    const r = currency.value
    if (!r) return `¥${(+cny).toFixed(2)}`
    const v = cny * r.rate
    return `${r.symbol}${v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)}`
  }
  const checkedAmount = computed(() => +checkedItems.value.reduce((s, i) => s + lineAmount(i), 0).toFixed(2))
  // 已勾选商品的总运费：同一商品各规格数量合并，按该商品运费规则算一次，再把各商品加起来
  const checkedFee = computed(() => {
    const qtyByPid = {}
    checkedItems.value.forEach((i) => (qtyByPid[i.pid] = (qtyByPid[i.pid] || 0) + i.qty))
    const sum = Object.entries(qtyByPid).reduce((a, [pid, q]) => a + shipFee(getProduct(Number(pid)), q), 0)
    return +sum.toFixed(2)
  })
  // 合计 = 商品总价 + 运费
  const checkedTotal = computed(() => +(checkedAmount.value + checkedFee.value).toFixed(2))

  // ========== 收货地址（46） ==========
  const addrList = computed(() => {
    if (!state.addr[state.current]) state.addr[state.current] = []
    return state.addr[state.current]
  })
  const saveAddr = (a) => {
    if (a.isDefault) addrList.value.forEach((x) => (x.isDefault = false))
    const idx = addrList.value.findIndex((x) => x.id === a.id)
    if (idx > -1) addrList.value[idx] = { ...a }
    else addrList.value.push({ ...a, id: Date.now(), isDefault: a.isDefault || addrList.value.length === 0 })
  }
  const removeAddr = (id) => {
    const idx = addrList.value.findIndex((x) => x.id === id)
    if (idx > -1) addrList.value.splice(idx, 1)
  }
  const defaultAddr = computed(() => addrList.value.find((a) => a.isDefault) || addrList.value[0] || null)

  // ========== 提交订单（26、35、85） ==========
  /** 勾选的商品生成一个批次订单；没勾选的继续留在订单库；下单即锁定库存 */
  const submitOrder = (addrId, note) => {
    // 后台暂停下单 / 停用的账户不能提交新订单（12-07，正式环境由后端校验）
    if (!canOrder(user.value)) throw new Error('账户已暂停下单，请联系业务员')
    const items = checkedItems.value
    if (!items.length) throw new Error('请先勾选要下单的商品')
    const addr = addrList.value.find((a) => a.id === addrId)
    if (!addr) throw new Error('请选择收货地址')
    // 运费按这张单的收货国家算：确保 pickAddr 就是这个地址，运费和页面上显示的一致
    state.pickAddr = addr.id
    // 运费模板里设了「该国家不发货」的产品不能下单
    const noShip = items.map((i) => getProduct(i.pid)).find((p) => shipRule(p)?.noShip)
    if (noShip) throw new Error(`${noShip.name} 暂不发往${addr.country}，请联系业务员`)
    // 运费不能为 0（12-05 用户定）：商品没选运费模板时算不出运费，不让下单
    const noFee = items.map((i) => getProduct(i.pid)).find((p) => !shipRule(p))
    if (noFee) throw new Error(`${noFee.name} 暂时算不出运费，请联系业务员`)
    // 有规格的产品按规格查库存；同一规格在订单库里只有一行，所以逐行判断即可
    const short = items.find((i) => i.qty > available(getProduct(i.pid), i.skuId))
    if (short) {
      const sp = getProduct(short.pid)
      const sk = skuOf(sp, short.skuId)
      throw new Error(`${sp.name}${sk ? `（${sk.name}）` : ''} 可用库存不足`)
    }
    const d = new Date()
    const no = `QF${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}${String(state.seq++).padStart(4, '0')}`
    const lines = items.map((i, k) => {
      const p = getProduct(i.pid)
      lockStock(p, i.skuId, i.qty)
      const sku = skuOf(p, i.skuId)
      return {
        ...i, id: k + 1, code: p.code, name: p.name, spec: p.spec, boxQty: p.boxQty,
        skuName: sku?.name || '', img: sku?.img || p.images[0],
        // 商品 ID / SKU ID 记在订单行上（只后台显示），商品删了也能查
        gid: p.gid || '', sid: sku?.sid || '',
        price: priceOf(p, i.skuId), amount: lineAmount(i),
        // 后台改成「不支持定制加工」后，订单库里以前填的贴牌 / 包装 / 套袋要求不带进订单
        ...(p.customizable === false ? { logoOn: false, logoImg: '', boxOn: false, boxImg: '', bagOn: false, bagReq: '', bagColor: '' } : {})
      }
    })
    const order = {
      no, cid: user.value.id, account: state.current, company: user.value.company, level: user.value.level,
      items: lines, goodsAmount: checkedAmount.value, shipFee: checkedFee.value, amount: checkedTotal.value, addr: { ...addr }, note, adminRemark: '',
      // 按甲方清单恢复订单审核（2026-12-03 用户定）：提交后「待审核」，业务员确认加工要求后才进待出库
      status: 'pending', time: now(), logs: [{ time: now(), text: '客户提交订单' }]
    }
    state.orders.unshift(order)
    state.notices.unshift({ id: Date.now(), text: `新订单 ${no}（${order.company}）待审核`, time: now(), read: false })
    items.forEach((i) => removeFromLib(i.id))
    return order
  }
  /**
   * 客户自己取消订单（2026-12-05 用户定）：只有待确认（pending）时能取消，审核通过后要联系业务员
   * 释放锁定库存，后台收到新消息提醒
   */
  const cancelOrder = (no, reason) => {
    const o = state.orders.find((x) => x.no === no && x.account === state.current)
    if (!o) throw new Error('订单不存在')
    if (o.status !== 'pending') throw new Error('订单已确认，如需取消请联系业务员')
    o.items.forEach((i) => {
      const p = getProduct(i.pid)
      if (p) lockStock(p, i.skuId, -i.qty)
    })
    o.status = 'cancelled'
    const why = reason ? `（原因：${reason}）` : ''
    o.logs.push({ time: now(), text: `[客户] 取消订单，锁定库存已释放${why}`, ...(reason ? { note: reason } : {}) })
    state.notices.unshift({ id: Date.now(), text: `客户取消订单 ${no}（${o.company}）${why}`, time: now(), read: false })
  }
  const myOrders = computed(() => state.orders.filter((o) => o.account === state.current))
  // ========== 消息通知（出库提醒；后台审核 / 出库 / 驳回 / 取消时推送，存在 state.msgs[账号]） ==========
  const myMsgs = computed(() => state.msgs?.[state.current] || [])
  const msgUnread = computed(() => myMsgs.value.filter((m) => !m.read).length)
  const readMsg = (m) => (m.read = true)
  const readAllMsgs = () => myMsgs.value.forEach((m) => (m.read = true))
  const getOrder = (no) => state.orders.find((o) => o.no === no)

  return {
    state, ready, online, loaded, resetDemo, user, isApproved, orderBlocked, hasAccount, register, login, resetPwd, logout,
    priceOf, levelText, getProduct, canView, shelf, available, currency, local, localOnly, money, symbol, toLocal, shipFee, shipRule, shipCountry, skuOf,
    lib, libVisible, addToLib, removeFromLib, checkedItems, lineAmount, checkedAmount, checkedFee, checkedTotal,
    addrList, saveAddr, removeAddr, defaultAddr, submitOrder, cancelOrder, myOrders, getOrder,
    myMsgs, msgUnread, readMsg, readAllMsgs, preview
  }
})

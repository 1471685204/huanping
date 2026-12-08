<!-- 页面：订单提交确认（功能点 35；提交后锁定库存 85；没勾选的留在订单库 26） -->
<template>
  <div class="page">
    <van-nav-bar title="确认订单" left-arrow fixed placeholder @click-left="router.back()" />
    <van-cell v-if="addr" class="addr" is-link center @click="router.push('/address?select=1')">
      <!-- 定位图标只跟姓名行同一行；地址行从最左开始，和下面各卡片文字左对齐 -->
      <template #title>
        <div class="a1"><van-icon name="location-o" class="ai" />{{ addr.name }} {{ addr.phone }}</div>
        <div class="a2">{{ addr.country }} {{ addr.detail }}</div>
      </template>
    </van-cell>
    <van-cell v-else class="addr" title="请添加收货地址" is-link icon="add-o" @click="router.push('/address?select=1')" />
    <!-- 后台暂停下单时（12-07）：提前告诉客户，提交按钮置灰 -->
    <van-notice-bar v-if="store.orderBlocked" left-icon="info-o" wrapable :scrollable="false" text="您的账户已暂停下单，可以继续查看商品和账单。如有疑问请联系业务员" />

    <!-- 整批统一设置：一次写进本次下单的所有规格（之后还能按产品单独改） -->
    <van-cell-group inset class="batch">
      <van-cell title="整批统一定制 / 备注 / 出货时间" label="一次设置，本次下单所有商品都按这个要求" is-link @click="router.push('/library/all?scope=all')" />
    </van-cell-group>

    <!-- 同一产品的多个规格合成一块：产品图和名称只出现一次，下面逐行列规格 -->
    <van-cell-group inset>
      <!-- 标题用插槽自己写 class：样式选择器里不能带 .van-，否则 pxtorem 不转换，字号不随屏宽缩放 -->
      <template #title><span class="sec-title">本次下单商品（共 {{ groups.length }} 种 · {{ totalQty }} 件）</span></template>
      <div v-for="g in groups" :key="g.pid" class="line">
        <img :src="p(g).images[0]" class="img" />
        <div class="info">
          <div class="name">{{ p(g).name }}</div>
          <div class="code">{{ p(g).code }}</div>
        </div>
        <!-- 产品小计：放在名称栏右边；规格行只写规格名和数量，不列单价公式 -->
        <div class="g-amt">{{ store.money(g.amount) }}</div>
        <div class="skus">
          <div v-for="i in g.lines" :key="i.id" class="sku-row">
            <span class="sku-name">{{ store.skuOf(p(i), i.skuId)?.name || p(i).spec }}</span>
            <span class="sub">× {{ i.qty }}</span>
          </div>
        </div>
        <!-- 定制要求按产品填一次，写进这个产品本次下单的所有规格 -->
        <div class="req" @click="router.push(`/library/${g.lines[0].id}?scope=product`)">
          <span class="req-text">{{ groupReq(g) }}</span>
          <span class="req-edit">{{ g.lines.some(hasReq) ? '修改' : '填写定制 / 备注 / 出货时间' }} <van-icon name="arrow" /></span>
        </div>
      </div>
    </van-cell-group>

    <van-cell-group inset title="订单备注">
      <van-field v-model="note" type="textarea" rows="2" autosize placeholder="选填，如：希望的发货时间" />
    </van-cell-group>
    <!-- 价格明细：单独一张卡片，带标题，和上面的订单备注分开 -->
    <van-cell-group inset title="价格明细" class="amt-box">
      <van-cell title="商品总价" :value="store.money(store.checkedAmount)" />
      <van-cell title="运费" :value="store.money(store.checkedFee)" />
      <van-cell title="合计"><template #value><b class="red">{{ store.money(store.checkedTotal) }}</b></template></van-cell>
      <!-- 月结提醒：本月已下单（待确认、待出库、出库中、已发货）+ 本单，月底统一出账单；额度只在后台审核时看，APP 不显示 -->
      <div class="month">本月已下单 {{ acc.monthCnt }} 笔，共 {{ store.money(acc.monthAmt) }}；加上本单，本月合计 {{ store.money(acc.monthAmt + store.checkedTotal) }}，月底统一出账单</div>
    </van-cell-group>

    <!-- 底部栏：样式同订单库结算栏（合计 16px，下面小字 11px），右边「提交订单」 -->
    <div class="settle">
      <div class="sum">
        <div class="sum-amt">合计 <b>{{ store.money(store.checkedTotal) }}</b></div>
        <div class="sum-sub">共 {{ groups.length }} 种 {{ totalQty }} 个，含运费 {{ store.money(store.checkedFee) }}</div>
      </div>
      <!-- 12-08 蓝白改版：主按钮统一用主色蓝（原红色，和订单库「结算」不一致） -->
      <van-button round type="primary" class="settle-btn" :disabled="!items.length || store.orderBlocked" @click="submit">提交订单</van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showSuccessToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import { accountSummary } from '../../../../shared/qfCredit.js'

const router = useRouter()
const store = useDemoStore()
// 本月已下单（不含本单），统计口径见 shared/qfCredit.js
const acc = computed(() => accountSummary(store.state.orders, store.state.current, { st: store.state }))
const items = computed(() => store.checkedItems)
const totalQty = computed(() => items.value.reduce((a, i) => a + i.qty, 0))
const p = (i) => store.getProduct(i.pid)
const addr = computed(() => store.addrList.find((a) => a.id === store.state.pickAddr) || store.defaultAddr)
const note = ref('')
const reqText = (i) =>
  [i.logoOn && '打印商标', i.boxOn && '定制包装盒', i.bagOn && `套袋${i.bagReq ? '：' + i.bagReq : ''}`, i.remark && `备注：${i.remark}`, i.shipDate && `${i.shipDate} 前出货`]
    .filter(Boolean).join('；') || '无定制要求'
const hasReq = (i) => !!(i.logoOn || i.boxOn || i.bagOn || i.remark || i.shipDate)
// 按产品分组：保持订单库里的先后顺序，同一 pid 的规格放在一起
const groups = computed(() => {
  const map = new Map()
  items.value.forEach((i) => {
    if (!map.has(i.pid)) map.set(i.pid, { pid: i.pid, lines: [], amount: 0 })
    const g = map.get(i.pid)
    g.lines.push(i)
    g.amount = +(g.amount + store.lineAmount(i)).toFixed(2)
  })
  return [...map.values()]
})
// 产品的定制要求：各规格一致就显示这一条；以前单独填过、不一致时提示
const groupReq = (g) => {
  const texts = new Set(g.lines.map(reqText))
  return texts.size === 1 ? [...texts][0] : '各规格要求不同，点此统一'
}
// 付款全走线下（转账 / 月结），APP 不收钱：点「提交订单」直接下单（2026-12-03 用户定）
const submit = () => {
  try {
    const o = store.submitOrder(addr.value?.id, note.value)
    showSuccessToast('下单成功')
    router.replace(`/order/${o.no}`)
  } catch (e) {
    showToast(e.message)
  }
}
</script>

<style scoped>
/* 12-08 v4（APP-UI规范-v4.md）：字号 17 / 15 / 13 / 11，圆角 12 / 8 / 4，卡片无描边，卡片间 12 灰缝 */
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 80px; }
/* 地址卡片：上下内边距 8px（原 10px），两行行高收紧；图标 16px 和姓名同一行 */
.addr { margin: 12px 12px; width: auto; border-radius: var(--radius-card); padding-top: 16px; padding-bottom: 16px; }
.ai { margin-right: 8px; font-size: 18px; color: var(--text-primary); flex: none; }
.a1 { display: flex; align-items: center; font-weight: 600; font-size: 15px; line-height: 22px; }
.a2 { font-size: 13px; line-height: 18px; color: var(--text-secondary); margin: 4px 0 0 26px; }
/* 每个商品一块：第一行 图片 + 信息，第二行 包装要求（flex-wrap 换到下一行占满宽度） */
.line { display: flex; flex-wrap: wrap; gap: 8px; padding: 16px; box-shadow: inset 0 -0.5px 0 var(--line-color); }
.line:last-child { box-shadow: none; }
.img { width: 56px; height: 56px; border-radius: var(--radius-sub); box-sizing: border-box; object-fit: cover; }
.info { flex: 1; min-width: 0; }
/* 字号层级（12-08 用户嫌字大）：分组标题 15 粗 > 商品名 / 小计 14 粗 > 规格行 13 > 货号、定制 12 */
.sec-title { font-size: 15px; font-weight: 600; }
.name { font-size: 15px; font-weight: 600; line-height: 20px; color: var(--text-primary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.code { font-size: 13px; color: var(--text-tertiary); margin-top: 4px; }
/* 整批统一定制横幅（移动端_ui.md 3.3）：浅蓝渐变 + 蓝描边 */
.batch { margin-bottom: 12px; background: linear-gradient(90deg, var(--primary-light), var(--bg-card)); border-radius: var(--radius-card); }
.batch :deep(.van-cell) { background: transparent; }
.batch :deep(.van-cell__title) { font-size: 13px; font-weight: 600; }
/* 规格行：占满卡片宽度，规格名 | 单价 × 数量 | 金额 */
.skus { flex-basis: 100%; }
.sku-row { display: flex; align-items: baseline; gap: 8px; padding: 3px 0; }
.sku-name { flex: 1; min-width: 0; font-size: 13px; color: var(--text-secondary); }
.g-amt { font-size: 15px; color: var(--text-primary); font-weight: 600; flex: none; font-variant-numeric: tabular-nums; }
/* 数量要核对，用正文色，比规格名略重 */
.sub { font-size: 13px; color: var(--text-primary); flex: none; font-variant-numeric: tabular-nums; }
/* 本行金额：14px，和商品名同档，不放大 */
.amt { font-size: 14px; color: var(--text-primary); font-weight: 600; flex: none; }
.req { flex-basis: 100%; font-size: 13px; color: var(--warning-color); display: flex; justify-content: space-between; align-items: center; gap: 8px; background: var(--warning-light); padding: 8px 8px; border-radius: var(--radius-sm); }
.req-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.req-edit { color: var(--primary-color); flex: none; white-space: nowrap; }
.amt-box { margin-top: 12px; }
.month { padding: 8px 16px 12px; font-size: 13px; line-height: 18px; color: var(--text-tertiary); }
/* 底部栏：同订单库（合计 15、金额 17 粗、小字 11，主按钮胶囊 96×40） */
.settle {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 10;
  display: flex; align-items: center; gap: 8px; padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: var(--bg-card); box-shadow: var(--shadow-bar);
}
.sum { flex: 1; min-width: 0; text-align: right; }
.sum-amt { font-size: 15px; color: var(--text-primary); }
.sum-amt b { font-size: 17px; font-weight: 600; color: var(--price-color); font-variant-numeric: tabular-nums; }
.sum-sub { font-size: 11px; color: var(--text-tertiary); margin-top: 2px; }
.settle-btn { width: 96px; height: 40px; border-radius: var(--radius-pill); flex: none; font-size: 15px; }


.red { color: var(--price-color); }
</style>

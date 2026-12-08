<!-- 页面：订单详情（客户查看本批次订单的商品、定制要求、状态记录） -->
<template>
  <div v-if="o" class="page">
    <van-nav-bar title="订单详情" left-arrow fixed placeholder :border="false" @click-left="router.replace('/orders')" />
    <!-- 订单进度放最上面（12-08 用户定：下单后最关心到哪了）：默认只显示当前环节，点「查看全部」展开完整进度 -->
    <!-- 后台操作记录（含库存、改单等内部信息）不给客户看，只显示环节和后台写给客户的说明 -->
    <!-- 顶部状态区（12-08 用户嫌太灰）：品牌色底，白字大号显示当前环节；取消 / 驳回用红色底 -->
    <header v-if="current" class="hero" :class="{ stop: current.state === 'stop' }">
      <div class="hero-st">{{ current.name }}</div>
      <div v-if="current.note" class="hero-note">{{ current.note }}</div>
      <div v-if="current.time" class="hero-time">{{ current.time }}</div>
    </header>
    <section class="progress">
      <!-- 标题行固定在卡片顶部，展开后进度列在下面（v4：卡片标题在上） -->
      <button type="button" class="more" :class="{ open: showAll }" @click="showAll = !showAll">
        <span class="more-t">订单进度</span>
        <span class="more-s">{{ showAll ? '收起' : `查看全部 ${flow.length} 个环节` }} <van-icon :name="showAll ? 'arrow-up' : 'arrow-down'" /></span>
      </button>
      <div v-if="showAll" class="flow">
        <div v-for="(s, k) in flow" :key="k" class="node" :class="s.state">
          <div class="rail">
            <span class="dot" />
            <span v-if="k < flow.length - 1" class="line" :class="{ on: flow[k + 1].state !== 'todo' }" />
          </div>
          <div class="body">
            <div class="row"><span class="n-name">{{ s.name }}</span><span class="n-time">{{ s.time }}</span></div>
            <div v-if="s.note" class="n-note" :class="{ hint: s.hint }">{{ s.note }}</div>
          </div>
        </div>
      </div>
    </section>
    <!-- 收货地址：不要「收货信息」标题，前面加定位图标（和确认订单页一样） -->
    <van-cell-group inset class="addr-card">
      <van-cell>
        <template #title>
          <div class="a1"><van-icon name="location-o" class="ai" />{{ o.addr.name }} {{ o.addr.phone }}</div>
          <div class="a2">{{ o.addr.country }} {{ o.addr.detail }}</div>
        </template>
      </van-cell>
    </van-cell-group>
    <!-- 商品明细：和确认订单页一样按产品分组。一张卡片：标题 + 产品小计；下面每个规格一行（规格图、规格名、× 数量）；
         定制要求按产品合并，各规格要求一样只写一次，不一样就在前面标规格名 -->
    <!-- 标题带下单总件数（12-08 用户要求）：种 = 产品数，个 = 各规格下单数量之和 -->
    <van-cell-group inset :title="`商品明细（${groups.length} 种 ${totalQty} 个）`">
      <div v-for="g in groups" :key="g.pid" class="grp">
        <div class="g-head">
          <div class="g-name">{{ g.name }}</div>
          <div class="g-amt">{{ store.money(g.amount) }}</div>
        </div>
        <div v-for="i in g.lines" :key="i.id" class="sku-row">
          <img :src="i.img" class="img" />
          <div class="sku-name">{{ i.skuName || i.spec }}</div>
          <!-- 部分出库时每行写已出多少，客户知道还欠哪些货 -->
          <div class="sku-qty">× {{ i.qty }}<div v-if="o.status === 'partial'" class="sku-out">已出库 {{ i.shipped || 0 }}</div></div>
        </div>
        <div v-for="(r, k) in g.reqs" :key="k" class="req">{{ r }}</div>
      </div>
    </van-cell-group>
    <!-- 价格明细单独一张卡片 -->
    <!-- 价格明细：不用 van-cell（行高太大），自己排紧凑的行 -->
    <van-cell-group inset title="价格明细">
      <div class="price">
        <div v-if="o.shipFee != null" class="p-row"><span>商品总价</span><span>{{ store.money(o.goodsAmount) }}</span></div>
        <div v-if="o.shipFee != null" class="p-row"><span>运费</span><span>{{ store.money(o.shipFee) }}</span></div>
        <div class="p-row" :class="{ 'p-total': o.shipFee != null }"><span>订单金额</span><b class="red">{{ store.money(o.amount) }}</b></div>
      </div>
    </van-cell-group>
    <!-- 出库与发货（2026-12-05 分批）：每张出库单一块，写本次出了哪些货；业务员填了发货信息就显示提单号等；照片、提单点开大图 -->
    <van-cell-group v-if="o.shipments?.length" inset :title="o.shipments.length > 1 ? `出库与发货（分 ${o.shipments.length} 次）` : '出库与发货'">
      <div v-for="sh in o.shipments" :key="sh.no" class="price sh">
        <!-- 物流阶段（12-05）：待交接 / 已交货代待开船 / 已发货 / 已到港·已签收等，和后台同一套（shared/qfLogistics.js） -->
        <div class="p-row"><span>出库单 {{ sh.no }}<template v-if="sh.mode"> · {{ MODES[sh.mode] }}</template></span><span :class="sh.logistics ? 'ok' : 'wait'">{{ stageOf(sh).key === 'wait' ? '已出库，待发货' : stageOf(sh).text }}</span></div>
        <div class="sh-items">
          <div v-for="x in sh.items" :key="x.id" class="sh-item"><span>{{ lineText(x.id) }}</span><span>× {{ x.qty }}</span></div>
        </div>
        <div class="p-row"><span>出库时间</span><span>{{ sh.time }}</span></div>
        <div v-if="sh.boxes || sh.weight" class="p-row"><span>件数 / 毛重</span><span>{{ sh.boxes ? `${sh.boxes} 箱` : '—' }} / {{ sh.weight ? `${sh.weight} kg` : '—' }}</span></div>
        <!-- 海运已交货代、还没提单号 -->
        <div v-if="sh.handover && !sh.logistics" class="p-row"><span>货代</span><span>{{ sh.handover.carrier }}（{{ sh.handover.date }} 交货）</span></div>
        <template v-if="sh.logistics">
          <div class="p-row"><span>{{ sh.mode === 'express' ? '快递公司' : '货代公司' }}</span><span>{{ sh.logistics.forwarder }}</span></div>
          <div class="p-row"><span>{{ sh.mode === 'express' ? '运单号' : '提单号' }}</span><span class="copy" @click="copy(sh.logistics.billNo)">{{ sh.logistics.billNo }} <van-icon name="description" /></span></div>
          <div v-if="sh.logistics.containerNo" class="p-row"><span>柜号</span><span>{{ sh.logistics.containerNo }}</span></div>
          <div v-if="sh.logistics.etd" class="p-row"><span>预计开船</span><span>{{ sh.logistics.etd }}</span></div>
          <div v-if="sh.logistics.eta" class="p-row"><span>预计到港</span><span>{{ sh.logistics.eta }}</span></div>
          <div v-if="sh.logistics.remark" class="lg-note">{{ sh.logistics.remark }}</div>
        </template>
        <template v-for="g in [['装箱照片', sh.photos], ['提单扫描件', sh.logistics?.bills]]" :key="g[0]">
          <div v-if="g[1]?.length" class="lg-imgs">
            <div class="lg-t">{{ g[0] }}</div>
            <img v-for="(u, k) in g[1]" :key="k" :src="u" @click="showImagePreview({ images: g[1], startPosition: k })" />
          </div>
        </template>
        <!-- 物流轨迹：最新的在上，后台每次交接、发货、更新节点都会记一条 -->
        <div v-if="trackOf(sh).length" class="trk">
          <div class="lg-t">物流轨迹</div>
          <div v-for="(r, k) in trackOf(sh)" :key="k" class="trk-r" :class="{ on: k === 0 }">
            <span class="trk-dot" />
            <div class="trk-b">
              <div class="trk-h"><span class="trk-n">{{ r.node }}</span><span class="trk-time">{{ String(r.time).slice(0, 16) }}</span></div>
              <div v-if="r.text" class="trk-x">{{ r.text }}</div>
            </div>
          </div>
        </div>
      </div>
    </van-cell-group>
    <!-- 订单信息：订单进度挪到页面顶部后（12-08），编号和下单时间留在最下面 -->
    <van-cell-group inset title="订单信息">
      <div class="price">
        <div class="p-row"><span>订单编号</span><span>{{ o.no }}</span></div>
        <div class="p-row"><span>下单时间</span><span>{{ o.time }}</span></div>
      </div>
    </van-cell-group>
    <!-- 待确认时客户可以自己取消（2026-12-05 用户定）；确认后按钮不显示，在订单记录里提示联系业务员 -->
    <div v-if="o.status === 'pending'" class="cancel">
      <van-button block plain @click="cancel">取消订单</van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showImagePreview, showToast, showConfirmDialog } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import { STATUS_TEXT } from '@/mock/qifeng'
import { stageOf, trackOf, MODES } from '../../../../shared/qfLogistics.js'

const router = useRouter()
const route = useRoute()
const store = useDemoStore()
const o = computed(() => store.getOrder(route.params.no))
// 复制提单号，客户拿去货代 / 船公司网站查
const copy = (t) =>
  navigator.clipboard?.writeText(t).then(() => showToast('提单号已复制'), () => showToast(t)) ?? showToast(t)
// 从操作记录里找某个环节：时间 + 后台写给客户的说明（log.note）
const logOf = (kw) => o.value?.logs.find((l) => l.text.includes(kw))
/**
 * 订单进度（竖排，左边环节、右边时间，后台写了说明就显示在环节下面）
 * 提交订单 → 待确认 / 已确认 → 待出库 / 已出库 → 出库中 / 已发货（甲方清单：待审核 → 仓库确认 → 出库中 → 已发货）
 * done 已完成（蓝）、cur 当前环节（蓝色描边 + 提示语）、todo 没到（灰）、stop 取消 / 驳回（红，后面的环节不再显示）
 */
const flow = computed(() => {
  const x = o.value
  if (!x) return []
  const st = x.status
  // 审核通过、发货取最后一次（退回待审核后会再审一次；分批发货有多次）
  const lastLog = (kw) => [...(x.logs || [])].reverse().find((l) => l.text.includes(kw))
  const pass = lastLog('审核通过')
  const shs = x.shipments || []
  const out = shs.length ? { time: shs[shs.length - 1].time, note: shs.length > 1 ? `分 ${shs.length} 次出库` : shs[0].note } : null
  const sent = lastLog('订单已发货')
  // 各状态走到第几步：0 提交、1 确认、2 出库、3 发货；部分出库停在出库这一步
  const at = { pending: 1, approved: 2, partial: 2, shipped: 3, sent: 4 }[st] ?? 0
  const doneN = x.items.reduce((a, i) => a + (i.shipped || 0), 0)
  const allN = x.items.reduce((a, i) => a + i.qty, 0)
  const steps = [
    { name: '提交订单', time: x.time, note: x.note ? `订单备注：${x.note}` : '', state: 'done' },
    at === 1
      ? { name: '待确认', time: '', note: '业务员正在确认加工要求，确认后安排出库', state: 'cur', hint: true }
      // 按订单状态判断是否走过（旧订单可能没有「审核通过」记录，按记录判断会把已确认显示成灰色）
      : { name: '已确认', time: pass?.time || '', note: pass?.note || '', state: at > 1 || (at === 0 && pass) ? 'done' : 'todo' },
    at === 2
      ? st === 'partial'
        ? { name: '部分出库', time: out?.time || '', note: `已出库 ${doneN} / ${allN} 个，其余仓库继续备货`, state: 'cur', hint: true }
        : { name: '待出库', time: '', note: '订单已确认，仓库正在按要求备货', state: 'cur', hint: true }
      : { name: '已出库', time: out?.time || '', note: out?.note || '', state: at > 2 ? 'done' : 'todo' },
    at === 3
      ? { name: '待发货', time: '', note: '货物已出仓，正在安排发货，发货后可查看单号', state: 'cur', hint: true }
      : { name: '已发货', time: sent?.time || '', note: sent?.note || '', state: at > 3 ? 'done' : 'todo' }
  ]
  if (st === 'cancelled' || st === 'rejected') {
    // 取消 / 驳回：保留已走过的环节，后面接一个红色的终止环节，原因显示在下面
    const end = logOf(st === 'rejected' ? '驳回' : '取消')
    return [...steps.filter((s) => s.state === 'done'), { name: STATUS_TEXT[st], time: end?.time || '', note: end?.note ? `原因：${end.note}` : '', state: 'stop' }]
  }
  return steps
})
// 本单下单总件数（按下单数量，不是已出库数量）
const totalQty = computed(() => (o.value?.items || []).reduce((a, i) => a + (i.qty || 0), 0))
// 收起时只显示当前环节：进行中 / 已终止的那一步；都走完了就是最后一步
const showAll = ref(false)
const current = computed(() => {
  const f = flow.value
  return f.find((s) => s.state === 'cur' || s.state === 'stop') || [...f].reverse().find((s) => s.state === 'done') || f[0]
})
// 出库单里的一行：商品名 + 规格名
const lineText = (id) => {
  const i = o.value.items.find((x) => x.id === id)
  return i ? `${i.name}${i.skuName ? ` · ${i.skuName}` : ''}` : '—'
}
// 客户取消（只有待确认时）：二次确认，原因选填
const cancel = () =>
  showConfirmDialog({ title: '取消订单', message: '取消后订单作废，订单库不会恢复这些商品，确定取消？', confirmButtonText: '确定取消', cancelButtonText: '再想想' })
    .then(() => {
      try {
        store.cancelOrder(o.value.no, '')
        showToast('订单已取消')
      } catch (e) {
        showToast(e.message)
      }
    })
    .catch(() => {})
// 一个规格的定制要求，拆成几段文字（图片单独处理）
const reqOf = (i) => {
  const r = []
  if (i.logoOn) r.push('打印商标')
  if (i.boxOn) r.push('定制包装盒')
  if (i.bagOn) r.push('套袋' + (i.bagReq ? '：' + i.bagReq : ''))
  if (i.remark) r.push('备注：' + i.remark)
  if (i.shipDate) r.push('要求 ' + i.shipDate + ' 前出货')
  return r.join('，')
}
// 按产品分组：标题、小计、规格行；定制要求各规格一样只写一次，不一样就每条前面加规格名
const groups = computed(() => {
  const map = new Map()
  ;(o.value?.items || []).forEach((i) => {
    const key = i.pid ?? i.code
    if (!map.has(key)) map.set(key, { pid: key, name: i.name, lines: [], amount: 0 })
    const g = map.get(key)
    g.lines.push(i)
    g.amount = +(g.amount + (i.amount || 0)).toFixed(2)
  })
  return [...map.values()].map((g) => {
    const texts = g.lines.map(reqOf)
    const same = texts.every((t) => t === texts[0])
    const reqs = same
      ? (texts[0] ? [texts[0]] : [])
      : g.lines.map((i, k) => (texts[k] ? `${i.skuName || i.spec}：${texts[k]}` : '')).filter(Boolean)
    return { ...g, reqs }
  })
})
</script>

<style scoped>
/* 12-08 v4（APP-UI规范-v4.md）：字号 20 / 15 / 13，圆角 12 / 8 / 4，卡片无投影；卡片内分隔 0.5px 淡线 */
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 24px; }
/* 顶部状态区：淡蓝渐变到页面底色（用户不要深色大色块），当前环节主色 20 粗；下边多留 28 给进度卡片压上来 */
.hero { padding: 16px 16px 40px; background: linear-gradient(180deg, var(--primary-light) 0%, var(--bg-page) 100%); }
.hero.stop { background: linear-gradient(180deg, var(--danger-light) 0%, var(--bg-page) 100%); }
.hero-st { font-size: 20px; line-height: 28px; font-weight: 600; color: var(--primary-color); }
.hero.stop .hero-st { color: var(--danger-color); }
.hero-note { margin-top: 4px; font-size: 13px; line-height: 18px; color: var(--text-secondary); }
.hero-time { margin-top: 4px; font-size: 13px; line-height: 18px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
/* 进度卡片：压在状态区底部（上移 28），和下面各 inset 卡片同宽同圆角，不加投影 */
.progress { position: relative; margin: -28px 12px 0; border-radius: var(--radius-card); background: var(--bg-card); overflow: hidden; }
.flow { padding: 4px 16px; }
.more {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  height: 52px; padding: 0 16px; border: 0; background: none; cursor: pointer;
}
.more.open { height: 48px; }
.more.open + .flow { padding-bottom: 4px; }
.more-t { font-size: 15px; font-weight: 600; color: var(--text-primary); }
.more-s { display: flex; align-items: center; gap: 2px; font-size: 13px; color: var(--text-secondary); }
.more-s .van-icon { font-size: 12px; color: var(--text-placeholder); }
.node { display: flex; gap: 12px; }
.rail { width: 14px; flex: none; display: flex; flex-direction: column; align-items: center; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--text-disabled); flex: none; margin-top: 6px; box-sizing: border-box; }
.line { flex: 1; width: 2px; background: var(--line-color); margin: 4px 0; min-height: 14px; border-radius: 1px; }
.line.on { background: var(--primary-color); }
.body { flex: 1; min-width: 0; padding-bottom: 16px; }
.row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.n-name { font-size: 15px; line-height: 22px; color: var(--text-placeholder); }
.n-time { font-size: 13px; color: var(--text-secondary); flex: none; font-variant-numeric: tabular-nums; }
.n-note { font-size: 13px; line-height: 18px; color: var(--text-secondary); margin-top: 4px; white-space: pre-wrap; word-break: break-all; }
.n-note.hint { color: var(--primary-color); }
.done .dot { background: var(--primary-color); }
.done .n-name { color: var(--text-primary); }
.cur .dot { width: 14px; height: 14px; margin-top: 4px; background: var(--bg-card); border: 3px solid var(--primary-color); }
.cur .n-name { color: var(--primary-color); font-weight: 600; }
.stop .dot { background: var(--danger-color); }
.stop .n-name { color: var(--danger-color); font-weight: 600; }
.stop .n-note { color: var(--danger-color); }
/* 收货地址：没有分组标题；定位图标是线框黑色（v4：线框图标不用主色） */
.addr-card { margin-top: 12px; }
.addr-card :deep(.van-cell) { padding-top: 16px; padding-bottom: 16px; }
.a1 { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; line-height: 22px; color: var(--text-primary); }
.ai { flex: none; font-size: 20px; color: var(--text-primary); }
.a2 { padding-left: 28px; margin-top: 4px; font-size: 13px; line-height: 18px; color: var(--text-secondary); }
/* 出库与发货：每张出库单一块，块之间 0.5px 淡线 */
.sh + .sh { box-shadow: inset 0 0.5px 0 var(--line-color); }
.p-row span.ok { color: var(--success-color); }
.p-row span.wait { color: var(--warning-color); }
.sh-items { background: var(--bg-fill); border-radius: var(--radius-md); padding: 8px 12px; margin: 4px 0 8px; }
.sh-item { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; line-height: 18px; padding: 2px 0; color: var(--text-secondary); }
/* 数量不换行（之前「× 200」会被挤成两行） */
.sh-item span:last-child { flex: none; color: var(--text-primary); font-variant-numeric: tabular-nums; }
.sku-out { font-size: 13px; color: var(--primary-color); text-align: right; }
.cancel { margin: 24px 12px 0; }
/* 取消订单：白底黑字次按钮（页面底是灰，用白底和卡片一致） */
.cancel :deep(.van-button) { background: var(--bg-card); border-color: var(--bg-card); }
/* 物流轨迹：左边圆点，最新一条绿色 */
.trk { padding: 8px 0 4px; }
.trk-r { display: flex; gap: 8px; padding-bottom: 8px; }
.trk-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--text-disabled); flex: none; margin-top: 5px; }
.trk-r.on .trk-dot { background: var(--success-color); }
.trk-b { flex: 1; min-width: 0; }
.trk-h { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; line-height: 18px; color: var(--text-secondary); }
.trk-r.on .trk-n { color: var(--success-color); font-weight: 600; }
.trk-n { color: var(--text-primary); }
.trk-x { font-size: 13px; line-height: 18px; color: var(--text-secondary); word-break: break-all; }
/* 发货信息 */
.copy { color: var(--primary-color) !important; }
.lg-note { font-size: 13px; line-height: 18px; color: var(--text-secondary); background: var(--bg-fill); border-radius: var(--radius-md); padding: 8px 12px; margin: 4px 0; }
.lg-imgs { padding: 8px 0 4px; }
.lg-t { font-size: 13px; color: var(--text-secondary); margin-bottom: 8px; }
.lg-imgs img { width: 64px; height: 64px; border-radius: var(--radius-sm); object-fit: cover; margin-right: 8px; }
/* 价格明细 / 订单信息 / 出库单：左标签 15 灰、右值 15 黑，行高 22 + 上下 6 = 34 */
.price { padding: 10px 16px; }
.p-row { display: flex; justify-content: space-between; gap: 12px; font-size: 15px; line-height: 22px; padding: 6px 0; color: var(--text-secondary); }
.p-row span:last-child { color: var(--text-primary); text-align: right; font-variant-numeric: tabular-nums; }
.p-total { box-shadow: inset 0 0.5px 0 var(--line-color); margin-top: 6px; padding-top: 12px; color: var(--text-primary); font-weight: 600; }
/* 商品明细：一个产品一块，块之间 0.5px 淡线（从内容左边开始，不通栏） */
.grp { position: relative; padding: 16px; }
.grp + .grp::before { content: ''; position: absolute; top: 0; left: 16px; right: 0; border-top: 0.5px solid var(--line-color); }
.g-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.g-name { flex: 1; min-width: 0; font-size: 15px; line-height: 22px; color: var(--text-primary); font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.g-amt { font-size: 15px; line-height: 22px; color: var(--text-primary); font-weight: 600; flex: none; font-variant-numeric: tabular-nums; }
.sku-row { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
.img { width: 56px; height: 56px; border-radius: var(--radius-sm); background: var(--bg-fill); object-fit: cover; flex: none; }
.sku-name { flex: 1; min-width: 0; font-size: 13px; line-height: 18px; color: var(--text-secondary); }
.sku-qty { font-size: 13px; color: var(--text-primary); flex: none; font-variant-numeric: tabular-nums; }
/* 定制要求：v4 卡片里最多一个有色块，改成浅灰块 + 「定制」小字标题（和确认订单页一起改） */
.req { margin-top: 12px; padding: 8px 12px; border-radius: var(--radius-md); background: var(--bg-fill); font-size: 13px; line-height: 18px; color: var(--text-secondary); }
.req::before { content: '定制要求'; margin-right: 8px; color: var(--text-primary); font-weight: 600; }
.red { color: var(--price-color); font-size: 15px; font-weight: 600; }
</style>
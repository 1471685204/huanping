<!--
  页面：订单库（替代购物车）
  功能点 23 永久保存、24 改数量、25 删除、26 分批勾选提交（没勾选的继续保留）
  包装与贴牌要求（功能点 28-34）12-08 起只在确认订单页填，列表不再显示入口和标签
-->
<template>
  <div class="page">
    <!-- 右上角「管理 / 完成」切换批量删除模式（照淘宝）；订单库空时不显示 -->
    <van-nav-bar title="订单库" fixed placeholder :right-text="items.length ? (editing ? '完成' : '管理') : ''" @click-right="toggleEdit" />
    <van-notice-bar left-icon="info-o" text="订单库里的商品会一直保留。勾选本次要下单的商品提交，没勾选的继续留着下次再下。" />
    <van-empty v-if="!items.length" description="订单库还是空的">
      <van-button round type="primary" size="small" @click="router.push('/category')">去选产品</van-button>
    </van-empty>
    <!-- 按产品分组：一个产品一张卡片，顶部只放产品标题；下面每个规格一行（规格图、规格名，其余和原来一样） -->
    <div class="list">
      <div v-for="g in groups" :key="g.pid" class="group">
        <!-- 父级勾选（移动端_ui.md 4.1）：勾/取消该产品下所有规格；部分勾选时显示半选 -->
        <div class="g-head">
          <van-checkbox :model-value="gAll(g)" :indeterminate="gHalf(g)" class="ck-g" @click="toggleGroup(g)" />
          <div class="g-title" @click="router.push(`/product/${g.pid}`)">{{ prod(g).name }}</div>
        </div>
      <van-swipe-cell v-for="i in g.lines" :key="i.id">
        <div class="item">
          <van-checkbox v-model="i.checked" class="ck" />
          <img :src="store.skuOf(prod(i), i.skuId)?.img || prod(i).images[0]" class="img" @click="router.push(`/product/${i.pid}`)" />
          <div class="info">
            <div class="name">{{ store.skuOf(prod(i), i.skuId)?.name || prod(i).spec }}</div>
            <div class="row">
              <span class="price">{{ store.money(store.lineAmount(i)) }}</span>
              <van-stepper v-model="i.qty" :min="1" integer input-width="52px" button-size="24px" />
            </div>
          </div>
        </div>
        <template #right>
          <van-button square type="danger" text="删除" class="del" @click="del(i)" />
        </template>
      </van-swipe-cell>
      </div>
    </div>
    <!-- 结算栏（照淘宝）：左「○ 全选」，中 合计 + 「N 种 M 个 含运费 · 明细」，右 结算 -->
    <div v-if="items.length" class="settle">
      <div class="tools">
        <!-- 全选：照淘宝，圆圈 + 文字横排；只有全部勾上才打勾，其余都是空圈；点一下全选，再点全部取消 -->
        <van-checkbox :model-value="allChecked" class="all" @click="toggleAll">全选</van-checkbox>
      </div>
      <!-- 合计：金额 + 下方小字「N 种 M 个 含运费 · 明细」，点小字看已勾选明细；管理模式不显示 -->
      <div v-if="!editing" class="sum">
        <div class="sum-amt">合计 <b>{{ store.money(totalAmt) }}</b></div>
        <!-- 照参考图：没选商品时不显示件数行和「明细」 -->
        <div v-if="checkedCount" class="sum-sub" @click="showDetail = true">
          {{ checkedCount }} 种 {{ checkedQty }} 个 含运费
          <span class="link">明细<van-icon name="arrow-up" /></span>
        </div>
      </div>
      <!-- 管理模式：合计、结算换成「删除(N)」，一次删掉所有已勾选的；普通模式：结算（不带数量） -->
      <template v-if="editing">
        <!-- 占位，把删除按钮推到右边 -->
        <div class="sum" />
        <van-button round type="danger" plain class="settle-btn" :disabled="!checkedCount" @click="delChecked">删除({{ checkedCount }})</van-button>
      </template>
      <van-button v-else round type="primary" class="settle-btn" :disabled="!checkedCount" @click="router.push('/confirm')">结算</van-button>
    </div>
    <!-- 明细弹窗：当前勾选的商品 + 商品总价、总运费、合计 -->
    <van-popup v-model:show="showDetail" position="bottom" round closeable class="sheet">
      <div class="pop-title">已选明细</div>
      <div class="sh-list">
        <div v-for="i in checked" :key="i.id" class="sh-row">
          <img :src="imgOf(i)" class="sh-img" />
          <div class="sh-info">
            <div class="sh-name">{{ prod(i).name }}</div>
            <div class="sh-meta">{{ skuName(i) }}{{ store.money(unit(i)) }} × {{ i.qty }}</div>
          </div>
          <div class="sh-amt">{{ store.money(store.lineAmount(i)) }}</div>
        </div>
      </div>
      <div class="sh-foot">
        <div class="ft-row"><span>商品总价</span><span>{{ store.money(goodsAmt) }}</span></div>
        <div class="ft-row"><span>总运费</span><span>{{ store.money(feeAmt) }}</span></div>
        <div class="ft-row total"><span>合计</span><b>{{ store.money(totalAmt) }}</b></div>
        <div class="ft-tip">运费按每个商品的运费规则估算，以订单确认为准</div>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog } from 'vant'
import { useDemoStore } from '@/stores/demoStore'

const router = useRouter()
const store = useDemoStore()
const items = computed(() => store.libVisible)
const prod = (i) => store.getProduct(i.pid)
// 按产品分组，保持订单库里的先后顺序（产品第一次出现的位置）
const groups = computed(() => {
  const map = new Map()
  items.value.forEach((i) => {
    if (!map.has(i.pid)) map.set(i.pid, { pid: i.pid, lines: [] })
    map.get(i.pid).lines.push(i)
  })
  return [...map.values()]
})
const allChecked = computed(() => items.value.length > 0 && items.value.every((i) => i.checked))
// 全选（照淘宝）：已全选 → 全部取消；没选或只选了一部分 → 全部选中
const toggleAll = () => {
  const v = !allChecked.value
  items.value.forEach((i) => (i.checked = v))
}
// 父级勾选：全部勾上才打勾；部分勾上为半选；点一下全选，已全选再点全部取消
const gAll = (g) => g.lines.every((i) => i.checked)
const gHalf = (g) => !gAll(g) && g.lines.some((i) => i.checked)
const toggleGroup = (g) => {
  const v = !gAll(g)
  g.lines.forEach((i) => (i.checked = v))
}
// 已勾选：种数 = 行数，件数 = 各行数量之和
const checked = computed(() => store.checkedItems)
const checkedCount = computed(() => checked.value.length)
const checkedQty = computed(() => checked.value.reduce((a, i) => a + i.qty, 0))
const goodsAmt = computed(() => store.checkedAmount)
// 总运费、合计在 store 里算（确认订单页和提交订单共用同一份）
const feeAmt = computed(() => store.checkedFee)
const totalAmt = computed(() => store.checkedTotal)
// 明细弹窗开关
const showDetail = ref(false)
// 弹窗里每行用到的：规格图（没有就用主图）、规格名、单价
const imgOf = (i) => store.skuOf(prod(i), i.skuId)?.img || prod(i).images[0]
const skuName = (i) => {
  const n = store.skuOf(prod(i), i.skuId)?.name
  return n ? `${n} · ` : ''
}
const unit = (i) => store.priceOf(prod(i), i.skuId)
const del = (i) =>
  showConfirmDialog({ message: `从订单库删除「${prod(i).name}」？` }).then(() => store.removeFromLib(i.id)).catch(() => {})
// 管理模式（照淘宝）：右上角「管理 / 完成」切换，底部换成「删除(N)」
const editing = ref(false)
const toggleEdit = () => (editing.value = !editing.value)
// 批量删除已勾选的；先复制 id 列表，删除时列表会变
const delChecked = () => {
  const ids = checked.value.map((i) => i.id)
  showConfirmDialog({ message: `确定从订单库删除这 ${ids.length} 种商品？` })
    .then(() => {
      ids.forEach((id) => store.removeFromLib(id))
      // 删光了就退出管理模式
      if (!items.value.length) editing.value = false
    })
    .catch(() => {})
}
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 120px; }
.list { padding: 12px; }
/* 一个产品一张白色卡片；卡片里的规格行之间用细线分开 */
.group { background: var(--bg-card); border-radius: var(--radius-card); margin-bottom: 12px; overflow: hidden; }
.g-head { display: flex; align-items: flex-start; gap: 12px; padding: 16px 16px 4px; }
.ck-g { flex: none; height: 20px; }
.g-title { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; color: var(--text-primary); line-height: 20px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.item { display: flex; gap: 12px; background: var(--bg-card); padding: 12px 16px; align-items: flex-start; }
.group :deep(.van-swipe-cell + .van-swipe-cell) .item { box-shadow: inset 0 0.5px 0 var(--line-color); }
.ck { margin-top: 18px; }
.img { width: 56px; height: 56px; border-radius: var(--radius-sm); box-sizing: border-box; object-fit: cover; flex-shrink: 0; }
/* 右侧信息和图片一样高（56px）：规格名贴图片顶部，价格 + 数量贴图片底部 */
.info { flex: 1; min-width: 0; min-height: 56px; display: flex; flex-direction: column; }
.info .row { margin-top: auto; padding-top: 4px; }
/* 规格名：黑色 13px，不可点 */
.name { font-size: 15px; line-height: 18px; color: var(--text-primary); }
.row { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; }
/* 列表单价：14px，比商品名不抢眼 */
.price { color: var(--price-color); font-weight: 600; font-size: 15px; }
.boxes { font-size: 13px; color: var(--text-tertiary); text-align: right; margin-top: 2px; }
.del { height: 100%; }
/* 结算栏：固定在底部导航栏（50px）上面 */
.settle {
  position: fixed; left: 0; right: 0; bottom: 50px; z-index: 10;
  display: flex; align-items: center; gap: 8px; padding: 8px 12px;
  background: var(--bg-card); box-shadow: inset 0 0.5px 0 var(--border-color);
}
/* 左侧：「○ 全选」横排（照淘宝） */
.tools { display: flex; align-items: center; gap: 12px; flex: none; }
.all { font-size: 15px; }
:deep(.all .van-checkbox__label) { margin-left: 4px; color: var(--text-primary); }
/* 中间合计：金额 16px（之前用户嫌大，压在这一档），下面小字 11px */
.sum { flex: 1; min-width: 0; text-align: right; }
.sum-amt { font-size: 15px; color: var(--text-primary); }
.sum-amt b { font-size: 17px; font-weight: 600; color: var(--price-color); font-variant-numeric: tabular-nums; }
.sum-sub { font-size: 11px; color: var(--text-tertiary); margin-top: 2px; }
.sum-sub .link { color: var(--primary-color); margin-left: 4px; }
.settle-btn { width: 96px; height: 40px; border-radius: var(--radius-pill); flex: none; font-size: 15px; }
/* 明细弹窗：固定高度，列表滚动，底部汇总不动 */
.sheet { height: 70vh; display: flex; flex-direction: column; }
.pop-title { text-align: center; font-size: 17px; font-weight: 600; padding: 16px; flex: none; }
.sh-list { flex: 1; overflow-y: auto; padding: 0 16px; }
.sh-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; box-shadow: inset 0 -0.5px 0 var(--line-color); }
.sh-img { width: 52px; height: 52px; border-radius: var(--radius-sm); object-fit: cover; flex: none; }
.sh-info { flex: 1; min-width: 0; }
.sh-name { font-size: 15px; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sh-meta { font-size: 13px; color: var(--text-tertiary); margin-top: 4px; }
.sh-amt { font-size: 15px; font-weight: 600; color: var(--text-primary); flex: none; }
.sh-foot { flex: none; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); box-shadow: inset 0 0.5px 0 var(--line-color); }
.ft-row { display: flex; justify-content: space-between; font-size: 13px; color: var(--text-secondary); padding: 4px 0; }
.ft-row.total { color: var(--text-primary); }
.ft-row.total b { color: var(--price-color); font-size: 17px; }
.ft-tip { font-size: 11px; color: var(--text-placeholder); margin-top: 4px; }
</style>
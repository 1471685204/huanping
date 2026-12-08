<template>
  <!-- 订单库弹窗：按产品分组（和订单库页一致），产品一行 + 下面每个规格一行；底部合计，可去订单库修改 -->
  <van-popup :show="show" position="bottom" round closeable class="sheet" @update:show="emit('update:show', $event)">
    <div class="pop-title">订单库</div>
    <van-empty v-if="!groups.length" image-size="80" description="订单库还是空的" />
    <div class="sh-list">
      <section v-for="g in groups" :key="g.pid" class="group">
        <header class="g-head">
          <img :src="g.p.images?.[0]" :alt="g.p.name" width="40" height="40" loading="lazy" class="g-img" />
          <div class="g-info">
            <div class="g-name">{{ g.p.name }}</div>
            <div class="g-sub">{{ g.lines.length }} 个规格 · 共 {{ g.qty }} 个</div>
          </div>
          <div class="g-amt">{{ store.money(g.amt) }}</div>
        </header>
        <div v-for="i in g.lines" :key="i.id" class="line">
          <img :src="skuOf(g, i)?.img || g.p.images?.[0]" :alt="skuOf(g, i)?.name || g.p.name" width="36" height="36" loading="lazy" class="l-img" />
          <div class="l-info">
            <div class="l-name">{{ skuOf(g, i)?.name || g.p.spec || '默认规格' }}</div>
            <div class="l-sub">{{ store.money(store.priceOf(g.p, i.skuId)) }} × {{ i.qty }} 个</div>
          </div>
          <div class="l-amt">{{ store.money(store.lineAmount(i)) }}</div>
        </div>
      </section>
    </div>
    <div v-if="groups.length" class="sh-foot">
      <div class="sum"><div>共 {{ qty }} 个</div><div>货款 <b class="red">{{ store.money(amt) }}</b></div></div>
      <van-button round type="primary" @click="router.push('/library')">去订单库</van-button>
    </div>
  </van-popup>
</template>

<script setup>
// 产品详情页左下角「订单库」弹窗：订单库全部商品，同一产品的不同规格归为一组
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'

defineProps({ show: { type: Boolean, default: false } })
const emit = defineEmits(['update:show'])
const router = useRouter()
const store = useDemoStore()

// 按产品分组，保持订单库里的先后顺序（产品第一次出现的位置）；找不到商品的行跳过
const groups = computed(() => {
  const map = new Map()
  store.libVisible.forEach((i) => {
    const p = store.getProduct(i.pid)
    if (!p) return
    if (!map.has(i.pid)) map.set(i.pid, { pid: i.pid, p, lines: [], qty: 0, amt: 0 })
    const g = map.get(i.pid)
    g.lines.push(i)
    g.qty += i.qty
    g.amt += store.lineAmount(i)
  })
  return [...map.values()]
})
const skuOf = (g, i) => store.skuOf(g.p, i.skuId)
const qty = computed(() => groups.value.reduce((a, g) => a + g.qty, 0))
const amt = computed(() => groups.value.reduce((a, g) => a + g.amt, 0))
</script>

<style scoped>
/* 固定高度，内容多时中间列表滚动，标题和底部合计不动 */
.sheet { height: 75vh; display: flex; flex-direction: column; }
.pop-title { flex: none; padding: 16px; text-align: center; font-size: 17px; font-weight: 600; }
.sh-list { flex: 1; overflow-y: auto; padding: 0 16px 12px; }
/* 一个产品一组：浅灰底圆角块，产品行在上，规格行缩进在下 */
.group { margin-bottom: 12px; padding: 12px; border-radius: var(--radius-card); background: var(--bg-fill); }
.g-head { display: flex; align-items: center; gap: 12px; }
.g-img { width: 40px; height: 40px; flex: none; border-radius: var(--radius-md); object-fit: cover; background: var(--bg-card); }
.g-info { flex: 1; min-width: 0; }
.g-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; font-weight: 600; color: var(--text-primary); }
.g-sub { margin-top: 2px; font-size: 13px; color: var(--text-tertiary); }
.g-amt { flex: none; font-size: 15px; font-weight: 600; color: var(--price-color); font-variant-numeric: tabular-nums; }
/* 规格行：白底，和产品行之间留 8 */
.line { display: flex; align-items: center; gap: 8px; margin-top: 8px; padding: 8px; border-radius: 8px; background: #fff; }
.l-img { width: 36px; height: 36px; flex: none; border-radius: var(--radius-sm); object-fit: cover; background: var(--bg-fill); }
.l-info { flex: 1; min-width: 0; }
.l-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--text-primary); }
.l-sub { margin-top: 2px; font-size: 12px; color: var(--text-tertiary); font-variant-numeric: tabular-nums; }
.l-amt { flex: none; font-size: 13px; color: var(--text-primary); font-variant-numeric: tabular-nums; }
.sh-foot { flex: none; display: flex; align-items: center; gap: 12px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line-color); }
.sh-foot .van-button { width: 150px; flex: none; }
.sum { flex: 1; font-size: 13px; color: var(--text-secondary); }
.red { color: var(--price-color); font-size: 17px; }
</style>

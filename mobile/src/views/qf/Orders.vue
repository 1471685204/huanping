<!-- 页面：我的订单（每次下单 = 一个批次） -->
<template>
  <div class="page">
    <van-nav-bar title="我的订单" fixed placeholder />
    <!-- 吸顶位置 = 导航栏高度 44（v4） -->
    <van-tabs v-model:active="tab" sticky offset-top="44" :swipe-threshold="5">
      <van-tab v-for="t in tabs" :key="t.key" :title="t.name" :name="t.key" />
    </van-tabs>
    <van-empty v-if="!list.length" image-size="80" description="暂无订单" />
    <div class="list">
      <!-- 12-08 v4：白卡无描边；头部 单号 13 灰 + 状态彩字（不用色块标签）；底部 时间 + 共 N 种 · 合计金额 -->
      <div v-for="o in list" :key="o.no" class="card" @click="router.push(`/order/${o.no}`)">
        <div class="h">
          <span class="no">订单编号 {{ o.no }}</span>
          <span class="st" :class="stCls[o.status]">{{ STATUS_TEXT[o.status] }}</span>
        </div>
        <!-- 只有 1 种商品：图 + 名称 + 规格；多种：最多 4 张图，多出的显示 +N -->
        <div v-if="o.items.length === 1" class="one">
          <img class="img" :src="o.items[0].img" alt="" />
          <div class="one-main">
            <div class="name">{{ o.items[0].name }}</div>
            <div class="sub">{{ o.items[0].skuName || o.items[0].spec }} × {{ o.items[0].qty }}</div>
          </div>
        </div>
        <div v-else class="imgs">
          <img v-for="i in o.items.slice(0, 4)" :key="i.id" class="img" :src="i.img" alt="" />
          <span v-if="o.items.length > 4" class="more">+{{ o.items.length - 4 }}</span>
        </div>
        <div class="f">
          <span class="time">{{ o.time.slice(0, 16) }}</span>
          <span class="sum">共 {{ o.items.length }} 种 · 合计 <b>{{ store.money(o.amount) }}</b></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import { STATUS_TEXT } from '@/mock/qifeng'

const router = useRouter()
const store = useDemoStore()
// 从「我的」页订单状态入口进来时带 ?tab=pending 等，直接停在对应页签
const route = useRoute()
const tab = ref(route.query.tab || 'all')
watch(() => route.query.tab, (v) => (tab.value = v || 'all'))
// 已恢复订单审核：「待确认」页签要显示；「已驳回」不单独做页签，在「全部」里能看到
const HIDE = ['rejected']
const tabs = [{ key: 'all', name: '全部' }, ...Object.entries(STATUS_TEXT).filter(([key]) => !HIDE.includes(key)).map(([key, name]) => ({ key, name }))]
// 状态文字颜色：待确认橙、进行中蓝、已发货绿、取消灰、驳回红
const stCls = { pending: 'warn', approved: 'ing', partial: 'ing', shipped: 'ing', sent: 'ok', cancelled: 'off', rejected: 'bad' }
const list = computed(() => store.myOrders.filter((o) => tab.value === 'all' || o.status === tab.value))
</script>

<style scoped>
/* v4：字号 15 / 13，圆角 12 / 4，卡片间 12 灰缝 */
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 12px; }
.list { padding: 12px 12px 0; }
.card { margin-bottom: 12px; padding: 16px; background: var(--bg-card); border-radius: var(--radius-card); }
.h { display: flex; justify-content: space-between; align-items: center; font-size: 13px; line-height: 18px; }
.no { color: var(--text-secondary); }
.st { flex: none; }
.st.warn { color: var(--warning-color); }
.st.ing { color: var(--primary-color); }
.st.ok { color: var(--success-color); }
.st.off { color: var(--text-secondary); }
.st.bad { color: var(--danger-color); }
.img { width: 72px; height: 72px; flex: none; border-radius: var(--radius-sm); background: var(--bg-fill); object-fit: cover; display: block; }
.one { display: flex; gap: 12px; margin-top: 12px; }
.one-main { flex: 1; min-width: 0; }
.name { font-size: 15px; font-weight: 600; line-height: 22px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.sub { margin-top: 4px; font-size: 13px; line-height: 18px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.imgs { display: flex; gap: 8px; margin-top: 12px; align-items: center; }
/* 多图：4 张 64 + 「+N」正好放进卡片内宽 319（375 − 24 − 32） */
.imgs .img { width: 64px; height: 64px; }
.more { flex: none; width: 28px; text-align: center; font-size: 13px; color: var(--text-secondary); }
.f { display: flex; justify-content: space-between; align-items: baseline; margin-top: 12px; }
.time { font-size: 13px; color: var(--text-secondary); }
.sum { font-size: 13px; color: var(--text-secondary); }
.sum b { margin-left: 2px; font-size: 15px; font-weight: 600; color: var(--price-color); font-variant-numeric: tabular-nums; }
</style>

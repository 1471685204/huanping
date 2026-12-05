<!-- 页面：我的订单（每次下单 = 一个批次） -->
<template>
  <div class="page">
    <van-nav-bar title="我的订单" fixed placeholder />
    <van-tabs v-model:active="tab" sticky offset-top="46">
      <van-tab v-for="t in tabs" :key="t.key" :title="t.name" :name="t.key" />
    </van-tabs>
    <van-empty v-if="!list.length" description="暂无订单" />
    <div v-for="o in list" :key="o.no" class="card" @click="router.push(`/order/${o.no}`)">
      <div class="h"><span>订单编号 {{ o.no }}</span><van-tag :type="tagType[o.status]">{{ STATUS_TEXT[o.status] }}</van-tag></div>
      <div class="imgs"><img v-for="i in o.items.slice(0, 4)" :key="i.id" :src="i.img" /></div>
      <div class="f"><span>{{ o.time }}</span><span>共 {{ o.items.length }} 种 · <b>{{ store.money(o.amount) }}</b></span></div>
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
const tagType = { pending: 'warning', approved: 'primary', partial: 'primary', shipped: 'primary', sent: 'success', cancelled: 'default', rejected: 'danger' }
const list = computed(() => store.myOrders.filter((o) => tab.value === 'all' || o.status === tab.value))
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 24px; }
.card { background: #fff; margin: 12px; border-radius: 8px; padding: 12px; }
.h { display: flex; justify-content: space-between; font-size: 12px; color: var(--text-secondary); }
.imgs { display: flex; gap: 8px; margin: 12px 0; }
.imgs img { width: 56px; height: 56px; border-radius: 4px; }
.f { display: flex; justify-content: space-between; font-size: 12px; color: var(--text-tertiary); }
.f b { color: var(--danger-color); font-size: 16px; }
</style>
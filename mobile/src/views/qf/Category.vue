<!--
  页面：产品分类（功能点 15 综合品类、16 国家分类、17 两种分类切换、18 产品列表、9/10 按等级显示价格）
-->
<template>
  <div class="page">
    <div class="top">
      <van-search shape="round" placeholder="搜索货号 / 名称 / 车型" readonly @click="router.push('/search')" />
      <van-tabs v-model:active="mode" shrink line-width="24">
        <van-tab title="按品类" name="cat" />
        <van-tab title="按国家" name="country" />
      </van-tabs>
    </div>
    <div class="body">
      <van-sidebar v-model="side" class="side">
        <van-sidebar-item v-for="s in sides" :key="s.key" :title="s.name" />
      </van-sidebar>
      <div class="list">
        <van-empty v-if="!list.length" description="该分类暂无产品" />
        <ProductCard v-for="p in list" :key="p.id" :p="p" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import { CATEGORIES, COUNTRIES } from '@/mock/qifeng'
import ProductCard from './ProductCard.vue'

const router = useRouter()
const store = useDemoStore()
// 记住上次选的分类方式和左侧分类：从详情返回时页面会重新创建，按记录恢复，不再回到第一个分类
const POS_KEY = 'qf_category_pos'
const saved = (() => {
  try { return JSON.parse(sessionStorage.getItem(POS_KEY)) || {} } catch { return {} }
})()
const mode = ref(saved.mode === 'country' ? 'country' : 'cat')
const side = ref(Number.isInteger(saved.side) && saved.side >= 0 ? saved.side : 0)
watch(mode, () => (side.value = 0))
watch([mode, side], ([m, s]) => sessionStorage.setItem(POS_KEY, JSON.stringify({ mode: m, side: s })))
// 品类、国家都取后台维护的列表，后台新增/删除分类后 APP 同步变化
const sides = computed(() =>
  (mode.value === 'cat' ? store.state.categories || CATEGORIES.map((c) => c.name) : store.state.countries || COUNTRIES).map((c) => ({ key: c, name: c }))
)
// 后台删了分类导致记录的位置超出范围时，回到第一个分类
watch(sides, (s) => { if (side.value >= s.length) side.value = 0 }, { immediate: true })
const list = computed(() => {
  const k = sides.value[side.value]?.key
  return store.shelf.filter((p) => (mode.value === 'cat' ? p.category === k : p.countries.includes(k)))
})
</script>

<style scoped>
.page { height: calc(100vh - 50px); display: flex; flex-direction: column; background: #fff; }
.top { flex-shrink: 0; border-bottom: 1px solid var(--line-color); }
.body { flex: 1; display: flex; min-height: 0; }
.side { width: 88px; overflow-y: auto; flex-shrink: 0; }
.list { flex: 1; overflow-y: auto; padding: 8px 12px; }
</style>
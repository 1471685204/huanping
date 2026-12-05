<!-- 页面：模糊搜索（功能点 20：货号 / 名称 / 车型） -->
<template>
  <div class="page">
    <van-nav-bar title="搜索产品" left-arrow fixed placeholder @click-left="router.back()" />
    <van-search v-model="kw" autofocus placeholder="输入货号、名称或车型，如 CG125" />
    <div class="list">
      <div v-if="!kw" class="tip">
        试试：<van-tag v-for="t in tips" :key="t" plain type="primary" @click="kw = t">{{ t }}</van-tag>
      </div>
      <van-empty v-else-if="!list.length" description="没有找到相关产品" />
      <ProductCard v-for="p in list" :key="p.id" :p="p" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import ProductCard from './ProductCard.vue'

const router = useRouter()
const store = useDemoStore()
const kw = ref('')
const tips = ['CG125', 'QF-IG', '整流器', 'YBR']
const list = computed(() => {
  const k = kw.value.trim().toLowerCase()
  if (!k) return []
  // 货号、名称、适配车型模糊搜索；后台新建的产品可能没填车型，models 按空数组处理
  return store.shelf.filter((p) => [p.code, p.name, ...(p.models || [])].some((s) => String(s).toLowerCase().includes(k)))
})
</script>

<style scoped>
.page { min-height: 100vh; background: #fff; }
.list { padding: 0 12px; }
.tip { color: var(--text-tertiary); font-size: 12px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding: 8px 0; }
</style>
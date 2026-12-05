<!-- 组件：产品卡片（列表、搜索共用），点整张卡片进详情页；加购统一在详情页做，列表不放加购按钮（用户 2026-12-03 定） -->
<template>
  <div class="card" @click="router.push(`/product/${p.id}`)">
    <img :src="p.images[0]" class="img" />
    <div class="info">
      <div class="name">{{ p.name }}</div>
      <div class="code">{{ p.code }}<template v-if="p.spec"> · {{ p.spec }}</template></div>
      <div v-if="p.skus?.length" class="box">{{ p.skus.length }} 个规格</div>
      <div class="price">{{ store.money(store.priceOf(p)) }}<small v-if="p.skus?.length > 1">起</small></div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'

defineProps({ p: { type: Object, required: true } })
const router = useRouter()
const store = useDemoStore()
</script>

<style scoped>
.card { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line-color); }
.img { width: 80px; height: 80px; border-radius: 8px; flex-shrink: 0; }
.info { flex: 1; min-width: 0; }
/* 列表右侧宽度只有约 190px，标题 13px 减少换行；最多显示 2 行，超出用省略号，卡片高度更统一 */
.name {
  font-size: 14px; font-weight: 400; color: var(--text-primary); line-height: 1.4;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.code { font-size: 12px; color: var(--text-tertiary); margin-top: 4px; }
.box { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
.price { color: var(--danger-color); font-weight: 600; font-size: 16px; margin-top: 4px; }
.price small { font-size: 12px; font-weight: 400; margin-left: 2px; }
</style>
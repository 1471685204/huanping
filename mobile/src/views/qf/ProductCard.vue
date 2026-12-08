<template>
  <button
    type="button"
    class="product-card"
    :class="'product-card--' + layout"
    :aria-label="'查看产品：' + p.name"
    @click="router.push('/product/' + p.id)"
  >
    <div class="product-card__image">
      <img
        v-if="hasPhoto"
        :src="imageSrc"
        :alt="p.name"
        width="320"
        height="320"
        loading="lazy"
        @error="imageError = true"
      />
      <div v-else class="product-card__fallback">
        <van-icon name="photo-o" aria-hidden="true" />
        <span>暂无实拍图</span>
      </div>
      <span v-if="layout === 'grid' && p.customizable" class="product-card__badge">可定制</span>
    </div>
    <div class="product-card__content">
      <div class="product-card__top">
        <span v-if="layout === 'search' && p.code" class="product-card__code">货号 {{ p.code }}</span>
        <strong class="product-card__name">{{ p.name }}</strong>
        <span v-if="p.models?.length" class="product-card__fitment">
          <span class="product-card__fitment-label">适配</span>{{ p.models.slice(0, 2).join(' / ') }}
        </span>
      </div>
      <div class="product-card__foot">
        <span class="product-card__price">
          <span class="product-card__symbol">{{ price.sym }}</span>
          <strong class="product-card__amount">{{ price.num }}</strong>
          <span v-if="p.skus?.length > 1" class="product-card__from">起</span>
        </span>
        <span v-if="layout === 'list' && p.customizable" class="product-card__tag">可定制</span>
        <van-icon v-if="layout === 'search'" name="arrow" class="product-card__arrow" aria-hidden="true" />
      </div>
    </div>
  </button>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'

const props = defineProps({
  p: { type: Object, required: true },
  // grid = 分类页视图 A 双列画廊；list = 分类页视图 B 分栏列表；search = 搜索页
  layout: { type: String, default: 'grid' },
})
const router = useRouter()
const store = useDemoStore()
const imageError = ref(false)
const imageSrc = computed(() => props.p.images?.[0] || '')
watch(imageSrc, () => { imageError.value = false })
// 演示数据里没有实拍图的商品，用 SVG 色块写字占位（shared/qfSeed.js），按「无实拍图」显示
const hasPhoto = computed(() => !!imageSrc.value && !imageError.value && !imageSrc.value.startsWith('data:image/svg+xml'))
const price = computed(() => {
  const value = store.money(store.priceOf(props.p))
  const digit = value.search(/\d/)
  return digit > 0 ? { sym: value.slice(0, digit), num: value.slice(digit) } : { sym: '', num: value }
})
</script>

<style scoped>
/* ===== 公共 ===== */
.product-card {
  width: 100%; min-width: 0; padding: 0; border: 0;
  color: var(--text-primary); background: var(--bg-card); text-align: left;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.product-card:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.product-card__image { position: relative; flex: none; overflow: hidden; padding: 0; border: 0; }
.product-card__image img {
  width: 100%; height: 100%; display: block; padding: 0; border: 0;
  object-fit: cover; object-position: center;
}
.product-card__fallback {
  width: 100%; height: 100%; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 6px; color: var(--text-placeholder);
}
.product-card__fallback .van-icon { font-size: 28px; }
.product-card__fallback span { font-size: 11px; line-height: 1; }
.product-card__content { display: flex; flex: 1; min-width: 0; flex-direction: column; }
.product-card__top { min-width: 0; }
.product-card__name {
  display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  font-weight: 600;
}
.product-card__fitment { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.product-card__foot { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; min-width: 0; }
.product-card__price {
  display: inline-flex; align-items: baseline; min-width: 0;
  font-variant-numeric: tabular-nums; line-height: 1.1; white-space: nowrap;
}
.product-card__amount { font-weight: 700; letter-spacing: -0.02em; }
.product-card__from { margin-left: 2px; }

/* ===== 视图 A：双列画廊卡片 ===== */
.product-card--grid {
  display: flex; flex-direction: column; overflow: hidden; border-radius: var(--radius-card);
  box-shadow: 0 1px 2px rgb(29 33 41 / 3%), 0 6px 18px -8px rgb(29 33 41 / 8%);
}
.product-card--grid:active { transform: scale(0.985); }
/* 图片撑满卡片全宽、贴顶贴边；12-08 用户嫌 1:1 太高，改 4:3 */
.product-card--grid .product-card__image { width: 100%; aspect-ratio: 4 / 3; background: var(--bg-fill); }
.product-card__badge {
  position: absolute; top: 10px; left: 10px; z-index: 1;
  padding: 3px 8px; border-radius: var(--radius-pill);
  background: rgb(255 255 255 / 90%); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  box-shadow: 0 1px 3px rgb(29 33 41 / 8%);
  color: var(--primary-color); font-size: 11px; font-weight: 600; line-height: 1.3;
}
.product-card--grid .product-card__content { padding: 10px 12px 12px; }
.product-card--grid .product-card__name { min-height: 37px; color: var(--text-primary); font-size: 13px; line-height: 1.38; }
.product-card--grid .product-card__fitment { margin-top: 4px; color: var(--text-secondary); font-size: 11px; font-weight: 500; line-height: 1.4; }
.product-card--grid .product-card__fitment-label { margin-right: 4px; color: var(--text-tertiary); font-weight: 400; }
.product-card--grid .product-card__foot { margin-top: 8px; }
.product-card--grid .product-card__price { color: var(--price-color); }
.product-card--grid .product-card__symbol { font-size: 13px; font-weight: 700; }
.product-card--grid .product-card__amount { font-size: 17px; }
.product-card--grid .product-card__from { color: var(--text-tertiary); font-size: 11px; }

/* ===== 视图 B：分栏列表行 ===== */
.product-card--list { position: relative; display: flex; gap: 12px; padding: 12px 14px 12px 12px; }
.product-card--list:active { background: var(--bg-fill); }
/* 缩进发丝线：从文字起点（12 + 92 + 12）到最右 */
.product-card--list::after {
  content: ''; position: absolute; left: 116px; right: 0; bottom: 0;
  height: 0.5px; background: var(--border-color);
}
.product-card--list:last-child::after { display: none; }
.product-card--list .product-card__image { width: 92px; height: 92px; border-radius: var(--radius-card); background: var(--bg-fill); }
.product-card--list .product-card__fallback .van-icon { font-size: 24px; }
.product-card--list .product-card__fallback span { font-size: 11px; }
.product-card--list .product-card__content { height: 92px; justify-content: space-between; }
.product-card--list .product-card__name { color: var(--text-primary); font-size: 15px; line-height: 1.35; }
.product-card--list .product-card__fitment { margin-top: 4px; color: var(--text-secondary); font-size: 11px; line-height: 1.4; }
.product-card--list .product-card__fitment-label { margin-right: 4px; color: var(--text-tertiary); }
.product-card--list .product-card__foot { align-items: center; }
.product-card--list .product-card__price { color: var(--price-color); }
.product-card--list .product-card__symbol { font-size: 11px; font-weight: 700; }
.product-card--list .product-card__amount { font-size: 17px; }
.product-card--list .product-card__from { color: var(--text-tertiary); font-size: 11px; }
.product-card__tag {
  flex: none; padding: 2px 5px; border-radius: var(--radius-sm);
  background: var(--primary-light); color: var(--primary-color); font-size: 11px; line-height: 1.4;
}

/* ===== 搜索页（保持原样式） ===== */
.product-card--search { display: flex; gap: 12px; padding: 12px; border-radius: var(--radius-card); box-shadow: 0 3px 12px -8px rgb(29 33 41 / 14%); }
.product-card--search:active { transform: scale(0.985); }
.product-card--search .product-card__image { width: 92px; height: 92px; border-radius: var(--radius-card); background: var(--bg-fill); }
.product-card--search .product-card__content { justify-content: space-between; padding: 1px 0; }
.product-card--search .product-card__code { display: block; overflow: hidden; margin-bottom: 4px; color: var(--text-tertiary); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.product-card--search .product-card__name { font-size: 13px; line-height: 1.4; }
.product-card--search .product-card__fitment { margin-top: 6px; color: var(--text-secondary); font-size: 11px; line-height: 1.4; }
.product-card--search .product-card__fitment-label { margin-right: 4px; color: var(--text-tertiary); }
.product-card--search .product-card__foot { margin-top: 10px; }
.product-card--search .product-card__price { color: var(--price-color); }
.product-card--search .product-card__symbol { font-size: 13px; font-weight: 600; }
.product-card--search .product-card__amount { font-size: 17px; font-weight: 600; }
.product-card--search .product-card__from { color: var(--text-tertiary); font-size: 11px; }
.product-card__arrow { align-self: center; color: var(--text-placeholder); font-size: 15px; }
</style>

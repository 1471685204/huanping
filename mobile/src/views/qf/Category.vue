<template>
  <div class="catalog-page" :class="'catalog-page--' + layout">
    <header class="catalog-header">
      <div class="search-row">
        <button class="search-entry" type="button" @click="router.push('/search')">
          <van-icon name="search" aria-hidden="true" />
          <span>搜索货号 / 名称 / 适配车型</span>
        </button>
        <button
          class="layout-switch"
          type="button"
          :aria-label="layout === 'gallery' ? '切换为分栏列表' : '切换为双列画廊'"
          @click="layout = layout === 'gallery' ? 'sidebar' : 'gallery'"
        >
          <van-icon :name="layout === 'gallery' ? 'list-switch' : 'apps-o'" aria-hidden="true" />
        </button>
      </div>

      <!-- 视图 A：胶囊分段器 + 统计 -->
      <div v-if="layout === 'gallery'" class="filter-row">
        <div class="mode-switch" role="group" aria-label="浏览方式">
          <button
            v-for="item in modes"
            :key="item.key"
            type="button"
            :class="{ active: mode === item.key }"
            :aria-pressed="mode === item.key"
            @click="mode = item.key"
          >{{ item.name }}</button>
        </div>
        <span class="result-count">
          <template v-if="cur">{{ cur.name }} · </template>共 <strong>{{ list.length }}</strong> 件商品
        </span>
      </div>
      <!-- 视图 B：文字 Tab -->
      <div v-else class="mode-tabs" role="group" aria-label="浏览方式">
        <button
          v-for="item in modes"
          :key="item.key"
          type="button"
          :class="{ active: mode === item.key }"
          :aria-pressed="mode === item.key"
          @click="mode = item.key"
        >{{ item.name }}</button>
      </div>
    </header>

    <!-- 视图 A：横向胶囊 + 双列卡片 -->
    <template v-if="layout === 'gallery'">
      <nav ref="filterChips" class="filter-chips" :aria-label="mode === 'cat' ? '产品分类' : '国家地区'">
        <button
          v-for="(item, index) in sides"
          :key="item.key"
          type="button"
          :class="{ active: side === index }"
          :aria-current="side === index ? 'true' : undefined"
          @click="side = index"
        >{{ item.name }}</button>
      </nav>
      <main ref="galleryScroll" class="gallery-body">
        <div v-if="!list.length" class="empty-state">
          <span class="empty-state__icon"><van-icon name="bag-o" aria-hidden="true" /></span>
          <strong>暂无适用在售产品</strong>
          <span>当前筛选下没有已上架且对您开放的产品，请切换其他分类/国家查看</span>
        </div>
        <div v-else class="product-grid">
          <ProductCard v-for="product in list" :key="product.id" :p="product" layout="grid" />
        </div>
      </main>
    </template>

    <!-- 视图 B：左栏 + 右侧列表 -->
    <div v-else class="sidebar-body">
      <nav ref="categorySide" class="category-side" :aria-label="mode === 'cat' ? '产品分类' : '国家地区'">
        <button
          v-for="(item, index) in sides"
          :key="item.key"
          type="button"
          :class="{ active: side === index, 'before-active': side === index + 1, 'after-active': side === index - 1 }"
          :aria-current="side === index ? 'true' : undefined"
          @click="side = index"
        ><span>{{ item.name }}</span></button>
        <!-- 最后一项下面的灰底；最后一项选中时它接上圆角 -->
        <i class="side-fill" :class="{ 'after-active': side === sides.length - 1 }" aria-hidden="true"></i>
      </nav>
      <main ref="sidebarScroll" class="sidebar-list">
        <div class="list-head">
          <strong>{{ cur?.name || '' }}</strong>
          <span>共 <b>{{ list.length }}</b> 件商品</span>
        </div>
        <div v-if="!list.length" class="empty-state">
          <span class="empty-state__icon"><van-icon name="bag-o" aria-hidden="true" /></span>
          <strong>暂无适用在售产品</strong>
          <span>当前筛选下没有已上架且对您开放的产品，请切换其他分类/国家查看</span>
        </div>
        <ProductCard v-for="product in list" :key="product.id" :p="product" layout="list" />
      </main>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import { CATEGORIES, COUNTRIES } from '@/mock/qifeng'
import ProductCard from './ProductCard.vue'

const router = useRouter()
const store = useDemoStore()
const positionKey = 'qf_category_pos'
const saved = (() => {
  try { return JSON.parse(sessionStorage.getItem(positionKey)) || {} } catch { return {} }
})()
const modes = [{ key: 'cat', name: '按分类' }, { key: 'country', name: '按国家' }]
const mode = ref(saved.mode === 'country' ? 'country' : 'cat')
const layout = ref(saved.layout === 'sidebar' ? 'sidebar' : 'gallery')
const side = ref(Number.isInteger(saved.side) && saved.side >= 0 ? saved.side : 0)
const galleryScroll = ref(null)
const sidebarScroll = ref(null)
const filterChips = ref(null)
const categorySide = ref(null)

const sides = computed(() =>
  (mode.value === 'cat' ? store.state.categories || CATEGORIES.map((item) => item.name) : store.state.countries || COUNTRIES)
    .map((name) => ({ key: name, name }))
)
const cur = computed(() => sides.value[side.value])
const list = computed(() => {
  const key = cur.value?.key
  if (!key) return []
  return store.shelf.filter((product) => mode.value === 'cat'
    ? product.category === key
    : (product.countries || []).includes(key))
})
const revealSelection = (nav, axis) => {
  const selected = nav?.querySelector('.active')
  if (!selected) return
  const frame = nav.getBoundingClientRect()
  const item = selected.getBoundingClientRect()
  if (axis === 'x') {
    if (item.left < frame.left) nav.scrollLeft += item.left - frame.left - 8
    else if (item.right > frame.right) nav.scrollLeft += item.right - frame.right + 8
  } else {
    if (item.top < frame.top) nav.scrollTop += item.top - frame.top - 8
    else if (item.bottom > frame.bottom) nav.scrollTop += item.bottom - frame.bottom + 8
  }
}
const scroller = () => (layout.value === 'gallery' ? galleryScroll.value : sidebarScroll.value)
const savePosition = () => {
  sessionStorage.setItem(positionKey, JSON.stringify({
    mode: mode.value,
    layout: layout.value,
    side: side.value,
    scrollTop: scroller()?.scrollTop || 0,
    chipScrollLeft: filterChips.value?.scrollLeft || 0,
    sideScrollTop: categorySide.value?.scrollTop || 0,
  }))
}
// 切换维度：选中项回到第一项，胶囊栏 / 左栏滚回起点
watch(mode, async () => {
  side.value = 0
  await nextTick()
  if (filterChips.value) filterChips.value.scrollLeft = 0
  if (categorySide.value) categorySide.value.scrollTop = 0
})
watch(sides, (items) => { if (side.value >= items.length) side.value = 0 }, { immediate: true })
// 切换维度 / 选中项 / 视图：列表回顶；维度和选中项不重置
watch([mode, side, layout], async () => {
  await nextTick()
  if (scroller()) scroller().scrollTop = 0
  revealSelection(filterChips.value, 'x')
  revealSelection(categorySide.value, 'y')
  savePosition()
})
onMounted(async () => {
  await nextTick()
  if (scroller()) scroller().scrollTop = Number(saved.scrollTop) || 0
  if (filterChips.value) filterChips.value.scrollLeft = Number(saved.chipScrollLeft) || 0
  if (categorySide.value) categorySide.value.scrollTop = Number(saved.sideScrollTop) || 0
  revealSelection(filterChips.value, 'x')
  revealSelection(categorySide.value, 'y')
})
onBeforeUnmount(savePosition)
</script>

<style scoped>
.catalog-page { height: 100%; min-height: 0; display: flex; flex-direction: column; }
button { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.search-row { display: flex; align-items: center; gap: 8px; }
.search-entry { min-width: 0; flex: 1; display: flex; align-items: center; border: 0; text-align: left; }
.search-entry span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.layout-switch { flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; padding: 0; }

/* ===== 视图 A：双列画廊（12-08 蓝白改版：颜色全走 variables.css） ===== */
.catalog-page--gallery { background: var(--bg-page); color: var(--text-primary); }
.catalog-page--gallery button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.catalog-page--gallery .catalog-header { flex: none; padding: max(8px, env(safe-area-inset-top)) 14px 0; }
.catalog-page--gallery .search-entry,
.catalog-page--gallery .layout-switch { height: 40px; background: var(--bg-card); box-shadow: 0 2px 10px -3px rgb(29 33 41 / 6%); }
.catalog-page--gallery .search-entry { gap: 8px; padding: 0 16px; border-radius: var(--radius-pill); }
.catalog-page--gallery .search-entry .van-icon { flex: none; font-size: 16px; color: var(--text-tertiary); }
.catalog-page--gallery .search-entry span { font-size: 13px; color: var(--text-placeholder); }
.catalog-page--gallery .layout-switch { width: 40px; color: var(--primary-color); font-size: 19px; }
.filter-row { margin: 12px 0 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.mode-switch { display: inline-flex; flex: none; padding: 3px; border-radius: var(--radius-pill); background: #e8ecf3; }
.mode-switch button { border: 0; border-radius: var(--radius-pill); background: transparent; padding: 6px 13px; color: var(--text-tertiary); font-size: 13px; line-height: 1.2; white-space: nowrap; }
.mode-switch button.active { background: var(--bg-card); color: var(--primary-color); font-weight: 600; box-shadow: 0 1px 3px rgb(29 33 41 / 8%); }
.result-count { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--text-tertiary); }
.result-count strong { font-weight: 600; color: var(--text-primary); font-variant-numeric: tabular-nums; }
.filter-chips { flex: none; display: flex; gap: 8px; padding: 1px 14px 4px; overflow-x: auto; scrollbar-width: none; }
.filter-chips::-webkit-scrollbar { display: none; }
.filter-chips button {
  flex: none; height: 33px; padding: 0 16px; border: 0; border-radius: var(--radius-pill);
  background: var(--bg-card); color: var(--text-secondary); font-size: 13px; font-weight: 500; white-space: nowrap;
}
.filter-chips button.active { background: var(--primary-color); color: var(--bg-card); font-weight: 600; box-shadow: 0 3px 10px -2px rgb(25 102 255 / 35%); }
.gallery-body { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 14px 24px; }
.product-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.catalog-page--gallery .empty-state { border-radius: var(--radius-card); background: var(--bg-card); }

/* ===== 视图 B：左侧分栏列表（12-08 蓝白改版：黑色指示改主色蓝） ===== */
.catalog-page--sidebar { background: var(--bg-card); color: var(--text-primary); }
.catalog-page--sidebar button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.catalog-page--sidebar .catalog-header { flex: none; padding-top: max(8px, env(safe-area-inset-top)); background: var(--bg-card); }
.catalog-page--sidebar .search-row { padding: 0 14px; }
.catalog-page--sidebar .search-entry,
.catalog-page--sidebar .layout-switch { height: 36px; background: var(--bg-fill); }
.catalog-page--sidebar .search-entry { gap: 8px; padding: 0 14px; border-radius: var(--radius-pill); }
.catalog-page--sidebar .search-entry .van-icon { flex: none; font-size: 15px; color: var(--text-tertiary); }
.catalog-page--sidebar .search-entry span { font-size: 13px; color: var(--text-placeholder); }
.catalog-page--sidebar .layout-switch { width: 36px; color: var(--primary-color); font-size: 18px; }
.mode-tabs { display: flex; gap: 28px; margin-top: 6px; padding: 0 14px; border-bottom: 0.5px solid var(--line-color); }
.mode-tabs button {
  position: relative; height: 40px; padding: 0; border: 0; background: none;
  color: var(--text-tertiary); font-size: 15px; font-weight: 400;
}
.mode-tabs button.active { color: var(--text-primary); font-size: 15px; font-weight: 600; }
.mode-tabs button.active::after {
  content: ''; position: absolute; left: 50%; bottom: 0; width: 20px; height: 2.5px;
  border-radius: 2px; background: var(--primary-color); transform: translateX(-50%);
}
.sidebar-body { display: flex; flex: 1; min-height: 0; }
/* 容器白底：选中项上下邻项各切一个圆角，露出白底形成内凹衔接 */
.category-side { flex: 0 0 80px; width: 80px; display: flex; flex-direction: column; overflow-y: auto; background: var(--bg-card); scrollbar-width: none; }
.category-side::-webkit-scrollbar { display: none; }
.category-side button {
  position: relative; flex: none; width: 100%; min-height: 50px; padding: 8px 6px; border: 0;
  display: flex; align-items: center; justify-content: center;
  background: var(--bg-fill); color: var(--text-secondary); font-size: 13px; font-weight: 400; line-height: 1.35;
}
.category-side button span { font-weight: inherit; display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; text-align: center; word-break: break-all; }
.category-side button.active { background: var(--bg-card); color: var(--primary-color); font-weight: 600; }
.category-side button.active::before {
  content: ''; position: absolute; left: 0; top: 50%; width: 3px; height: 16px;
  border-radius: 0 3px 3px 0; background: var(--primary-color); transform: translateY(-50%);
}
.category-side .before-active { border-bottom-right-radius: var(--radius-card); }
.category-side .after-active { border-top-right-radius: var(--radius-card); }
.side-fill { flex: 1 0 0; min-height: 0; background: var(--bg-fill); }
.sidebar-list { flex: 1; min-width: 0; overflow-y: auto; padding-bottom: 24px; background: var(--bg-card); }
.list-head {
  position: sticky; top: 0; z-index: 2; height: 42px; padding: 0 14px 0 12px;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  background: rgb(255 255 255 / 92%); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  border-bottom: 0.5px solid var(--line-color);
}
.list-head strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; font-weight: 600; color: var(--text-primary); }
.list-head span { flex: none; font-size: 11px; color: var(--text-tertiary); }
.list-head b { font-weight: 600; color: var(--text-primary); font-variant-numeric: tabular-nums; }

/* ===== 空状态（两套视图通用） ===== */
.empty-state {
  margin-top: 12px; padding: 48px 24px; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 8px; text-align: center;
}
.empty-state__icon {
  width: 56px; height: 56px; margin-bottom: 4px; display: grid; place-items: center;
  border-radius: var(--radius-card); background: var(--primary-light); color: var(--primary-soft); font-size: 20px;
}
.empty-state strong { font-size: 15px; font-weight: 600; }
.empty-state > span:last-child { max-width: 240px; font-size: 13px; line-height: 1.5; color: var(--text-tertiary); }
@media (max-width: 350px) {
  .filter-row { align-items: flex-start; flex-direction: column; }
}
</style>

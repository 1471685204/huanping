<template>
  <div class="search-page">
    <header class="search-header">
      <button type="button" class="back-button" aria-label="返回" @click="router.back()">
        <van-icon name="arrow-left" aria-hidden="true" />
      </button>
      <div class="search-field">
        <van-icon name="search" aria-hidden="true" />
        <!-- 用 type="text"：type="search" 时浏览器会再画一个自带的大清空叉，和右边自己的清空按钮重复；键盘「搜索」键靠 enterkeyhint -->
        <input v-model="kw" type="text" inputmode="search" autofocus enterkeyhint="search" placeholder="搜索货号 / 名称 / 适配车型" aria-label="搜索产品" @keydown.enter="onSubmit" />
        <button v-if="kw" type="button" class="clear" aria-label="清空搜索" @click="kw = ''"><van-icon name="cross" aria-hidden="true" /></button>
      </div>
    </header>
    <main class="search-body">
      <!-- 12-08 用户定：去掉「快速找到需要的配件」引导，改成搜索记录；每条可单独叉掉 -->
      <section v-if="!kw.trim()" class="card history">
        <div class="h-head">
          <strong>搜索记录</strong>
          <button v-if="history.length" type="button" class="h-clear" @click="clearHistory">清空</button>
        </div>
        <div v-if="history.length" class="h-tags">
          <span v-for="h in history" :key="h" class="h-tag">
            <button type="button" class="h-word" @click="kw = h">{{ h }}</button>
            <button type="button" class="h-del" :aria-label="'删除搜索记录 ' + h" @click="removeHistory(h)"><van-icon name="cross" aria-hidden="true" /></button>
          </span>
        </div>
        <p v-else class="h-none">暂无搜索记录，可搜货号、产品名称或适配车型</p>
      </section>
      <div v-else-if="!list.length" class="card empty-state">
        <van-icon name="search" aria-hidden="true" />
        <strong>未找到匹配的在售产品</strong>
        <span>换个货号或车型关键词试试</span>
      </div>
      <div v-else class="results">
        <p>找到 <strong>{{ list.length }}</strong> 款可采购产品</p>
        <div class="result-list">
          <!-- 点进结果商品时也记一条搜索记录（capture：先记录，再由卡片跳详情） -->
          <ProductCard v-for="product in list" :key="product.id" :p="product" layout="search" @click.capture="addHistory(kw)" />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import ProductCard from './ProductCard.vue'
import { getStorage, setStorage } from '@/utils/storage'

const router = useRouter()
const store = useDemoStore()
const kw = ref('')

// 搜索记录：存本机，按账号分开（换账号登录看不到别人的记录），最多 10 条，新的在前
const HISTORY_MAX = 10
const historyKey = computed(() => `qf_search_history_${store.state.current || 'guest'}`)
const readHistory = () => {
  const v = getStorage(historyKey.value)
  // 本机数据也按外部输入校验：只要字符串数组
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, HISTORY_MAX) : []
}
const history = ref(readHistory())
const saveHistory = () => setStorage(historyKey.value, history.value)
const addHistory = (word) => {
  const w = String(word || '').trim().slice(0, 40)
  if (!w) return
  history.value = [w, ...history.value.filter((x) => x !== w)].slice(0, HISTORY_MAX)
  saveHistory()
}
const removeHistory = (word) => {
  history.value = history.value.filter((x) => x !== word)
  saveHistory()
}
const clearHistory = () => {
  history.value = []
  saveHistory()
}
// 按键盘「搜索」键：记一条，并收起键盘
const onSubmit = (e) => {
  addHistory(kw.value)
  e.target.blur()
}
const list = computed(() => {
  const keyword = kw.value.trim().toLowerCase()
  if (!keyword) return []
  return store.shelf.filter((product) =>
    [product.code, product.name, ...(product.models || [])]
      .some((value) => String(value || '').toLowerCase().includes(keyword))
  )
})
</script>

<style scoped>
/* 12-08 蓝白改版：颜色全走 variables.css */
.search-page { min-height: 100dvh; background: var(--bg-page); color: var(--text-primary); }
.search-header { display: flex; align-items: center; gap: 9px; padding: max(10px, env(safe-area-inset-top)) 14px 10px; background: var(--bg-card); border-bottom: 1px solid var(--line-color); }
.back-button { flex: none; width: 28px; height: 38px; border: 0; background: transparent; color: var(--text-primary); font-size: 19px; }
.search-field { flex: 1; min-width: 0; height: 40px; display: flex; align-items: center; gap: 8px; padding: 0 13px; border-radius: 999px; background: var(--bg-fill); color: var(--text-tertiary); }
.search-field > .van-icon { font-size: 17px; flex: none; }
.search-field input { min-width: 0; flex: 1; height: 100%; border: 0; outline: 0; background: transparent; color: var(--text-primary); font-size: 13px; }
.search-field input::placeholder { color: var(--text-placeholder); opacity: 1; }
/* 12-08 修：输入时不画蓝框，搜索框保持浅灰底（用户要求去掉蓝色大框） */
.search-field input:focus,
.search-field input:focus-visible { outline: none; }
/* 清空按钮：小灰圆 16，点击区仍有 28（按钮本身），叉 10 */
.search-field .clear {
  flex: none; width: 28px; height: 28px; margin-right: -6px; padding: 0; border: 0; background: none;
  display: grid; place-items: center;
}
.search-field .clear .van-icon {
  width: 16px; height: 16px; border-radius: 50%; background: var(--text-disabled); color: #fff;
  font-size: 10px; display: grid; place-items: center;
}
.search-field .clear:focus-visible { outline: none; }
.search-field .clear:focus-visible .van-icon { box-shadow: 0 0 0 2px var(--primary-light); }
.search-body { padding: 12px 12px 36px; }
/* 白色卡片区：页面灰底上放白卡（12-08 用户要求），和其他页面 inset 卡片同圆角、同左右 12 */
.card { background: var(--bg-card); border-radius: var(--radius-card); }
.history { padding: 14px 16px 16px; }
.h-head { display: flex; align-items: center; justify-content: space-between; }
.h-head strong { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.h-clear { padding: 4px 0 4px 12px; border: 0; background: none; font-size: 12px; color: var(--text-tertiary); }
.h-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
/* 一条记录 = 浅灰胶囊：左边词（点了重新搜），右边小叉（点了删这一条） */
.h-tag { display: inline-flex; align-items: center; max-width: 100%; height: 32px; border-radius: 999px; background: var(--bg-fill); }
.h-word { min-width: 0; max-width: 200px; height: 100%; padding: 0 4px 0 12px; border: 0; background: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--text-primary); }
.h-del { flex: none; width: 28px; height: 100%; padding: 0 8px 0 4px; border: 0; background: none; display: grid; place-items: center; color: var(--text-placeholder); font-size: 12px; }
.h-none { margin-top: 10px; font-size: 12px; color: var(--text-tertiary); }
.results > p { margin-bottom: 10px; color: var(--text-secondary); font-size: 12px; }
.results > p strong { color: var(--text-primary); font-weight: 600; font-variant-numeric: tabular-nums; }
.result-list { display: flex; flex-direction: column; gap: 10px; }
.empty-state { min-height: 240px; padding: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; }
.empty-state .van-icon { margin-bottom: 8px; color: var(--primary-soft); font-size: 30px; }
.empty-state strong { font-size: 15px; font-weight: 600; }
.empty-state span { color: var(--text-secondary); font-size: 12px; }
button { cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* 键盘操作时的焦点框只给页面上的其它按钮（返回、搜索记录）；搜索框本身不画 */
button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
</style>

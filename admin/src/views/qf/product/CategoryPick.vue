<!--
  组件：新增商品第一步「选择品类」（12-07 照 Gemini 向导稿：搜索 + 卡片选中 + 下一步）
  品类和参数字段都读系统（分类维护），不写死；点卡片只选中，点「下一步」才进表单
-->
<template>
  <section class="pick">
    <header class="pick-hd">
      <ElInput v-model="kw" clearable placeholder="输入品类或参数搜索（如：整流器、电压）" class="kw" />
      <span class="muted">共 <b>{{ cats.length }}</b> 个可选品类 · 选定后按这个品类的模板出「品类参数」</span>
    </header>
    <div v-if="shown.length" class="cats">
      <div v-for="c in shown" :key="c.name" class="cat" :class="{ on: sel === c.name }" role="button" tabindex="0"
        @click="sel = c.name" @keydown.enter="sel = c.name" @dblclick="next(c.name)">
        <div class="cat-top"><span class="cat-n">{{ c.name }}</span><span class="cnt">{{ c.fields.length }} 个参数</span></div>
        <div class="tags">
          <span v-for="f in c.fields.slice(0, SHOW)" :key="f" class="tag">{{ f }}</span>
          <span v-if="c.fields.length > SHOW" class="tag more">+{{ c.fields.length - SHOW }}</span>
          <span v-if="!c.fields.length" class="muted">还没有参数字段</span>
        </div>
      </div>
    </div>
    <ElEmpty v-else :image-size="72" description="没有找到符合的品类" />
    <footer class="pick-ft">
      <span class="muted">没有要的品类？先到 <a @click="router.push('/product/category')">分类维护</a> 新增品类、配好参数模板。</span>
      <div class="ops">
        <ElButton @click="router.push('/product/list')">取消</ElButton>
        <ElButton type="primary" :disabled="!sel" @click="next(sel)">下一步：填写商品详情 →</ElButton>
      </div>
    </footer>
  </section>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed } from 'vue'
  import { useRouter } from 'vue-router'
  import { useQfStore, CATEGORIES } from '@/store/modules/qfDemo'
  import { templateOf } from '../../../../../shared/qfTemplate.js'

  // initial：从表单「重选品类」回来时带上原来的品类，默认选中它
  const props = defineProps({ initial: { type: String, default: '' } })
  const emit = defineEmits(['pick'])
  const qf = useQfStore()
  const router = useRouter()
  // 卡片上最多显示几个参数标签，多出来的显示「+N」
  const SHOW = 5
  const kw = ref('')
  const sel = ref(props.initial)
  const cats = computed(() => (qf.s.categories || CATEGORIES).map((name) => ({ name, fields: (templateOf(qf.s, name) || []).map((f) => f.name) })))
  // 搜索：品类名或参数名包含关键词
  const shown = computed(() => {
    const k = kw.value.trim()
    return k ? cats.value.filter((c) => c.name.includes(k) || c.fields.some((f) => f.includes(k))) : cats.value
  })
  const next = (c) => c && emit('pick', c)
</script>

<style scoped>
  .pick { padding: var(--qf-sp-5); background: var(--qf-bg-card); border-radius: var(--qf-r-card); }
  .pick-hd { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
  .kw { width: 300px; }
  .muted { color: var(--ui-tertiary); font-size: 12px; }
  .muted b { color: var(--ui-text); }
  .muted a { color: var(--ui-primary); cursor: pointer; }
  .cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
  .cat { position: relative; min-height: 104px; padding: 16px; border: 1px solid var(--ui-border); border-radius: 8px; cursor: pointer; transition: border-color 0.15s, background-color 0.15s; }
  .cat:hover { border-color: var(--qf-primary-border); }
  .cat.on { border: 2px solid var(--qf-primary); padding: 15px; background: var(--qf-bg-tint); }
  /* 选中：右上角蓝色三角 + 白色对勾 */
  .cat.on::after { content: "✓"; position: absolute; top: 0; right: 0; width: 28px; height: 28px; padding: 1px 4px 0 0; box-sizing: border-box; border-top-right-radius: 6px; background: linear-gradient(225deg, var(--ui-primary) 50%, transparent 50%); color: #fff; font-size: 12px; text-align: right; }
  .cat-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
  .cat-n { color: var(--ui-text); font-size: 16px; font-weight: 600; }
  .cnt { height: 20px; padding: 0 6px; border-radius: var(--qf-r-tag); background: var(--qf-primary-bg); color: var(--qf-primary); font-size: var(--qf-fs-xs); line-height: 20px; white-space: nowrap; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; }
  .tag { height: 20px; padding: 0 6px; border-radius: var(--qf-r-tag); background: var(--qf-bg-th); color: var(--qf-text-2); font-size: var(--qf-fs-xs); line-height: 20px; }
  .cat.on .tag { background: var(--qf-bg-card); color: var(--qf-primary); }
  .tag.more { color: var(--ui-tertiary); }
  .pick-ft { display: flex; align-items: center; justify-content: space-between; gap: var(--qf-sp-4); margin-top: 20px; padding-top: var(--qf-sp-4); border-top: 1px solid var(--qf-divider); }
  .ops { display: flex; gap: 12px; }
  .ops :deep(.el-button + .el-button) { margin-left: 0; }
</style>

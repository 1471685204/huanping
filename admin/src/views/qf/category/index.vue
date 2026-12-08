<!--
  页面：分类维护（功能点 56 综合品类）
  12-07 用户定：和原「品类字段配置」合并成一页。左边管品类（新增 / 重命名 / 删除），右边配当前品类的自定义字段（新增商品时按这里填）
  做法参照 Shopify：商品先选品类，再按品类带出它自己的属性字段。国家/地区已移到「国家/地区」页（regions.vue）
  商品字段分三层：通用字段（写死）/ 品类字段（这里配）/ 规格（商品里逐个填）
-->
<template>
  <!-- 整页撑满内容区，左右卡片填满剩下的高度；品类多了、字段多了都在卡片里滚动 -->
  <div class="page qf-page fill">
    <div class="wrap">
      <ElCard shadow="never" class="left">
        <template #header>
          <div class="h">
            <span class="h-t">品类（{{ cats.length }}）</span>
            <ElButton v-if="edit" type="primary" size="small" @click="addCat">+ 新增</ElButton>
          </div>
        </template>
        <!-- 重命名、删除只对当前选中的品类；12-07 用户：从卡片底部挪到列表上面，原来不好找 -->
        <div v-if="edit && cur" class="ops">
          <span class="ops-l">选中：{{ cur }}</span>
          <span>
            <ElButton link type="primary" @click="renameCat">重命名</ElButton>
            <ElButton link type="danger" @click="removeCat">删除</ElButton>
          </span>
        </div>
        <div class="cats">
          <div v-for="c in cats" :key="c" class="cat" :class="{ on: c === cur }" @click="pick(c)">
            <span class="cat-n">{{ c }}</span>
            <span class="n">{{ fieldsOf(c).length }} 字段 · {{ prodCnt(c) }} 商品</span>
          </div>
          <div v-if="!cats.length" class="muted empty">还没有品类，点右上角「新增」</div>
        </div>
      </ElCard>
      <ElCard shadow="never" class="right">
        <template #header>
          <div class="h">
            <span class="h-t">{{ cur || '—' }} · 自定义字段</span>
            <!-- 12-07 用户：去掉「撤销修改」；没保存就切品类时仍会提示 -->
            <ElButton type="primary" :disabled="!dirty || !edit" @click="save">保存</ElButton>
          </div>
        </template>
        <!-- 12-07 用户：「添加新字段」放到表格上面，原来在表格下面不好找 -->
        <div class="add-row mb">
          <ElButton type="primary" plain :disabled="!edit || !cur" @click="addRow">+ 添加新字段</ElButton>
          <span class="tip">新增 / 编辑商品时按这里的字段和顺序填写，APP「商品参数」也按这个顺序显示。有商品在用的字段只能调整顺序。</span>
        </div>
        <ElAlert v-if="extraCnt" type="warning" :closable="false" show-icon class="mb"
          :title="`商品里还在用 ${extraCnt} 个模板里没有的字段，已补到列表最后，保存后生效`" />
        <FieldTable ref="tbl" :rows="rows" :lock="lock" :used-cnt="usedCnt" @remove="(i) => rows.splice(i, 1)" @move="move" />
      </ElCard>
    </div>
  </div>
</template>
<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed, watch, nextTick } from 'vue'
  import { useRoute } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore, CATEGORIES } from '@/store/modules/qfDemo'
  import { CATEGORY_TEMPLATES, MOVED_TO_COMMON } from '../../../../../shared/qfCatalog.js'
  import { templateOf } from '../../../../../shared/qfTemplate.js'
  import FieldTable from './FieldTable.vue'

  defineOptions({ name: 'QfCategory' })
  const qf = useQfStore()
  const route = useRoute()
  const edit = computed(() => qf.can('product'))
  if (!qf.s.categories) qf.s.categories = [...CATEGORIES]
  // 旧 db.json 没有品类参数模板时，用初始模板补上
  if (!qf.s.categoryTemplates) qf.s.categoryTemplates = JSON.parse(JSON.stringify(CATEGORY_TEMPLATES))
  const cats = computed(() => qf.s.categories)
  const fieldsOf = (c) => templateOf(qf.s, c) || []
  const prodCnt = (c) => qf.s.products.filter((p) => p.category === c).length
  // 不能加进品类模板的字段名（通用字段，商品编辑页「基础信息」里固定有）
  const COMMON_NAMES = [...MOVED_TO_COMMON, '适配车型', '定制加工', '货号', '品牌', '型号', '每箱数量']

  // ---------- 右栏：当前品类的字段 ----------
  // 当前品类：链接带 ?cat=整流器 就选它（商品编辑页跳过来），否则选第一个
  const cur = ref(route.query.cat && cats.value.includes(route.query.cat) ? route.query.cat : cats.value[0] || '')
  const rows = ref([])
  const snap = ref('[]')
  const extraCnt = ref(0) // 载入时从商品里补上来的在用字段个数（模板里原来没有）
  const dirty = computed(() => JSON.stringify(rows.value) !== snap.value)
  /**
   * 当前品类里有几个商品给某字段填了值（空值不算）
   * @param name 字段名
   */
  const usedCnt = (name) =>
    qf.s.products.filter((p) => p.category === cur.value && (p.params || []).some(([k, v]) => k === name && String(v ?? '').trim())).length
  // 有商品在用的字段只能调顺序（按载入时的字段名 _orig 判断，新加的行没有 _orig）
  const lock = (row) => !!row._orig && usedCnt(row._orig) > 0
  /**
   * 载入某个品类的字段（丢掉没保存的修改）
   * @param c 品类名
   */
  const load = (c) => {
    cur.value = c
    // 品类删光了：右栏清空，不去商品里找字段（免得把空品类的字段存成模板）
    if (!c) {
      rows.value = []
      snap.value = '[]'
      extraCnt.value = 0
      return
    }
    rows.value = JSON.parse(JSON.stringify(fieldsOf(c)))
    // 商品里在用、但模板里没有的字段（以前删过的、导入带进来的）补上来，才能看到、锁住
    const have = new Set(rows.value.map((r) => r.name))
    const extra = new Set()
    qf.s.products.filter((p) => p.category === c).forEach((p) => (p.params || []).forEach(([k, v]) => {
      if (String(v ?? '').trim() && !have.has(k) && !MOVED_TO_COMMON.includes(k)) extra.add(k)
    }))
    extra.forEach((k) => rows.value.push({ name: k, type: 'text', options: [], unit: '', required: false }))
    rows.value.forEach((r) => (r._orig = r.name))
    // 补上来的字段算「有修改」，保存后才写进模板
    snap.value = JSON.stringify(rows.value.slice(0, rows.value.length - extra.size))
    extraCnt.value = extra.size
  }
  /** 有没保存的修改时先确认，再执行 fn */
  const confirmLeave = (fn) => {
    if (!dirty.value) return fn()
    ElMessageBox.confirm(`「${cur.value}」的字段修改还没保存，确定放弃？`, '提示', { type: 'warning' }).then(fn).catch(() => {})
  }
  // 切品类；force 为「撤销修改」，直接重载
  const pick = (c, force = false) => {
    if (c === cur.value && !force) return
    if (force) return load(c)
    confirmLeave(() => load(c))
  }
  const move = (i, d) => {
    const r = rows.value
    ;[r[i], r[i + d]] = [r[i + d], r[i]]
  }
  // 新字段加在最后（顺序 = APP 显示顺序），加完表格滚到底，让人看到新的一行
  const tbl = ref()
  const addRow = () => {
    rows.value.push({ name: '', type: 'text', options: [], unit: '', required: false })
    nextTick(() => tbl.value?.scrollToBottom())
  }
  const save = () => {
    // _orig 只是页面用来判断「在用」的标记，不存
    const list = rows.value.map((r) => {
      const { _orig: _, ...rest } = r // eslint-disable-line @typescript-eslint/no-unused-vars
      return { ...rest, name: rest.name.trim() }
    })
    if (list.some((r) => !r.name)) return ElMessage.error('有字段没填字段名')
    const names = list.map((r) => r.name)
    const dup = names.find((n, i) => names.indexOf(n) !== i)
    if (dup) return ElMessage.error(`字段「${dup}」重复了`)
    const common = list.find((r) => COMMON_NAMES.includes(r.name))
    if (common) return ElMessage.error(`「${common.name}」是所有商品都有的通用字段，在商品编辑页填写，不用加进品类`)
    if (list.some((r) => r.type === 'select' && !r.options.length)) return ElMessage.error('下拉类型的字段要填选项')
    qf.s.categoryTemplates[cur.value] = list
    rows.value.forEach((r) => (r._orig = r.name))
    extraCnt.value = 0
    snap.value = JSON.stringify(rows.value)
    ElMessage.success('已保存，新增 / 编辑商品时按这里的字段填写')
  }
  // ---------- 左栏：品类新增 / 重命名 / 删除 ----------
  const ask = (title, v = '') =>
    ElMessageBox.prompt('品类名称', title, { inputValue: v, inputPlaceholder: '如：点火器', inputPattern: /\S/, inputErrorMessage: '请输入名称' })
  const addCat = () => confirmLeave(() => ask('新增品类').then(({ value }) => {
    const n = value.trim()
    if (cats.value.includes(n)) return ElMessage.error('品类已存在')
    qf.s.categories.push(n)
    // 新品类先给空模板，选中后在右边加字段
    qf.s.categoryTemplates[n] = []
    load(n)
  }).catch(() => {}))
  const renameCat = () => confirmLeave(() => {
    const old = cur.value
    ask('重命名品类', old).then(({ value }) => {
      const n = value.trim()
      if (n === old) return
      if (cats.value.includes(n)) return ElMessage.error('品类已存在')
      qf.s.categories.splice(cats.value.indexOf(old), 1, n)
      // 字段模板、商品上的品类一起改
      qf.s.categoryTemplates[n] = fieldsOf(old)
      delete qf.s.categoryTemplates[old]
      qf.s.products.forEach((p) => { if (p.category === old) p.category = n })
      load(n)
      ElMessage.success('已重命名')
    }).catch(() => {})
  })
  const removeCat = () => {
    const n = cur.value
    const cnt = prodCnt(n)
    if (cnt) return ElMessage.warning(`「${n}」下还有 ${cnt} 个商品，请先把商品改到别的品类再删除`)
    ElMessageBox.confirm(`确定删除品类「${n}」？它的自定义字段会一起删除。`, '删除品类', { type: 'warning' }).then(() => {
      qf.s.categories.splice(cats.value.indexOf(n), 1)
      delete qf.s.categoryTemplates[n]
      load(cats.value[0] || '')
      ElMessage.success('已删除')
    }).catch(() => {})
  }

  // 从商品编辑页带 ?cat= 跳过来时切到那个品类
  watch(() => route.query.cat, (c) => c && cats.value.includes(c) && pick(c))
  load(cur.value)
</script>

<style scoped>
  .mb { margin-bottom: 12px; }
  /* 固定高度：整页 = 内容区高度，左右卡片吃掉剩下的，品类列表、字段表各自在里面滚动 */
  .fill { height: var(--art-full-height, calc(100vh - 120px)); display: flex; flex-direction: column; box-sizing: border-box; }
  .wrap { flex: 1; min-height: 360px; display: flex; gap: 12px; align-items: stretch; }
  .left, .right { display: flex; flex-direction: column; }
  .left { width: 240px; flex: none; }
  .right { flex: 1; min-width: 0; }
  .left :deep(.el-card__body), .right :deep(.el-card__body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .left :deep(.el-card__body) { padding: 8px; }
  /* 两边标题栏一样高，底边对齐 */
  .left :deep(.el-card__header), .right :deep(.el-card__header) { height: 56px; box-sizing: border-box; display: flex; align-items: center; padding: 0 16px; }
  .left :deep(.el-card__header) > *, .right :deep(.el-card__header) > * { flex: 1; }
  .h { display: flex; justify-content: space-between; align-items: center; }
  .h-t { font-weight: 600; font-size: var(--qf-fs-lg); }
  .cats { flex: 1; min-height: 0; overflow-y: auto; }
  .cat { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 9px 10px; border-radius: 4px; cursor: pointer; font-size: 14px; }
  .cat:hover { background: var(--el-fill-color-light); }
  .cat.on { background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 600; }
  .cat-n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .n { flex: none; font-size: 12px; color: var(--el-text-color-secondary); font-weight: normal; }
  .empty { padding: 16px 10px; font-size: 13px; }
  /* 放在列表上面，用下边线和列表分开 */
  .ops { flex: none; display: flex; justify-content: space-between; align-items: center; padding: 2px 8px 8px; margin-bottom: 4px; border-bottom: 1px solid var(--el-border-color-lighter); }
  .ops-l { font-size: 12px; color: var(--el-text-color-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tip { font-size: 12px; color: var(--el-text-color-secondary); }
  .add-row { display: flex; align-items: center; gap: 10px; }
  .muted { color: var(--el-text-color-placeholder); }
</style>

<!--
  页面：品类字段配置（2026-12-04 用户定：把「分类维护」里的参数模板单独做成菜单）
  商品字段分三层（参照电商后台常见做法）：通用字段（写死）/ 品类参数（这里按品类配）/ 规格（商品里逐个填，按品类配规格维度放 12-05 之后）
-->
<template>
  <!-- 整页撑满内容区（框架的 --art-full-height），左右卡片填满剩下的高度，底边固定；字段多了表格内部滚动 -->
  <div class="page fill">
    <RoleBar />
    <ElAlert type="info" :closable="false" show-icon class="mb">
      <template #title>商品字段分三层：这里只配第 2 层「品类参数」</template>
      <div class="layers">
        <div><b>① 通用字段</b>：商品名称、货号、品牌、型号、适配车型、国家分类、每箱数量、默认包装、定制加工、图片、运费模板。所有商品都有，固定不用配。</div>
        <div><b>② 品类参数</b>：每个品类不一样，如整流器的线数、功率，高压包的发动机缸数。在下面按品类配置。</div>
        <div><b>③ 规格</b>：影响价格和库存的型号 / 套装，在商品编辑页「规格」里逐个填。按品类配置规格维度（如针数、电压）放在 12-05 之后。</div>
      </div>
    </ElAlert>
    <div class="wrap">
      <ElCard shadow="never" class="left">
        <template #header><span class="h-t">品类（{{ cats.length }}）</span></template>
        <div class="cats">
        <div v-for="c in cats" :key="c" class="cat" :class="{ on: c === cur }" @click="pick(c)">
          <span>{{ c }}</span><span class="n">{{ fieldsOf(c).length }} 个字段</span>
        </div>
        </div>
        <div class="tip">新增、改名、删除品类在 <a @click="router.push(`/product/category`)">分类维护</a></div>
      </ElCard>
      <ElCard shadow="never" class="right">
        <template #header>
          <div class="h">
            <span class="h-t">{{ cur }} · 品类参数 <em class="sub">{{ rows.length }} 个字段 · {{ used }} 个商品属于这个品类</em></span>
            <span>
              <ElButton :disabled="!dirty" @click="pick(cur, true)">撤销修改</ElButton>
              <ElButton type="primary" :disabled="!dirty || !qf.can(`product`)" @click="save">保存</ElButton>
            </span>
          </div>
        </template>
        <div class="common">
          <span class="c-l">通用字段（所有品类都有，固定，不在这里配）：</span>
          <ElTag v-for="n in COMMON" :key="n" size="small" type="info" effect="plain" class="c-tag">{{ n }}</ElTag>
        </div>
        <div class="tip mb">有商品在用的字段不能改名、改类型或删除，只能调整顺序；没人用的字段可以改、可以删。APP 详情页「商品参数」按这里的顺序显示。</div>
        <ElAlert v-if="extraCnt" type="warning" :closable="false" show-icon class="mb"
          :title="`商品里还在用 ${extraCnt} 个模板里没有的字段，已补到列表最后，保存后生效`" />
        <div class="tbl-box">
        <ElTable :data="rows" border height="100%">
          <ElTableColumn label="排序" width="80" align="center">
            <template #default="{ $index }">
              <ElButton link :disabled="$index === 0" @click="move($index, -1)">↑</ElButton>
              <ElButton link :disabled="$index === rows.length - 1" @click="move($index, 1)">↓</ElButton>
            </template>
          </ElTableColumn>
          <ElTableColumn label="字段名" min-width="150">
            <template #default="{ row }">
              <ElInput v-model="row.name" :disabled="lock(row)" placeholder="如：线数" />
            </template>
          </ElTableColumn>
          <ElTableColumn label="使用中" width="96" align="center">
            <template #default="{ row }">
              <ElTag v-if="lock(row)" size="small" type="warning">{{ usedCnt(row.name) }} 个商品</ElTag>
              <span v-else class="muted">未使用</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="类型" width="110">
            <template #default="{ row }">
              <ElSelect v-model="row.type" :disabled="lock(row)"><ElOption label="文本" value="text" /><ElOption label="数字" value="number" /><ElOption label="下拉" value="select" /></ElSelect>
            </template>
          </ElTableColumn>
          <ElTableColumn label="下拉选项（用、分隔）" min-width="180">
            <template #default="{ row }">
              <ElInput v-if="row.type === 'select'" :disabled="lock(row)" :model-value="row.options.join('、')" placeholder="如：是、否" @update:model-value="(v) => (row.options = v.split(/[、,，]/).map((x) => x.trim()).filter(Boolean))" />
              <span v-else class="muted">—</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="单位" width="90"><template #default="{ row }"><ElInput v-model="row.unit" :disabled="lock(row)" placeholder="如：W" /></template></ElTableColumn>
          <ElTableColumn label="必填" width="60" align="center"><template #default="{ row }"><ElCheckbox v-model="row.required" :disabled="lock(row)" /></template></ElTableColumn>
          <ElTableColumn label="操作" width="70" align="center">
            <template #default="{ row, $index }">
              <ElTooltip v-if="lock(row)" content="有商品在用，不能删除；可以调整顺序" placement="top">
                <span class="muted">不可删</span>
              </ElTooltip>
              <ElButton v-else link type="danger" @click="rows.splice($index, 1)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        </div>
        <div class="add-row">
          <ElButton type="primary" plain :disabled="!qf.can(`product`)" @click="addRow">+ 添加新字段</ElButton>
          <span class="tip">加在最后，填好字段名、类型后点右上角「保存」</span>
        </div>
      </ElCard>
    </div>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore, CATEGORIES } from '@/store/modules/qfDemo'
  import { CATEGORY_TEMPLATES, MOVED_TO_COMMON } from '../../../../../shared/qfCatalog.js'
  import { templateOf } from '../../../../../shared/qfTemplate.js'
  import RoleBar from '../RoleBar.vue'

  defineOptions({ name: 'QfCategoryFields' })
  const qf = useQfStore()
  const route = useRoute()
  const router = useRouter()
  // 旧 db.json 没有品类参数模板时，用初始模板补上
  if (!qf.s.categoryTemplates) qf.s.categoryTemplates = JSON.parse(JSON.stringify(CATEGORY_TEMPLATES))
  const cats = computed(() => qf.s.categories || CATEGORIES)
  const fieldsOf = (c) => templateOf(qf.s, c) || []
  // 当前品类：链接带 ?cat=整流器 就选它（商品编辑页、分类维护跳过来），否则选第一个
  const cur = ref(route.query.cat || cats.value[0])
  const rows = ref([])
  const snap = ref('[]')
  // 载入时从商品里补上来的在用字段个数（模板里原来没有）
  const extraCnt = ref(0)
  // 通用字段：商品编辑页「基础信息」里固定的，展示给用户看清楚哪些不用在品类里配
  const COMMON = ['商品名称', '货号', '品牌', '型号', '适配车型', '国家分类', '每箱数量', '默认包装', '定制加工']
  // 有没改完没保存的内容（切品类、离开时提醒）
  const dirty = computed(() => JSON.stringify(rows.value) !== snap.value)
  const used = computed(() => qf.s.products.filter((p) => p.category === cur.value).length)
  /**
   * 这个品类里有几个商品给某字段填了值（空值不算）
   * @param name 字段名
   */
  const usedCnt = (name) =>
    qf.s.products.filter((p) => p.category === cur.value && (p.params || []).some(([k, v]) => k === name && String(v ?? '').trim())).length
  // 有商品在用的字段：字段名、类型、选项、单位、必填都不能改，也不能删，只能调顺序（改了商品上的旧值会对不上）
  // 按载入时的字段名判断（row._orig），新加的行没有 _orig，可以随便改
  const lock = (row) => !!row._orig && usedCnt(row._orig) > 0
  /** 载入某个品类的字段（丢掉没保存的修改）
   * @param c 品类名 */
  const load = (c) => {
    cur.value = c
    rows.value = JSON.parse(JSON.stringify(fieldsOf(c)))
    // 商品里已经在用、但模板里没有的字段（以前删过的、导入带进来的）也补上来，这样才能看到、锁住
    const have = new Set(rows.value.map((r) => r.name))
    const extra = new Set()
    qf.s.products.filter((p) => p.category === c).forEach((p) => (p.params || []).forEach(([k, v]) => { if (String(v ?? '').trim() && !have.has(k) && !MOVED_TO_COMMON.includes(k)) extra.add(k) }))
    extra.forEach((k) => rows.value.push({ name: k, type: 'text', options: [], unit: '', required: false }))
    rows.value.forEach((r) => (r._orig = r.name))
    // 补上来的字段算「有修改」，提示保存后才写进模板（商品编辑页、APP 才会按顺序显示）
    snap.value = JSON.stringify(rows.value.slice(0, rows.value.length - extra.size))
    extraCnt.value = extra.size
  }
  // 切品类：有没保存的修改先确认；force 为「撤销修改」，直接重载
  const pick = (c, force = false) => {
    if (c === cur.value && !force) return
    if (force || !dirty.value) return load(c)
    ElMessageBox.confirm(`「${cur.value}」的修改还没保存，确定切换？`, '提示', { type: 'warning' })
      .then(() => load(c))
      .catch(() => {})
  }
  const move = (i, d) => {
    const r = rows.value
    ;[r[i], r[i + d]] = [r[i + d], r[i]]
  }
  const addRow = () => rows.value.push({ name: '', type: 'text', options: [], unit: '', required: false })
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
    // 货号、品牌、型号、适配车型等是通用字段，在商品编辑页填，不放进品类模板
    const common = list.find((r) => [...MOVED_TO_COMMON, '适配车型', '定制加工', '货号', '品牌', '型号', '每箱数量'].includes(r.name))
    if (common) return ElMessage.error(`「${common.name}」是所有商品都有的通用字段，在商品编辑页填写，不用加进品类模板`)
    if (list.some((r) => r.type === 'select' && !r.options.length)) return ElMessage.error('下拉类型的字段要填选项')
    qf.s.categoryTemplates[cur.value] = list
    rows.value.forEach((r) => (r._orig = r.name))
    extraCnt.value = 0
    snap.value = JSON.stringify(rows.value)
    ElMessage.success('品类字段已保存，新增 / 编辑商品时按这里显示')
  }
  // 进页面先载入；从别处带 ?cat= 跳过来时切到那个品类
  watch(() => route.query.cat, (c) => c && pick(c), { immediate: false })
  load(cur.value)
</script>

<style scoped>
  .mb { margin-bottom: 12px; }
  .mt { margin-top: 10px; }
  .layers { font-size: 13px; line-height: 22px; margin-top: 4px; }
  /* 左右两张卡片等高（底边对齐）：flex 默认 stretch；卡片内部按列排，左边说明贴底 */
  .wrap { display: flex; gap: 12px; align-items: stretch; }
  .left, .right { display: flex; flex-direction: column; }
  .left :deep(.el-card__body) { flex: 1; display: flex; flex-direction: column; }
  .left .tip { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--el-border-color-lighter); }
  .left { width: 220px; flex: none; }
  /* 两边标题栏一样高，左边没按钮也不会矮一截 */
  .left :deep(.el-card__header), .right :deep(.el-card__header) { height: 56px; box-sizing: border-box; display: flex; align-items: center; padding: 0 16px; }
  .right :deep(.el-card__header) > * { flex: 1; }
  .add-row { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
  .add-row .tip { margin-top: 0; }
  .right { flex: 1; min-width: 0; }
  /* 固定高度（用户 2026-12-04：底框忽长忽短、下面空着）：整页 = 内容区高度，卡片区吃掉剩下的，表格在里面滚动 */
  .fill { height: var(--art-full-height, calc(100vh - 120px)); display: flex; flex-direction: column; box-sizing: border-box; }
  .fill > .wrap { flex: 1; min-height: 360px; }
  .right :deep(.el-card__body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .tbl-box { flex: 1; min-height: 0; }
  /* 左边品类多了也在卡片里滚动，不把卡片撑高 */
  .cats { flex: 1; min-height: 0; overflow-y: auto; }
  .h-t { font-weight: 600; font-size: 15px; }
  .common { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px; margin-bottom: 10px; background: var(--el-fill-color-lighter); border-radius: 4px; }
  .c-l { font-size: 12px; color: var(--el-text-color-secondary); }
  .sub { font-style: normal; font-weight: normal; font-size: 12px; color: var(--el-text-color-secondary); margin-left: 8px; }
  .cat { display: flex; justify-content: space-between; padding: 9px 10px; border-radius: 4px; cursor: pointer; font-size: 14px; }
  .cat:hover { background: var(--el-fill-color-light); }
  .cat.on { background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 600; }
  .n { font-size: 12px; color: var(--el-text-color-secondary); font-weight: normal; }
  .h { display: flex; justify-content: space-between; align-items: center; }
  .tip { font-size: 12px; color: var(--el-text-color-secondary); margin-top: 10px; }
  .tip a { color: var(--el-color-primary); cursor: pointer; }
  .muted { color: var(--el-text-color-placeholder); }
</style>

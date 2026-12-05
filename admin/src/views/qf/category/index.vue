<!-- 页面：分类维护（功能点 56 综合品类、57 国家分类，国家分类为一级） -->
<template>
  <div class="page">
    <RoleBar />
    <ElRow :gutter="16">
      <ElCol v-for="g in groups" :key="g.key" :span="12">
        <ElCard shadow="never">
          <template #header>
            <div class="h"><span>{{ g.title }}</span><ElButton v-if="qf.can('product')" type="primary" size="small" @click="add(g)">新增</ElButton></div>
          </template>
          <ElTable :data="g.list.value.map((n) => ({ n }))" border>
            <ElTableColumn label="名称"><template #default="{ row }">{{ row.n }}</template></ElTableColumn>
            <ElTableColumn label="商品数" width="90" align="center"><template #default="{ row }">{{ count(g, row.n) }}</template></ElTableColumn>
            <ElTableColumn v-if="g.key === 'categories'" label="参数字段" width="90" align="center">
              <template #default="{ row }">{{ fieldsOf(row.n).length }}</template>
            </ElTableColumn>
            <ElTableColumn v-if="qf.can('product')" label="操作" :width="g.key === 'categories' ? 200 : 130" align="center">
              <template #default="{ row, $index }">
                <ElButton v-if="g.key === 'categories'" link type="primary" @click="router.push({ path: `/product/fields`, query: { cat: row.n } })">配置字段</ElButton>
                <ElButton link type="primary" @click="rename(g, $index)">重命名</ElButton>
                <ElButton link type="danger" @click="remove(g, $index)">删除</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </ElCard>
      </ElCol>
    </ElRow>

  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { computed } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore, CATEGORIES, COUNTRIES } from '@/store/modules/qfDemo'
  import { CATEGORY_TEMPLATES } from '../../../../../shared/qfCatalog.js'
  import { templateOf } from '../../../../../shared/qfTemplate.js'
  import RoleBar from '../RoleBar.vue'

  defineOptions({ name: 'QfCategory' })
  const qf = useQfStore()
  const router = useRouter()
  if (!qf.s.categories) qf.s.categories = [...CATEGORIES]
  if (!qf.s.countries) qf.s.countries = [...COUNTRIES]
  const groups = [
    { key: 'categories', title: '综合品类', field: 'category', list: computed(() => qf.s.categories) },
    { key: 'countries', title: '国家分类（一级）', field: 'countries', list: computed(() => qf.s.countries) }
  ]
  // 旧 db.json 没有品类参数模板时，用初始模板补上
  if (!qf.s.categoryTemplates) qf.s.categoryTemplates = JSON.parse(JSON.stringify(CATEGORY_TEMPLATES))
  const fieldsOf = (cat) => templateOf(qf.s, cat) || []


  const count = (g, n) => qf.s.products.filter((p) => (g.field === 'category' ? p.category === n : p.countries.includes(n))).length
  const ask = (title, v = '') => ElMessageBox.prompt('名称', title, { inputValue: v, inputPattern: /\S/, inputErrorMessage: '请输入名称' })
  const add = (g) => ask(`新增${g.title}`).then(({ value }) => {
    if (qf.s[g.key].includes(value)) return ElMessage.error('名称已存在')
    qf.s[g.key].push(value)
    // 新品类先给一个空模板，再点「参数模板」加字段
    if (g.key === 'categories') qf.s.categoryTemplates[value] = []
  }).catch(() => {})
  const rename = (g, i) => {
    const old = qf.s[g.key][i]
    ask('重命名', old).then(({ value }) => {
      if (value !== old && qf.s[g.key].includes(value)) return ElMessage.error('名称已存在')
      qf.s[g.key][i] = value
      // 品类改名时模板跟着搬过去
      if (g.key === 'categories' && value !== old) {
        qf.s.categoryTemplates[value] = fieldsOf(old)
        delete qf.s.categoryTemplates[old]
      }
      qf.s.products.forEach((p) => {
        if (g.field === 'category' && p.category === old) p.category = value
        if (g.field === 'countries') p.countries = p.countries.map((c) => (c === old ? value : c))
      })
    }).catch(() => {})
  }
  const remove = (g, i) => {
    const n = qf.s[g.key][i]
    if (count(g, n)) return ElMessage.warning(`「${n}」下还有 ${count(g, n)} 个商品，请先调整商品分类`)
    qf.s[g.key].splice(i, 1)
    if (g.key === 'categories') delete qf.s.categoryTemplates[n]
  }
</script>

<style scoped>
  .h { display: flex; justify-content: space-between; align-items: center; }
</style>
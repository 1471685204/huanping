<!--
  页面：运费模板（2026-12-04 用户定「按国家设运费」，做法照速卖通 / 阿里国际站运费模板）
  先在这里建模板、按国家配运费，再到商品编辑页「包装与发货」选模板；APP 按客户收货国家取运费
-->
<template>
  <div class="page">
    <RoleBar />
    <ElCard shadow="never">
      <div class="h">
        <span>运费模板</span>
        <ElButton v-if="qf.can('product')" type="primary" @click="open()">新增模板</ElButton>
      </div>
      <ElTable :data="list" border class="mt">
        <ElTableColumn prop="name" label="模板名称" min-width="140" />
        <ElTableColumn prop="from" label="发货地" width="110" />
        <ElTableColumn label="默认运费" width="170">
          <template #default="{ row }">{{ feeText(row.def) }}</template>
        </ElTableColumn>
        <ElTableColumn label="单独设置的国家" min-width="240">
          <template #default="{ row }">
            <span v-if="!row.rules.length" class="muted">无，全部按默认运费</span>
            <ElTag v-for="r in row.rules" :key="r.country" :type="r.noShip ? 'danger' : 'info'" class="tag">
              {{ r.country }}：{{ r.noShip ? '不发货' : feeText(r) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="使用商品" width="90" align="center">
          <template #default="{ row }">{{ usedBy(row.id) }}</template>
        </ElTableColumn>
        <ElTableColumn v-if="qf.can('product')" label="操作" width="120" align="center">
          <template #default="{ row }">
            <ElButton link type="primary" @click="open(row)">编辑</ElButton>
            <ElButton link type="danger" @click="del(row)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="tip">运费是演示值（人民币）。APP 按客户收货地址的国家取运费，没单独设置的国家用默认运费；设了「不发货」的国家，客户能看到商品但不能下单。</div>
    </ElCard>
    <ElDialog v-model="dlg" :title="dlgTitle" width="760px">
      <ElForm label-width="96px">
        <ElRow :gutter="12">
          <ElCol :span="12"><ElFormItem label="模板名称">
            <ElInput v-model="f.name" />
          </ElFormItem></ElCol>
          <ElCol :span="12"><ElFormItem label="发货地">
            <ElInput v-model="f.from" placeholder="如：广东 广州" />
          </ElFormItem></ElCol>
          <ElCol :span="12"><ElFormItem label="默认 · 每个">
            <ElInputNumber v-model="f.def.perPiece" :min="0" :precision="2" :controls="false" />
            <span class="unit">元</span>
          </ElFormItem></ElCol>
          <ElCol :span="12"><ElFormItem label="默认 · 起步">
            <ElInputNumber v-model="f.def.minFee" :min="0" :precision="2" :controls="false" />
            <span class="unit">元</span>
          </ElFormItem></ElCol>
        </ElRow>
        <div class="sub">按国家单独设置（没列出的国家用上面的默认运费）</div>
        <ElTable :data="f.rules" border size="small">
          <ElTableColumn label="国家" width="160">
            <template #default="{ row }">
              <ElSelect v-model="row.country" size="small">
                <ElOption v-for="c in countries" :key="c" :label="c" :value="c" />
              </ElSelect>
            </template>
          </ElTableColumn>
          <ElTableColumn label="每个（元）">
            <template #default="{ row }">
              <ElInputNumber v-model="row.perPiece" :min="0" :precision="2" :controls="false" size="small" :disabled="row.noShip" />
            </template>
          </ElTableColumn>
          <ElTableColumn label="起步（元）">
            <template #default="{ row }">
              <ElInputNumber v-model="row.minFee" :min="0" :precision="2" :controls="false" size="small" :disabled="row.noShip" />
            </template>
          </ElTableColumn>
          <ElTableColumn label="不发货" width="80" align="center">
            <template #default="{ row }"><ElCheckbox v-model="row.noShip" /></template>
          </ElTableColumn>
          <ElTableColumn label="" width="60" align="center">
            <template #default="{ $index }">
              <ElButton link type="danger" @click="f.rules.splice($index, 1)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElButton class="mt" size="small" @click="addRule">+ 添加国家</ElButton>
      </ElForm>
      <template #footer>
        <ElButton @click="dlg = false">取消</ElButton>
        <ElButton type="primary" @click="save">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore, COUNTRIES } from '@/store/modules/qfDemo'
  import RoleBar from '../RoleBar.vue'

  defineOptions({ name: 'QfShipTemplate' })
  const qf = useQfStore()
  // 旧 db.json 没有运费模板时先补空数组
  if (!qf.s.shipTemplates) qf.s.shipTemplates = []
  const list = computed(() => qf.s.shipTemplates)
  const countries = computed(() => qf.s.countries || COUNTRIES)
  // 多少个商品在用这个模板（删模板前提示）
  const usedBy = (id) => qf.s.products.filter((p) => p.shipTpl === id).length

  // ---------- 新增 / 编辑 ----------
  const dlg = ref(false)
  const blank = () => ({ id: null, name: '', from: '广东 广州', def: { perPiece: 0, minFee: 0 }, rules: [] })
  const f = reactive(blank())
  const dlgTitle = computed(() => (f.id ? '编辑运费模板' : '新增运费模板'))
  const open = (row) => {
    Object.assign(f, JSON.parse(JSON.stringify(row || blank())))
    dlg.value = true
  }
  // 添加国家：默认选还没设置过的第一个国家，运费照抄默认运费
  const addRule = () => {
    const used = f.rules.map((r) => r.country)
    const c = countries.value.find((x) => !used.includes(x)) || ''
    if (!c) return ElMessage.info('所有国家都已单独设置')
    f.rules.push({ country: c, perPiece: f.def.perPiece, minFee: f.def.minFee, noShip: false })
  }
  const save = () => {
    if (!f.name.trim()) return ElMessage.error('请填写模板名称')
    const cs = f.rules.map((r) => r.country)
    const dup = cs.find((c, i) => cs.indexOf(c) !== i)
    if (dup) return ElMessage.error(`「${dup}」设置了两次`)
    // 运费不能为 0（12-05 用户定）：默认运费、各国运费（除了设成不发货的）每个运费和起步价至少填一个
    const zero = (v) => !(+v.perPiece > 0) && !(+v.minFee > 0)
    if (zero(f.def)) return ElMessage.error('默认运费不能为 0，请填每个运费或起步价')
    const z = f.rules.find((r) => !r.noShip && zero(r))
    if (z) return ElMessage.error(`「${z.country}」运费为 0，请填写运费，或勾选不发货`)
    const t = JSON.parse(JSON.stringify(f))
    t.name = t.name.trim()
    if (t.id) {
      const i = qf.s.shipTemplates.findIndex((x) => x.id === t.id)
      qf.s.shipTemplates.splice(i, 1, t)
    } else {
      // 模板 id 不复用：商品用 shipTpl 认模板
      t.id = qf.s.shipTemplates.reduce((m, x) => Math.max(m, x.id), 0) + 1
      qf.s.shipTemplates.push(t)
    }
    ElMessage.success('已保存')
    dlg.value = false
  }
  const del = (row) => {
    const n = usedBy(row.id)
    if (n) return ElMessage.warning(`有 ${n} 个商品在用这个模板，先在商品里换掉再删`)
    ElMessageBox.confirm(`确定删除「${row.name}」？`, '提示', { type: 'warning' })
      .then(() => {
        // 按 id 找（两端同步会整体替换数组，用 row 对象找不到）
        const i = qf.s.shipTemplates.findIndex((x) => x.id === row.id)
        if (i > -1) qf.s.shipTemplates.splice(i, 1)
      })
      .catch(() => {})
  }
  // 「每个 ¥0.50，起步 ¥60.00」
  const feeText = (v) => `每个 ¥${(+v?.perPiece || 0).toFixed(2)}，起步 ¥${(+v?.minFee || 0).toFixed(2)}`
</script>

<style scoped>
  .h { display: flex; justify-content: space-between; align-items: center; font-weight: 600; }
  .mt { margin-top: 12px; }
  .tag { margin: 2px 6px 2px 0; }
  .muted { color: var(--el-text-color-placeholder); }
  .tip { margin-top: 10px; font-size: 12px; color: var(--el-text-color-secondary); }
  .sub { margin: 4px 0 8px; font-size: 13px; font-weight: 600; }
  .unit { margin-left: 6px; color: var(--el-text-color-secondary); }
</style>

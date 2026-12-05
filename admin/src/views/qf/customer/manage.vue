<!--
  页面：客户管理（用户 2026-12-04 定：一级菜单；只放已审核通过的客户，按分组查看、调整分组和等级）
  左：全部 / 各分组 / 未分组，选中分组时可改名、删除；右：客户列表、批量加入 / 移出分组；每行「调整」：分组、等级、能看到的限定商品（只读）
  一个客户可以在多个分组里；分组用来设商品可见范围，价格按会员等级，和分组无关
-->
<template>
  <div class="page fill">
    <RoleBar />
    <div class="wrap">
      <!-- 左：分组筛选 -->
      <ElCard shadow="never" class="left">
        <template #header>
          <div class="h"><span class="h-t">客户分组</span>
            <ElButton v-if="qf.can(`customer`)" size="small" type="primary" plain @click="addGroup">新增分组</ElButton></div>
        </template>
        <div class="cats">
          <div v-for="g in filters" :key="g.id" class="cat" :class="{ on: g.id === curId }" @click="curId = g.id">
            <span class="cat-n">{{ g.name }}</span><span class="n">{{ g.cnt }}</span>
          </div>
        </div>
        <!-- 选中某个分组时：改名 / 删除这个分组 -->
        <div v-if="curGroup && qf.can(`customer`)" class="g-ops">
          <div class="g-desc">{{ curGroup.desc || `没有说明` }}</div>
          <ElButton size="small" @click="editGroup">改名 / 说明</ElButton>
          <ElButton size="small" type="danger" plain @click="delGroup">删除分组</ElButton>
        </div>
        <div class="tip foot">一个客户可以在多个分组里。分组用来设置商品可见范围，价格按会员等级</div>
      </ElCard>

      <!-- 右：客户列表 -->
      <ElCard shadow="never" class="right">
        <template #header>
          <div class="h"><span class="h-t">{{ curName }} <em class="sub">{{ list.length }} 个客户</em></span>
            <ElInput v-model="kw" placeholder="公司名 / 账号 / 国家" clearable style="width: 220px" /></div>
        </template>
        <!-- 批量：勾选客户后一起加入 / 移出某个分组 -->
        <div v-if="qf.can(`customer`)" class="bar">
          <span class="tip">已选 {{ sel.length }} 个</span>
          <ElSelect v-model="batchG" placeholder="选分组" size="small" style="width: 150px">
            <ElOption v-for="g in groups" :key="g.id" :label="g.name" :value="g.id" />
          </ElSelect>
          <ElButton size="small" type="primary" :disabled="!sel.length || !batchG" @click="batch(true)">加入分组</ElButton>
          <ElButton size="small" :disabled="!sel.length || !batchG" @click="batch(false)">移出分组</ElButton>
        </div>
        <div class="tbl-box">
          <ElTable :data="list" border height="100%" empty-text="没有客户" @selection-change="(v) => (sel = v)">
            <ElTableColumn v-if="qf.can(`customer`)" type="selection" width="44" />
            <ElTableColumn prop="company" label="公司名称" min-width="180" show-overflow-tooltip />
            <ElTableColumn prop="contact" label="联系人" width="100" />
            <ElTableColumn prop="country" label="国家" width="90" />
            <ElTableColumn label="会员等级" width="96" align="center">
              <template #default="{ row }"><ElTag size="small" :type="row.level === `vip` ? `warning` : `primary`" effect="plain">{{ row.level === `vip` ? `VIP 会员` : `普通会员` }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="所属分组" min-width="170">
              <template #default="{ row }">
                <ElTag v-for="g in groupsOf(row)" :key="g.id" size="small" type="info" class="g-tag">{{ g.name }}</ElTag>
                <span v-if="!groupsOf(row).length" class="muted">未分组</span>
              </template>
            </ElTableColumn>
            <ElTableColumn label="专供商品" width="90" align="center">
              <template #default="{ row }"><span :class="{ muted: !limited(row).length }">{{ limited(row).length }} 个</span></template>
            </ElTableColumn>
            <ElTableColumn label="授信额度" width="110" align="right">
              <template #default="{ row }"><span :class="{ muted: !row.creditLimit }">{{ row.creditLimit ? `¥${row.creditLimit.toLocaleString()}` : `不限额` }}</span></template>
            </ElTableColumn>
            <!-- 欠款（功能点 65，12-05 财务对账）：未付欠款，美元；点了进财务对账 -->
            <ElTableColumn label="未付欠款" width="110" align="right">
              <template #default="{ row }">
                <a v-if="dueOf(row)" class="due" @click="router.push('/finance')">{{ usd(dueOf(row)) }}</a>
                <span v-else class="muted">—</span>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="auditTime" label="审核通过" width="160" />
            <ElTableColumn label="操作" width="80" align="center" fixed="right">
              <template #default="{ row }"><ElButton link type="primary" @click="openAdj(row)">{{ qf.can(`customer`) ? `调整` : `查看` }}</ElButton></template>
            </ElTableColumn>
          </ElTable>
        </div>
      </ElCard>
    </div>

    <!-- 调整：分组（多选）、会员等级；下面只读列出这个客户能看到的限定商品（专供 / 保密） -->
    <ElDialog v-model="adj.show" :title="`客户 · ${adj.c?.company || ``}`" width="640px">
      <ElDescriptions :column="2" border size="small" class="mb">
        <ElDescriptionsItem label="联系人">{{ adj.c?.contact }}</ElDescriptionsItem>
        <ElDescriptionsItem label="国家">{{ adj.c?.country }}</ElDescriptionsItem>
        <ElDescriptionsItem label="账号">{{ adj.c?.account }}</ElDescriptionsItem>
        <ElDescriptionsItem label="审核时等级">{{ adj.c?.auditLevel === `vip` ? `VIP 会员` : `普通会员` }}（{{ adj.c?.auditTime }}）</ElDescriptionsItem>
      </ElDescriptions>
      <ElForm label-width="80px">
        <ElFormItem label="会员等级">
          <ElRadioGroup v-model="adj.level" :disabled="!qf.can(`customer`)"><ElRadio value="normal">普通会员</ElRadio><ElRadio value="vip">VIP 会员</ElRadio></ElRadioGroup>
          <span class="tip ml">改了之后客户在 APP 看到的价格跟着变</span>
        </ElFormItem>
        <ElFormItem label="所属分组">
          <ElSelect v-model="adj.groups" multiple :disabled="!qf.can(`customer`)" placeholder="未分组" style="width: 100%">
            <ElOption v-for="g in groups" :key="g.id" :label="g.name" :value="g.id" />
          </ElSelect>
        </ElFormItem>
        <!-- 授信额度：月结客户最多能欠多少（人民币）；空 = 不限额，审核订单时只显示累计、不提醒 -->
        <ElFormItem label="授信额度">
          <ElInputNumber v-model="adj.creditLimit" :min="0" :step="10000" :precision="0" :controls="false" :disabled="!qf.can(`customer`)" placeholder="不限额" style="width: 160px" />
          <span class="tip ml">元（人民币）。不填 = 不限额；审核订单时超过额度会提醒</span>
        </ElFormItem>
      </ElForm>
      <!-- 按弹窗里当前选的分组实时算（还没保存也能看到加了某个组后多了哪些商品） -->
      <div class="sub-t">能看到的限定商品（{{ adjLimited.length }}）<span class="tip ml">「全部客户可见」的商品不列在这里</span></div>
      <ElTable :data="adjLimited" border size="small" max-height="240" empty-text="没有专供 / 保密商品，只能看到全部客户可见的商品">
        <ElTableColumn prop="code" label="货号" width="110" />
        <ElTableColumn prop="gid" label="商品 ID" width="100" />
        <ElTableColumn prop="name" label="名称" min-width="180" show-overflow-tooltip />
        <ElTableColumn label="为什么能看到" width="160">
          <template #default="{ row }">{{ reason(row) }}</template>
        </ElTableColumn>
        <ElTableColumn label="上架" width="60" align="center"><template #default="{ row }">{{ row.onShelf ? `是` : `否` }}</template></ElTableColumn>
      </ElTable>
      <template #footer>
        <ElButton @click="adj.show = false">{{ qf.can(`customer`) ? `取消` : `关闭` }}</ElButton>
        <ElButton v-if="qf.can(`customer`)" type="primary" @click="saveAdj">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { useRouter } from 'vue-router'
  import { canSee } from '../../../../../shared/qfVisible.js'
  import { customerSummary, usd } from '../../../../../shared/qfFinance.js'
  import RoleBar from '../RoleBar.vue'

  defineOptions({ name: 'QfCustomerManage' })
  const qf = useQfStore()
  const router = useRouter()
  // 客户未付欠款（美元，shared/qfFinance.js）
  const dueOf = (c) => customerSummary(qf.s, c.account).due
  // 旧 db.json 没有分组时补空数组
  if (!qf.s.customerGroups) qf.s.customerGroups = []
  const groups = computed(() => qf.s.customerGroups)
  // 只放已审核通过的客户（待审核、已拒绝在「注册审核」）
  const approved = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  const groupsOf = (c) => groups.value.filter((g) => (c.groups || []).includes(g.id))

  // ---------- 左侧筛选：全部 / 各分组 / 未分组 ----------
  const curId = ref('all')
  const filters = computed(() => [
    { id: 'all', name: '全部客户', cnt: approved.value.length },
    ...groups.value.map((g) => ({ id: g.id, name: g.name, cnt: approved.value.filter((c) => (c.groups || []).includes(g.id)).length })),
    { id: 'none', name: '未分组', cnt: approved.value.filter((c) => !groupsOf(c).length).length }
  ])
  const curGroup = computed(() => groups.value.find((g) => g.id === curId.value))
  const curName = computed(() => filters.value.find((f) => f.id === curId.value)?.name || '全部客户')
  // 当前分组被删了（或别的端同步改了）就回到「全部客户」
  watch(groups, (gs) => { if (!['all', 'none'].includes(curId.value) && !gs.some((g) => g.id === curId.value)) curId.value = 'all' }, { deep: true })

  // ---------- 右侧列表：按左边筛选 + 关键词 ----------
  const kw = ref('')
  const list = computed(() => {
    const k = kw.value.trim().toLowerCase()
    return approved.value.filter((c) => {
      if (curId.value === 'none' && groupsOf(c).length) return false
      if (!['all', 'none'].includes(curId.value) && !(c.groups || []).includes(curId.value)) return false
      return !k || [c.company, c.account, c.country, c.contact].some((s) => String(s || '').toLowerCase().includes(k))
    })
  })
  // 这个客户能看到的限定商品（可见范围是「指定」的；全部客户可见的不算）
  const limitedFor = (c) => qf.s.products.filter((p) => p.visibility?.mode === 'limit' && canSee(p, c))
  const limited = (c) => limitedFor(c)

  // ---------- 批量加入 / 移出分组 ----------
  const sel = ref([])
  const batchG = ref('')
  const batch = (add) => {
    sel.value.forEach((row) => {
      const c = qf.s.customers.find((x) => x.id === row.id)
      const gs = new Set(c.groups || [])
      if (add) gs.add(batchG.value)
      else gs.delete(batchG.value)
      c.groups = [...gs]
    })
    const name = groups.value.find((g) => g.id === batchG.value)?.name
    ElMessage.success(`已把 ${sel.value.length} 个客户${add ? '加入' : '移出'}「${name}」`)
  }

  // ---------- 调整弹窗：等级、分组；限定商品按弹窗里选的分组实时算 ----------
  const adj = reactive({ show: false, c: null, level: 'normal', groups: [], creditLimit: undefined })
  const openAdj = (row) => Object.assign(adj, { show: true, c: row, level: row.level, groups: [...(row.groups || [])], creditLimit: row.creditLimit || undefined })
  const adjLimited = computed(() => (adj.c ? limitedFor({ ...adj.c, groups: adj.groups }) : []))
  // 能看到的原因：单独指定 + 通过哪些分组（两种都有就都列出来，免得只去掉一种还以为看不到了）
  const reason = (p) => {
    const parts = (p.visibility.customers || []).includes(adj.c.id) ? ['单独指定'] : []
    const via = groups.value.filter((g) => adj.groups.includes(g.id) && (p.visibility.groups || []).includes(g.id)).map((g) => g.name)
    if (via.length) parts.push(`分组：${via.join('、')}`)
    return parts.join(' + ')
  }
  const saveAdj = () => {
    // 按 id 重新找客户再写：弹窗开着时两端同步可能整体替换了客户数组
    const c = qf.s.customers.find((x) => x.id === adj.c.id)
    if (!c) return ElMessage.warning('客户不存在')
    // 只改 level；auditLevel（审核时定的等级）保留作记录
    c.level = adj.level
    c.groups = [...adj.groups]
    // 0 或空都存 null（不限额）
    c.creditLimit = adj.creditLimit > 0 ? adj.creditLimit : null
    ElMessage.success('已保存')
    adj.show = false
  }

  // 用了这个分组做可见范围的商品（删分组前检查）
  const usedBy = (id) => qf.s.products.filter((p) => p.visibility?.mode === 'limit' && (p.visibility.groups || []).includes(id))
  // ---------- 分组增删改：名称用弹框输入，说明选填 ----------
  const ask = (title, v = '') => ElMessageBox.prompt('分组名称', title, { inputValue: v, inputPattern: /\S/, inputErrorMessage: '请输入名称' })
  const askDesc = (v = '') => ElMessageBox.prompt('说明（选填，如：哪些客户、为什么分这个组）', '分组说明', { inputValue: v }).then(({ value }) => value || '').catch(() => v)
  const addGroup = async () => {
    const { value } = await ask('新增分组').catch(() => ({}))
    if (!value) return
    if (groups.value.some((g) => g.name === value.trim())) return ElMessage.error('分组名称已存在')
    const desc = await askDesc()
    // 分组 id 不复用（商品可见范围、客户 groups 都用 id 认分组）：groupSeq 记用过的最大号
    const n = Math.max(qf.s.groupSeq || 0, groups.value.reduce((m, g) => Math.max(m, Number(String(g.id).replace(/\D/g, '')) || 0), 0)) + 1
    qf.s.groupSeq = n
    qf.s.customerGroups.push({ id: `g${n}`, name: value.trim(), desc })
    curId.value = `g${n}`
  }
  // 两个弹框都等完再写：弹框期间同步可能整体替换分组数组，要按 id 重新找对象再改
  const editGroup = async () => {
    const id = curId.value
    const { value } = await ask('改名', curGroup.value.name).catch(() => ({}))
    if (!value) return
    if (groups.value.some((g) => g.name === value.trim() && g.id !== id)) return ElMessage.error('分组名称已存在')
    const desc = await askDesc(groups.value.find((g) => g.id === id)?.desc || '')
    const g = qf.s.customerGroups.find((x) => x.id === id)
    if (!g) return ElMessage.warning('这个分组已经被删除')
    g.name = value.trim()
    g.desc = desc
  }
  // 有商品设成「这个分组可见」时不让删，不然那些商品谁都看不到了
  const delGroup = () => {
    const used = usedBy(curId.value)
    if (used.length) return ElMessage.warning(`有 ${used.length} 个商品设成「${curGroup.value.name} 可见」（${used.map((p) => p.code).join('、')}），先在商品里改掉再删`)
    ElMessageBox.confirm(`删除分组「${curGroup.value.name}」？组里的客户不会被删除`, '提示', { type: 'warning' })
      .then(() => {
        const id = curId.value
        qf.s.customers.forEach((c) => (c.groups = (c.groups || []).filter((g) => g !== id)))
        const i = qf.s.customerGroups.findIndex((g) => g.id === id)
        if (i > -1) qf.s.customerGroups.splice(i, 1)
      })
      .catch(() => {})
  }
</script>

<style scoped>
  .mb { margin-bottom: 12px; }
  .ml { margin-left: 8px; }
  .fill { height: var(--art-full-height, calc(100vh - 120px)); display: flex; flex-direction: column; box-sizing: border-box; }
  .fill > .wrap { flex: 1; min-height: 360px; }
  .wrap { display: flex; gap: 12px; align-items: stretch; }
  .left { width: 240px; flex: none; display: flex; flex-direction: column; }
  .right { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .left :deep(.el-card__body), .right :deep(.el-card__body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .left :deep(.el-card__header), .right :deep(.el-card__header) { height: 56px; box-sizing: border-box; display: flex; align-items: center; padding: 0 16px; }
  .left :deep(.el-card__header) > *, .right :deep(.el-card__header) > * { flex: 1; }
  .h { display: flex; justify-content: space-between; align-items: center; }
  .h-t { font-weight: 600; font-size: 15px; }
  .sub { font-style: normal; font-weight: normal; font-size: 12px; color: var(--el-text-color-secondary); margin-left: 8px; }
  .cats { flex: 1; min-height: 0; overflow-y: auto; }
  .cat { display: flex; justify-content: space-between; padding: 9px 10px; border-radius: 4px; cursor: pointer; font-size: 14px; }
  .cat:hover { background: var(--el-fill-color-light); }
  .cat.on { background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 600; }
  .n { font-size: 12px; color: var(--el-text-color-secondary); font-weight: normal; }
  .tip { font-size: 12px; color: var(--el-text-color-secondary); }
  .foot { padding-top: 12px; margin-top: 8px; border-top: 1px solid var(--el-border-color-lighter); }
  .bar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
  .tbl-box { flex: 1; min-height: 0; }
  .g-ops { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 0 0; border-top: 1px dashed var(--el-border-color-lighter); }
  .g-desc { width: 100%; font-size: 12px; color: var(--el-text-color-secondary); line-height: 18px; }
  .g-ops .el-button + .el-button { margin-left: 0; }
  .g-tag { margin: 2px 4px 2px 0; }
  .muted { color: var(--el-text-color-placeholder); }
  .due { color: var(--el-color-danger); cursor: pointer; font-weight: 600; }
  .sub-t { font-weight: 600; font-size: 14px; margin: 14px 0 8px; }
</style>

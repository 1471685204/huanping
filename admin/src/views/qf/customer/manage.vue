<!--
  页面：客户管理（用户 2026-12-04 定：一级菜单；只放已审核通过的客户，按分组查看、调整分组和等级）
  左：全部 / 各分组 / 未分组，选中分组时可改名、删除；右：客户列表、批量加入 / 移出分组；每行「调整」：分组、等级、能看到的限定商品（只读）
  一个客户可以在多个分组里；分组用来设商品可见范围，价格按会员等级，和分组无关
-->
<template>
  <div class="page qf-page fill">
    <div class="wrap">
      <!-- 左：分组筛选 -->
      <ElCard shadow="never" class="left">
        <template #header>
          <div class="h"><span class="h-t">客户分组</span>
            <ElButton v-if="qf.can(`customer`)" size="small" type="primary" plain @click="addGroup">新增分组</ElButton></div>
        </template>
        <!-- 改名 / 删除分组：12-07 用户要求放到列表上面、一直显示；选「全部客户」「未分组」时不能操作，按钮置灰 -->
        <div v-if="qf.can(`customer`)" class="g-ops">
          <ElButton :disabled="!curGroup" @click="editGroup">改名 / 说明</ElButton>
          <ElButton type="danger" plain :disabled="!curGroup" @click="delGroup">删除分组</ElButton>
          <div class="g-desc">{{ curGroup ? curGroup.desc || `没有说明` : `选一个分组后可以改名或删除` }}</div>
        </div>
        <div class="cats">
          <div v-for="g in filters" :key="g.id" class="cat" :class="{ on: g.id === curId }" @click="curId = g.id">
            <span class="cat-n">{{ g.name }}</span><span class="n">{{ g.cnt }}</span>
          </div>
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
        <!-- 12-07 用户：勾选多个客户后点「修改分组」一起加入 / 移出（弹窗里选分组和方式） -->
        <div v-if="qf.can(`customer`)" class="bar">
          <ElButton type="primary" :disabled="!sel.length" @click="openEdit('groups', sel)">修改分组{{ sel.length ? `（${sel.length}）` : '' }}</ElButton>
          <span class="tip">{{ sel.length ? `已选 ${sel.length} 个客户` : '勾选客户后可以批量修改分组' }}</span>
        </div>
        <div class="tbl-box">
          <ElTable :data="list" border height="100%" empty-text="没有客户" @selection-change="(v) => (sel = v)">
            <ElTableColumn v-if="qf.can(`customer`)" type="selection" width="44" />
            <ElTableColumn prop="company" label="公司名称" min-width="180" show-overflow-tooltip />
            <ElTableColumn prop="contact" label="联系人" width="100" />
            <!-- 联系方式（12-07 用户要求）：联系电话；邮箱注册的客户再列出邮箱 -->
            <ElTableColumn label="联系方式" min-width="170">
              <template #default="{ row }">
                <div>{{ row.phone || `—` }}</div>
                <div v-if="row.accountType === `email`" class="muted">{{ row.account }}</div>
              </template>
            </ElTableColumn>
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
            <ElTableColumn label="账户状态" width="100" align="center">
              <template #default="{ row }">
                <ElTag size="small" :type="ACCOUNT_STATES.find((s) => s.value === stateOf(row)).tag" effect="light">{{ stateLabel(stateOf(row)) }}</ElTag>
              </template>
            </ElTableColumn>
            <!-- 12-07 用户定：常用三个直接放，订单库、账户状态、修改分组收进「更多」 -->
            <ElTableColumn label="操作" :width="qf.can(`customer`) ? 250 : 120" fixed="right">
              <template #default="{ row }">
                <div class="ops-cell">
                  <ElButton link type="primary" @click="detail.open(row)">详情</ElButton>
                  <template v-if="qf.can(`customer`)">
                    <ElButton link type="primary" @click="openEdit('level', [row])">修改等级</ElButton>
                    <ElButton link type="primary" @click="openEdit('credit', [row])">调整额度</ElButton>
                    <ElDropdown trigger="click" @command="(cmd) => onMore(cmd, row)">
                      <ElButton link type="primary">更多 ▾</ElButton>
                      <template #dropdown>
                        <ElDropdownMenu>
                          <ElDropdownItem command="lib">订单库</ElDropdownItem>
                          <ElDropdownItem command="groups">修改分组</ElDropdownItem>
                          <ElDropdownItem command="state">账户状态</ElDropdownItem>
                        </ElDropdownMenu>
                      </template>
                    </ElDropdown>
                  </template>
                  <ElButton v-else link type="primary" @click="openSide('lib', row)">订单库</ElButton>
                </div>
              </template>
            </ElTableColumn>
          </ElTable>
        </div>
      </ElCard>
    </div>

    <!-- 12-07 用户定：详情改成大抽屉；修改等级 / 额度 / 分组 / 状态是小弹窗；订单库、全部限定商品是小抽屉 -->
    <DetailDrawer ref="detail" @edit="openEdit" @side="openSide" />
    <EditDialogs ref="dlg" />
    <SideList ref="side" />
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { useRouter } from 'vue-router'
  import { customerSummary, usd } from '../../../../../shared/qfFinance.js'
  import { ACCOUNT_STATES, stateOf, stateLabel } from '../../../../../shared/qfAccountState.js'
  import { limitedFor } from './limited'
  import DetailDrawer from './DetailDrawer.vue'
  import EditDialogs from './EditDialogs.vue'
  import SideList from './SideList.vue'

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
  // 这个客户能看到的限定商品个数（可见范围是「指定」的；全部客户可见的不算）
  const limited = (c) => limitedFor(qf.s, c)

  // ---------- 详情抽屉、修改弹窗、小抽屉（12-07） ----------
  const sel = ref([]) // 勾选的客户，批量修改分组用
  const detail = ref()
  const dlg = ref()
  const side = ref()
  /** 打开修改弹窗：level / credit / groups / state；groups 可以传多个客户 */
  const openEdit = (type, cs) => dlg.value.open(type, cs)
  /** 打开小抽屉：lib 订单库 / limited 全部限定商品 */
  const openSide = (kind, c) => side.value.open(kind, c)
  const onMore = (cmd, row) => (cmd === 'lib' ? openSide('lib', row) : openEdit(cmd, [row]))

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
  .h-t { font-weight: 600; font-size: var(--qf-fs-lg); }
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
  /* 放在分组列表上面，用下边线和列表分开 */
  .g-ops { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 0 0 10px; margin-bottom: 6px; border-bottom: 1px solid var(--el-border-color-lighter); }
  .g-desc { width: 100%; font-size: 12px; color: var(--el-text-color-secondary); line-height: 18px; }
  .g-ops .el-button + .el-button { margin-left: 0; }
  .g-tag { margin: 2px 4px 2px 0; }
  .muted { color: var(--el-text-color-placeholder); }
  .due { color: var(--el-color-danger); cursor: pointer; font-weight: 600; }
  /* 操作列：按钮之间统一 12px，「更多」下拉和按钮对齐 */
  .ops-cell { display: flex; align-items: center; gap: 12px; }
  .ops-cell :deep(.el-button + .el-button) { margin-left: 0; }
</style>

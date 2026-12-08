<!--
  组件：客户详情大抽屉（12-07 用户定）
  头部：状态 + 公司名 + 订单库按钮；基本信息（等级、额度、分组、状态旁边带修改按钮）；往来概况（点了切到下面对应页签）；
  页签：订单记录 / 账单往来 / 限定商品（前 5 个，看全部开小抽屉）/ 状态记录
  修改都走 EditDialogs，订单库、全部限定商品走 SideList（父组件传进来，列表和这里共用）
-->
<template>
  <ElDrawer v-model="show" class="qf-drawer" size="820px" :with-header="false">
    <template v-if="c">
      <header class="drawer-hd">
        <div class="hd-left">
          <ElTag :type="stTag" effect="light" size="small">{{ stateLabel(stateOf(c)) }}</ElTag>
          <div class="hd-txt">
            <h3 class="title">{{ c.company }}</h3>
            <div class="hd-sub">{{ c.country }} · {{ levelText(c.level) }}<template v-if="groupNames"> · {{ groupNames }}</template></div>
          </div>
        </div>
        <div class="hd-ops">
          <ElButton type="primary" plain @click="emit('side', 'lib', c)">订单库（{{ libCnt }}）</ElButton>
          <ElButton link class="close" aria-label="关闭" @click="show = false">✕</ElButton>
        </div>
      </header>

      <main class="drawer-bd">
        <section class="sec">
          <div class="sec-title">基本信息</div>
          <div class="grid">
            <div class="kv"><span class="k">联系人</span><span class="v">{{ c.contact || '—' }}</span></div>
            <div class="kv"><span class="k">联系电话</span><span class="v">{{ c.phone || '—' }}</span></div>
            <div class="kv"><span class="k">登录账号</span><span class="v">{{ c.account }}</span></div>
            <div class="kv"><span class="k">注册时间</span><span class="v">{{ c.regTime || '—' }}</span></div>
            <div class="kv"><span class="k">审核通过</span><span class="v">{{ c.auditTime || '—' }}</span></div>
            <div class="kv"><span class="k">国家/地区</span><span class="v">{{ c.country }}</span></div>
          </div>
          <div class="grid set">
            <div class="kv"><span class="k">会员等级</span><span class="v">{{ levelText(c.level) }}<ElButton v-if="edit" link type="primary" @click="emit('edit', 'level', [c])">修改</ElButton></span></div>
            <div class="kv"><span class="k">授信额度</span><span class="v">{{ c.creditLimit ? `¥${c.creditLimit.toLocaleString()}` : '不限额' }}<ElButton v-if="edit" link type="primary" @click="emit('edit', 'credit', [c])">调整额度</ElButton></span></div>
            <div class="kv"><span class="k">所属分组</span><span class="v">{{ groupNames || '未分组' }}<ElButton v-if="edit" link type="primary" @click="emit('edit', 'groups', [c])">修改</ElButton></span></div>
            <div class="kv"><span class="k">账户状态</span><span class="v">{{ stateLabel(stateOf(c)) }}<ElButton v-if="edit" link type="primary" @click="emit('edit', 'state', [c])">修改</ElButton></span></div>
          </div>
        </section>

        <!-- 往来概况：点了切到下面对应的页签 -->
        <section class="stats">
          <div class="stat" @click="tab = 'orders'"><div class="s-v">{{ orders.length }} <small>笔</small></div><div class="s-k">累计订单</div></div>
          <div class="stat" @click="tab = 'orders'"><div class="s-v">{{ ongoing }} <small>笔</small></div><div class="s-k">进行中订单</div></div>
          <div class="stat" @click="tab = 'ledger'"><div class="s-v">{{ usd(sum.billed) }}</div><div class="s-k">累计账单</div></div>
          <div class="stat" @click="tab = 'ledger'"><div class="s-v" :class="{ red: sum.due > 0 }">{{ usd(sum.due) }}</div><div class="s-k">未付欠款<template v-if="sum.prepaid > 0"> · 预收 {{ usd(sum.prepaid) }}</template></div></div>
        </section>

        <section class="sec tabs-sec">
          <ElTabs v-model="tab">
            <ElTabPane :label="`订单记录（${orders.length}）`" name="orders">
              <ElTable :data="orders" size="small" max-height="360" empty-text="还没有订单" class="clk" @row-click="(o) => goOrder(o.no)">
                <ElTableColumn prop="no" label="订单编号" min-width="150" />
                <ElTableColumn prop="time" label="下单时间" width="160" />
                <ElTableColumn label="件数" width="70" align="right"><template #default="{ row }">{{ orderQty(row) }}</template></ElTableColumn>
                <ElTableColumn label="金额" width="110" align="right"><template #default="{ row }">¥{{ fmt(row.amount) }}</template></ElTableColumn>
                <ElTableColumn label="状态" width="90" align="center">
                  <template #default="{ row }"><ElTag size="small" :type="ORDER_STATUS[row.status]?.type" :effect="ORDER_STATUS[row.status]?.effect || 'light'">{{ ORDER_STATUS[row.status]?.text }}</ElTag></template>
                </ElTableColumn>
                <ElTableColumn width="60" align="center"><template #default><span class="link">查看</span></template></ElTableColumn>
              </ElTable>
            </ElTabPane>
            <ElTabPane :label="`账单往来（${ledger.length}）`" name="ledger">
              <div class="tip mb">美元记账。账单在订单审核通过时生成；余额 = 当时还欠多少（负数 = 预收）。<a class="link" @click="goFinance">去财务对账</a></div>
              <ElTable :data="ledger" size="small" max-height="360" empty-text="还没有账单和收款">
                <ElTableColumn prop="time" label="时间" width="160" />
                <ElTableColumn label="类型" width="70" align="center">
                  <template #default="{ row }"><ElTag size="small" :type="KIND[row.kind].tag" effect="plain">{{ KIND[row.kind].text }}</ElTag></template>
                </ElTableColumn>
                <ElTableColumn prop="text" label="内容" min-width="170" show-overflow-tooltip />
                <ElTableColumn label="应收" width="96" align="right"><template #default="{ row }"><span v-if="row.debit">{{ usd(row.debit) }}</span></template></ElTableColumn>
                <ElTableColumn label="已收" width="96" align="right"><template #default="{ row }"><span v-if="row.credit" class="green">{{ usd(row.credit) }}</span></template></ElTableColumn>
                <ElTableColumn label="余额" width="100" align="right"><template #default="{ row }"><b :class="{ red: row.balance > 0 }">{{ usd(row.balance) }}</b></template></ElTableColumn>
              </ElTable>
            </ElTabPane>
            <ElTabPane :label="`限定商品（${limited.length}）`" name="limited">
              <div class="tip mb">「全部客户可见」的商品不列在这里，只列这个客户单独或通过分组能看到的专供 / 保密商品</div>
              <ElTable :data="limited.slice(0, SHOW)" size="small" empty-text="没有专供 / 保密商品">
                <ElTableColumn prop="code" label="货号" width="120" />
                <ElTableColumn prop="name" label="名称" min-width="200" show-overflow-tooltip />
                <ElTableColumn label="为什么能看到" width="160"><template #default="{ row }">{{ reasonFor(qf.s, c, row) }}</template></ElTableColumn>
                <ElTableColumn label="上架" width="60" align="center"><template #default="{ row }">{{ row.onShelf ? '是' : '否' }}</template></ElTableColumn>
              </ElTable>
              <div v-if="limited.length > SHOW" class="more"><ElButton link type="primary" @click="emit('side', 'limited', c)">查看全部 {{ limited.length }} 个 →</ElButton></div>
            </ElTabPane>
            <ElTabPane :label="`状态记录（${(c.stateLogs || []).length}）`" name="logs">
              <ElTimeline v-if="(c.stateLogs || []).length" class="tl">
                <ElTimelineItem v-for="(l, i) in c.stateLogs" :key="i" :timestamp="`${l.time} · ${l.by}`" placement="top">
                  {{ stateLabel(l.from) }} → <b>{{ stateLabel(l.to) }}</b><span v-if="l.reason" class="reason">原因：{{ l.reason }}</span>
                </ElTimelineItem>
              </ElTimeline>
              <ElEmpty v-else description="账户状态还没改过" :image-size="72" />
            </ElTabPane>
          </ElTabs>
        </section>
      </main>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed } from 'vue'
  import { useRouter } from 'vue-router'
  import { useQfStore, ORDER_STATUS } from '@/store/modules/qfDemo'
  import { customerSummary, customerLedger, usd } from '../../../../../shared/qfFinance.js'
  import { orderQty } from '../../../../../shared/qfOrder.js'
  import { ACCOUNT_STATES, stateOf, stateLabel } from '../../../../../shared/qfAccountState.js'
  import { limitedFor, reasonFor } from './limited'

  const emit = defineEmits(['edit', 'side'])
  const qf = useQfStore()
  const router = useRouter()
  const edit = computed(() => qf.can('customer'))
  const SHOW = 5 // 限定商品先列 5 个，多了点「查看全部」开小抽屉
  const KIND = { bill: { text: '账单', tag: 'warning' }, pay: { text: '收款', tag: 'success' }, writeoff: { text: '销账', tag: 'info' } }
  // 进行中 = 还没发货完、没取消 / 驳回的
  const ONGOING = ['pending', 'approved', 'partial', 'shipped']

  const show = ref(false)
  const id = ref(null)
  const tab = ref('orders')
  // 按 id 取最新的客户对象：弹窗改完、两端同步后抽屉里马上跟着变
  const c = computed(() => qf.s.customers.find((x) => x.id === id.value) || null)
  const stTag = computed(() => ACCOUNT_STATES.find((s) => s.value === stateOf(c.value))?.tag)
  const levelText = (l) => (l === 'vip' ? 'VIP 会员' : '普通会员')
  const groupNames = computed(() => (qf.s.customerGroups || []).filter((g) => (c.value?.groups || []).includes(g.id)).map((g) => g.name).join('、'))
  const orders = computed(() => (qf.s.orders || []).filter((o) => o.account === c.value?.account).sort((a, b) => String(b.time).localeCompare(String(a.time))))
  const ongoing = computed(() => orders.value.filter((o) => ONGOING.includes(o.status)).length)
  const sum = computed(() => customerSummary(qf.s, c.value?.account))
  const ledger = computed(() => (c.value ? customerLedger(qf.s, c.value.account) : []))
  const limited = computed(() => (c.value ? limitedFor(qf.s, c.value) : []))
  const libCnt = computed(() => (qf.s.lib?.[c.value?.account] || []).length)
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

  const goOrder = (no) => router.push(`/order/detail/${no}`)
  const goFinance = () => router.push('/finance')

  /**
   * 打开详情
   * @param row 客户
   */
  const open = (row) => {
    id.value = row.id
    tab.value = 'orders'
    show.value = true
  }
  defineExpose({ open })
</script>

<style scoped>
  :deep(.qf-drawer.el-drawer) { max-width: calc(100vw - 24px); }
  .qf-drawer :deep(.el-drawer__body) { padding: 0; background: var(--qf-bg-page); }
  .drawer-hd { display: flex; align-items: center; justify-content: space-between; gap: var(--qf-sp-3); height: 68px; padding: 0 var(--qf-sp-5); border-bottom: 1px solid var(--qf-divider); background: var(--qf-bg-card); }
  .hd-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .hd-txt { min-width: 0; }
  .title { margin: 0; overflow: hidden; color: var(--ui-text); font-size: 16px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .hd-sub { margin-top: 2px; color: var(--ui-tertiary); font-size: 12px; }
  .hd-ops { display: flex; align-items: center; gap: 12px; flex: none; }
  .close { font-size: 16px; }
  .drawer-bd { display: flex; flex-direction: column; gap: 12px; height: calc(100% - 68px); padding: 16px 20px 24px; overflow-y: auto; box-sizing: border-box; }
  /* 抽屉内分组：底色上的白卡，圆角 8 无描边（UI 规范 V3 5.7） */
  .sec { padding: var(--qf-sp-4) 20px; border-radius: var(--qf-r-block); background: var(--qf-bg-card); }
  .sec-title { margin-bottom: 12px; color: var(--ui-text); font-size: 14px; font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; }
  /* 可修改的四项单独一组，用分割线和上面的只读信息分开 */
  .grid.set { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 14px; padding-top: 14px; border-top: 1px dashed var(--ui-border); }
  .kv { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .k { color: var(--ui-tertiary); font-size: 12px; }
  .v { display: flex; align-items: center; gap: 8px; overflow-wrap: anywhere; color: var(--ui-text); font-size: 13px; line-height: 20px; }
  .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); overflow: hidden; border-radius: var(--qf-r-block); background: var(--qf-bg-card); }
  .stat { padding: 14px 16px; cursor: pointer; }
  .stat + .stat { border-left: 1px solid var(--ui-divider); }
  .stat:hover { background: var(--el-fill-color-lighter); }
  .s-v { color: var(--ui-text); font-size: 20px; font-weight: 600; line-height: 28px; }
  .s-v small { font-size: 12px; font-weight: 400; color: var(--ui-tertiary); }
  .s-k { margin-top: 2px; color: var(--ui-tertiary); font-size: 12px; }
  .tabs-sec { padding-top: 4px; }
  .tip { color: var(--ui-tertiary); font-size: 12px; line-height: 18px; }
  .mb { margin-bottom: 10px; }
  .link { color: var(--el-color-primary); cursor: pointer; }
  .clk :deep(.el-table__row) { cursor: pointer; }
  .red { color: var(--el-color-danger); }
  .green { color: var(--el-color-success); }
  .more { margin-top: 10px; text-align: right; }
  .tl { padding: 8px 4px 0; }
  .reason { margin-left: 12px; color: var(--ui-tertiary); font-size: 12px; }
</style>

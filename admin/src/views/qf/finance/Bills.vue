<!--
  财务对账 · 账单（批次账单，功能点 80）：一张审核通过的订单 = 一笔账单
  显示人民币订单金额、锁定汇率、美元账单金额、已付、未付、状态；展开看这张账单的核销记录
-->
<template>
  <div class="fin-pane">
    <div class="f-bar fix">
      <ElForm inline>
        <ElFormItem label="客户">
          <ElSelect v-model="who" clearable filterable placeholder="全部客户" style="width: 220px">
            <ElOption v-for="c in custs" :key="c.account" :label="c.company" :value="c.account" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="状态">
          <ElRadioGroup v-model="st">
            <ElRadioButton value="open">未结清</ElRadioButton>
            <ElRadioButton value="all">全部</ElRadioButton>
            <ElRadioButton value="paid">已结清</ElRadioButton>
            <ElRadioButton value="void">已作废</ElRadioButton>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="关键词"><ElInput v-model="kw" placeholder="订单编号" clearable style="width: 180px" /></ElFormItem>
      </ElForm>
      <div class="f-ops"><ElButton @click="exportXlsx">导出 Excel</ElButton></div>
    </div>
    <div class="tbl-box">
    <!-- row-key 要指到 o.no：行数据是 { o, pays, ... }，没有顶层 no（12-07 修：原来写 no 取不到，点一行全表展开） -->
    <ElTable ref="tbl" :data="list" border height="100%" row-key="o.no" empty-text="没有符合条件的账单">
      <!-- 展开：这张账单被哪些收款 / 销账抵了 -->
      <ElTableColumn type="expand" width="36">
        <template #default="{ row }">
          <div class="exp">
            <div v-if="!row.pays.length" class="muted">还没有收款核销到这张账单</div>
            <div v-for="p in row.pays" :key="p.no" class="exp-r">
              <ElTag size="small" :type="p.kind === 'writeoff' ? 'warning' : 'success'">{{ p.kind === 'writeoff' ? '销账' : '收款' }}</ElTag>
              <span>{{ p.no }}</span><span class="muted">{{ p.date }} · {{ p.method || p.note }}</span><b>{{ usd(p.amt) }}</b>
            </div>
            <div v-if="row.o.bill.void && row.o.bill.released?.length" class="muted">作废时退回预收的收款：{{ row.o.bill.released.join('、') }}</div>
          </div>
        </template>
      </ElTableColumn>
      <ElTableColumn label="账单（订单编号）" width="170">
        <template #default="{ row }"><a class="link" @click="router.push(`/order/detail/${row.o.no}`)">{{ row.o.no }}</a><div class="muted">{{ row.o.bill.time.slice(0, 10) }}</div></template>
      </ElTableColumn>
      <ElTableColumn label="客户" min-width="170"><template #default="{ row }">{{ row.o.company }}</template></ElTableColumn>
      <ElTableColumn label="订单金额" width="120" align="right"><template #default="{ row }">¥{{ fmt(row.o.amount) }}<div class="muted">汇率 {{ row.o.bill.rate }}</div></template></ElTableColumn>
      <ElTableColumn label="账单金额" width="120" align="right"><template #default="{ row }"><b>{{ usd(row.o.bill.usd) }}</b></template></ElTableColumn>
      <ElTableColumn label="已付" width="110" align="right"><template #default="{ row }"><span class="ok">{{ usd(row.paid) }}</span></template></ElTableColumn>
      <ElTableColumn label="未付" width="110" align="right"><template #default="{ row }"><b :class="{ bad: row.due }">{{ usd(row.due) }}</b></template></ElTableColumn>
      <ElTableColumn label="状态" width="100" align="center"><template #default="{ row }"><ElTag size="small" :type="BILL_STATE[row.state].type">{{ BILL_STATE[row.state].text }}</ElTag></template></ElTableColumn>
      <!-- 订单状态用和订单列表一样的彩色标签（12-07，原来灰字和账单状态分不清） -->
      <ElTableColumn label="订单状态" width="96" align="center">
        <template #default="{ row }"><ElTag size="small" :type="ORDER_STATUS[row.o.status].type" :effect="ORDER_STATUS[row.o.status].effect || 'light'">{{ ORDER_STATUS[row.o.status].text }}</ElTag></template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="130" align="center">
        <template #default="{ row }">
          <template v-if="row.due && qf.can('finance')">
            <ElButton link type="primary" @click="emit('pay', { account: row.o.account, bill: row.o.no })">收款</ElButton>
            <ElButton link type="warning" @click="emit('pay', { account: row.o.account, bill: row.o.no, kind: 'writeoff' })">销账</ElButton>
          </template>
          <!-- 已结清 / 作废的不再空着：点「查看」展开收款记录 -->
          <ElButton v-else link type="primary" @click="tbl.toggleRowExpansion(row)">查看</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    </div>
    <div class="tip fix">账单在订单审核通过时生成，按当时汇率把人民币换成美元并锁定。改单、结束剩余后金额按锁定汇率重算；订单取消 / 驳回 / 退回待审核时作废，已收的钱退回客户的预收余额。</div>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 批次账单列表 + 导出
  import { ref, computed, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import * as XLSX from 'xlsx'
  import { useQfStore, ORDER_STATUS } from '@/store/modules/qfDemo'
  import { billInfo, BILL_STATE, usd } from '../../../../../shared/qfFinance.js'

  const props = defineProps({ account: { type: String, default: '' } })
  const emit = defineEmits(['pay'])
  const qf = useQfStore()
  const router = useRouter()
  const tbl = ref()
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const who = ref(props.account)
  watch(() => props.account, (v) => (who.value = v))
  const st = ref('open')
  const kw = ref('')
  const custs = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))

  // 账单行：o 订单、usd/paid/due/state 来自 billInfo、pays 抵到这张账单的收款
  const list = computed(() =>
    qf.s.orders
      .filter((o) => o.bill && (!who.value || o.account === who.value) && (!kw.value.trim() || o.no.includes(kw.value.trim())))
      .map((o) => {
        const pays = (qf.s.payments || []).filter((p) => !p.void).flatMap((p) => (p.allocs || []).filter((x) => x.no === o.no).map((x) => ({ ...p, amt: x.usd })))
        return { o, pays, ...billInfo(qf.s, o) }
      })
      .filter((r) => st.value === 'all' || (st.value === 'open' ? ['unpaid', 'part', 'over'].includes(r.state) : r.state === st.value))
      .sort((a, b) => String(b.o.bill.time).localeCompare(String(a.o.bill.time)))
  )

  // 账单明细导出（功能点 84）：按当前筛选
  const exportXlsx = () => {
    const head = ['订单编号', '账单日期', '客户', '账号', '订单金额(CNY)', '汇率', '账单金额(USD)', '已付(USD)', '未付(USD)', '账单状态', '订单状态']
    const rows = list.value.map((r) => [r.o.no, r.o.bill.time.slice(0, 10), r.o.company, r.o.account, r.o.amount, r.o.bill.rate, r.o.bill.usd, r.paid, r.due, BILL_STATE[r.state].text, ORDER_STATUS[r.o.status].text])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...rows]), '账单明细')
    XLSX.writeFile(wb, `账单明细_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }
</script>

<style scoped>
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .ok { color: var(--el-color-success); }
  .bad { color: var(--el-color-danger); }
  .link { color: var(--el-color-primary); cursor: pointer; }
  .link:hover { text-decoration: underline; }
  .exp { padding: 4px 48px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
  .exp-r { display: flex; align-items: center; gap: 12px; }
</style>

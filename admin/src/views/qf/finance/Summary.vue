<!--
  财务对账 · 客户欠款：每个已通过客户一行，累计应收 / 已收款 / 销账 / 未付欠款 / 预收余额 / 授信额度
  点数字进账单、月度对账单；财务可以直接登记收款
-->
<template>
  <div>
    <ElForm inline>
      <ElFormItem label="客户"><ElInput v-model="kw" placeholder="公司名 / 账号" clearable style="width: 220px" /></ElFormItem>
      <ElFormItem><ElCheckbox v-model="onlyDue">只看有欠款的</ElCheckbox></ElFormItem>
      <ElFormItem><ElButton @click="exportXlsx">导出 Excel</ElButton></ElFormItem>
    </ElForm>
    <ElTable :data="list" border :default-sort="{ prop: 'due', order: 'descending' }" empty-text="没有符合条件的客户">
      <ElTableColumn label="客户" min-width="200">
        <template #default="{ row }">
          <div class="c-name">{{ row.c.company }}</div>
          <div class="muted">{{ row.c.account }} · {{ row.c.country }}</div>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="billed" label="累计应收" width="120" align="right" sortable><template #default="{ row }">{{ usd(row.billed) }}</template></ElTableColumn>
      <ElTableColumn prop="paid" label="已收款" width="120" align="right" sortable><template #default="{ row }"><span class="ok">{{ usd(row.paid) }}</span></template></ElTableColumn>
      <ElTableColumn label="销账" width="100" align="right"><template #default="{ row }">{{ row.writeoff ? usd(row.writeoff) : '—' }}</template></ElTableColumn>
      <ElTableColumn prop="due" label="未付欠款" width="130" align="right" sortable>
        <template #default="{ row }">
          <a v-if="row.due" class="link bad" @click="emit('bills', row.c.account)">{{ usd(row.due) }}</a>
          <span v-else class="muted">$0.00</span>
          <div v-if="row.open" class="muted">{{ row.open }} 张未结清</div>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="prepaid" label="预收余额" width="110" align="right" sortable><template #default="{ row }">{{ row.prepaid ? usd(row.prepaid) : '—' }}</template></ElTableColumn>
      <!-- 授信额度是人民币（客户管理里设的），占用按未付欠款折回人民币算 -->
      <ElTableColumn label="授信额度（人民币）" width="160" align="right">
        <template #default="{ row }">
          <template v-if="row.c.creditLimit > 0">
            <div>¥{{ fmt(row.c.creditLimit) }}</div>
            <div class="muted" :class="{ bad: row.used > row.c.creditLimit }">已占用 ¥{{ fmt(row.used) }}</div>
          </template>
          <span v-else class="muted">不限额</span>
        </template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="200" align="center">
        <template #default="{ row }">
          <ElButton v-if="qf.can('finance')" link type="primary" @click="emit('pay', { account: row.c.account })">登记收款</ElButton>
          <ElButton link type="primary" @click="emit('bills', row.c.account)">账单</ElButton>
          <ElButton link type="primary" @click="emit('month', row.c.account)">对账单</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 客户欠款汇总
  import { ref, computed } from 'vue'
  import * as XLSX from 'xlsx'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { customerSummary, usd } from '../../../../../shared/qfFinance.js'
  import { accountSummary } from '../../../../../shared/qfCredit.js'

  const emit = defineEmits(['bills', 'month', 'pay'])
  const qf = useQfStore()
  const kw = ref('')
  const onlyDue = ref(false)
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

  // 每个已通过客户的汇总；used = 授信额度占用（人民币，按未付）
  const list = computed(() => {
    const k = kw.value.trim().toLowerCase()
    return qf.s.customers
      .filter((c) => c.status === 'approved')
      .filter((c) => !k || c.company.toLowerCase().includes(k) || String(c.account).includes(k))
      .map((c) => ({ c, ...customerSummary(qf.s, c.account), used: accountSummary(qf.s.orders, c.account, { st: qf.s }).used }))
      .filter((r) => !onlyDue.value || r.due > 0)
  })

  // 导出当前列表
  const exportXlsx = () => {
    const head = ['客户', '账号', '国家', '累计应收(USD)', '已收款(USD)', '销账(USD)', '未付欠款(USD)', '未结清账单数', '预收余额(USD)', '授信额度(CNY)', '额度占用(CNY)']
    const rows = list.value.map((r) => [r.c.company, r.c.account, r.c.country, r.billed, r.paid, r.writeoff, r.due, r.open, r.prepaid, r.c.creditLimit || '不限额', r.used])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...rows]), '客户欠款')
    XLSX.writeFile(wb, `客户欠款汇总_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }
</script>

<style scoped>
  .c-name { font-weight: 600; }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .ok { color: var(--el-color-success); }
  .bad { color: var(--el-color-danger); }
  .link { cursor: pointer; font-weight: 600; }
  .link:hover { text-decoration: underline; }
</style>

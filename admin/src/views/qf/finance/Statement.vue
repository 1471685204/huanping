<!--
  财务对账 · 月度对账单（功能点 81，12-05 用户定按自然月）：选客户 + 月份
  期初欠款 + 本月账单 − 本月收款 − 本月销账 = 期末欠款；下面按时间列明细和每笔后的余额；可导出 Excel 发给客户核对
-->
<template>
  <div>
    <ElForm inline>
      <ElFormItem label="客户">
        <ElSelect v-model="who" filterable placeholder="请选择客户" style="width: 240px">
          <ElOption v-for="c in custs" :key="c.account" :label="c.company" :value="c.account" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="月份">
        <ElSelect v-model="month" style="width: 130px"><ElOption v-for="m in months" :key="m" :label="m" :value="m" /></ElSelect>
      </ElFormItem>
      <ElFormItem><ElButton :disabled="!who" @click="exportXlsx">导出 Excel</ElButton></ElFormItem>
    </ElForm>
    <ElEmpty v-if="!who" description="先选一个客户" />
    <template v-else>
      <div class="head">
        <div class="h-t">{{ cust?.company }} · {{ month }} 对账单</div>
        <div class="muted">{{ cust?.account }} · {{ cust?.country }} · 币种 美元（USD）</div>
      </div>
      <!-- 期初 + 账单 − 收款 − 销账 = 期末 -->
      <div class="calc">
        <div><span class="k">期初欠款</span><b>{{ usd(sm.open) }}</b></div>
        <span class="op">+</span>
        <div><span class="k">本月账单</span><b>{{ usd(sm.billed) }}</b></div>
        <span class="op">−</span>
        <div><span class="k">本月收款</span><b class="ok">{{ usd(sm.paid) }}</b></div>
        <span class="op">−</span>
        <div><span class="k">本月销账</span><b>{{ usd(sm.writeoff) }}</b></div>
        <span class="op">=</span>
        <div><span class="k">{{ sm.close < 0 ? '期末预收' : '期末欠款' }}</span><b :class="sm.close > 0 ? 'bad' : 'ok'">{{ usd(Math.abs(sm.close)) }}</b></div>
      </div>
      <ElTable :data="sm.rows" border size="small" empty-text="这个月没有账单和收款">
        <ElTableColumn label="日期" width="110"><template #default="{ row }">{{ String(row.time).slice(0, 10) }}</template></ElTableColumn>
        <ElTableColumn label="类型" width="70" align="center"><template #default="{ row }">{{ KIND[row.kind] }}</template></ElTableColumn>
        <ElTableColumn label="摘要" min-width="240">
          <template #default="{ row }">{{ row.text }}<span v-if="row.kind === 'bill'" class="muted">（¥{{ fmt(row.cny) }} ÷ {{ row.rate }}）</span></template>
        </ElTableColumn>
        <ElTableColumn label="应收（借）" width="120" align="right"><template #default="{ row }">{{ row.debit ? usd(row.debit) : '' }}</template></ElTableColumn>
        <ElTableColumn label="已收（贷）" width="120" align="right"><template #default="{ row }"><span class="ok">{{ row.credit ? usd(row.credit) : '' }}</span></template></ElTableColumn>
        <ElTableColumn label="余额" width="120" align="right"><template #default="{ row }"><b>{{ usd(row.balance) }}</b></template></ElTableColumn>
      </ElTable>
      <div class="tip">账单按审核通过日期算月份，收款、销账按到账日期算月份；已作废的不算。余额为负表示客户有预收。</div>
    </template>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 月度对账单
  import { ref, computed, watch } from 'vue'
  import * as XLSX from 'xlsx'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { monthStatement, monthsOf, usd } from '../../../../../shared/qfFinance.js'

  const props = defineProps({ account: { type: String, default: '' } })
  const qf = useQfStore()
  const KIND = { bill: '账单', pay: '收款', writeoff: '销账' }
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const custs = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  const who = ref(props.account || custs.value[0]?.account || '')
  watch(() => props.account, (v) => v && (who.value = v))
  const cust = computed(() => custs.value.find((c) => c.account === who.value))
  const months = computed(() => monthsOf(qf.s, who.value))
  const month = ref(months.value[0])
  // 换客户后，当前月份不在列表里就跳到最近一个月
  watch(months, (ms) => { if (!ms.includes(month.value)) month.value = ms[0] })
  const sm = computed(() => monthStatement(qf.s, who.value, month.value))

  // 导出：上面写客户、月份、期初期末，下面是明细
  const exportXlsx = () => {
    const s = sm.value
    const aoa = [
      [`奇峰机动车零部件（广州）有限公司 对账单（Statement of Account）`],
      [`客户：${cust.value?.company}（${who.value}）`, '', `月份：${month.value}`, '', '币种：USD'],
      ['期初欠款', s.open, '本月账单', s.billed, '本月收款', s.paid, '本月销账', s.writeoff, '期末欠款', s.close],
      [],
      ['日期', '类型', '摘要', '应收(借)', '已收(贷)', '余额'],
      ...s.rows.map((r) => [String(r.time).slice(0, 10), KIND[r.kind], r.text, r.debit || '', r.credit || '', r.balance])
    ]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), month.value)
    XLSX.writeFile(wb, `对账单_${cust.value?.company}_${month.value}.xlsx`)
  }
</script>

<style scoped>
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .ok { color: var(--el-color-success); }
  .bad { color: var(--el-color-danger); }
  .head { margin-bottom: 12px; }
  .h-t { font-size: 15px; font-weight: 600; }
  .calc { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 12px 16px; margin-bottom: 12px; border-radius: 6px; background: var(--el-fill-color-lighter); }
  .calc > div { display: flex; flex-direction: column; gap: 2px; }
  .calc .k { font-size: 12px; color: var(--el-text-color-secondary); }
  .calc b { font-size: 16px; }
  .op { font-size: 18px; color: var(--el-text-color-placeholder); }
  .tip { margin-top: 10px; font-size: 12px; color: var(--el-text-color-secondary); }
</style>

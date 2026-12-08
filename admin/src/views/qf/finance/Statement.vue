<!--
  财务对账 · 月度对账单（功能点 81，12-05 用户定按自然月）：选客户 + 月份
  期初欠款 + 本月账单 − 本月收款 − 本月销账 = 期末欠款；下面按时间列明细和每笔后的余额；可导出 Excel 发给客户核对
-->
<template>
  <div class="fin-pane">
    <div class="f-bar fix">
      <ElForm inline>
        <ElFormItem label="客户">
          <ElSelect v-model="who" filterable placeholder="请选择客户" style="width: 240px">
            <ElOption v-for="c in custs" :key="c.account" :label="c.company" :value="c.account" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="月份">
          <ElSelect v-model="month" style="width: 130px"><ElOption v-for="m in months" :key="m" :label="m" :value="m" /></ElSelect>
        </ElFormItem>
      </ElForm>
      <div class="f-ops"><ElButton :disabled="!who" @click="exportXlsx">导出 Excel</ElButton></div>
    </div>
    <ElEmpty v-if="!who" description="还没有审核通过的客户" />
    <template v-else>
      <!-- 12-07 用户：太挤。抬头和算式合成一块「对账单概要」，算式五格铺满整行、等宽，结果格单独底色 -->
      <section class="sum fix">
        <div class="head">
          <div>
            <div class="h-t">{{ cust?.company }}<span class="h-m">{{ monthText }} 对账单</span></div>
            <div class="h-sub">{{ cust?.account }}<i>·</i>{{ cust?.country }}<i>·</i>币种 美元（USD）</div>
          </div>
          <div class="h-cnt">本月 {{ sm.rows.length }} 笔往来</div>
        </div>
        <!-- 期初 + 账单 − 收款 − 销账 = 期末 -->
        <div class="calc">
          <div class="cell"><div class="k">期初欠款</div><div class="n">{{ usd(sm.open) }}</div></div>
          <div class="op">+</div>
          <div class="cell"><div class="k">本月账单</div><div class="n">{{ usd(sm.billed) }}</div></div>
          <div class="op">−</div>
          <div class="cell"><div class="k">本月收款</div><div class="n ok">{{ usd(sm.paid) }}</div></div>
          <div class="op">−</div>
          <div class="cell"><div class="k">本月销账</div><div class="n">{{ usd(sm.writeoff) }}</div></div>
          <div class="op">=</div>
          <div class="cell res" :class="sm.close > 0 ? 'due' : 'pre'">
            <div class="k">{{ sm.close < 0 ? '期末预收' : '期末欠款' }}</div><div class="n">{{ usd(Math.abs(sm.close)) }}</div>
          </div>
        </div>
      </section>
      <div class="sec-t fix">往来明细</div>
      <div class="tbl-box">
      <ElTable :data="sm.rows" border height="100%" class="st-tb">
        <ElTableColumn label="日期" width="130"><template #default="{ row }">{{ String(row.time).slice(0, 10) }}</template></ElTableColumn>
        <ElTableColumn label="类型" width="90" align="center">
          <template #default="{ row }"><ElTag size="small" :type="KIND_TAG[row.kind]" effect="light">{{ KIND[row.kind] }}</ElTag></template>
        </ElTableColumn>
        <ElTableColumn label="摘要" min-width="280">
          <template #default="{ row }">
            <div>{{ row.text }}</div>
            <div v-if="row.kind === 'bill'" class="muted">订单 ¥{{ fmt(row.cny) }} ÷ 汇率 {{ row.rate }}</div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="应收（借）" width="150" align="right" header-align="right"><template #default="{ row }"><span class="num">{{ row.debit ? usd(row.debit) : '' }}</span></template></ElTableColumn>
        <ElTableColumn label="已收（贷）" width="150" align="right" header-align="right"><template #default="{ row }"><span class="num ok">{{ row.credit ? usd(row.credit) : '' }}</span></template></ElTableColumn>
        <ElTableColumn label="余额" width="150" align="right" header-align="right"><template #default="{ row }"><b class="num">{{ usd(row.balance) }}</b></template></ElTableColumn>
        <!-- 没往来时说清楚为什么期末 = 期初，不只是一句「没有数据」 -->
        <template #empty>
          <div class="empty">
            <div>{{ monthText }}没有新账单，也没有收款或销账</div>
            <div class="muted">所以期末欠款 = 期初欠款 {{ usd(sm.open) }}，可以切换月份看其它月</div>
          </div>
        </template>
      </ElTable>
      </div>
      <div class="tip fix">账单按审核通过日期算月份，收款、销账按到账日期算月份；已作废的不算。余额为负表示客户有预收。</div>
    </template>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 月度对账单
  import { ref, computed, watch } from 'vue'
  import * as XLSX from 'xlsx'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { monthStatement, monthsOf, customerSummary, usd } from '../../../../../shared/qfFinance.js'

  const props = defineProps({ account: { type: String, default: '' } })
  const qf = useQfStore()
  const KIND = { bill: '账单', pay: '收款', writeoff: '销账' }
  const KIND_TAG = { bill: 'warning', pay: 'success', writeoff: 'info' }
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const custs = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  // 默认选欠款最多的客户（12-07：进来就有内容，不用先选）；从客户欠款点过来带了客户就用它
  const topDue = () =>
    custs.value.map((c) => ({ a: c.account, due: customerSummary(qf.s, c.account).due })).sort((x, y) => y.due - x.due)[0]?.a || ''
  const who = ref(props.account || topDue())
  // 刚进页面数据还没同步到时没有客户，同步到后补上
  watch(custs, (cs) => { if (!who.value && cs.length) who.value = topDue() })
  watch(() => props.account, (v) => v && (who.value = v))
  const cust = computed(() => custs.value.find((c) => c.account === who.value))
  const months = computed(() => monthsOf(qf.s, who.value))
  const month = ref(months.value[0])
  // 换客户后，当前月份不在列表里就跳到最近一个月
  watch(months, (ms) => { if (!ms.includes(month.value)) month.value = ms[0] })
  const sm = computed(() => monthStatement(qf.s, who.value, month.value))
  // 「2026-12」显示成「2026 年 12 月」
  const monthText = computed(() => (month.value ? `${month.value.slice(0, 4)} 年 ${Number(month.value.slice(5, 7))} 月` : ''))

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
  /* 对账单概要（12-07 用户：太挤、分不清）：抬头 + 算式合成一块，描边分开；算式五格等宽铺满整行 */
  .sum { margin-bottom: var(--qf-sp-4); border: 1px solid var(--qf-divider); border-radius: var(--qf-r-block); background: var(--qf-bg-card); }
  .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--ui-divider); }
  .h-t { color: var(--ui-text); font-size: 16px; font-weight: 600; line-height: 24px; }
  .h-m { margin-left: 10px; color: var(--ui-secondary); font-size: 14px; font-weight: 500; }
  .h-sub { margin-top: 2px; color: var(--ui-tertiary); font-size: 12px; }
  .h-sub i { margin: 0 6px; font-style: normal; color: var(--ui-border); }
  .h-cnt { flex: none; color: var(--ui-tertiary); font-size: 12px; }
  .calc { display: grid; grid-template-columns: 1fr 32px 1fr 32px 1fr 32px 1fr 32px 1.2fr; align-items: stretch; padding: 16px 20px; }
  .cell { display: flex; flex-direction: column; justify-content: center; gap: 6px; padding: 10px 14px; border-radius: 4px; background: var(--el-fill-color-lighter); }
  .cell .k { color: var(--ui-tertiary); font-size: 12px; }
  .cell .n { color: var(--ui-text); font-size: 20px; font-weight: 600; line-height: 28px; font-variant-numeric: tabular-nums; }
  .cell .n.ok { color: var(--el-color-success); }
  /* 结果格：欠款红、预收或结清绿，用浅底色和其它四格分开 */
  .cell.res.due { background: var(--el-color-danger-light-9); }
  .cell.res.due .n { color: var(--el-color-danger); }
  .cell.res.pre { background: var(--el-color-success-light-9); }
  .cell.res.pre .n { color: var(--el-color-success); }
  .op { display: flex; align-items: center; justify-content: center; color: var(--ui-tertiary); font-size: 18px; }
  .sec-t { margin-bottom: 8px; color: var(--ui-text); font-size: 14px; font-weight: 600; }
  /* 明细：默认行高，金额等宽右对齐 */
  .num { font-variant-numeric: tabular-nums; }
  .empty { padding: 24px 0; line-height: 24px; color: var(--ui-secondary); font-size: 13px; }
</style>

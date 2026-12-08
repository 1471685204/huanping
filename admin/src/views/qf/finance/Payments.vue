<!--
  财务对账 · 收款记录（功能点 82 手动对账、销账）：财务登记的每笔收款 / 销账
  显示金额、抵了哪几张账单、还剩多少预收；可改核销、作废（登记错了）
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
        <ElFormItem><ElCheckbox v-model="showVoid">显示已作废</ElCheckbox></ElFormItem>
      </ElForm>
      <!-- 12-07：按钮挪到右边，和其他页签的「导出」在同一个位置 -->
      <div v-if="qf.can('finance')" class="f-ops">
        <ElButton type="warning" plain @click="emit('pay', { account: who, kind: 'writeoff' })">销账</ElButton>
        <ElButton type="primary" @click="emit('pay', { account: who })">登记收款</ElButton>
      </div>
    </div>
    <div class="tbl-box">
    <ElTable :data="list" border height="100%" empty-text="还没有收款记录" :row-class-name="({ row }) => (row.void ? 'row-void' : '')">
      <ElTableColumn label="收款编号" width="160"><template #default="{ row }">{{ row.no }}<div class="muted">登记 {{ row.time.slice(0, 16) }} · {{ row.by }}</div></template></ElTableColumn>
      <ElTableColumn label="类型" width="70" align="center">
        <template #default="{ row }"><ElTag size="small" :type="row.kind === 'writeoff' ? 'warning' : 'success'">{{ row.kind === 'writeoff' ? '销账' : '收款' }}</ElTag></template>
      </ElTableColumn>
      <ElTableColumn label="客户" min-width="160"><template #default="{ row }">{{ nameOf(row.account) }}</template></ElTableColumn>
      <ElTableColumn prop="date" label="到账日期" width="110" />
      <ElTableColumn label="金额" width="110" align="right"><template #default="{ row }"><b :class="{ strike: row.void }">{{ usd(row.usd) }}</b></template></ElTableColumn>
      <ElTableColumn label="方式 / 流水号 / 原因" min-width="180">
        <template #default="{ row }">
          <div>{{ row.kind === 'writeoff' ? row.note : row.method || '—' }}</div>
          <div v-if="row.ref" class="muted">流水号 {{ row.ref }}</div>
          <div v-if="row.kind !== 'writeoff' && row.note" class="muted">{{ row.note }}</div>
          <ElImage v-for="(u, k) in row.imgs || []" :key="k" :src="u" :preview-src-list="row.imgs" :initial-index="k" preview-teleported class="mini" />
        </template>
      </ElTableColumn>
      <!-- 核销到哪几张账单；没抵完的是预收 -->
      <ElTableColumn label="核销到账单" min-width="200">
        <template #default="{ row }">
          <div v-for="x in row.allocs" :key="x.no" class="al"><span>{{ x.no }}</span><span>{{ usd(x.usd) }}</span></div>
          <div v-if="!row.void && leftOfPay(row) > 0" class="al pre"><span>预收余额</span><span>{{ usd(leftOfPay(row)) }}</span></div>
          <div v-if="row.void" class="bad">已作废：{{ row.voidReason }}</div>
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="qf.can('finance')" label="操作" width="120" align="center">
        <template #default="{ row }">
          <template v-if="!row.void">
            <ElButton v-if="row.kind !== 'writeoff'" link type="primary" @click="emit('pay', { account: row.account, edit: row.id })">改核销</ElButton>
            <ElButton link type="danger" @click="del(row)">作废</ElButton>
          </template>
          <ElTag v-else size="small" type="info" effect="plain">已作废</ElTag>
        </template>
      </ElTableColumn>
    </ElTable>
    </div>
    <div class="tip fix">收款不能改金额，登记错了就作废重登（作废后它的核销一起撤掉，账单恢复未付）。销账用于电汇手续费、尾款抹零等收不回的差额，只能对应一张账单。</div>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 收款记录列表、作废
  import { ref, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { leftOfPay, usd } from '../../../../../shared/qfFinance.js'

  const props = defineProps({ account: { type: String, default: '' } })
  const emit = defineEmits(['pay'])
  const qf = useQfStore()
  const who = ref(props.account)
  watch(() => props.account, (v) => (who.value = v))
  const showVoid = ref(false)
  const custs = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  const nameOf = (a) => qf.s.customers.find((c) => c.account === a)?.company || a
  const list = computed(() => (qf.s.payments || []).filter((p) => (!who.value || p.account === who.value) && (showVoid.value || !p.void)))

  // 作废：原因必填，客户会收到「账单已调整」消息
  const del = (row) =>
    ElMessageBox.prompt(`作废后，这笔${row.kind === 'writeoff' ? '销账' : '收款'}（${usd(row.usd)}）的核销一起撤掉，对应账单恢复未付。请填写原因（客户能看到）`, `作废 ${row.no}`, { inputPattern: /\S/, inputErrorMessage: '请填写原因', type: 'warning' })
      .then(({ value }) => {
        try {
          qf.voidPayment(row.id, value)
          ElMessage.success('已作废')
        } catch (e) {
          ElMessage.error(e.message)
        }
      })
      .catch(() => {})
</script>

<style scoped>
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .bad { color: var(--el-color-danger); font-size: 12px; }
  .mini { width: 28px; height: 28px; margin: 2px 4px 0 0; border-radius: var(--qf-r-tag); }
  .al { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; }
  .al.pre { color: var(--el-color-warning); }
  /* 作废的行：整行灰底灰字、金额删除线（12-07，原来只多一行红字不明显） */
  :deep(.row-void > td) { background: var(--el-fill-color-lighter) !important; color: var(--el-text-color-placeholder); }
  :deep(.row-void .el-tag) { opacity: 0.6; }
  .strike { text-decoration: line-through; }
</style>

<!--
  页面：财务对账（功能点 80 批次账单、81 月度账单、82 手动对账销账、83 已付 / 未付 / 欠款统计、84 账单明细导出）
  12-05 用户定：付款全走线下，系统只记账；记账币种美元，审核通过时按当时汇率生成账单并锁定汇率；
  收款默认先抵最早的账单、可手改；月度对账单按自然月。计算都在 shared/qfFinance.js
-->
<template>
  <div class="page">
    <RoleBar />
    <!-- 顶部合计：全部客户的应收、已付、未付欠款、预收余额（美元） -->
    <ElRow :gutter="12" class="stat">
      <ElCol :span="6"><ElCard shadow="never"><div class="k">累计应收</div><div class="v">{{ usd(tot.billed) }}</div></ElCard></ElCol>
      <ElCol :span="6"><ElCard shadow="never"><div class="k">累计已收款</div><div class="v ok">{{ usd(tot.paid) }}</div><div v-if="tot.writeoff" class="muted">另销账 {{ usd(tot.writeoff) }}</div></ElCard></ElCol>
      <ElCol :span="6"><ElCard shadow="never"><div class="k">未付欠款</div><div class="v bad">{{ usd(tot.due) }}</div><div class="muted">{{ tot.open }} 张账单未结清</div></ElCard></ElCol>
      <ElCol :span="6"><ElCard shadow="never"><div class="k">预收余额</div><div class="v">{{ usd(tot.prepaid) }}</div><div class="muted">客户多付、还没抵账单的钱</div></ElCard></ElCol>
    </ElRow>
    <ElCard shadow="never">
      <div class="bar">
        <ElTabs v-model="tab" class="tabs">
          <ElTabPane label="客户欠款" name="sum" />
          <ElTabPane label="账单" name="bill" />
          <ElTabPane label="收款记录" name="pay" />
          <ElTabPane label="月度对账单" name="month" />
        </ElTabs>
        <!-- 美元汇率：只影响之后审核通过的订单，已生成的账单汇率不变 -->
        <div class="rate">
          <span>记账汇率 1 美元 = </span>
          <ElInputNumber v-if="rateEdit" v-model="rate" :min="0.0001" :precision="4" :controls="false" size="small" style="width: 90px" />
          <b v-else>{{ usdRateOf(qf.s) }}</b>
          <span> 人民币</span>
          <template v-if="qf.can('finance')">
            <ElButton v-if="!rateEdit" link type="primary" @click="startRate">修改</ElButton>
            <template v-else><ElButton link type="primary" @click="saveRate">保存</ElButton><ElButton link @click="rateEdit = false">取消</ElButton></template>
          </template>
          <Tip text="订单审核通过时按这个汇率把人民币金额换成美元，生成账单并锁定。改汇率只影响之后审核的订单" />
        </div>
      </div>
      <Summary v-if="tab === 'sum'" @bills="(acc) => go('bill', acc)" @month="(acc) => go('month', acc)" @pay="openPay" />
      <Bills v-else-if="tab === 'bill'" :account="acc" @pay="openPay" />
      <Payments v-else-if="tab === 'pay'" :account="acc" @pay="openPay" />
      <Statement v-else :account="acc" />
    </ElCard>
    <PayDialog v-model="pay.show" :account="pay.account" :kind="pay.kind" :bill="pay.bill" :edit="pay.edit" />
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 财务对账入口：顶部合计、四个页签、汇率设置、登记收款弹窗
  import { ref, reactive, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import RoleBar from '../RoleBar.vue'
  import Tip from '../product/Tip.vue'
  import Summary from './Summary.vue'
  import Bills from './Bills.vue'
  import Payments from './Payments.vue'
  import Statement from './Statement.vue'
  import PayDialog from './PayDialog.vue'
  import { customerSummary, usdRateOf, usd, r2 } from '../../../../../shared/qfFinance.js'

  defineOptions({ name: 'QfFinanceIndex' })
  const qf = useQfStore()
  const tab = ref('sum')
  // 从「客户欠款」点进账单 / 月度对账单时带上客户
  const acc = ref('')
  const go = (t, account) => {
    acc.value = account
    tab.value = t
  }

  // 全部已通过客户的合计
  const tot = computed(() => {
    const list = qf.s.customers.filter((c) => c.status === 'approved').map((c) => customerSummary(qf.s, c.account))
    const add = (f) => r2(list.reduce((a, x) => a + x[f], 0))
    return { billed: add('billed'), paid: add('paid'), writeoff: add('writeoff'), due: add('due'), prepaid: add('prepaid'), open: list.reduce((a, x) => a + x.open, 0) }
  })

  // 汇率设置
  const rateEdit = ref(false)
  const rate = ref(0)
  const startRate = () => {
    rate.value = usdRateOf(qf.s)
    rateEdit.value = true
  }
  const saveRate = () => {
    try {
      qf.setUsdRate(rate.value)
      rateEdit.value = false
      ElMessage.success('汇率已保存，之后审核通过的订单按新汇率生成账单')
    } catch (e) {
      ElMessage.error(e.message)
    }
  }

  /**
   * 打开登记收款弹窗
   * @param o { account 客户, kind pay|writeoff, bill 预选的账单编号, edit 要改核销的收款 id }
   */
  const pay = reactive({ show: false, account: '', kind: 'pay', bill: '', edit: '' })
  const openPay = (o = {}) => Object.assign(pay, { show: true, account: o.account || '', kind: o.kind || 'pay', bill: o.bill || '', edit: o.edit || '' })
</script>

<style scoped>
  .stat { margin-bottom: 12px; }
  .k { font-size: 13px; color: var(--el-text-color-secondary); }
  .v { font-size: 22px; font-weight: 600; margin-top: 6px; }
  .ok { color: var(--el-color-success); }
  .bad { color: var(--el-color-danger); }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; margin-top: 2px; }
  .bar { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .tabs { flex: 1; min-width: 0; }
  .rate { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--el-text-color-regular); padding-top: 8px; flex: none; }
</style>

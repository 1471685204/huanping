<!--
  页面：财务对账（功能点 80 批次账单、81 月度账单、82 手动对账销账、83 已付 / 未付 / 欠款统计、84 账单明细导出）
  12-05 用户定：付款全走线下，系统只记账；记账币种美元，审核通过时按当时汇率生成账单并锁定汇率；
  收款默认先抵最早的账单、可手改；月度对账单按自然月。计算都在 shared/qfFinance.js
-->
<template>
  <!-- 12-07 用户定：整页固定一屏高，四个页签切换时卡片高度不变，表格在框里滚动 -->
  <div class="page qf-page fill">
    <!-- 顶部合计（美元）：12-07 用户定应收、已收改成本月；未付欠款、预收余额是当前结余，点未付欠款看全部未结清账单 -->
    <div class="stat">
      <div class="st-card"><div class="k">本月应收<span class="muted">（{{ monthNo }} 月新生成的账单）</span></div><div class="v">{{ usd(mon.billed) }}</div></div>
      <div class="st-card"><div class="k">本月已收款</div><div class="v ok">{{ usd(mon.paid) }}</div><div v-if="mon.writeoff" class="muted">另销账 {{ usd(mon.writeoff) }}</div></div>
      <div class="st-card clk" @click="go('bill', '')"><div class="k">未付欠款<span class="muted">（点击看未结清账单）</span></div><div class="v bad">{{ usd(tot.due) }}</div><div class="muted">{{ tot.open }} 张账单未结清</div></div>
      <div class="st-card"><div class="k">预收余额</div><div class="v">{{ usd(tot.prepaid) }}</div><div class="muted">客户多付、还没抵账单的钱</div></div>
    </div>
    <ElCard shadow="never" class="card">
      <div class="bar fix">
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
      <!-- key 带 ver：从卡片、客户欠款跳过来时重新挂载，筛选回到默认（账单默认看未结清） -->
      <Summary v-if="tab === 'sum'" :key="`sum${ver}`" @bills="(acc) => go('bill', acc)" @month="(acc) => go('month', acc)" @pay="openPay" />
      <Bills v-else-if="tab === 'bill'" :key="`bill${ver}`" :account="acc" @pay="openPay" />
      <Payments v-else-if="tab === 'pay'" :key="`pay${ver}`" :account="acc" @pay="openPay" />
      <Statement v-else :key="`month${ver}`" :account="acc" />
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
  import Tip from '../product/Tip.vue'
  import Summary from './Summary.vue'
  import Bills from './Bills.vue'
  import Payments from './Payments.vue'
  import Statement from './Statement.vue'
  import PayDialog from './PayDialog.vue'
  import { customerSummary, monthStatement, usdRateOf, usd, r2 } from '../../../../../shared/qfFinance.js'

  defineOptions({ name: 'QfFinanceIndex' })
  const qf = useQfStore()
  const tab = ref('sum')
  // 从「客户欠款」点进账单 / 月度对账单时带上客户
  const acc = ref('')
  const ver = ref(0)
  const go = (t, account) => {
    acc.value = account
    tab.value = t
    ver.value++
  }

  const approved = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  // 当前结余：全部已通过客户的未付欠款、预收余额
  const tot = computed(() => {
    const list = approved.value.map((c) => customerSummary(qf.s, c.account))
    const add = (f) => r2(list.reduce((a, x) => a + x[f], 0))
    return { due: add('due'), prepaid: add('prepaid'), open: list.reduce((a, x) => a + x.open, 0) }
  })
  // 本月发生额（12-07 用户定）：本月新生成的账单、本月到账的收款和销账，口径同月度对账单
  const now = new Date()
  const curM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthNo = now.getMonth() + 1
  const mon = computed(() => {
    const list = approved.value.map((c) => monthStatement(qf.s, c.account, curM))
    const add = (f) => r2(list.reduce((a, x) => a + x[f], 0))
    return { billed: add('billed'), paid: add('paid'), writeoff: add('writeoff') }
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
  /* 整页固定一屏高（12-07）：卡片、页签固定，下面的页签内容铺满剩下的高度（各页签自己的表格在框里滚动） */
  .fill { height: var(--art-full-height, calc(100vh - 120px)); display: flex; flex-direction: column; gap: var(--qf-sp-4); box-sizing: border-box; }
  .card { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .card :deep(.el-card__body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .fix { flex: none; }
  /* 统计卡片（UI 规范 V3）：白卡圆角 12 无描边；「未付欠款」可点，悬停浅蓝边 */
  .stat { flex: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--qf-sp-4); }
  .st-card { padding: var(--qf-sp-4) 20px; border: 1px solid transparent; border-radius: var(--qf-r-card); background: var(--qf-bg-card); }
  .st-card.clk { cursor: pointer; }
  .st-card.clk:hover { border-color: var(--qf-primary-border); }
  .k { font-size: var(--qf-fs-sm); color: var(--qf-text-2); }
  .v { font-size: var(--qf-fs-xl); font-weight: 600; margin-top: var(--qf-sp-1); color: var(--qf-text-1); font-variant-numeric: tabular-nums; }
  .ok { color: var(--qf-success); }
  .bad { color: var(--qf-danger); }
  .muted { color: var(--qf-text-3); font-size: var(--qf-fs-xs); margin-top: 2px; }
  .bar { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .tabs { flex: 1; min-width: 0; }
  .rate { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--el-text-color-regular); padding-top: 8px; flex: none; }
  /* 页签内容（Summary / Bills / Payments / Statement）的根节点：铺满卡片剩下的高度，四个页签一样高 */
  .card :deep(.fin-pane) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .card :deep(.fin-pane > .fix) { flex: none; }
  /* 表格绝对定位铺满：行再多也不撑高卡片，只在表格里滚动，表头固定 */
  .card :deep(.fin-pane .tbl-box) { flex: 1; min-height: 200px; position: relative; }
  .card :deep(.fin-pane .tbl-box > .el-table) { position: absolute; inset: 0; }
  /* 筛选条：左边筛选，右边按钮（导出、登记收款），四个页签同一个位置 */
  .card :deep(.fin-pane .f-bar) { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .card :deep(.fin-pane .f-bar .el-form-item) { margin-bottom: 12px; }
  .card :deep(.fin-pane .f-ops) { display: flex; gap: 8px; flex: none; }
  .card :deep(.fin-pane .f-ops .el-button + .el-button) { margin-left: 0; }
  .card :deep(.fin-pane .tip) { margin-top: 8px; font-size: 12px; color: var(--el-text-color-secondary); }
</style>

<!--
  页面：对账账单（客户 APP，功能点 38 已结账单、39 未结欠款、40 对账记录、45 对账入口）—— 12-05 财务对账
  只读：付款全走线下，客户转账后由奇峰财务登记。金额以美元为准（账单在订单确认时按当时汇率生成），
  下面小字「约合」本地货币只作参考。页签：月度对账单 / 账单 / 收款记录
-->
<template>
  <div class="page">
    <van-nav-bar title="对账账单" left-arrow fixed placeholder @click-left="router.back()" />
    <!-- 欠款汇总 -->
    <div class="sum">
      <div class="s-k">当前欠款（USD）</div>
      <div class="s-v">{{ usd(sm.due) }}</div>
      <div v-if="local(sm.due)" class="s-l">约合 {{ local(sm.due) }}</div>
      <div class="s-row">
        <div><span>累计应付</span><b>{{ usd(sm.billed) }}</b></div>
        <div><span>已付款</span><b>{{ usd(sm.paid) }}</b></div>
        <div><span>预付余额</span><b>{{ usd(sm.prepaid) }}</b></div>
      </div>
    </div>
    <van-tabs v-model:active="tab" sticky offset-top="44">
      <van-tab title="月度对账单" name="month" />
      <van-tab :title="`账单${openCnt ? `（${openCnt} 未结）` : ''}`" name="bill" />
      <van-tab title="收款记录" name="pay" />
    </van-tabs>

    <!-- 月度对账单：期初 + 本月账单 − 本月付款 − 本月调整 = 期末 -->
    <template v-if="tab === 'month'">
      <van-cell title="月份" :value="month" is-link class="mt" @click="pickM = true" />
      <div class="card">
        <div class="row"><span>期初欠款</span><span>{{ usd(st.open) }}</span></div>
        <div class="row"><span>本月账单</span><span>+ {{ usd(st.billed) }}</span></div>
        <div class="row"><span>本月付款</span><span class="ok">− {{ usd(st.paid) }}</span></div>
        <div v-if="st.writeoff" class="row"><span>本月调整</span><span>− {{ usd(st.writeoff) }}</span></div>
        <div class="row total"><span>{{ st.close < 0 ? '期末预付' : '期末欠款' }}</span><b :class="{ red: st.close > 0 }">{{ usd(Math.abs(st.close)) }}</b></div>
      </div>
      <div class="card">
        <div class="c-t">明细</div>
        <van-empty v-if="!st.rows.length" image-size="60" description="这个月没有账单和付款" />
        <div v-for="(r, k) in st.rows" :key="k" class="d" @click="r.kind === 'bill' && router.push(`/order/${r.no}`)">
          <div class="d-l">
            <div class="d-t">{{ KIND[r.kind] }} · {{ r.kind === 'bill' ? r.no : r.sub || r.no }}</div>
            <div class="d-s">{{ String(r.time).slice(0, 10) }} · 余额 {{ usd(r.balance) }}</div>
          </div>
          <div :class="r.debit ? 'd-a' : 'd-a ok'">{{ r.debit ? `+${usd(r.debit)}` : `−${usd(r.credit)}` }}</div>
        </div>
      </div>
    </template>

    <!-- 账单：一张订单一笔 -->
    <template v-else-if="tab === 'bill'">
      <van-empty v-if="!bills.length" description="还没有账单（订单确认后生成）" />
      <div v-for="b in bills" :key="b.o.no" class="card bill" @click="router.push(`/order/${b.o.no}`)">
        <div class="b-h"><span>订单编号 {{ b.o.no }}</span><van-tag :type="TAG[b.state]">{{ BILL_TEXT[b.state] }}</van-tag></div>
        <div class="row"><span>账单金额</span><b>{{ usd(b.o.bill.usd) }}</b></div>
        <div class="row"><span>已付</span><span class="ok">{{ usd(b.paid) }}</span></div>
        <div class="row"><span>未付</span><b :class="{ red: b.due }">{{ usd(b.due) }}</b></div>
        <div class="b-s">{{ b.o.bill.time.slice(0, 10) }} 生成 · 汇率 1 USD = {{ b.o.bill.rate }} CNY</div>
      </div>
    </template>

    <!-- 收款记录：奇峰财务登记的付款 -->
    <template v-else>
      <van-empty v-if="!pays.length" description="还没有付款记录" />
      <div v-for="p in pays" :key="p.id" class="card">
        <div class="b-h"><span>{{ p.kind === 'writeoff' ? '账单调整' : '付款' }} {{ p.no }}</span><b class="ok">{{ usd(p.usd) }}</b></div>
        <div class="b-s">{{ p.date }} 到账{{ p.method ? ` · ${p.method}` : '' }}{{ p.note ? ` · ${p.note}` : '' }}</div>
        <div v-for="x in p.allocs" :key="x.no" class="row sm"><span>抵订单 {{ x.no }}</span><span>{{ usd(x.usd) }}</span></div>
        <div v-if="p.kind !== 'writeoff' && leftOfPay(p) > 0" class="row sm"><span>转为预付余额</span><span>{{ usd(leftOfPay(p)) }}</span></div>
      </div>
    </template>
    <div class="tip">付款请按业务员提供的账户转账，到账后奇峰财务会登记并通知您。金额以美元为准，「约合」仅供参考。</div>

    <van-popup v-model:show="pickM" position="bottom" round>
      <van-picker :columns="months.map((m) => ({ text: m, value: m }))" @confirm="({ selectedValues }) => { month = selectedValues[0]; pickM = false }" @cancel="pickM = false" />
    </van-popup>
  </div>
</template>

<script setup>
// 客户对账账单（只读）
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import { customerSummary, monthStatement, monthsOf, billInfo, leftOfPay, usd } from '../../../../shared/qfFinance.js'

const router = useRouter()
const store = useDemoStore()
const tab = ref('month')
const me = computed(() => store.state.current)
const KIND = { bill: '订单', pay: '付款', writeoff: '调整' }
// 客户端叫法：「多收待退」对客户说成「多付」
const BILL_TEXT = { unpaid: '未付款', part: '部分付款', paid: '已结清', over: '多付', void: '已作废' }
const TAG = { unpaid: 'danger', part: 'warning', paid: 'success', over: 'primary', void: 'default' }

// 美元 → 本地货币参考：美元 × 账单汇率得人民币，再按 APP 现有的国家汇率换算（store.local 输入人民币）
const local = (u) => (u > 0 ? store.local(u * (Number(store.state.finance?.usdRate) || 7.1)).replace(/^≈\s*/, '') : '')

const sm = computed(() => customerSummary(store.state, me.value))
const months = computed(() => monthsOf(store.state, me.value))
const month = ref(months.value[0])
watch(months, (ms) => { if (!ms.includes(month.value)) month.value = ms[0] })
const pickM = ref(false)
const st = computed(() => monthStatement(store.state, me.value, month.value))

// 账单：未结清的排前面，再按时间从新到旧；已作废的不给客户看
const bills = computed(() =>
  (store.state.orders || [])
    .filter((o) => o.account === me.value && o.bill && !o.bill.void)
    .map((o) => ({ o, ...billInfo(store.state, o) }))
    .sort((a, b) => (b.due > 0) - (a.due > 0) || String(b.o.bill.time).localeCompare(String(a.o.bill.time)))
)
const openCnt = computed(() => bills.value.filter((b) => b.due > 0).length)
const pays = computed(() => (store.state.payments || []).filter((p) => p.account === me.value && !p.void))
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 24px; }
/* 欠款汇总：12-08 蓝白改版，主色整块铺底改成白卡片 + 淡蓝顶，欠款数字用价格色 */
.sum { margin: 12px; padding: 16px; border-radius: var(--radius-card); background: linear-gradient(180deg, var(--primary-light) 0%, var(--bg-card) 70%); border: 1px solid var(--primary-border); color: var(--text-primary); }
.s-k { font-size: 12px; color: var(--text-secondary); }
.s-v { font-size: 28px; font-weight: 600; margin-top: 4px; color: var(--price-color); font-variant-numeric: tabular-nums; }
.s-l { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.s-row { display: flex; justify-content: space-between; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line-color); }
.s-row div { display: flex; flex-direction: column; gap: 2px; font-size: 12px; }
.s-row span { color: var(--text-tertiary); }
.s-row b { font-size: 14px; font-variant-numeric: tabular-nums; }
.mt { margin-top: 8px; }
.card { background: #fff; margin: 12px; border-radius: var(--radius-card); border: 1px solid var(--line-color); padding: 12px; }
.c-t { font-size: 14px; font-weight: 600; margin-bottom: 4px; }
.row { display: flex; justify-content: space-between; font-size: 14px; line-height: 20px; padding: 4px 0; color: var(--text-secondary); }
.row b, .row span:last-child { color: var(--text-primary); }
.row.sm { font-size: 12px; padding: 2px 0; }
.row.total { border-top: 1px solid var(--line-color); margin-top: 4px; padding-top: 8px; color: var(--text-primary); }
.d { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--line-color); }
.d:last-child { border-bottom: none; }
.d-t { font-size: 14px; color: var(--text-primary); }
.d-s { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.d-a { font-size: 14px; font-weight: 600; color: var(--text-primary); flex: none; }
.b-h { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px; }
.b-s { font-size: 12px; color: var(--text-tertiary); margin-top: 4px; }
.ok { color: var(--success-color) !important; }
.red { color: var(--danger-color) !important; }
.tip { margin: 16px; font-size: 12px; line-height: 18px; color: var(--text-tertiary); }
</style>

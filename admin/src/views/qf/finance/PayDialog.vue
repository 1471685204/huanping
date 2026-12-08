<!--
  登记收款 / 销账 / 改核销弹窗（功能点 82）
  12-05 用户定：填金额后默认按账单从早到晚自动抵，财务可以逐张改；没抵完的部分变成客户的预收余额
  销账（电汇手续费、尾款抹零）只能对应一张账单，原因必填；改核销时金额、日期不能改
-->
<template>
  <ElDialog :model-value="modelValue" class="qf-dialog" :title="title" width="760px" @update:model-value="(v) => emit('update:modelValue', v)">
    <ElForm label-width="96px">
      <ElRow :gutter="12">
        <ElCol :span="12"><ElFormItem label="客户" required>
          <ElSelect v-model="f.account" filterable :disabled="!!edit" placeholder="请选择客户" style="width: 100%" @change="autoAlloc">
            <ElOption v-for="c in custs" :key="c.account" :label="c.company" :value="c.account" />
          </ElSelect>
        </ElFormItem></ElCol>
        <ElCol :span="12"><ElFormItem label="到账日期" required>
          <ElDatePicker v-model="f.date" type="date" value-format="YYYY-MM-DD" :disabled="!!edit" style="width: 100%" />
        </ElFormItem></ElCol>
        <ElCol :span="12"><ElFormItem :label="f.kind === 'writeoff' ? '销账金额' : '到账金额'" required>
          <ElInputNumber v-model="f.usd" :min="0" :precision="2" :controls="false" :disabled="!!edit" style="width: 160px" @change="autoAlloc" /><span class="unit">美元</span>
        </ElFormItem></ElCol>
        <ElCol v-if="f.kind !== 'writeoff'" :span="12"><ElFormItem label="收款方式">
          <ElSelect v-model="f.method" filterable allow-create default-first-option :disabled="!!edit" style="width: 100%">
            <ElOption v-for="m in PAY_METHODS" :key="m" :label="m" :value="m" />
          </ElSelect>
        </ElFormItem></ElCol>
        <ElCol v-if="f.kind !== 'writeoff'" :span="12"><ElFormItem label="银行流水号"><ElInput v-model="f.ref" :disabled="!!edit" placeholder="选填，方便和银行回单对" /></ElFormItem></ElCol>
        <ElCol :span="12"><ElFormItem :label="f.kind === 'writeoff' ? '销账原因' : '备注'" :required="f.kind === 'writeoff'">
          <ElInput v-model="f.note" :disabled="!!edit" :placeholder="f.kind === 'writeoff' ? '如：电汇中间行手续费、尾款抹零' : '选填，如：30% 定金'" />
        </ElFormItem></ElCol>
        <ElCol v-if="f.kind !== 'writeoff' && !edit" :span="24"><ElFormItem label="转账凭证">
          <ElUpload list-type="picture-card" :auto-upload="false" :file-list="f.imgs.map((u, k) => ({ name: `凭证${k + 1}`, url: u }))" accept="image/*" multiple
            :on-change="addImg" :on-remove="(x) => f.imgs.splice(f.imgs.indexOf(x.url), 1)"><ElIcon><Plus /></ElIcon></ElUpload>
        </ElFormItem></ElCol>
      </ElRow>
    </ElForm>

    <!-- 核销到账单：列出这个客户所有未结清的账单，填每张抵多少 -->
    <div class="al-h">
      <span>核销到账单<span class="muted">（默认从最早的账单开始抵，可逐张修改）</span></span>
      <ElButton v-if="f.kind !== 'writeoff'" link type="primary" :disabled="!f.account" @click="autoAlloc">按从早到晚重新分配</ElButton>
    </div>
    <ElTable :data="rows" border size="small" empty-text="这个客户没有未结清的账单，收款会全部变成预收余额">
      <ElTableColumn label="账单（订单编号）" width="170"><template #default="{ row }">{{ row.no }}<div class="muted">{{ row.time.slice(0, 10) }}</div></template></ElTableColumn>
      <ElTableColumn label="账单金额" width="110" align="right"><template #default="{ row }">{{ usd(row.total) }}</template></ElTableColumn>
      <ElTableColumn label="未付" width="110" align="right"><template #default="{ row }"><b>{{ usd(row.due) }}</b></template></ElTableColumn>
      <ElTableColumn label="本次核销" min-width="150">
        <template #default="{ row }"><ElInputNumber v-model="row.take" :min="0" :max="row.due" :precision="2" :controls="false" size="small" style="width: 120px" /></template>
      </ElTableColumn>
      <ElTableColumn label="核销后" width="100" align="center">
        <template #default="{ row }"><ElTag size="small" :type="tagOf(row).type">{{ tagOf(row).text }}</ElTag></template>
      </ElTableColumn>
    </ElTable>
    <div class="sum">
      核销合计 <b>{{ usd(allocSum) }}</b>
      <template v-if="f.kind !== 'writeoff'">，剩 <b :class="{ warn: left > 0 }">{{ usd(Math.max(0, left)) }}</b> 转为预收余额</template>
      <span v-if="left < -0.005" class="bad">，超出金额 {{ usd(-left) }}</span>
    </div>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="save">{{ edit ? '保存核销' : f.kind === 'writeoff' ? '确认销账' : '确认收款' }}</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 登记收款 / 销账 / 改核销
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { openBills, billInfo, PAY_METHODS, usd, r2 } from '../../../../../shared/qfFinance.js'

  // kind：pay 收款 / writeoff 销账；bill：预选的账单；edit：要改核销的收款 id
  const props = defineProps({ modelValue: Boolean, account: { type: String, default: '' }, kind: { type: String, default: 'pay' }, bill: { type: String, default: '' }, edit: { type: String, default: '' } })
  const emit = defineEmits(['update:modelValue'])
  const qf = useQfStore()
  const custs = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  const today = () => new Date().toISOString().slice(0, 10)
  const f = reactive({ account: '', kind: 'pay', date: '', usd: undefined, method: PAY_METHODS[0], ref: '', note: '', imgs: [] })
  const rows = ref([])
  const editing = computed(() => (qf.s.payments || []).find((p) => p.id === props.edit))
  const title = computed(() => (props.edit ? `改核销 · ${editing.value?.no || ''}` : f.kind === 'writeoff' ? '销账' : '登记收款'))

  /**
   * 可核销的账单行：这个客户未结清的账单；改核销时加上这笔原来抵过的（不算它自己已抵的部分）
   * 销账只列预选的那一张
   */
  const buildRows = () => {
    if (!f.account) return (rows.value = [])
    const tmp = props.edit ? { ...qf.s, payments: qf.s.payments.filter((p) => p.id !== props.edit) } : qf.s
    let list = openBills(tmp, f.account).map((b) => ({ no: b.o.no, time: b.o.bill.time, total: b.usd, due: b.due, take: 0 }))
    if (f.kind === 'writeoff' && props.bill) list = list.filter((r) => r.no === props.bill)
    rows.value = list
  }
  /**
   * 自动分配：rows 已按账单从早到晚排好（openBills），依次抵；
   * 从某张账单点「收款」进来时先抵那一张，剩下的再从早到晚（和 shared/qfFinance.js suggestAllocs 同一规则）
   */
  const autoAlloc = () => {
    buildRows()
    let left = r2(Number(f.usd) || 0)
    const order = props.bill ? [...rows.value.filter((r) => r.no === props.bill), ...rows.value.filter((r) => r.no !== props.bill)] : rows.value
    order.forEach((r) => {
      r.take = r2(Math.min(left, r.due))
      left = r2(left - r.take)
    })
  }

  // 每次打开重置表单
  watch(() => props.modelValue, (v) => {
    if (!v) return
    const p = editing.value
    Object.assign(f, p
      ? { account: p.account, kind: p.kind, date: p.date, usd: p.usd, method: p.method, ref: p.ref, note: p.note, imgs: [] }
      : { account: props.account, kind: props.kind, date: today(), usd: undefined, method: PAY_METHODS[0], ref: '', note: '', imgs: [] })
    // 销账默认金额 = 那张账单的未付（通常就是差的手续费）；收款时带出账单未付当参考
    const o = props.bill ? qf.getOrder(props.bill) : null
    if (!p && o) f.usd = billInfo(qf.s, o).due
    buildRows()
    if (!p) return autoAlloc()
    // 改核销：把原来的分配填回去；原来抵的账单已经结清 / 作废、不在列表里的，提示一下（保存后那部分转预收）
    const lost = []
    p.allocs.forEach((x) => {
      const r = rows.value.find((y) => y.no === x.no)
      if (r) r.take = Math.min(x.usd, r.due)
      else lost.push(x.no)
    })
    if (lost.length) ElMessage.warning(`原来抵的 ${lost.join('、')} 已结清或已作废，不在列表里，保存后这部分转为预收余额`)
  })

  const allocSum = computed(() => r2(rows.value.reduce((a, r) => a + (Number(r.take) || 0), 0)))
  const left = computed(() => r2((Number(f.usd) || 0) - allocSum.value))
  const tagOf = (r) => (!r.take ? { text: '不变', type: 'info' } : r.take >= r.due - 0.005 ? { text: '结清', type: 'success' } : { text: '部分付款', type: 'warning' })

  // 凭证图片存进共用数据、跟着同步，演示版限制单张 2MB
  const addImg = (x) => {
    if (x.raw.size > 2 * 1024 * 1024) return ElMessage.warning(`${x.name} 超过 2MB，请压缩后再传`)
    const r = new FileReader()
    r.onload = () => f.imgs.push(r.result)
    r.readAsDataURL(x.raw)
  }
  const save = () => {
    const allocs = rows.value.filter((r) => r.take > 0).map((r) => ({ no: r.no, usd: r.take }))
    try {
      if (props.edit) {
        qf.reallocPayment(props.edit, allocs)
        ElMessage.success('核销已更新')
      } else {
        const p = qf.addPayment({ ...f, allocs })
        ElMessage.success(`已登记 ${p.no}${left.value > 0 && f.kind !== 'writeoff' ? `，${usd(left.value)} 转为预收余额` : ''}，客户会收到消息`)
      }
      emit('update:modelValue', false)
    } catch (e) {
      ElMessage.error(e.message)
    }
  }
</script>

<style scoped>
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; font-weight: normal; }
  .unit { margin-left: 6px; font-size: 13px; color: var(--el-text-color-secondary); }
  .al-h { display: flex; justify-content: space-between; align-items: center; margin: 4px 0 8px; font-weight: 600; font-size: 14px; }
  .sum { margin-top: 8px; text-align: right; font-size: 13px; }
  .warn { color: var(--el-color-warning); }
  .bad { color: var(--el-color-danger); }
</style>

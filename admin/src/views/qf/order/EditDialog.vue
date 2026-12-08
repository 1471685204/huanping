<!--
  修改订单弹窗（2026-12-05 用户定分两段）：
  - 待审核：数量、删行、单价、定制要求、出货日期、运费、收货地址都能改
  - 待出库 / 部分出库：只能减数量、删行（不能低于已出库数）；要加量、改价先「退回待审核」
  保存后客户 APP 收到「订单已修改」消息，写明改了什么
-->
<template>
  <ElDialog :model-value="modelValue" class="qf-dialog" title="修改订单" :width="full ? '980px' : '640px'" @update:model-value="(v) => emit('update:modelValue', v)">
    <ElAlert v-if="!full" type="warning" :closable="false" show-icon class="mb"
      title="仓库可能已在备货，这里只能减少数量或删除商品。要加量、改价或改定制要求，请先「退回待审核」" />
    <ElTable :data="rows" border size="small">
      <ElTableColumn label="商品 / 规格" min-width="180">
        <template #default="{ row }">{{ row.code }} {{ row.name }}<span v-if="row.skuName" class="muted">【{{ row.skuName }}】</span>
          <div class="muted">SKU ID：{{ row.sid || '—' }}</div>
          <div v-if="row.shipped" class="muted">已出库 {{ row.shipped }}</div></template>
      </ElTableColumn>
      <ElTableColumn label="数量（0 = 删除）" width="150">
        <template #default="{ row }"><ElInputNumber v-model="row.qty" :min="row.shipped || 0" :max="full ? Infinity : row.oldQty" size="small" /></template>
      </ElTableColumn>
      <ElTableColumn label="单价 ¥" width="120">
        <template #default="{ row }"><ElInputNumber v-if="full" v-model="row.price" :min="0" :precision="2" :controls="false" size="small" style="width: 100%" /><span v-else>{{ row.price }}</span></template>
      </ElTableColumn>
      <ElTableColumn v-if="full" label="定制要求" min-width="330">
        <template #default="{ row }">
          <div class="req">
            <ElCheckbox v-model="row.logoOn" size="small">打印商标</ElCheckbox>
            <ElCheckbox v-model="row.boxOn" size="small">定制包装盒</ElCheckbox>
            <ElCheckbox v-model="row.bagOn" size="small">套袋</ElCheckbox>
            <ElInput v-if="row.bagOn" v-model="row.bagReq" size="small" placeholder="套袋要求" style="width: 140px" />
          </div>
          <ElInput v-model="row.remark" size="small" placeholder="备注" class="mt4" />
          <ElDatePicker v-model="row.shipDate" type="date" value-format="YYYY-MM-DD" size="small" placeholder="出货日期（空 = 尽快）" class="mt4" style="width: 100%" />
        </template>
      </ElTableColumn>
    </ElTable>
    <ElForm v-if="full" label-width="80px" class="mt">
      <ElRow :gutter="12">
        <ElCol v-if="o.shipFee != null" :span="8"><ElFormItem label="运费 ¥" required><ElInputNumber v-model="shipFee" :min="0" :precision="2" :controls="false" style="width: 100%" /></ElFormItem></ElCol>
        <ElCol :span="8"><ElFormItem label="收货人"><ElInput v-model="addr.name" /></ElFormItem></ElCol>
        <ElCol :span="8"><ElFormItem label="电话"><ElInput v-model="addr.phone" /></ElFormItem></ElCol>
        <ElCol :span="24"><ElFormItem label="地址"><ElInput v-model="addr.detail" /></ElFormItem></ElCol>
      </ElRow>
    </ElForm>
    <ElInput v-model="reason" placeholder="修改原因（选填，客户能在 APP 消息里看到）" class="mt" />
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="save">保存修改</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'

  const props = defineProps({ modelValue: Boolean, o: { type: Object, required: true } })
  const emit = defineEmits(['update:modelValue'])
  const qf = useQfStore()
  // 待审核整单可改；待出库 / 部分出库只能减量
  const full = computed(() => props.o.status === 'pending')

  const rows = ref([])
  const shipFee = ref(0)
  const addr = reactive({ name: '', phone: '', country: '', detail: '' })
  const reason = ref('')
  watch(() => props.modelValue, (v) => {
    if (!v) return
    rows.value = props.o.items.map((i) => ({ ...JSON.parse(JSON.stringify(i)), oldQty: i.qty }))
    shipFee.value = props.o.shipFee ?? 0
    Object.assign(addr, props.o.addr)
    reason.value = ''
  }, { immediate: true })

  const save = () => {
    // 运费不能为 0（12-05 用户定）
    if (full.value && props.o.shipFee != null && !(shipFee.value > 0)) return ElMessage.error('运费不能为 0，请填写实际运费')
    if (rows.value.every((r) => !r.qty)) return ElMessage.warning('商品不能全部删除，如需作废请用「取消订单」')
    try {
      const changed = qf.editOrder(props.o, { items: rows.value, shipFee: full.value ? shipFee.value : null, addr: full.value ? { ...addr } : null }, reason.value.trim())
      if (!changed) return ElMessage.info('没有改动')
      ElMessage.success('已修改，锁定库存和金额已同步，客户会收到修改提醒')
      emit('update:modelValue', false)
    } catch (e) {
      ElMessage.error(e.message)
    }
  }
</script>

<style scoped>
  .mb { margin-bottom: 12px; }
  .mt { margin-top: 12px; }
  .mt4 { margin-top: 4px; }
  .req { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
</style>

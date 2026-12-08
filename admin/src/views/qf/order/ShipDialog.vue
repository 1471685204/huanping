<!--
  确认出库弹窗（2026-12-05 支持分批出库）：每行填本次出库数（默认 = 未出库数），
  选填出库 / 装箱照片、箱数、毛重、给客户的说明；保存生成一张出库单
-->
<template>
  <ElDialog :model-value="modelValue" class="qf-dialog" :title="`确认出库 ${o.no}`" width="720px" @update:model-value="(v) => emit('update:modelValue', v)">
    <ElAlert type="info" :closable="false" show-icon class="mb"
      title="按实际装车的数量填。只出一部分时，剩下的留在订单里，下次再出库；本次不出的行填 0" />
    <ElTable :data="rows" border size="small">
      <ElTableColumn label="商品 / 规格" min-width="200">
        <template #default="{ row }">{{ row.code }} {{ row.name }}<span v-if="row.skuName" class="muted">【{{ row.skuName }}】</span></template>
      </ElTableColumn>
      <ElTableColumn label="SKU ID" width="120"><template #default="{ row }"><span class="muted">{{ row.sid || '—' }}</span></template></ElTableColumn>
      <ElTableColumn label="订购" width="70" align="right" prop="qty" />
      <ElTableColumn label="已出库" width="70" align="right"><template #default="{ row }">{{ row.done }}</template></ElTableColumn>
      <ElTableColumn label="本次出库" width="150">
        <template #default="{ row }"><ElInputNumber v-model="row.out" :min="0" :max="row.left" size="small" /></template>
      </ElTableColumn>
    </ElTable>
    <div class="sum">本次出库 <b>{{ outQty }}</b> 个<span v-if="outQty && outQty < leftQty" class="muted">，出库后还剩 {{ leftQty - outQty }} 个未出库</span></div>
    <ElForm label-width="110px" class="mt">
      <ElFormItem label="出库/装箱照片">
        <ElUpload list-type="picture-card" :auto-upload="false" :file-list="f.photos.map((u, k) => ({ name: `照片${k + 1}`, url: u }))" accept="image/*" multiple
          :on-change="addImg" :on-remove="(x) => f.photos.splice(f.photos.indexOf(x.url), 1)"><ElIcon><Plus /></ElIcon></ElUpload>
      </ElFormItem>
      <ElRow :gutter="12">
        <ElCol :span="12"><ElFormItem label="箱数"><ElInputNumber v-model="f.boxes" :min="0" :controls="false" placeholder="选填" style="width: 100%" /></ElFormItem></ElCol>
        <ElCol :span="12"><ElFormItem label="毛重 (kg)"><ElInputNumber v-model="f.weight" :min="0" :precision="1" :controls="false" placeholder="选填" style="width: 100%" /></ElFormItem></ElCol>
      </ElRow>
      <ElFormItem label="给客户的说明"><ElInput v-model="f.note" placeholder="选填，客户能在 APP 订单记录里看到，如：剩余 300 个预计 12 月 20 日出" /></ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="success" :disabled="!outQty" @click="save">确认出库</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { leftOf } from '../../../../../shared/qfOrder.js'

  const props = defineProps({ modelValue: Boolean, o: { type: Object, required: true } })
  const emit = defineEmits(['update:modelValue'])
  const qf = useQfStore()

  const rows = ref([])
  const f = reactive({ photos: [], boxes: undefined, weight: undefined, note: '' })
  // 每次打开都按当前未出库数重新填默认值；已全部出库的行不显示
  watch(() => props.modelValue, (v) => {
    if (!v) return
    rows.value = props.o.items.filter((i) => leftOf(i) > 0).map((i) => ({ ...i, sid: i.sid || qf.getProduct(i.pid)?.skus?.find((k) => k.id === i.skuId)?.sid, done: i.shipped || 0, left: leftOf(i), out: leftOf(i) }))
    Object.assign(f, { photos: [], boxes: undefined, weight: undefined, note: '' })
  }, { immediate: true })
  const outQty = computed(() => rows.value.reduce((a, r) => a + (r.out || 0), 0))
  const leftQty = computed(() => rows.value.reduce((a, r) => a + r.left, 0))

  const addImg = (x) => {
    const r = new FileReader()
    r.onload = () => f.photos.push(r.result)
    r.readAsDataURL(x.raw)
  }
  const save = () => {
    try {
      const sh = qf.shipOrder(props.o, {
        items: rows.value.map((r) => ({ id: r.id, qty: r.out || 0 })),
        photos: [...f.photos], boxes: f.boxes || null, weight: f.weight || null, note: f.note.trim()
      })
      ElMessage.success(`已出库，出库单 ${sh.no}`)
      emit('update:modelValue', false)
    } catch (e) {
      ElMessage.error(e.message)
    }
  }
</script>

<style scoped>
  .mb { margin-bottom: 12px; }
  .mt { margin-top: 16px; }
  .sum { margin-top: 8px; text-align: right; font-size: 13px; }
  .sum b { color: var(--el-color-success); font-size: 16px; }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
</style>

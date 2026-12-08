<!--
  物流登记弹窗（12-05 用户定：海运、快递都有，谁手上有单号谁填；规则见 shared/qfLogistics.js）
  act：handover 交接（仓库出库后把货交出去，选海运 / 快递）/ send 补填或修改发货信息（海运拿到提单号后）/ track 更新物流节点
-->
<template>
  <ElDialog :model-value="modelValue" class="qf-dialog" :title="title" width="620px" @update:model-value="(v) => emit('update:modelValue', v)">
    <ElForm label-width="110px">
      <!-- 交接：海运交货代 / 快递交快递员 -->
      <template v-if="act === 'handover'">
        <ElFormItem label="运输方式" required>
          <ElRadioGroup v-model="f.mode">
            <ElRadioButton value="sea">海运（交货代）</ElRadioButton>
            <ElRadioButton value="express">快递 / 空运</ElRadioButton>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem :label="f.mode === 'sea' ? '货代公司' : '快递公司'" required>
          <ElSelect v-if="f.mode === 'express'" v-model="f.carrier" filterable allow-create default-first-option placeholder="选择或输入" style="width: 100%">
            <ElOption v-for="x in EXPRESS" :key="x" :label="x" :value="x" />
          </ElSelect>
          <ElInput v-else v-model="f.carrier" placeholder="如：深圳XX国际货运" />
        </ElFormItem>
        <ElFormItem v-if="f.mode === 'express'" label="运单号" required><ElInput v-model="f.billNo" placeholder="快递员取件时给的运单号" /></ElFormItem>
        <ElFormItem :label="f.mode === 'sea' ? '交货日期' : '取件日期'" required>
          <ElDatePicker v-model="f.date" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
        <ElFormItem v-if="f.mode === 'sea'" label="入仓单号"><ElInput v-model="f.inNo" placeholder="选填，货代仓库给的进仓编号" /></ElFormItem>
        <ElFormItem label="照片">
          <ElUpload list-type="picture-card" :auto-upload="false" :file-list="f.photos.map((u, k) => ({ name: `照片${k + 1}`, url: u }))" accept="image/*" multiple
            :on-change="(x) => addImg(f.photos, x)" :on-remove="(x) => rmImg(f.photos, x.url)"><ElIcon><Plus /></ElIcon></ElUpload>
        </ElFormItem>
        <ElAlert v-if="f.mode === 'sea'" type="info" :closable="false" show-icon title="海运交货代后，提单号要等船开了才有。拿到后由业务员点「补填提单号」，客户才能在 APP 看到提单号" />
      </template>

      <!-- 补填 / 修改发货信息 -->
      <template v-else-if="act === 'send'">
        <ElFormItem :label="isSea ? '货代公司' : '快递公司'" required><ElInput v-model="lg.forwarder" /></ElFormItem>
        <ElFormItem :label="isSea ? '提单号' : '运单号'" required><ElInput v-model="lg.billNo" :placeholder="isSea ? '海运提单号 B/L No.' : '快递运单号'" /></ElFormItem>
        <template v-if="isSea">
          <ElFormItem label="柜号"><ElInput v-model="lg.containerNo" placeholder="拼箱可不填" /></ElFormItem>
          <ElFormItem label="开船 / 到港">
            <ElDatePicker v-model="lg.etd" type="date" value-format="YYYY-MM-DD" placeholder="预计开船" style="width: 48%" />
            <span class="sep">—</span>
            <ElDatePicker v-model="lg.eta" type="date" value-format="YYYY-MM-DD" placeholder="预计到港" style="width: 48%" />
          </ElFormItem>
          <ElFormItem label="提单扫描件">
            <ElUpload list-type="picture-card" :auto-upload="false" :file-list="lg.bills.map((u, k) => ({ name: `提单${k + 1}`, url: u }))" accept="image/*" multiple
              :on-change="(x) => addImg(lg.bills, x)" :on-remove="(x) => rmImg(lg.bills, x.url)"><ElIcon><Plus /></ElIcon></ElUpload>
          </ElFormItem>
        </template>
        <ElFormItem v-else label="预计到达"><ElDatePicker v-model="lg.eta" type="date" value-format="YYYY-MM-DD" style="width: 100%" /></ElFormItem>
      </template>

      <!-- 更新物流节点 -->
      <template v-else>
        <ElFormItem label="物流节点" required>
          <ElSelect v-model="t.node" filterable allow-create default-first-option placeholder="选择或输入" style="width: 100%">
            <ElOption v-for="n in NODES[sh?.mode || 'sea']" :key="n" :label="n" :value="n" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="日期"><ElDatePicker v-model="t.date" type="date" value-format="YYYY-MM-DD" style="width: 100%" /></ElFormItem>
        <ElFormItem label="说明"><ElInput v-model="t.text" placeholder="选填，如：拉各斯 Apapa 港到港，预计 3 天清关" /></ElFormItem>
      </template>

      <ElFormItem v-if="act !== 'track'" label="给客户的说明"><ElInput v-model="remark" placeholder="选填，客户在 APP 能看到" /></ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="save">{{ okText }}</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  // @ts-nocheck
  // 物流登记：交接 / 补填发货信息 / 更新物流节点
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { EXPRESS, NODES, nowStr } from '../../../../../shared/qfLogistics.js'

  const props = defineProps({ modelValue: Boolean, o: { type: Object, required: true }, shNo: { type: String, default: '' }, act: { type: String, default: 'handover' } })
  const emit = defineEmits(['update:modelValue'])
  const qf = useQfStore()
  const sh = computed(() => (props.o.shipments || []).find((x) => x.no === props.shNo))
  // 海运还是快递：交接过就按交接时选的，没交接（旧数据直接填发货信息）按海运
  const isSea = computed(() => (sh.value?.mode || 'sea') === 'sea')
  // 12-07 用户：「交接」改叫「登记物流」
  const title = computed(() => `${{ handover: '登记物流', send: sh.value?.logistics ? '修改发货信息' : isSea.value ? '补填提单号' : '补填运单号', track: '更新物流状态' }[props.act]} · ${props.shNo}`)
  const okText = computed(() => ({ handover: '确认登记', send: sh.value?.logistics ? '保存' : '确认发货', track: '保存' }[props.act]))

  // 本地日期（toISOString 是 UTC，北京时间凌晨会变成前一天）
  const today = () => nowStr().slice(0, 10)
  // 删图：先找下标，找不到（超 2MB 被拒、还没读完）不删，免得 splice(-1) 误删最后一张
  const rmImg = (arr, url) => {
    const i = arr.indexOf(url)
    if (i >= 0) arr.splice(i, 1)
  }
  const f = reactive({ mode: 'sea', carrier: '', billNo: '', date: '', inNo: '', photos: [] })
  const lg = reactive({ forwarder: '', billNo: '', containerNo: '', etd: '', eta: '', bills: [] })
  const t = reactive({ node: '', date: '', text: '' })
  const remark = ref('')

  // 打开时按当前出库单回填：交接默认带上一张出库单的货代 / 快递；补填默认带交接时的货代
  watch(() => props.modelValue, (v) => {
    if (!v || !sh.value) return
    const prev = [...(props.o.shipments || [])].reverse().find((x) => x.no !== props.shNo && x.handover)
    Object.assign(f, { mode: prev?.mode || 'sea', carrier: prev?.handover?.carrier || '', billNo: '', date: today(), inNo: '', photos: [] })
    const cur = sh.value.logistics
    Object.assign(lg, { forwarder: '', billNo: '', containerNo: '', etd: '', eta: '', bills: [] }, cur ? JSON.parse(JSON.stringify(cur)) : { forwarder: sh.value.handover?.carrier || '' })
    lg.bills = lg.bills || []
    remark.value = cur?.remark || ''
    const nodes = NODES[sh.value.mode || 'sea']
    // 默认下一个节点：轨迹里走到的最远一个标准节点之后的那个（跳过「信息更新」、手填的节点）
    const lastIdx = Math.max(-1, ...(sh.value.track || []).map((x) => nodes.indexOf(x.node)))
    Object.assign(t, { node: nodes[Math.min(lastIdx + 1, nodes.length - 1)], date: today(), text: '' })
  })

  // 图片存进共用数据、跟着同步，演示版限制单张 2MB
  const addImg = (arr, x) => {
    if (x.raw.size > 2 * 1024 * 1024) return ElMessage.warning(`${x.name} 超过 2MB，请压缩后再传`)
    const r = new FileReader()
    r.onload = () => arr.push(r.result)
    r.readAsDataURL(x.raw)
  }

  const save = () => {
    try {
      if (props.act === 'handover') {
        qf.handover(props.o, props.shNo, { ...f, remark: remark.value })
        ElMessage.success(f.mode === 'express' ? '已登记快递，订单已发货，客户会收到消息' : '已登记交货代，拿到提单号后再补填')
      } else if (props.act === 'send') {
        if (lg.eta && lg.etd && lg.eta < lg.etd) return ElMessage.error('预计到港不能早于开船')
        const first = !sh.value.logistics
        qf.sendOrder(props.o, props.shNo, { ...JSON.parse(JSON.stringify(lg)), forwarder: lg.forwarder.trim(), billNo: lg.billNo.trim(), remark: remark.value.trim() })
        ElMessage.success(first ? '已发货，客户会收到发货消息' : '发货信息已修改，客户会收到更新提醒')
      } else {
        qf.addTrack(props.o, props.shNo, { ...t })
        ElMessage.success('物流状态已更新，客户会收到消息')
      }
      emit('update:modelValue', false)
    } catch (e) {
      ElMessage.error(e.message)
    }
  }
</script>

<style scoped>
  .sep { margin: 0 2%; color: var(--el-text-color-placeholder); }
</style>

<!--
  组件：客户管理的修改弹窗（12-07 用户定：列表和详情抽屉共用）
  open(type, customers)：type = level 修改会员等级 / credit 调整额度 / groups 修改分组（可多个客户）/ state 账户状态
  弹窗都是轻量修改，按后台 UI 规范 8.4 用弹窗；保存时按 id 重新找客户再写（弹窗开着时两端同步可能整体替换了客户数组）
-->
<template>
  <ElDialog v-model="show" class="qf-dialog" :title="TITLES[type]" width="480px" append-to-body>
    <div class="who">{{ whoText }}</div>
    <ElForm label-width="84px" @submit.prevent>
      <template v-if="type === 'level'">
        <ElFormItem label="会员等级">
          <ElRadioGroup v-model="f.level"><ElRadio value="normal">普通会员</ElRadio><ElRadio value="vip">VIP 会员</ElRadio></ElRadioGroup>
        </ElFormItem>
        <div class="tip">改了之后客户在 APP 看到的价格跟着变</div>
      </template>
      <template v-if="type === 'credit'">
        <ElFormItem label="授信额度">
          <ElInputNumber v-model="f.creditLimit" :min="0" :step="10000" :precision="0" :controls="false" placeholder="不限额" style="width: 200px" />
          <span class="unit">元</span>
        </ElFormItem>
        <div class="tip">人民币。月结客户最多能欠多少，不填 = 不限额；审核订单时超过额度会提醒</div>
      </template>
      <template v-if="type === 'groups'">
        <ElFormItem label="方式">
          <ElRadioGroup v-model="f.mode">
            <ElRadio v-if="list.length === 1" value="set">直接设置</ElRadio>
            <ElRadio value="add">加入分组</ElRadio>
            <ElRadio value="remove">移出分组</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem :label="f.mode === 'set' ? '所属分组' : '分组'">
          <ElSelect v-model="f.groups" multiple :placeholder="f.mode === 'set' ? '未分组' : '选择分组'" style="width: 100%">
            <ElOption v-for="g in groups" :key="g.id" :label="g.name" :value="g.id" />
          </ElSelect>
        </ElFormItem>
        <div class="tip">一个客户可以在多个分组里。分组用来设置商品可见范围，价格按会员等级</div>
      </template>
      <template v-if="type === 'state'">
        <ElFormItem label="账户状态">
          <ElRadioGroup v-model="f.state">
            <ElRadio v-for="s in ACCOUNT_STATES" :key="s.value" :value="s.value">{{ s.label }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <div class="tip mb">{{ STATE_TIP[f.state] }}</div>
        <ElFormItem v-if="f.state !== 'active' && f.state !== stateOf(cur)" label="原因" required>
          <ElInput v-model="f.reason" type="textarea" :rows="2" maxlength="100" show-word-limit placeholder="如：欠款 $1,736 超过 60 天未付（客户看不到）" />
        </ElFormItem>
      </template>
    </ElForm>
    <template #footer>
      <ElButton @click="show = false">取消</ElButton>
      <ElButton type="primary" @click="save">保存</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { ACCOUNT_STATES, stateOf } from '../../../../../shared/qfAccountState.js'

  const qf = useQfStore()
  const TITLES = { level: '修改会员等级', credit: '调整授信额度', groups: '修改分组', state: '修改账户状态' }
  const STATE_TIP = {
    active: '可以正常下单',
    hold: '能登录、看商品、查账单，不能提交新订单；已提交的订单照常处理',
    disabled: '不能登录 APP，用于不再合作的客户'
  }
  const groups = computed(() => qf.s.customerGroups || [])
  const show = ref(false)
  const type = ref('level')
  const list = ref([]) // 要改的客户（修改分组可以多个，其余一个）
  const f = reactive({ level: 'normal', creditLimit: undefined, mode: 'set', groups: [], state: 'active', reason: '' })
  // 按 id 取最新的客户对象：弹窗开着时两端同步可能整体替换客户数组，判断「状态变没变」要用最新的
  const latest = computed(() => list.value.map((x) => qf.s.customers.find((c) => c.id === x.id)).filter(Boolean))
  const cur = computed(() => latest.value[0] || list.value[0])
  const whoText = computed(() => (latest.value.length === 1 ? `客户：${cur.value.company}` : `已选 ${latest.value.length} 个客户：${latest.value.map((c) => c.company).join('、')}`))

  /**
   * 打开弹窗
   * @param t level / credit / groups / state
   * @param cs 客户数组
   */
  const open = (t, cs) => {
    if (!cs?.length) return ElMessage.warning('请先勾选客户')
    type.value = t
    list.value = cs
    const c = cs[0]
    Object.assign(f, {
      level: c.level, creditLimit: c.creditLimit || undefined, state: stateOf(c), reason: '',
      mode: cs.length === 1 ? 'set' : 'add', groups: cs.length === 1 ? [...(c.groups || [])] : []
    })
    show.value = true
  }
  defineExpose({ open })

  const save = () => {
    const cs = latest.value
    if (!cs.length) return ElMessage.warning('客户不存在')
    if (type.value === 'level') cs[0].level = f.level
    if (type.value === 'credit') cs[0].creditLimit = f.creditLimit > 0 ? f.creditLimit : null
    if (type.value === 'groups') {
      if (f.mode !== 'set' && !f.groups.length) return ElMessage.error('请选择分组')
      cs.forEach((c) => {
        const gs = new Set(f.mode === 'set' ? [] : c.groups || [])
        f.groups.forEach((g) => (f.mode === 'remove' ? gs.delete(g) : gs.add(g)))
        c.groups = [...gs]
      })
    }
    if (type.value === 'state') {
      const changed = f.state !== stateOf(cs[0])
      if (changed && f.state !== 'active' && !f.reason.trim()) return ElMessage.error('请填写暂停 / 停用的原因')
      if (changed) qf.setAccountState(cs[0], f.state, f.reason.trim())
    }
    ElMessage.success(cs.length > 1 ? `已修改 ${cs.length} 个客户` : '已保存')
    show.value = false
  }
</script>

<style scoped>
  .who { margin-bottom: 16px; padding: 8px 12px; border-radius: 4px; background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); font-size: 13px; line-height: 20px; }
  .tip { margin: -8px 0 12px 84px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 18px; }
  .tip.mb { margin-bottom: 16px; }
  .unit { margin-left: 8px; color: var(--el-text-color-secondary); }
</style>

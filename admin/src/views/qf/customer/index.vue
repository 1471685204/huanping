<!--
  页面：注册审核（功能点 62 注册审核、63 审核时设置客户等级、50 新注册提醒）
  - 待审核：审核通过（选等级）/ 拒绝（填原因）
  - 已拒绝：只查看，客户问「为什么被拒」在这里查；已通过的客户在「客户管理」里看（用户 2026-12-04 定去掉已通过页签）
  - 审核后修改等级、分组在「客户管理」
-->
<template>
  <div class="page">
    <RoleBar />
    <ElCard shadow="never">
      <ElTabs v-model="tab">
        <ElTabPane :label="`待审核 (${qf.pendingCustomers.length})`" name="pending" />
        <ElTabPane label="已拒绝" name="refused" />
      </ElTabs>
      <ElTable :data="list" border>
        <ElTableColumn prop="company" label="公司名称" min-width="170" />
        <ElTableColumn prop="contact" label="联系人" width="100" />
        <ElTableColumn label="登录账号" min-width="190">
          <template #default="{ row }">
            <ElTag size="small" :type="row.accountType === 'email' ? 'success' : 'primary'" effect="plain" style="margin-right: 6px">
              {{ row.accountType === 'email' ? '邮箱' : '手机' }}
            </ElTag>{{ row.account }}
          </template>
        </ElTableColumn>
        <ElTableColumn prop="phone" label="联系电话" width="150" />
        <ElTableColumn prop="country" label="国家" width="90" />
        <ElTableColumn prop="regTime" label="注册时间" width="160" />
        <ElTableColumn v-if="tab !== 'pending'" prop="auditTime" label="审核时间" width="160" />
        <ElTableColumn v-if="tab === 'refused'" label="拒绝原因" min-width="140">
          <template #default="{ row }"><span class="muted">{{ row.refuseReason || '未填写' }}</span></template>
        </ElTableColumn>
        <ElTableColumn v-if="tab === 'pending' && qf.can('customer')" label="操作" width="150" align="center">
          <template #default="{ row }">
            <ElButton link type="primary" @click="open(row)">审核</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>

    <ElDialog v-model="dlg" title="注册审核" width="480px">
      <ElDescriptions v-if="cur" :column="1" border size="small">
        <ElDescriptionsItem label="公司名称">{{ cur.company }}</ElDescriptionsItem>
        <ElDescriptionsItem label="联系人">{{ cur.contact }} / {{ cur.phone }}</ElDescriptionsItem>
        <ElDescriptionsItem label="国家">{{ cur.country }}</ElDescriptionsItem>
      </ElDescriptions>
      <ElForm label-width="90px" style="margin-top: 16px">
        <ElFormItem label="审核结果"><ElRadioGroup v-model="f.pass"><ElRadio :value="true">通过</ElRadio><ElRadio :value="false">拒绝</ElRadio></ElRadioGroup></ElFormItem>
        <ElFormItem v-if="f.pass" label="客户等级"><ElRadioGroup v-model="f.level"><ElRadio value="normal">普通会员</ElRadio><ElRadio value="vip">VIP 会员</ElRadio></ElRadioGroup></ElFormItem>
        <!-- 审核通过时顺便分组（可选，之后在「客户分组」里也能调整）：商品可见范围按分组设时用 -->
        <ElFormItem v-if="f.pass" label="客户分组">
          <ElSelect v-model="f.groups" multiple placeholder="选填" style="width: 100%">
            <ElOption v-for="g in qf.s.customerGroups || []" :key="g.id" :label="g.name" :value="g.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-else label="拒绝原因"><ElInput v-model="f.reason" type="textarea" placeholder="会在 APP 提示给客户" /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="dlg = false">取消</ElButton><ElButton type="primary" @click="submit">确定</ElButton></template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import RoleBar from '../RoleBar.vue'

  defineOptions({ name: 'QfCustomerAudit' })
  const qf = useQfStore()
  const tab = ref('pending')
  const list = computed(() => qf.s.customers.filter((c) => c.status === tab.value))
  const dlg = ref(false)
  const cur = ref(null)
  const f = reactive({ pass: true, level: 'normal', reason: '', groups: [] })
  const open = (row) => { cur.value = row; Object.assign(f, { pass: true, level: 'normal', reason: '', groups: [] }); dlg.value = true }
  const submit = () => {
    if (!f.pass && !f.reason) return ElMessage.warning('请填写拒绝原因')
    qf.auditCustomer(cur.value.id, f.pass, f.level, f.reason, f.groups)
    qf.s.notices.forEach((n) => n.text.includes(cur.value.company) && (n.read = true))
    ElMessage.success(f.pass ? '已通过，客户可以查看价格和下单' : '已拒绝')
    dlg.value = false
  }
</script>

<style scoped>
  .tip { margin-top: 10px; font-size: 12px; color: var(--el-text-color-secondary); }
  .muted { color: var(--el-text-color-secondary); font-size: 12px; }
</style>
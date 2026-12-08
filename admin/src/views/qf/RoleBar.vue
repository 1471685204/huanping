<!-- 组件：演示角色切换条（功能点 49：管理员 / 仓库 / 财务 三种角色看到的按钮不同） -->
<template>
  <div class="role-bar">
    <span class="lbl">演示角色：</span>
    <ElRadioGroup v-model="qf.s.role" size="small">
      <ElRadioButton v-for="(r, k) in ROLES" :key="k" :value="k">{{ r.name }}</ElRadioButton>
    </ElRadioGroup>
    <span class="tip">切换后，无权限的按钮会隐藏</span>
    <!-- 库存不足预警（功能点 89）：有规格低于预警值就显示，点了去库存管理只看不足的；管理员、仓库可见 -->
    <ElButton v-if="qf.lowStock.length && qf.can(`stock`)" size="small" type="danger" plain class="low" @click="router.push({ path: `/stock`, query: { low: 1 } })">
      库存不足 {{ qf.lowStock.length }}
    </ElButton>
    <ElBadge :value="qf.unread" :hidden="!qf.unread" class="bell">
      <ElButton size="small" :icon="Bell" @click="showNotice = true">新注册提醒</ElButton>
    </ElBadge>
    <ElButton size="small" link type="danger" @click="qf.reset()">重置演示数据</ElButton>

    <ElDrawer v-model="showNotice" title="系统提醒" size="360px">
      <ElEmpty v-if="!qf.s.notices.length" description="暂无提醒" />
      <!-- 只做查看；审核在左侧菜单「注册审核」（带数量角标）里处理 -->
      <div v-for="n in qf.s.notices" :key="n.id" class="notice" :class="{ read: n.read }">
        <div>{{ n.text }}</div>
        <div class="t">{{ n.time }}</div>
      </div>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { Bell } from '@element-plus/icons-vue'
  import { useQfStore, ROLES } from '@/store/modules/qfDemo'

  const qf = useQfStore()
  const router = useRouter()
  const showNotice = ref(false)
  // 打开提醒列表即视为已读，按钮上的红色数字清零
  watch(showNotice, (open) => {
    if (open) qf.s.notices.forEach((n) => (n.read = true))
  })
</script>

<style scoped>
  /* 12-06 起放在顶部栏右侧（art-header-bar），一行紧凑排列，不再占页面内容区 */
  .role-bar { display: flex; align-items: center; gap: 8px; margin-right: 12px; padding: 0; white-space: nowrap; }
  .lbl { font-size: 13px; color: var(--el-text-color-secondary); }
  .tip { font-size: 12px; color: var(--el-text-color-placeholder); }
  .low { margin-left: 4px; }
  .low + .bell { margin-left: 0; }
  /* 顶栏宽度不够时先藏掉说明文字 */
  @media (max-width: 1400px) { .tip { display: none; } }
  .bell { margin-left: 4px; }
  .notice { padding: 10px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
  .notice.read { opacity: 0.5; }
  .t { font-size: 12px; color: var(--el-text-color-secondary); }
</style>
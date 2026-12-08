<!-- 订单一行（或统一要求）的定制要求展示：商标、包装盒、套袋、备注、出货时间；订单详情用 -->
<template>
  <div class="req">
    <div v-if="row.logoOn">🏷 打印商标 <ElImage v-if="row.logoImg" :src="row.logoImg" :preview-src-list="[row.logoImg]" preview-teleported class="mini" /></div>
    <div v-if="row.boxOn">📦 定制包装盒 <ElImage v-if="row.boxImg" :src="row.boxImg" :preview-src-list="[row.boxImg]" preview-teleported class="mini" /></div>
    <div v-if="row.bagOn">🛍 套塑料袋{{ row.bagReq ? '：' + row.bagReq : '' }}</div>
    <div v-if="row.remark">📝 {{ row.remark }}</div>
    <div v-if="row.shipDate">⏰ 要求 {{ row.shipDate }} 前出货</div>
    <span v-if="!hasReq(row)" class="muted">无</span>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { hasReq } from './group'

  defineProps({ row: { type: Object, required: true } })
</script>

<style scoped>
  .req { display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
  .mini { width: 32px; height: 32px; vertical-align: middle; border-radius: var(--qf-r-tag); }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
</style>

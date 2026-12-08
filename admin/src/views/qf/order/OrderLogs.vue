<!--
  组件：订单操作记录小抽屉（12-07 用户定：不占详情页位置，点订单号旁边的「操作记录」打开）
  全部记录，最新的在上；改单、退回、撤销出库、结束剩余、驳回、取消标橙并带标签；填过的说明（log.note）用灰字显示
-->
<template>
  <ElDrawer :model-value="modelValue" class="qf-dialog" :title="`操作记录 · ${o.no}`" size="480px" append-to-body @update:model-value="(v) => emit('update:modelValue', v)">
    <div v-if="summary" class="sum">本单中途出过状况：{{ summary }}</div>
    <ElTimeline class="tl">
      <ElTimelineItem v-for="(l, k) in logs" :key="k" :timestamp="l.time" placement="top" :type="abnormalOf(l) ? 'warning' : k === 0 ? 'primary' : ''">
        <div :class="{ ab: abnormalOf(l) }">
          <ElTag v-if="abnormalOf(l)" size="small" type="warning" effect="light" class="tag">{{ abnormalOf(l).label }}</ElTag>{{ l.text }}
        </div>
        <!-- 审核通过、出库时填给客户的说明只存在 note 里；和正文重复的（驳回、退回）不再显示 -->
        <div v-if="l.note && !l.text.includes(l.note)" class="note">{{ l.note }}</div>
      </ElTimelineItem>
    </ElTimeline>
  </ElDrawer>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { computed } from 'vue'
  import { abnormalOf, abnormalSummary } from './logs'

  const props = defineProps({
    modelValue: { type: Boolean, default: false },
    o: { type: Object, required: true }
  })
  const emit = defineEmits(['update:modelValue'])
  const logs = computed(() => [...(props.o.logs || [])].reverse())
  const summary = computed(() => abnormalSummary(props.o.logs))
</script>

<style scoped>
  .sum { margin-bottom: 16px; padding: 8px 12px; border-radius: 4px; background: var(--el-color-warning-light-9); color: var(--el-color-warning-dark-2); font-size: 13px; }
  .tl { padding-left: 2px; }
  .ab { color: var(--el-color-warning-dark-2); }
  .tag { margin-right: 6px; }
  .note { margin-top: 4px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 18px; white-space: pre-wrap; }
</style>

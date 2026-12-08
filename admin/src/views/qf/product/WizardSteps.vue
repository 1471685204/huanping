<!-- 组件：新增商品三步步骤条（选择品类 → 填写详情 → 发布完成），12-07 照 Gemini 向导稿；只展示，不可点 -->
<template>
  <nav class="steps" aria-label="新增商品步骤">
    <template v-for="(t, i) in STEPS" :key="t">
      <span v-if="i" class="line" />
      <span class="step" :class="{ on: i + 1 === current, done: i + 1 < current }">
        <i class="no">{{ i + 1 }}</i>{{ t }}
      </span>
    </template>
  </nav>
</template>

<script setup lang="ts">
  // @ts-nocheck
  defineProps({ current: { type: Number, default: 1 } })
  const STEPS = ['选择商品品类', '填写商品详情', '发布完成']
</script>

<style scoped>
  .steps { display: flex; align-items: center; justify-content: center; gap: var(--qf-sp-4); padding: var(--qf-sp-4) var(--qf-sp-5); margin-bottom: var(--qf-sp-4); background: var(--qf-bg-card); border-radius: var(--qf-r-card); }
  .step { display: inline-flex; align-items: center; gap: 8px; color: var(--ui-tertiary); font-size: 14px; white-space: nowrap; }
  .no { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 50%; background: var(--qf-bg-th); color: var(--qf-text-3); font-size: var(--qf-fs-xs); font-style: normal; font-weight: 600; }
  .step.on { color: var(--ui-text); font-weight: 600; }
  .step.on .no { background: var(--ui-primary); color: #fff; }
  .step.done { color: var(--ui-secondary); }
  .step.done .no { background: var(--qf-primary-bg); color: var(--qf-primary); }
  .line { width: 90px; height: 1px; background: var(--ui-border); }
</style>

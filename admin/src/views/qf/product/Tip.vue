<!-- 小问号提示：鼠标移上去才显示说明文字，代替表单里成行的灰色提示（用户 2026-12-04 觉得页面太乱） -->
<template>
  <ElTooltip :content="text" placement="top" :show-after="150">
    <span class="tip-q">?</span>
  </ElTooltip>
</template>

<script setup lang="ts">
  defineProps<{ text: string }>()
</script>

<style scoped>
  .tip-q {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 14px;
    margin-left: 6px;
    border-radius: 50%;
    font-size: 10px;
    line-height: 1;
    color: #fff;
    background: var(--el-text-color-placeholder);
    cursor: help;
    vertical-align: middle;
  }
</style>

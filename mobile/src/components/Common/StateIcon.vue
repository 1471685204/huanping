<!--
  组件：订单状态彩色图标（「我的」页订单宫格专用）
  APP-UI规范-v4.md 第 3 节：功能宫格是全页唯一允许彩色图标的地方。
  图标是插画，渐变色写在这里（例外于「页面不写 hex」），颜色取自 variables.css 的主色 / 警告 / 成功等色相。
  用法：<StateIcon name="pending" />，name = 订单状态 pending / approved / partial / shipped / sent
-->
<template>
  <svg class="state-icon" viewBox="0 0 28 28" aria-hidden="true">
    <defs>
      <linearGradient :id="gid" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" :stop-color="c[0]" />
        <stop offset="1" :stop-color="c[1]" />
      </linearGradient>
    </defs>
    <!-- 待确认：时钟 -->
    <template v-if="name === 'pending'">
      <circle cx="14" cy="14" r="11" :fill="`url(#${gid})`" />
      <path d="M14 8.5V14l3.5 2.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </template>
    <!-- 待出库：清单 -->
    <template v-else-if="name === 'approved'">
      <rect x="5" y="3" width="18" height="22" rx="5" :fill="`url(#${gid})`" />
      <path d="M10 10h8M10 15h5" stroke="#fff" stroke-width="2" stroke-linecap="round" />
    </template>
    <!-- 部分出库：半满箱子 -->
    <template v-else-if="name === 'partial'">
      <path d="M3 9.5 14 4l11 5.5v10L14 25 3 19.5z" :fill="`url(#${gid})`" />
      <path d="M3 9.5 14 15l11-5.5M14 15v10" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round" />
    </template>
    <!-- 已出库：货车 -->
    <template v-else-if="name === 'shipped'">
      <rect x="2" y="7" width="15" height="13" rx="3.5" :fill="`url(#${gid})`" />
      <path d="M17 11h4.5l4 4.5V20H17z" :fill="c[0]" />
      <circle cx="8" cy="21" r="2.6" fill="#fff" :stroke="c[1]" stroke-width="1.8" />
      <circle cx="21" cy="21" r="2.6" fill="#fff" :stroke="c[1]" stroke-width="1.8" />
    </template>
    <!-- 已发货：对勾 -->
    <template v-else>
      <circle cx="14" cy="14" r="11" :fill="`url(#${gid})`" />
      <path d="m9 14.2 3.4 3.4L19 11" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </template>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ name: { type: String, default: 'pending' } })
// 每个状态一组渐变（浅 → 深）：蓝 / 橙 / 青绿 / 紫 / 绿
const COLORS = {
  pending: ['#7fb2ff', '#1966ff'],
  approved: ['#ffc27a', '#ff7d00'],
  partial: ['#7fe0d0', '#14b8a6'],
  shipped: ['#c3b5ff', '#7b61ff'],
  sent: ['#8ee3a8', '#00b42a']
}
const c = computed(() => COLORS[props.name] || COLORS.pending)
// 同页多个实例，渐变 id 不能重复
const gid = computed(() => `qf-state-${props.name}`)
</script>

<style scoped>
.state-icon { width: 28px; height: 28px; display: block; }
</style>

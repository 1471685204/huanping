<!--
  组件名称：Tabbar - 底部导航栏
  奇峰机车配件：分类 / 订单库 / 订单 / 我的
-->
<template>
  <!-- 12-08 蓝白改版：所有页面同一个底栏（选中主色蓝，未选中三级灰），颜色走 variables.css 的 Vant 变量 -->
  <van-tabbar route :fixed="true" :placeholder="true" :safe-area-inset-bottom="true" :border="false" class="app-tabbar">
    <van-tabbar-item to="/category" icon="apps-o">分类</van-tabbar-item>
    <van-tabbar-item to="/library" icon="todo-list-o" :badge="libCount || ''">订单库</van-tabbar-item>
    <van-tabbar-item to="/orders" icon="orders-o">订单</van-tabbar-item>
    <van-tabbar-item to="/profile" icon="user-o">我的</van-tabbar-item>
  </van-tabbar>
</template>

<script setup>
import { computed } from 'vue'
import { useDemoStore } from '@/stores/demoStore'

const store = useDemoStore()
const libCount = computed(() => store.libVisible.length)
</script>

<style scoped>
/* v4：贴底白色毛玻璃，顶部 0.5px 线，不加投影；选中黑字粗 + 图标主色，未选二级灰 */
.app-tabbar :deep(.van-tabbar) {
  -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
  box-shadow: inset 0 0.5px 0 var(--border-color);
}
.app-tabbar :deep(.van-tabbar-item--active) { background: transparent; font-weight: 600; }
.app-tabbar :deep(.van-tabbar-item--active .van-tabbar-item__icon) { color: var(--primary-color); }
.app-tabbar :deep(.van-badge) { background: var(--danger-color); }
</style>

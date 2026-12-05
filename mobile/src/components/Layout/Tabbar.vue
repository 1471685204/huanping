<!--
  组件名称：Tabbar - 底部导航栏
  奇峰机车配件：分类 / 订单库 / 订单 / 我的
-->
<template>
  <van-tabbar route :fixed="true" :placeholder="true" :safe-area-inset-bottom="true">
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
<!--
  页面：待审核提示（功能点 6 待审核提示页、7 未审核限制、8 审核后开放权限）
  未审核账号进入任何业务页都会被路由守卫拦到这里
-->
<template>
  <div class="page">
    <van-nav-bar title="账号审核中" fixed placeholder />
    <div class="box">
      <van-icon name="clock-o" size="64" color="var(--primary-color)" />
      <template v-if="refused">
        <h2>您的注册申请未通过</h2>
        <p>原因：{{ store.user?.refuseReason || '未填写' }}<br />如有疑问请联系奇峰业务人员。</p>
      </template>
      <template v-else>
        <h2>您的账号正在审核中</h2>
        <p>审核通过前，暂时不能查看价格、浏览产品和下单。<br />工作人员一般会在 1 个工作日内完成审核。</p>
      </template>
      <van-cell-group inset class="info">
        <van-cell title="公司名称" :value="store.user?.company" />
        <van-cell title="联系人" :value="store.user?.contact" />
        <van-cell title="账号" :value="store.user?.account" />
        <van-cell title="审核状态"><van-tag :type="refused ? 'danger' : 'warning'">{{ refused ? '已拒绝' : '待审核' }}</van-tag></van-cell>
      </van-cell-group>
      <div class="btns">
        <van-button block plain type="primary" @click="logout">退出登录</van-button>
      </div>
      <!-- 审核只能在后台做，APP 不提供任何跳过审核的入口 -->
      <div v-if="!refused" class="demo">演示说明：请到后台「客户管理 → 注册审核与客户等级」通过或拒绝该账号，本页 1~2 秒内自动更新，无需刷新。</div>
    </div>
  </div>
</template>

<script setup>
import { watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'

const router = useRouter()
const store = useDemoStore()
const refused = computed(() => store.user?.status === 'refused')
const logout = () => {
  store.logout()
  router.replace('/login')
}
// 后台「注册审核」通过后，这个页面 1~2 秒内自动跳进 APP
watch(
  () => store.isApproved,
  (ok) => {
    if (!ok) return
    showToast('审核已通过')
    router.replace('/category')
  }
)
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); }
.box { text-align: center; padding: 40px 0 30px; }
h2 { font-size: 20px; margin: 16px 0 8px; }
p { color: var(--text-secondary); font-size: 14px; line-height: 1.7; padding: 0 24px; }
.info { margin-top: 24px; text-align: left; }
.btns { margin: 24px 16px; }
.demo { margin: 0 16px; padding: 12px; border: 1px dashed var(--text-placeholder); border-radius: 8px; color: var(--text-tertiary); font-size: 12px; line-height: 1.6; text-align: left; }
</style>
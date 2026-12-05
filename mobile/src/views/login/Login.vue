<!--
  页面：登录（功能点 3 密码登录、92 忘记密码入口、1 注册入口）
  演示账号见页面底部
-->
<template>
  <div class="login-page">
    <div class="lang"><LangSwitch /></div>
    <div class="login-header">
      <img src="@/assets/images/logo.png" alt="Logo" class="logo-image" />
      <div>
        <h1 class="system-name">奇峰机车配件</h1>
        <p class="system-desc">摩托车电装品 B2B 订货平台</p>
      </div>
    </div>

    <div class="login-form">
      <van-tabs v-model:active="type" class="type-tabs" shrink>
        <van-tab title="手机号登录" name="phone" />
        <van-tab title="邮箱登录" name="email" />
      </van-tabs>
      <van-form @submit="onSubmit">
        <PhoneField v-if="type === 'phone'" v-model="form.phone" v-model:country="form.country" label="手机号" label-align="top"
          class="custom-field" :rules="phoneRules" />
        <van-field v-else v-model.trim="form.email" type="email" label="邮箱" label-align="top" class="custom-field"
          placeholder="请输入注册邮箱" clearable :rules="emailRules" />
        <van-field v-model="form.pwd" type="password" label="密码" label-align="top" class="custom-field"
          placeholder="请输入密码" :rules="[{ required: true, message: '请输入密码' }]" />
        <div class="links">
          <span class="link-text" @click="router.push('/register')">新客户注册</span>
          <span class="link-text" @click="router.push('/forgot')">忘记密码</span>
        </div>
        <van-button round block type="primary" native-type="submit" class="login-btn">登录</van-button>
      </van-form>

      <div class="demo-box">
        <div class="demo-title">演示账号（密码均为 123456）</div>
        <div v-for="d in demos" :key="d.show" class="demo-item" @click="fill(d)">
          <span>{{ d.show }}</span><van-tag :type="d.type" plain>{{ d.label }}</van-tag>
        </div>
        <div class="demo-reset" @click="store.resetDemo()">重置全部演示数据</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import PhoneField from '@/components/Common/PhoneField.vue'
import LangSwitch from '@/components/Common/LangSwitch.vue'
import { getCountry } from '@/mock/dialCodes'
import { phoneRules, emailRules, fullPhone } from '@/utils/account'

const router = useRouter()
const route = useRoute()
const store = useDemoStore()
const type = ref('phone')
const form = reactive({ phone: '', email: '', country: '尼日利亚', pwd: '' })
// 演示账号：点击自动填入（含国家区号）
const demos = [
  { kind: 'phone', country: '尼日利亚', phone: '8030000001', show: '+234 8030000001', label: '普通会员', type: 'primary' },
  { kind: 'phone', country: '巴西', phone: '11900000002', show: '+55 11900000002', label: 'VIP 会员', type: 'warning' },
  { kind: 'phone', country: '肯尼亚', phone: '700000003', show: '+254 700000003', label: '待审核 A（测通过）', type: 'danger' },
  { kind: 'phone', country: '尼日利亚', phone: '8030000005', show: '+234 8030000005', label: '待审核 B（测拒绝）', type: 'danger' },
  { kind: 'email', email: 'ahmed@cairobike.com', show: 'ahmed@cairobike.com', label: '待审核 C（邮箱）', type: 'danger' }
]
const fill = (d) => {
  type.value = d.kind
  if (d.kind === 'phone') Object.assign(form, { country: d.country, phone: d.phone })
  else form.email = d.email
  form.pwd = '123456'
}
const onSubmit = () => {
  try {
    const account = type.value === 'phone' ? fullPhone(getCountry(form.country).dial, form.phone) : form.email.toLowerCase()
    store.login(account, form.pwd)
    showToast('登录成功')
    router.replace(store.isApproved ? route.query.redirect || '/category' : '/pending')
  } catch (e) {
    showToast(e.message)
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  background: url('@/assets/images/login_bg.png') center / cover no-repeat;
  display: flex;
  flex-direction: column;
}
.login-page { position: relative; }
.lang { position: absolute; top: 14px; right: 16px; z-index: 2; }
.login-header { display: flex; align-items: center; gap: 16px; padding: 50px 24px 30px; }
.logo-image { width: 56px; height: 56px; }
.system-name { font-size: 20px; font-weight: 600; color: var(--primary-color); margin: 0; }
.system-desc { font-size: 12px; color: var(--text-secondary); margin: 8px 0 0; }
.login-form {
  flex: 1;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.3) 0%, #fff 15%);
  border-radius: 24px 24px 0 0;
  padding: 24px 24px;
  --van-cell-background: transparent;
}
.custom-field :deep(.van-field__control) { background: var(--primary-light); padding: 12px; border-radius: 8px; }
.type-tabs { --van-tabs-nav-background: transparent; margin-bottom: 8px; }
.custom-field :deep(.row) { background: var(--primary-light); padding: 8px 12px; border-radius: 8px; }
.custom-field :deep(.van-field__label) { font-weight: 600; margin-bottom: 8px; }
.links { display: flex; justify-content: space-between; padding: 4px 16px 0; font-size: 14px; }
.link-text { color: var(--primary-color); }
.login-btn { margin-top: 24px; height: 46px; border-radius: 8px; }
.demo-box { margin-top: 28px; background: var(--bg-fill); border-radius: 8px; padding: 12px; font-size: 14px; }
.demo-title { color: var(--text-tertiary); margin-bottom: 8px; }
.demo-item { display: flex; justify-content: space-between; padding: 8px 0; }
.demo-reset { margin-top: 8px; color: var(--danger-color); text-align: center; }
</style>
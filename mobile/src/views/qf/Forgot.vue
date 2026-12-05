<!--
  页面：找回密码（功能点 92）
  和注册一样分手机号 / 邮箱两种方式；手机号要选国家区号；验证码 6 位
-->
<template>
  <div class="page">
    <van-nav-bar title="找回密码" left-arrow fixed placeholder @click-left="router.back()" />
    <van-tabs v-model:active="type" @change="f.code = ''">
      <van-tab title="手机号找回" name="phone" />
      <van-tab title="邮箱找回" name="email" />
    </van-tabs>
    <van-form ref="formRef" @submit="onSubmit">
      <van-cell-group inset style="margin-top: 12px">
        <PhoneField v-if="type === 'phone'" v-model="f.phone" v-model:country="f.country" name="phone" label="手机号" placeholder="注册时使用的手机号" :rules="phoneRules" />
        <van-field v-else v-model.trim="f.email" name="email" type="email" label="邮箱" placeholder="注册时使用的邮箱" clearable :rules="emailRules" />
        <van-field v-model="f.code" type="digit" :maxlength="CODE_LEN" label="验证码" :placeholder="`${CODE_LEN} 位数字（演示 ${DEMO_CODE}）`" :rules="codeRules">
          <template #button>
            <van-button size="small" type="primary" plain :disabled="count > 0" native-type="button" @click="sendCode">
              {{ count > 0 ? `${count}s 后重发` : '获取验证码' }}
            </van-button>
          </template>
        </van-field>
        <van-field v-model="f.pwd" type="password" label="新密码" placeholder="至少 6 位" :rules="pwdRules" />
        <van-field v-model="f.pwd2" type="password" label="确认新密码" placeholder="再输入一次" :rules="[{ validator: (v) => v === f.pwd, message: '两次输入的密码不一致' }]" />
      </van-cell-group>
      <div class="hint">{{ type === 'email' ? '验证码会发送到该邮箱，请到邮箱查收；没收到请看垃圾邮件。' : '验证码会以短信发送到该手机号。' }}验证码 10 分钟内有效。</div>
      <div style="margin: 24px 16px"><van-button round block type="primary" native-type="submit">重置密码</van-button></div>
    </van-form>
  </div>
</template>

<script setup>
import { reactive, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import PhoneField from '@/components/Common/PhoneField.vue'
import { getCountry } from '@/mock/dialCodes'
import { CODE_LEN, DEMO_CODE, phoneRules, emailRules, codeRules, pwdRules, fullPhone, useCodeSender } from '@/utils/account'

const router = useRouter()
const store = useDemoStore()
const formRef = ref()
const type = ref('phone')
const f = reactive({ phone: '', email: '', country: '尼日利亚', code: '', pwd: '', pwd2: '' })
const account = computed(() => (type.value === 'phone' ? fullPhone(getCountry(f.country).dial, f.phone) : f.email.toLowerCase()))
const { count, send } = useCodeSender()

const sendCode = async () => {
  try {
    await formRef.value.validate(type.value)
  } catch (e) {
    return
  }
  // 账号不存在时不发验证码，直接提示
  if (!store.hasAccount(account.value)) return showToast(type.value === 'phone' ? '该手机号未注册，请检查国家区号和号码' : '该邮箱未注册')
  send(type.value, account.value)
}
const onSubmit = () => {
  try {
    store.resetPwd(account.value, f.code, f.pwd)
    showToast('密码已重置，请用新密码登录')
    router.replace('/login')
  } catch (e) {
    showToast(e.message)
  }
}
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); }
.hint { color: var(--text-tertiary); font-size: 12px; line-height: 1.6; padding: 8px 24px 0; }
</style>

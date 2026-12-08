<!--
  页面：客户注册（功能点 1 手机号/邮箱+验证码、2 注册资料、95/96 短信邮件验证码）
  - 手机号注册、邮箱注册分两个 Tab，由用户自己选（只输入 133 时无法判断是手机号还是邮箱）
  - 手机号 = 国家区号 + 号码，区号由国家决定，不能手填；所选国家即客户所在国家
  - 邮箱支持任意邮箱，只校验格式；验证码发到邮箱，用户自己去邮箱查收
  - 验证码 6 位数字，60 秒后可重发
-->
<template>
  <div class="page">
    <van-nav-bar title="新客户注册" left-arrow fixed placeholder @click-left="router.back()" />
    <van-notice-bar left-icon="info-o" wrapable text="注册后需要后台人工审核，审核通过后才能查看价格、浏览产品和下单。" />
    <van-tabs v-model:active="type" class="tabs" @change="f.code = ''">
      <van-tab title="手机号注册" name="phone" />
      <van-tab title="邮箱注册" name="email" />
    </van-tabs>
    <van-form ref="formRef" @submit="onSubmit">
      <van-cell-group inset title="账号信息">
        <PhoneField v-if="type === 'phone'" v-model="f.phone" v-model:country="f.country" scope="reg" name="phone" label="手机号" :rules="phoneRules" />
        <van-field v-else v-model.trim="f.email" name="email" type="email" label="邮箱" placeholder="任意邮箱，如 name@gmail.com" clearable :rules="emailRules" />
        <van-field v-model="f.code" type="digit" :maxlength="CODE_LEN" label="验证码" :placeholder="`${CODE_LEN} 位数字（演示 ${DEMO_CODE}）`" :rules="codeRules">
          <template #button>
            <van-button size="small" type="primary" plain :disabled="count > 0" native-type="button" @click="sendCode">
              {{ count > 0 ? `${count}s 后重发` : '获取验证码' }}
            </van-button>
          </template>
        </van-field>
        <van-field v-model="f.pwd" type="password" label="设置密码" placeholder="至少 6 位" :rules="pwdRules" />
      </van-cell-group>
      <div v-if="type === 'email'" class="hint">验证码会发送到您填写的邮箱，请到邮箱查收；没收到请看垃圾邮件。验证码 10 分钟内有效。</div>
      <div v-else class="hint">验证码会以短信发送到该手机号，10 分钟内有效。</div>

      <van-cell-group inset title="公司资料">
        <van-field v-model="f.company" label="公司名称" placeholder="请输入公司名称" :rules="[{ required: true, message: '请填写公司名称' }]" />
        <van-field v-model="f.contact" label="联系人" placeholder="请输入联系人" :rules="[{ required: true, message: '请填写联系人' }]" />
        <!-- 手机号注册：登录手机号即联系电话、所选国家即所在国家，后台自动保存，这里不再展示 -->
        <!-- 邮箱注册：联系电话单独填，所在国家取联系电话选的国家，同样不单独展示 -->
        <PhoneField v-if="type === 'email'" v-model="f.phone" v-model:country="f.country" scope="reg" name="contactPhone" label="联系电话" :rules="phoneRules" />
      </van-cell-group>
      <div class="btn"><van-button round block type="primary" native-type="submit">提交注册</van-button></div>
    </van-form>
  </div>
</template>

<script setup>
import { reactive, ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import PhoneField from '@/components/Common/PhoneField.vue'
import { getCountry } from '@/mock/dialCodes'
import { regCountries } from '../../../../shared/qfRegions.js'
import { CODE_LEN, DEMO_CODE, phoneRules, emailRules, codeRules, pwdRules, fullPhone, useCodeSender } from '@/utils/account'

const router = useRouter()
const store = useDemoStore()
const formRef = ref()
const type = ref('phone')
const f = reactive({ phone: '', email: '', country: '尼日利亚', code: '', pwd: '', company: '', contact: '' })
const dial = computed(() => getCountry(f.country).dial)
// 默认尼日利亚；后台关了它的注册时，换成第一个开放注册的国家（12-07）
watch(() => regCountries(store.state), (list) => {
  if (list.length && !list.some((c) => c.name === f.country)) f.country = list[0].name
}, { immediate: true })
const { count, send } = useCodeSender()

// 只校验账号这一个字段，通过后再发验证码
const sendCode = async () => {
  try {
    await formRef.value.validate(type.value)
  } catch (e) {
    return
  }
  send(type.value, type.value === 'phone' ? fullPhone(dial.value, f.phone) : f.email)
}

const onSubmit = () => {
  try {
    const phone = fullPhone(dial.value, f.phone)
    store.register({
      accountType: type.value,
      account: type.value === 'phone' ? phone : f.email.toLowerCase(),
      code: f.code, pwd: f.pwd, company: f.company, contact: f.contact,
      phone, country: f.country
    })
    router.replace('/pending')
  } catch (e) {
    showToast(e.message)
  }
}
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 30px; }
.tabs { margin-bottom: 4px; }
.hint { color: var(--text-tertiary); font-size: 12px; line-height: 1.6; padding: 8px 24px 0; }
.btn { margin: 24px 16px; }
</style>

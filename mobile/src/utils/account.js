/**
 * 账号相关的校验与工具（注册 / 登录 / 找回密码 / 收货地址共用）
 *
 * 规则（参考 Google 账号体系）：
 * - 手机号和邮箱分两种方式，由用户自己选，不靠输入内容猜。
 *   原因：只输入 133 时，既可能是手机号开头，也可能是 133xxxx@qq.com 这种邮箱开头，没输完无法判断。
 * - 手机号 = 国家区号 + 号码。区号由所选国家决定，不能手填。
 *   号码开头的 0 是国内拨号前缀（如尼日利亚 0803…），保存时自动去掉。
 * - 邮箱支持任意邮箱（Gmail、Outlook、QQ、企业邮箱等），只校验格式，验证码发到该邮箱由用户自己查收。
 * - 短信、邮件验证码都是 6 位数字，10 分钟内有效，60 秒后可重发（正式环境由后端控制）。
 */
import { ref, onUnmounted } from 'vue'
import { showToast } from 'vant'

export const CODE_LEN = 6
export const DEMO_CODE = '123456'

/** 去掉非数字和开头的 0 */
export const normPhone = (num) => String(num || '').replace(/\D/g, '').replace(/^0+/, '')
/** 完整手机号，作为登录账号保存：「+234 8030000001」 */
export const fullPhone = (dial, num) => `${dial} ${normPhone(num)}`

export const isPhoneNum = (num) => /^\d{6,14}$/.test(normPhone(num))
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim())
export const isCode = (v) => new RegExp(`^\\d{${CODE_LEN}}$`).test(v || '')

export const phoneRules = [{ validator: isPhoneNum, message: '请输入正确的手机号' }]
export const emailRules = [{ validator: isEmail, message: '请输入正确的邮箱地址' }]
export const codeRules = [{ validator: isCode, message: `请输入 ${CODE_LEN} 位验证码` }]
export const pwdRules = [{ validator: (v) => (v || '').length >= 6, message: '密码至少 6 位' }]

/**
 * 发送验证码 + 60 秒倒计时
 * check() 返回 { ok, to, msg }：ok=false 时提示 msg 不发送
 */
export function useCodeSender() {
  const count = ref(0)
  let t = null
  const send = (type, to) => {
    if (count.value > 0) return
    showToast(
      type === 'email'
        ? { message: `验证码已发送至\n${to}\n请到邮箱查收，没收到请看垃圾邮件\n（演示验证码 ${DEMO_CODE}）`, duration: 3500 }
        : { message: `短信验证码已发送至\n${to}\n（演示验证码 ${DEMO_CODE}）`, duration: 3000 }
    )
    count.value = 60
    t = setInterval(() => --count.value <= 0 && clearInterval(t), 1000)
  }
  onUnmounted(() => clearInterval(t))
  return { count, send }
}

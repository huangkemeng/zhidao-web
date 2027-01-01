// 记住密码：密码用 AES-GCM 加密后存入 localStorage，登录页回填时再解密。
// 加密密钥与密文分开存放；Web Crypto 不可用（非安全上下文）时静默跳过，不阻塞登录。
const CREDS_KEY = 'zhidao_saved_credentials'
const KEY_STORE = 'zhidao_cred_key'

type StoredCredentials = {
  v: number
  email: string
  iv: string
  ct: string
}

function toB64(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

function fromB64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

function subtle(): SubtleCrypto | null {
  return typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null
}

async function getKey(api: SubtleCrypto): Promise<CryptoKey> {
  let raw = localStorage.getItem(KEY_STORE)
  if (!raw) {
    raw = toB64(crypto.getRandomValues(new Uint8Array(32)))
    localStorage.setItem(KEY_STORE, raw)
  }
  return api.importKey('raw', fromB64(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

/** 登录成功后调用：加密并保存账号密码；失败时静默跳过 */
export async function saveCredentials(email: string, password: string): Promise<void> {
  const api = subtle()
  if (!api || !password) return
  try {
    const key = await getKey(api)
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encrypted = await api.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(password))
    const record: StoredCredentials = {
      v: 1,
      email,
      iv: toB64(iv),
      ct: toB64(new Uint8Array(encrypted)),
    }
    localStorage.setItem(CREDS_KEY, JSON.stringify(record))
  } catch {
    // 加密或存储失败时保持安静，不影响登录
  }
}

/** 读取并解密记住的账号密码；没有记录或解密失败时返回 null */
export async function loadCredentials(): Promise<{ email: string; password: string } | null> {
  const api = subtle()
  if (!api) return null
  try {
    const raw = localStorage.getItem(CREDS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredCredentials
    if (!parsed || !parsed.iv || !parsed.ct) return null
    const key = await getKey(api)
    const plain = await api.decrypt({ name: 'AES-GCM', iv: fromB64(parsed.iv) }, key, fromB64(parsed.ct))
    return { email: parsed.email, password: new TextDecoder().decode(plain) }
  } catch {
    return null
  }
}

/** 取消记住时清除已保存的凭据 */
export function clearCredentials(): void {
  localStorage.removeItem(CREDS_KEY)
}

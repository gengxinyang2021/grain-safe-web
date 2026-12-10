import type { Directive, DirectiveBinding } from 'vue'
import type { PermissionCode } from '@/constants'
import { useAuthStore } from '@/stores/auth'

type PermValue = PermissionCode | PermissionCode[]

function applyPermission(el: HTMLElement, binding: DirectiveBinding<PermValue>) {
  const authStore = useAuthStore()
  const required = binding.value
  if (!required) return
  const allowed = authStore.hasPerm(required)

  if (binding.modifiers.disable) {
    const btn = el as HTMLButtonElement
    btn.disabled = !allowed
    el.classList.toggle('is-disabled', !allowed)
    el.style.pointerEvents = allowed ? '' : 'none'
    el.style.opacity = allowed ? '' : '0.45'
    if (!allowed) {
      el.setAttribute('title', '当前角色无此操作权限')
    } else {
      el.removeAttribute('title')
    }
  } else {
    if (!allowed) {
      if (el.dataset.prevDisplay === undefined) {
        el.dataset.prevDisplay = el.style.display || ''
      }
      el.style.display = 'none'
    } else if (el.dataset.prevDisplay !== undefined) {
      el.style.display = el.dataset.prevDisplay
    }
  }
}

export const vPerm: Directive<HTMLElement, PermValue> = {
  mounted(el, binding) {
    applyPermission(el, binding)
  },
  updated(el, binding) {
    applyPermission(el, binding)
  }
}

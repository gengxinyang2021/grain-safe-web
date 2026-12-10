import { ref } from 'vue'
import type { ThemeMode } from '@/types'

const currentTheme = ref<ThemeMode>('light')

export function applyTheme(theme: ThemeMode) {
  currentTheme.value = theme
  const isDark = theme === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
}

export function useTheme() {
  return {
    currentTheme,
    applyTheme
  }
}

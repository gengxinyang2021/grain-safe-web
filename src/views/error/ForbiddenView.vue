<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores'

const router = useRouter()
const authStore = useAuthStore()
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-admin-bg px-4">
    <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-2xl font-bold text-risk-critical">
        403
      </div>
      <h1 class="mt-4 text-xl font-semibold text-slate-800">暂无该模块访问权限</h1>
      <p class="mt-2 text-sm text-slate-500">
        当前登录角色为「{{ authStore.user?.roleName || '未登录' }}」，该功能仅限更高权限账号访问。
      </p>
      <div class="mt-6 flex items-center justify-center gap-3">
        <el-button type="primary" @click="router.push('/dashboard')">返回综合驾驶舱</el-button>
        <el-button @click="router.back()">返回上一页</el-button>
      </div>
    </div>
  </div>
</template>

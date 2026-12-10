<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-admin-bg px-4">
    <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-2xl font-bold text-slate-600">
        404
      </div>
      <h1 class="mt-4 text-xl font-semibold text-slate-800">访问的页面不存在</h1>
      <p class="mt-2 text-sm text-slate-500">
        请检查路由地址是否正确，或点击下方按钮返回粮安智控首页。
      </p>
      <div class="mt-6 flex items-center justify-center gap-3">
        <el-button type="primary" @click="router.push('/dashboard')">返回综合驾驶舱</el-button>
        <el-button @click="router.back()">返回上一页</el-button>
      </div>
    </div>
  </div>
</template>

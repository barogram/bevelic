---
title: "第一次用 Vue.js 写管理后台"
pubDatetime: "2020-09-17T00:38:27+08:00"
description: "我原来只用 jQuery 改过页面。这次得自己写组件、传数据，还得把路由串起来。"
slug: "di-yi-ci-yong-vue-js-xie-ye-mian"
legacyPath: "/2020/09/17/di-yi-ci-yong-vue-js-xie-ye-mian/"
tags: ["JavaScript", "前端", "Vue"]
categories: ["前端", "Vue"]
topic: "frontend"
recordedOn: "2026-03-18"
retrospective: true
---

2020 年，我第一次用 Vue 写管理后台。之前一直写后端，改页面也就用过一点 jQuery。下面的例子后来按 Vue 3 的写法整理过。

## 为什么选 Vue

当时也看了 Angular 和 React。Angular 要学的东西有点多，React 的 JSX 我一时没适应。Vue 有中文文档，照着例子就能动手。

## 环境搭建

### 安装 Node.js

```bash
# Mac
brew install node

# 验证
node -v
npm -v
```

### 创建项目

```bash
npm init vue@latest my-project

# 或者使用 Vite（更快）
npm create vite@latest my-project -- --template vue
```

我用的是 Vue CLI：

```bash
npm install -g @vue/cli
vue create my-admin
```

## 第一个组件

Vue 的核心是组件化。

```vue
<template>
  <div class="user-card">
    <h2>{{ user.name }}</h2>
    <p>{{ user.email }}</p>
    <button @click="handleClick">点击</button>
  </div>
</template>

<script>
export default {
  name: 'UserCard',
  props: {
    user: {
      type: Object,
      required: true
    }
  },
  methods: {
    handleClick() {
      this.$emit('click', this.user.id)
    }
  }
}
</script>

<style scoped>
.user-card {
  padding: 16px;
  border: 1px solid #ddd;
  border-radius: 8px;
}
</style>
```

## 数据绑定

在输入框里改一个值，页面上用到它的地方也跟着变。

```javascript
export default {
  data() {
    return {
      count: 0,
      message: 'Hello Vue',
      users: []
    }
  },
  computed: {
    reversedMessage() {
      return this.message.split('').reverse().join('')
    }
  },
  watch: {
    count(newVal, oldVal) {
      console.log(`count 从 ${oldVal} 变成 ${newVal}`)
    }
  }
}
```

## 路由配置

```javascript
// router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/Home.vue'
import About from '@/views/About.vue'

const routes = [
  { path: '/', name: 'Home', component: Home },
  { path: '/about', name: 'About', component: About }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
```

## 状态管理：Pinia

后来项目大了，用 Pinia 做状态管理：

```javascript
// stores/user.js
import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', {
  state: () => ({
    userInfo: null,
    token: ''
  }),
  getters: {
    isLoggedIn: (state) => !!state.token
  },
  actions: {
    async login(username, password) {
      const res = await fetch('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      })
      const data = await res.json()
      this.token = data.token
      this.userInfo = data.user
    },
    logout() {
      this.token = ''
      this.userInfo = null
    }
  }
})
```

## 踩过的坑

### 响应式失效

```javascript
// 这样改数据，页面不会更新
this.user.name = '新名字'

// 正确方式
this.user = { ...this.user, name: '新名字' }
```

### 组件通信

- 父子通信：props + emit
- 兄弟通信：EventBus / Pinia
- 跨级通信：provide / inject

### 生命周期

```
created → mounted → updated → unmounted
```

异步操作要在 mounted 之后执行。

## 写完第一个后台

照着文档把数据和组件接起来倒是很快，最耗时间的还是 CSS。每次以为页面快写完了，调样式又得花半天。2020 年之后我才开始认真补前端。

## Vue 3 组合式 API

后来 Vue 3 出了 Composition API，更灵活：

```vue
<script setup>
import { ref, computed, onMounted } from 'vue'

const count = ref(0)
const double = computed(() => count.value * 2)

function increment() {
  count.value++
}

onMounted(() => {
  console.log('组件挂载完成')
})
</script>

<template>
  <div>
    <p>Count: {{ count }}</p>
    <p>Double: {{ double }}</p>
    <button @click="increment">+1</button>
  </div>
</template>
```

Composition API 让逻辑复用更方便了。

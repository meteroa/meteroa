<script setup lang="ts">
import { useRoute } from 'vue-router'
const route = useRoute()
</script>

<template>
  <el-empty :description="`「${(route.meta.title as string) || '该模块'}」开发中`" />
</template>

import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/DashboardView.vue') },
        { path: 'accounting', name: 'accounting', component: () => import('@/views/AccountingView.vue') },
        { path: 'statistics', name: 'statistics', component: () => import('@/views/StatisticsView.vue') },
        { path: 'family', name: 'family', component: () => import('@/views/FamilyView.vue') },
        { path: 'assets', name: 'assets', component: () => import('@/views/AssetView.vue') },
        { path: 'vehicles', name: 'vehicles', component: () => import('@/views/VehicleView.vue') },
        { path: 'todos', name: 'todos', component: () => import('@/views/TodoView.vue') },
        { path: 'timeline', name: 'timeline', component: () => import('@/views/TimelineView.vue') },
        { path: 'entities', name: 'entities', component: () => import('@/views/EntityView.vue') },
        { path: 'data', name: 'data', component: () => import('@/views/DataView.vue') },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { requiresAuth: false },
    },
  ],
})

router.beforeEach((to) => {
  const token = localStorage.getItem('familyhub_token')
  if (to.meta.requiresAuth !== false && !token) {
    return { name: 'login' }
  }
  if ((to.name === 'login' || to.name === 'register') && token) {
    return { name: 'dashboard' }
  }
})

export default router
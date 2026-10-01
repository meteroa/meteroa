import { createRouter, createWebHistory } from 'vue-router'
import { ADMIN_TOKEN_KEY } from '@/api/client'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/admin/AdminLogin.vue'),
      meta: { requiresAuth: false, title: '管理员登录' },
    },
    {
      path: '/',
      component: () => import('@/views/admin/AdminLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/admin/StatsView.vue'), meta: { title: '仪表盘' } },
        { path: 'users', name: 'users', component: () => import('@/views/admin/UsersView.vue'), meta: { title: '用户管理' } },
        { path: 'accounting', name: 'accounting', component: () => import('@/views/admin/AccountingView.vue'), meta: { title: '记账管理' } },
        { path: 'gift-ledger', name: 'gift-ledger', component: () => import('@/views/admin/GiftLedgerView.vue'), meta: { title: '人情礼薄' } },
        { path: 'events', name: 'events', component: () => import('@/views/admin/EventsView.vue'), meta: { title: '事件管理' } },
        { path: 'notes', name: 'notes', component: () => import('@/views/admin/NotesView.vue'), meta: { title: '笔记管理' } },
        { path: 'purchases', name: 'purchases', component: () => import('@/views/admin/PurchasesView.vue'), meta: { title: '采购管理' } },
        { path: 'dates', name: 'dates', component: () => import('@/views/admin/DatesView.vue'), meta: { title: '日期管理' } },
        { path: 'messages', name: 'messages', component: () => import('@/views/admin/MessagesView.vue'), meta: { title: '留言板' } },
        { path: 'inbox', name: 'inbox', component: () => import('@/views/admin/InboxView.vue'), meta: { title: '私信收件箱' } },
        { path: 'assets', name: 'assets', component: () => import('@/views/admin/AssetsView.vue'), meta: { title: '资产管理' } },
        { path: 'files', name: 'files', component: () => import('@/views/admin/FilesView.vue'), meta: { title: '证件库' } },
        { path: 'biographies', name: 'biographies', component: () => import('@/views/admin/BiographiesView.vue'), meta: { title: '人生传记' } },
        { path: 'rewards', name: 'rewards', component: () => import('@/views/admin/RewardsView.vue'), meta: { title: '积分管理' } },
        { path: 'vehicles', name: 'vehicles', component: () => import('@/views/admin/VehiclesView.vue'), meta: { title: '车辆管理' } },
        { path: 'health', name: 'health', component: () => import('@/views/admin/HealthView.vue'), meta: { title: '健康管理' } },
        { path: 'secrets', name: 'secrets', component: () => import('@/views/admin/SecretsView.vue'), meta: { title: '保险箱' } },
        { path: 'entities', name: 'entities', component: () => import('@/views/admin/EntitiesView.vue'), meta: { title: '实体管理' } },
        { path: 'todos', name: 'todos', component: () => import('@/views/admin/TodosView.vue'), meta: { title: '待办管理' } },
        { path: 'families', name: 'families', component: () => import('@/views/admin/FamiliesView.vue'), meta: { title: '家庭管理' } },
        { path: 'llm', name: 'llm', component: () => import('@/views/admin/LLMConfigView.vue'), meta: { title: '大模型配置' } },
        { path: 'vector', name: 'vector', component: () => import('@/views/admin/VectorView.vue'), meta: { title: '向量数据库' } },
        { path: 'receipts', name: 'receipts', component: () => import('@/views/admin/ReceiptsView.vue'), meta: { title: '智惠采买' } },
        { path: 'kitchen', name: 'kitchen', component: () => import('@/views/admin/KitchenView.vue'), meta: { title: '灵感厨房' } },
        { path: 'logs', name: 'logs', component: () => import('@/views/admin/LogsView.vue'), meta: { title: '操作日志' } },
        { path: 'data-transfer', name: 'data-transfer', component: () => import('@/views/admin/DataTransferView.vue'), meta: { title: '数据导入导出' } },
        { path: 'push', name: 'push', component: () => import('@/views/admin/PushView.vue'), meta: { title: '消息推送' } },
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
  const token = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (to.meta.requiresAuth !== false && !token) {
    return { name: 'login' }
  }
  if (to.name === 'login' && token) {
    return { name: 'dashboard' }
  }
})

router.afterEach((to) => {
  const pageTitle = to.meta.title as string | undefined
  document.title = pageTitle ? `${pageTitle} - 觅途家 · 管理后台` : '觅途家 · 管理后台'
})

export default router

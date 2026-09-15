<template>
  <view class="page-wrap">
    <FHHeader title="灵感厨房" fallback-url="/pages/tabbar/home/index" />

    <!-- Top Tabs -->
    <view class="tab-header">
      <view
        class="tab-item"
        :class="{ active: currentTab === 'pantry' }"
        @click="currentTab = 'pantry'"
      >
        <text class="tab-icon">🥗</text>
        <text class="tab-title">食材库 ({{ inStockCount }})</text>
        <view class="tab-line" v-if="currentTab === 'pantry'"></view>
      </view>
      <view
        class="tab-item"
        :class="{ active: currentTab === 'recipes' }"
        @click="currentTab = 'recipes'"
      >
        <text class="tab-icon">🍳</text>
        <text class="tab-title">智能菜谱</text>
        <view class="tab-line" v-if="currentTab === 'recipes'"></view>
      </view>
    </view>

    <!-- TAB 1: 食材库 -->
    <scroll-view scroll-y class="content-scroll" v-if="currentTab === 'pantry'">
      <!-- Expiry Stats Bar -->
      <view class="stats-card">
        <view class="stat-col" @click="filterUrgency = 'all'">
          <text class="stat-num">{{ pantryStats.totalInStock || 0 }}</text>
          <text class="stat-label">全部在库</text>
        </view>
        <view class="stat-col urgent" @click="filterUrgency = 'urgent'">
          <text class="stat-num urgent-text">{{ pantryStats.expiringSoonCount || 0 }}</text>
          <text class="stat-label">3天内临期</text>
        </view>
        <view class="stat-col warning" @click="filterUrgency = 'fresh'">
          <text class="stat-num fresh-text">{{ pantryStats.freshCount || 0 }}</text>
          <text class="stat-label">新鲜充裕</text>
        </view>
        <view class="stat-col expired" @click="filterUrgency = 'expired'">
          <text class="stat-num expired-text">{{ pantryStats.expiredCount || 0 }}</text>
          <text class="stat-label">已过期</text>
        </view>
      </view>

      <!-- Category Filter Chips -->
      <scroll-view scroll-x class="cat-filter-scroll">
        <view
          class="cat-chip"
          :class="{ active: selectedCat === c.key }"
          v-for="c in categories"
          :key="c.key"
          @click="selectCategory(c.key)"
        >
          {{ c.label }}
        </view>
      </scroll-view>

      <!-- Action Row -->
      <view class="pantry-action-row">
        <view class="ai-banner-small" @click="openAiGenerateDialog">
          <text class="ai-btn-icon">🤖</text>
          <view class="ai-btn-text">
            <text class="ai-title">临期优先 · AI 智能组菜</text>
            <text class="ai-sub">根据当前临期食材自动组合营养美味食谱</text>
          </view>
        </view>
        <view class="add-pantry-btn" @click="showAddModal = true">
          <text class="add-icon">➕</text>
          <text>新增食材</text>
        </view>
      </view>

      <!-- Ingredients List -->
      <view v-if="loadingPantry" class="loading-box">
        <text class="loading-spinner">⏳</text>
        <text class="loading-text">正在查询食材库存...</text>
      </view>

      <view v-else-if="filteredIngredients.length === 0" class="empty-guide-card">
        <text class="guide-icon">🥬</text>
        <view class="guide-title">暂无在库食材</view>
        <view class="guide-desc">
          您可以在「智惠采买」拍照录入购物小票时勾选同步生鲜食材，也可以点击「新增食材」手动录入。
        </view>
        <button class="guide-btn" @click="showAddModal = true">手动录入食材</button>
      </view>

      <view v-else class="ingredients-list">
        <view
          class="ingredient-card"
          v-for="item in filteredIngredients"
          :key="item.id"
          :class="item.urgency"
        >
          <view class="ing-left">
            <view class="ing-name-row">
              <text class="ing-name">{{ item.name }}</text>
              <!-- Urgency Badge -->
              <text class="urgency-badge urgent" v-if="item.urgency === 'urgent'">
                🔴 剩 {{ item.daysLeft }} 天到期
              </text>
              <text class="urgency-badge warning" v-else-if="item.urgency === 'warning'">
                🟡 剩 {{ item.daysLeft }} 天
              </text>
              <text class="urgency-badge fresh" v-else-if="item.urgency === 'fresh'">
                🟢 剩 {{ item.daysLeft }} 天
              </text>
              <text class="urgency-badge expired" v-else>
                ⚠️ 已过期
              </text>
            </view>

            <view class="ing-meta-row">
              <text class="ing-meta-item">存量：{{ item.quantity }} {{ item.unit }}</text>
              <text class="ing-meta-item">方式：{{ formatStorage(item.storageType) }}</text>
              <text class="ing-meta-item">购入：{{ item.purchaseDate }}</text>
            </view>
          </view>

          <!-- Quick Actions -->
          <view class="ing-right">
            <button class="action-btn consume" @click="handleConsume(item)">消耗</button>
            <text class="del-icon" @click="handleDelete(item.id)">🗑️</text>
          </view>
        </view>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <!-- TAB 2: 智能菜谱 -->
    <scroll-view scroll-y class="content-scroll" v-if="currentTab === 'recipes'">
      <!-- AI Recipe Generator Banner -->
      <view class="ai-recipe-hero" @click="openAiGenerateDialog">
        <view class="hero-content">
          <view class="hero-badge">✨ AI 智能大厨</view>
          <view class="hero-title">自动分析食材，定制家庭专属食谱</view>
          <view class="hero-desc">算法优先挑选即将到期的食材作为核心用料，杜绝厨房食材变质浪费！</view>
          <view class="hero-action-btn">🤖 开始临期组菜</view>
        </view>
      </view>

      <!-- Saved Recipes List -->
      <view class="recipe-section-header">
        <text class="section-title">我的家庭菜谱库 ({{ recipes.length }})</text>
        <text class="refresh-btn" @click="loadRecipes">刷新</text>
      </view>

      <view v-if="loadingRecipes" class="loading-box">
        <text class="loading-spinner">⏳</text>
        <text class="loading-text">正在加载菜谱库...</text>
      </view>

      <view v-else-if="recipes.length === 0" class="empty-guide-card">
        <text class="guide-icon">🍳</text>
        <view class="guide-title">菜谱库暂无保存的菜谱</view>
        <view class="guide-desc">点击上方「开始临期组菜」，由 AI 根据食材库为你定制一道美味佳肴并保存吧！</view>
      </view>

      <view v-else class="recipes-grid">
        <view
          class="recipe-card"
          v-for="r in recipes"
          :key="r.id"
          @click="viewRecipeDetail(r)"
        >
          <view class="recipe-top">
            <text class="recipe-title">{{ r.title }}</text>
            <text class="recipe-source-tag" v-if="r.source === 'ai'">AI 智能</text>
          </view>
          <view class="recipe-meta-row">
            <text class="meta-tag" v-if="r.cookingTime">⏱️ {{ r.cookingTime }}</text>
            <text class="meta-tag" v-if="r.difficulty">🔥 {{ r.difficulty }}</text>
          </view>
          <!-- Tags -->
          <view class="recipe-tags" v-if="r.tags && r.tags.length > 0">
            <text class="recipe-tag-chip" v-for="t in r.tags" :key="t">{{ t }}</text>
          </view>
          <!-- Ingredients snippet -->
          <view class="recipe-ing-snippet" v-if="r.ingredients && r.ingredients.length > 0">
            用料：{{ r.ingredients.map((i: any) => `${i.name}${i.amount}`).join('、') }}
          </view>
        </view>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <!-- AI Recipe Generator Dialog Modal -->
    <view class="modal-mask" v-if="showAiDialog">
      <view class="modal-box">
        <view class="modal-header">
          <text class="modal-title">🤖 智能生成菜谱配置</text>
          <text class="modal-close" @click="showAiDialog = false">✕</text>
        </view>

        <view class="modal-body-pad">
          <!-- Priority Notice -->
          <view class="ai-notice-box">
            <text class="notice-icon">💡</text>
            <text class="notice-text">
              系统已检测到您食材库中优先需要消耗的食材，AI 将强制将它们作为核心用料设计食谱。
            </text>
          </view>

          <!-- Servings -->
          <view class="form-item">
            <text class="form-label">就餐人数</text>
            <view class="chip-options">
              <view
                class="option-chip"
                :class="{ active: aiConfig.servings === n }"
                v-for="n in [1, 2, 3, 4, 5]"
                :key="n"
                @click="aiConfig.servings = n"
              >
                {{ n }} 人食
              </view>
            </view>
          </view>

          <!-- Taste -->
          <view class="form-item">
            <text class="form-label">口味偏好</text>
            <view class="chip-options">
              <view
                class="option-chip"
                :class="{ active: aiConfig.taste === t }"
                v-for="t in ['家常清淡', '微辣下饭', '少油快手', '营养减脂', '浓郁酱香']"
                :key="t"
                @click="aiConfig.taste = t"
              >
                {{ t }}
              </view>
            </view>
          </view>

          <!-- Meal Type -->
          <view class="form-item">
            <text class="form-label">用餐类型</text>
            <view class="chip-options">
              <view
                class="option-chip"
                :class="{ active: aiConfig.mealType === m }"
                v-for="m in ['晚餐', '午餐', '快手便当', '周末大餐']"
                :key="m"
                @click="aiConfig.mealType = m"
              >
                {{ m }}
              </view>
            </view>
          </view>

          <!-- Special craving -->
          <view class="form-item">
            <text class="form-label">特别指定想搭配的食材（选填）</text>
            <input
              class="form-input"
              v-model="aiConfig.specifiedIngredients"
              placeholder="例如：想喝热汤、加点豆腐等"
            />
          </view>
        </view>

<<<<<<< HEAD
        <!-- Modal Footer / Generating Progress State -->
        <view class="generating-progress-box" v-if="generatingRecipe">
          <view class="gen-spinner">🍳</view>
          <view class="gen-progress-text">
            <text class="gen-main-status">{{ generatingStageText }}</text>
            <text class="gen-sub-hint">AI 正在深度思考荤素均衡配比，约需 20~35 秒，请稍候...</text>
          </view>
        </view>

        <view class="modal-footer" v-else>
          <button class="btn-cancel" @click="showAiDialog = false">取消</button>
          <button class="btn-confirm" @click="doGenerateRecipe">
            ✨ 开始生成今日食谱套餐
=======
        <view class="modal-footer">
          <button class="btn-cancel" @click="showAiDialog = false">取消</button>
          <button class="btn-confirm" :disabled="generatingRecipe" @click="doGenerateRecipe">
            {{ generatingRecipe ? 'AI 正在组菜中...' : '生成今日食谱' }}
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
          </button>
        </view>
      </view>
    </view>

<<<<<<< HEAD
    <!-- Recipe Detail Modal (Meal Plan or Single Recipe) -->
    <view class="modal-mask" v-if="activeRecipe">
      <view class="modal-box large">
        <view class="modal-header">
          <view class="modal-title-wrap">
            <text class="modal-title">{{ activeRecipe.mealTitle || activeRecipe.title }}</text>
            <view class="meal-sub-badges" v-if="activeRecipe.dishes && activeRecipe.dishes.length > 0">
              <text class="sub-badge people">👥 {{ activeRecipe.servings || 2 }}人食</text>
              <text class="sub-badge count">🍲 {{ activeRecipe.dishes.length }}道精选佳肴</text>
              <text class="sub-badge taste">🥢 {{ activeRecipe.taste || '家常' }}</text>
            </view>
          </view>
=======
    <!-- Recipe Detail Modal (AI Generated or Saved) -->
    <view class="modal-mask" v-if="activeRecipe">
      <view class="modal-box large">
        <view class="modal-header">
          <text class="modal-title">{{ activeRecipe.title }}</text>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
          <text class="modal-close" @click="activeRecipe = null">✕</text>
        </view>

        <scroll-view scroll-y class="modal-scroll">
          <!-- Priority Highlight Banner -->
          <view class="priority-used-banner" v-if="activeRecipe.expiringIngredientsUsed && activeRecipe.expiringIngredientsUsed.length > 0">
            <text class="priority-icon">🔥</text>
            <view class="priority-text">
<<<<<<< HEAD
              <text class="priority-title">已优先消化在库临期食材：</text>
=======
              <text class="priority-title">已优先消化临期食材：</text>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
              <text class="priority-items">{{ activeRecipe.expiringIngredientsUsed.join('、') }}</text>
            </view>
          </view>

<<<<<<< HEAD
          <!-- Meal Summary -->
          <view class="meal-summary-box" v-if="activeRecipe.summary || activeRecipe.description">
            <text class="meal-summary-icon">💡</text>
            <text class="meal-summary-text">{{ activeRecipe.summary || activeRecipe.description }}</text>
          </view>

          <!-- ═════ MODE A: Multi-dish Meal Plan (今日食谱套餐) ═════ -->
          <view class="dishes-container" v-if="activeRecipe.dishes && activeRecipe.dishes.length > 0">
            <view class="dish-item-card" v-for="(dish, dIdx) in activeRecipe.dishes" :key="dish.id || dIdx">
              <!-- Dish Header -->
              <view class="dish-card-header">
                <view class="dish-title-group">
                  <text class="dish-index-badge">{{ dIdx + 1 }}</text>
                  <text class="dish-name">{{ dish.name || dish.title }}</text>
                </view>
                <view class="dish-type-pill" :class="dishTypeClass(dish.dishType)">
                  {{ dish.dishType || '精选菜品' }}
                </view>
              </view>

              <!-- Main In-Stock Ingredient Highlight -->
              <view class="dish-main-ingredient-row" v-if="dish.mainIngredient">
                <text class="main-ing-tag">🥬 在库主食材</text>
                <text class="main-ing-val">{{ dish.mainIngredient }}</text>
                <text class="main-ing-note">（核心主料，杜绝浪费）</text>
              </view>

              <!-- Meta Row -->
              <view class="dish-meta-row">
                <text class="dish-meta-chip">⏱️ {{ dish.cookingTime || '20分钟' }}</text>
                <text class="dish-meta-chip">🔥 难度: {{ dish.difficulty || '简单' }}</text>
              </view>

              <!-- Description -->
              <view class="dish-desc" v-if="dish.description">
                {{ dish.description }}
              </view>

              <!-- Ingredients Pill List -->
              <view class="dish-sub-section-title">所需用料（区分在库与自备）</view>
              <view class="dish-ingredients-pills">
                <view
                  class="ing-pill-item"
                  :class="{ 'from-pantry': ing.isFromPantry, 'expiring': ing.isExpiring }"
                  v-for="(ing, iIdx) in dish.ingredients"
                  :key="iIdx"
                >
                  <text class="ing-status-dot" v-if="ing.isExpiring">🔥</text>
                  <text class="ing-status-dot" v-else-if="ing.isFromPantry">🟢</text>
                  <text class="ing-status-dot" v-else>⚪</text>
                  <text class="ing-pill-name">{{ ing.name }}</text>
                  <text class="ing-pill-amt">{{ ing.amount }}</text>
                  <text class="ing-type-label" v-if="ing.isExpiring">临期必耗</text>
                  <text class="ing-type-label in-stock" v-else-if="ing.isFromPantry">在库</text>
                  <text class="ing-type-label self" v-else>自备</text>
                </view>
              </view>

              <!-- Missing Condiments -->
              <view class="missing-condiments-bar" v-if="dish.missingCondiments && dish.missingCondiments.length > 0">
                <text class="condiment-hint">调料辅料自备：</text>
                <text class="condiment-items">{{ dish.missingCondiments.join('、') }}</text>
              </view>

              <!-- Steps Collapsible/Card -->
              <view class="steps-toggle-row" @click="toggleDishSteps(dIdx)">
                <text class="steps-toggle-title">👨‍🍳 烹饪步骤 ({{ (dish.steps || []).length }}步)</text>
                <text class="steps-toggle-arrow">{{ expandedSteps[dIdx] ? '收起 ▴' : '查看烹饪步骤 ▾' }}</text>
              </view>

              <view class="dish-steps-body" v-if="expandedSteps[dIdx]">
                <view class="step-card" v-for="st in dish.steps" :key="st.step">
                  <view class="step-num">{{ st.step }}</view>
                  <view class="step-body">
                    <text class="step-title" v-if="st.title">{{ st.title }}</text>
                    <text class="step-desc">{{ st.desc }}</text>
                  </view>
                </view>
              </view>

              <!-- Dish Tips -->
              <view class="dish-tips-box" v-if="dish.tips">
                <text class="tips-icon">💡</text>
                <text class="tips-text">大厨窍门：{{ dish.tips }}</text>
              </view>

              <!-- Single Dish Save Action -->
              <view class="dish-action-bar">
                <button
                  class="btn-save-single"
                  :class="{ saved: savedDishMap[dish.name] }"
                  @click="saveSingleDish(dish)"
                >
                  {{ savedDishMap[dish.name] ? '✓ 已存至菜谱库' : '💾 单独收藏此菜' }}
                </button>
=======
          <view class="recipe-meta-summary">
            <text class="meta-item-box">⏱️ {{ activeRecipe.cookingTime || '25分钟' }}</text>
            <text class="meta-item-box">🔥 难度：{{ activeRecipe.difficulty || '简单' }}</text>
          </view>

          <view class="recipe-desc-text" v-if="activeRecipe.description">
            {{ activeRecipe.description }}
          </view>

          <!-- Ingredients List -->
          <view class="detail-section-title">所需用料清单</view>
          <view class="ingredients-check-list">
            <view
              class="check-ing-row"
              v-for="(ing, idx) in activeRecipe.ingredients"
              :key="idx"
            >
              <text class="ing-check-name">{{ ing.name }}</text>
              <text class="ing-check-amount">{{ ing.amount }}</text>
              <text class="expiring-pill" v-if="ing.isExpiring">临期必耗</text>
            </view>
          </view>

          <!-- Missing Condiments -->
          <view class="missing-condiments-box" v-if="activeRecipe.missingCondiments && activeRecipe.missingCondiments.length > 0">
            <text class="condiment-label">调料自备提醒：</text>
            <text class="condiment-list">{{ activeRecipe.missingCondiments.join('、') }}</text>
          </view>

          <!-- Steps -->
          <view class="detail-section-title" style="margin-top: 32rpx;">烹饪步骤</view>
          <view class="recipe-steps-list">
            <view class="step-card" v-for="st in activeRecipe.steps" :key="st.step">
              <view class="step-num">{{ st.step }}</view>
              <view class="step-body">
                <text class="step-title" v-if="st.title">{{ st.title }}</text>
                <text class="step-desc">{{ st.desc }}</text>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
              </view>
            </view>
          </view>

<<<<<<< HEAD
          <!-- ═════ MODE B: Single Recipe Detail (普通单菜详情) ═════ -->
          <view v-else>
            <view class="recipe-meta-summary">
              <text class="meta-item-box">⏱️ {{ activeRecipe.cookingTime || '25分钟' }}</text>
              <text class="meta-item-box">🔥 难度：{{ activeRecipe.difficulty || '简单' }}</text>
            </view>

            <view class="recipe-desc-text" v-if="activeRecipe.description">
              {{ activeRecipe.description }}
            </view>

            <!-- Ingredients List -->
            <view class="detail-section-title">所需用料清单</view>
            <view class="ingredients-check-list">
              <view
                class="check-ing-row"
                v-for="(ing, idx) in activeRecipe.ingredients"
                :key="idx"
              >
                <text class="ing-check-name">{{ ing.name }}</text>
                <text class="ing-check-amount">{{ ing.amount }}</text>
                <text class="expiring-pill" v-if="ing.isExpiring">临期必耗</text>
              </view>
            </view>

            <!-- Missing Condiments -->
            <view class="missing-condiments-box" v-if="activeRecipe.missingCondiments && activeRecipe.missingCondiments.length > 0">
              <text class="condiment-label">调料自备提醒：</text>
              <text class="condiment-list">{{ activeRecipe.missingCondiments.join('、') }}</text>
            </view>

            <!-- Steps -->
            <view class="detail-section-title" style="margin-top: 32rpx;">烹饪步骤</view>
            <view class="recipe-steps-list">
              <view class="step-card" v-for="st in activeRecipe.steps" :key="st.step">
                <view class="step-num">{{ st.step }}</view>
                <view class="step-body">
                  <text class="step-title" v-if="st.title">{{ st.title }}</text>
                  <text class="step-desc">{{ st.desc }}</text>
                </view>
              </view>
            </view>

            <!-- Tips -->
            <view class="tips-box" v-if="activeRecipe.tips">
              <text class="tips-icon">👨‍🍳</text>
              <text class="tips-text">{{ activeRecipe.tips }}</text>
            </view>
          </view>
        </scroll-view>

        <!-- Footer Actions -->
        <view class="modal-footer meal-plan-footer">
          <button
            class="btn-save-recipe"
            v-if="isAiDraft && activeRecipe.dishes && activeRecipe.dishes.length > 0"
            :disabled="savingAllDishes"
            @click="saveAllDishes"
          >
            {{ savingAllDishes ? '正在保存...' : `💾 全部存入菜谱库 (${activeRecipe.dishes.length}道菜)` }}
          </button>
          <button
            class="btn-save-recipe"
            v-else-if="isAiDraft"
            @click="saveGeneratedRecipe"
          >
=======
          <!-- Tips -->
          <view class="tips-box" v-if="activeRecipe.tips">
            <text class="tips-icon">👨‍🍳</text>
            <text class="tips-text">{{ activeRecipe.tips }}</text>
          </view>
        </scroll-view>

        <view class="modal-footer">
          <button class="btn-save-recipe" v-if="isAiDraft" @click="saveGeneratedRecipe">
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
            💾 保存到菜谱库
          </button>
          <button class="btn-finish-cook" @click="finishCooking">
            ✅ 做完啦！核对扣减食材
          </button>
        </view>
      </view>
    </view>

    <!-- Ingredient Consumption Deduct Checklist Modal -->
    <view class="modal-mask" v-if="showDeductModal">
      <view class="modal-box large">
        <view class="modal-header">
          <text class="modal-title">🥗 消耗食材核对清单</text>
          <text class="modal-close" @click="showDeductModal = false">✕</text>
        </view>

        <view class="deduct-intro-bar">
          <text class="intro-tip">已自动匹配菜谱用料与在库食材。请勾选确认消耗量，确认后将从食材库中扣除：</text>
        </view>

        <scroll-view scroll-y class="modal-scroll" style="max-height: 50vh;">
          <view v-if="deductItems.length === 0" class="empty-deduct-tip">
            本菜谱所需用料在当前在库食材中未找到匹配项，无需扣减库存。
          </view>
          <view v-else class="deduct-list">
            <view
              class="deduct-card"
              v-for="item in deductItems"
              :key="item.pantryId"
              :class="{ disabled: !item.checked }"
            >
              <view class="deduct-top-row" @click="item.checked = !item.checked">
                <view class="checkbox-circle" :class="{ checked: item.checked }">
                  <text v-if="item.checked">✓</text>
                </view>
                <view class="deduct-name-info">
                  <text class="deduct-name">{{ item.name }}</text>
                  <text class="deduct-stock">库存现存: {{ item.currentQty }} {{ item.unit }}</text>
                </view>
                <text class="recipe-req-tag">菜谱需: {{ item.recipeAmount }}</text>
              </view>

              <view class="deduct-input-row" v-if="item.checked">
                <view class="consume-mode-toggle" @click="item.markFinished = !item.markFinished">
                  <text class="toggle-badge" :class="{ active: item.markFinished }">
                    {{ item.markFinished ? '🔴 全部用完 (清零)' : '🟢 扣减部分数量' }}
                  </text>
                </view>

                <view class="qty-adjust-box" v-if="!item.markFinished">
                  <text class="adjust-label">扣减量：</text>
                  <input
                    class="qty-input"
                    type="digit"
                    v-model="item.consumeQuantity"
                    placeholder="输入消耗量"
                  />
                  <text class="unit-text">{{ item.unit }}</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="modal-footer">
          <button class="btn-cancel" @click="showDeductModal = false">取消</button>
          <button class="btn-confirm" :disabled="submittingDeduct" @click="confirmDeductions">
            {{ submittingDeduct ? '正在扣减...' : '确认扣减食材' }}
          </button>
        </view>
      </view>
    </view>

    <!-- Manual Add Pantry Item Modal -->
    <view class="modal-mask" v-if="showAddModal">
      <view class="modal-box">
        <view class="modal-header">
          <text class="modal-title">新增食材入库</text>
          <text class="modal-close" @click="showAddModal = false">✕</text>
        </view>
        <view class="modal-body-pad">
          <view class="form-item">
            <text class="form-label">食材名称</text>
            <input class="form-input" v-model="newPantry.name" placeholder="如：西红柿、牛腩、菠菜" />
          </view>
          <view class="form-row-2">
            <view class="form-item flex-1">
              <text class="form-label">存量数量</text>
              <input class="form-input" v-model="newPantry.quantity" placeholder="如：2 或 500" />
            </view>
            <view class="form-item flex-1">
              <text class="form-label">计量单位</text>
              <input class="form-input" v-model="newPantry.unit" placeholder="个/斤/克/盒" />
            </view>
          </view>
          <view class="form-row-2">
            <view class="form-item flex-1">
              <text class="form-label">预计保质天数</text>
              <input class="form-input" v-model="newPantry.shelfLifeDays" type="number" placeholder="如 3 天" />
            </view>
            <view class="form-item flex-1">
              <text class="form-label">存放方式</text>
              <picker
                :range="storageOptions"
                range-key="label"
                @change="(e: any) => newPantry.storageType = storageOptions[e.detail.value].key"
              >
                <view class="picker-display-tag">{{ formatStorage(newPantry.storageType) }} ▾</view>
              </picker>
            </view>
          </view>
        </view>
        <view class="modal-footer">
          <button class="btn-cancel" @click="showAddModal = false">取消</button>
          <button class="btn-confirm" @click="confirmAddPantry">确认添加</button>
        </view>
      </view>
    </view>
<<<<<<< HEAD

    <!-- Bottom Tabbar -->
    <FHTabbar :current="-1" />
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
<<<<<<< HEAD
import FHTabbar from "../../components/FHTabbar.vue";
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
import { api } from "../../utils/api";

const currentTab = ref<"pantry" | "recipes">("pantry");
const loadingPantry = ref(false);
const loadingRecipes = ref(false);

const ingredients = ref<any[]>([]);
const pantryStats = ref<any>({
  totalInStock: 0,
  expiringSoonCount: 0,
  expiredCount: 0,
  freshCount: 0,
});

const inStockCount = computed(() => pantryStats.value.totalInStock || 0);

const selectedCat = ref("all");
const filterUrgency = ref("all");

const categories = [
  { key: "all", label: "全部" },
  { key: "vegetable", label: "蔬菜" },
  { key: "meat", label: "肉禽" },
  { key: "seafood", label: "水产" },
  { key: "dairy", label: "蛋奶" },
  { key: "fruit", label: "水果" },
  { key: "seasoning", label: "调料" },
  { key: "staple", label: "主食" },
];

const storageOptions = [
  { key: "refrigerated", label: "冷藏保鲜" },
  { key: "frozen", label: "冷冻储藏" },
  { key: "room", label: "常温阴凉" },
];

function formatStorage(type: string) {
  if (type === "frozen") return "冷冻";
  if (type === "room") return "常温";
  return "冷藏";
}

const filteredIngredients = computed(() => {
  return ingredients.value.filter((item) => {
    if (selectedCat.value !== "all" && item.category !== selectedCat.value) return false;
    if (filterUrgency.value !== "all") {
      if (filterUrgency.value === "urgent" && item.urgency !== "urgent") return false;
      if (filterUrgency.value === "fresh" && item.urgency !== "fresh" && item.urgency !== "warning") return false;
      if (filterUrgency.value === "expired" && item.urgency !== "expired") return false;
    }
    return true;
  });
});

function selectCategory(cat: string) {
  selectedCat.value = cat;
}

// ── 加载食材 ─────────────────────────────────────────────────
async function loadPantry() {
  loadingPantry.value = true;
  try {
    const [listRes, statsRes] = await Promise.all([
      api.getPantry(),
      api.getPantryStats(),
    ]);
    if (listRes.code === 200) {
      ingredients.value = listRes.data || [];
    }
    if (statsRes.code === 200) {
      pantryStats.value = statsRes.data || {};
    }
  } catch {
    // ignore
  } finally {
    loadingPantry.value = false;
  }
}

// ── 消耗食材 ─────────────────────────────────────────────────
function handleConsume(item: any) {
  uni.showActionSheet({
    itemList: ["已全部用完", "扣减部分数量"],
    success: async (res) => {
      if (res.tapIndex === 0) {
        // 全部用完
        await api.consumePantryItem(item.id);
        uni.showToast({ title: "已标记用完", icon: "success" });
        loadPantry();
      } else if (res.tapIndex === 1) {
        uni.showModal({
          title: "扣减用量",
          content: `当前存量：${item.quantity}${item.unit}，请输入消耗数量：`,
          editable: true,
          placeholderText: "例如：1",
          success: async (m) => {
            if (m.confirm && m.content) {
              await api.consumePantryItem(item.id, m.content.trim());
              uni.showToast({ title: "已扣减", icon: "success" });
              loadPantry();
            }
          },
        });
      }
    },
  });
}

function handleDelete(id: number) {
  uni.showModal({
    title: "移除食材",
    content: "确定从食材库移除该项吗？",
    success: async (m) => {
      if (m.confirm) {
        await api.deletePantryItem(id);
        uni.showToast({ title: "已删除", icon: "success" });
        loadPantry();
      }
    },
  });
}

// ── 新增食材 ─────────────────────────────────────────────────
const showAddModal = ref(false);
const newPantry = ref<any>({
  name: "",
  quantity: "1",
  unit: "个",
  shelfLifeDays: "3",
  storageType: "refrigerated",
});

async function confirmAddPantry() {
  if (!newPantry.value.name.trim()) {
    uni.showToast({ title: "请输入食材名称", icon: "none" });
    return;
  }
  try {
    const res = await api.addPantryItem(newPantry.value);
    if (res.code === 200) {
      uni.showToast({ title: "添加成功", icon: "success" });
      showAddModal.value = false;
      newPantry.value = { name: "", quantity: "1", unit: "个", shelfLifeDays: "3", storageType: "refrigerated" };
      loadPantry();
    }
  } catch {
    uni.showToast({ title: "添加失败", icon: "none" });
  }
}

<<<<<<< HEAD
// ── 智能菜谱与今日食谱套餐 ───────────────────────────────────────────
const recipes = ref<any[]>([]);
const showAiDialog = ref(false);
const generatingRecipe = ref(false);
const generatingStageText = ref("正在盘点在库食材与临期食材...");
let generatingTimer: any = null;

const activeRecipe = ref<any>(null);
const isAiDraft = ref(false);
const expandedSteps = ref<Record<number, boolean>>({ 0: true }); // 默认第1道菜展开步骤
const savedDishMap = ref<Record<string, boolean>>({});
const savingAllDishes = ref(false);
=======
// ── 智能菜谱 ─────────────────────────────────────────────────
const recipes = ref<any[]>([]);
const showAiDialog = ref(false);
const generatingRecipe = ref(false);
const activeRecipe = ref<any>(null);
const isAiDraft = ref(false);
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465

const aiConfig = ref<any>({
  servings: 2,
  taste: "家常清淡",
  mealType: "晚餐",
  specifiedIngredients: "",
});

function openAiGenerateDialog() {
  showAiDialog.value = true;
}

<<<<<<< HEAD
function dishTypeClass(type: string) {
  if (!type) return 'meat';
  if (/素|菜|蔬|瓜|菇|豆腐/.test(type)) return 'veg';
  if (/汤|羹|煲/.test(type)) return 'soup';
  if (/主食|点心|饼|面|饭/.test(type)) return 'staple';
  return 'meat';
}

function toggleDishSteps(index: number) {
  expandedSteps.value[index] = !expandedSteps.value[index];
}

=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
async function loadRecipes() {
  loadingRecipes.value = true;
  try {
    const res = await api.getRecipes();
    if (res.code === 200) {
      recipes.value = res.data || [];
    }
  } catch {
    // ignore
  } finally {
    loadingRecipes.value = false;
  }
}

async function doGenerateRecipe() {
  generatingRecipe.value = true;
<<<<<<< HEAD
  generatingStageText.value = "正在盘点食材库与临期食材...";

  const stages = [
    "正在盘点食材库与临期食材...",
    "正在结合就餐人数规划荤素营养搭配...",
    "正在为每道菜挑选在库主食材与用料...",
    "正在生成五星大厨烹饪步骤与诀窍...",
  ];
  let sIdx = 0;
  generatingTimer = setInterval(() => {
    sIdx = (sIdx + 1) % stages.length;
    generatingStageText.value = stages[sIdx];
  }, 4500);

  try {
    const res = await api.aiGenerateRecipe(aiConfig.value);
    if (generatingTimer) clearInterval(generatingTimer);

    if (res.code === 200 && res.data) {
      activeRecipe.value = res.data;
      isAiDraft.value = true;
      expandedSteps.value = { 0: true };
      savedDishMap.value = {};
      showAiDialog.value = false;
      setTimeout(() => {
        uni.showToast({ title: "今日食谱生成成功！", icon: "success" });
      }, 100);
    } else {
      setTimeout(() => {
        uni.showModal({
          title: "食谱生成提醒",
          content: res.msg || "AI 正在繁忙中，请稍后再试",
          showCancel: false,
        });
      }, 100);
    }
  } catch (err: any) {
    if (generatingTimer) clearInterval(generatingTimer);
    setTimeout(() => {
      uni.showModal({
        title: "生成异常",
        content: err.message || "请求超时或网络异常，请重试",
        showCancel: false,
      });
    }, 100);
  } finally {
    if (generatingTimer) clearInterval(generatingTimer);
=======
  uni.showLoading({ title: "AI 大厨组菜中...", mask: true });
  try {
    const res = await api.aiGenerateRecipe(aiConfig.value);
    uni.hideLoading();
    if (res.code === 200 && res.data) {
      activeRecipe.value = res.data;
      isAiDraft.value = true;
      showAiDialog.value = false;
    } else {
      uni.showToast({ title: res.msg || "生成失败", icon: "none" });
    }
  } catch (err: any) {
    uni.hideLoading();
    uni.showToast({ title: err.message || "网络异常", icon: "none" });
  } finally {
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
    generatingRecipe.value = false;
  }
}

function viewRecipeDetail(recipe: any) {
  activeRecipe.value = recipe;
  isAiDraft.value = false;
}

<<<<<<< HEAD
// 保存单道菜至家庭菜谱库
async function saveSingleDish(dish: any) {
  const dishName = dish.name || dish.title;
  if (!dishName) return;

  try {
    const recipeData = {
      title: dishName,
      cookingTime: dish.cookingTime || "20分钟",
      difficulty: dish.difficulty || "简单",
      tags: Array.isArray(dish.tags) ? dish.tags : (dish.dishType ? [dish.dishType] : ["家常菜"]),
      ingredients: Array.isArray(dish.ingredients) ? dish.ingredients : [],
      steps: Array.isArray(dish.steps) ? dish.steps : [],
      tips: dish.tips || null,
      source: "ai",
    };
    const res = await api.saveRecipe(recipeData);
    if (res.code === 200) {
      savedDishMap.value[dishName] = true;
      uni.showToast({ title: `已收藏「${dishName}」`, icon: "success" });
      loadRecipes();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "保存异常", icon: "none" });
  }
}

// 一键将整套今日食谱的全部菜品存入菜谱库
async function saveAllDishes() {
  if (!activeRecipe.value || !Array.isArray(activeRecipe.value.dishes)) return;
  savingAllDishes.value = true;
  try {
    const dishList = activeRecipe.value.dishes.map((d: any) => ({
      title: d.name || d.title,
      cookingTime: d.cookingTime || "20分钟",
      difficulty: d.difficulty || "简单",
      tags: Array.isArray(d.tags) ? d.tags : (d.dishType ? [d.dishType] : ["家常菜"]),
      ingredients: Array.isArray(d.ingredients) ? d.ingredients : [],
      steps: Array.isArray(d.steps) ? d.steps : [],
      tips: d.tips || null,
      source: "ai",
    }));

    const res = await api.saveRecipeBatch(dishList);
    if (res.code === 200) {
      uni.showToast({ title: `已全部存入菜谱库 (${dishList.length}道菜)`, icon: "success" });
      dishList.forEach((d: any) => {
        savedDishMap.value[d.title] = true;
      });
      loadRecipes();
    } else {
      uni.showToast({ title: res.msg || "批量保存失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "保存异常", icon: "none" });
  } finally {
    savingAllDishes.value = false;
  }
}

=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
async function saveGeneratedRecipe() {
  if (!activeRecipe.value) return;
  try {
    const res = await api.saveRecipe(activeRecipe.value);
    if (res.code === 200) {
      uni.showToast({ title: "已保存至菜谱库", icon: "success" });
      isAiDraft.value = false;
      loadRecipes();
    }
  } catch {
    uni.showToast({ title: "保存失败", icon: "none" });
  }
}

const showDeductModal = ref(false);
const submittingDeduct = ref(false);
interface DeductCandidate {
  pantryId: number;
  name: string;
  unit: string;
  currentQty: string;
  recipeAmount: string;
  consumeQuantity: string;
  markFinished: boolean;
  checked: boolean;
}
const deductItems = ref<DeductCandidate[]>([]);

function extractNumber(val: string): string {
  if (!val) return "1";
  const m = val.match(/([0-9]+(\.[0-9]+)?)/);
  return m ? m[1] : "1";
}

function finishCooking() {
  if (!activeRecipe.value) return;
<<<<<<< HEAD

  // 提取所有菜品的全部所需用料
  let recIngredients: any[] = [];
  if (Array.isArray(activeRecipe.value.dishes) && activeRecipe.value.dishes.length > 0) {
    activeRecipe.value.dishes.forEach((d: any) => {
      if (Array.isArray(d.ingredients)) {
        recIngredients.push(...d.ingredients);
      }
      if (d.mainIngredient) {
        recIngredients.push({ name: d.mainIngredient, amount: "适量", isFromPantry: true });
      }
    });
  } else if (Array.isArray(activeRecipe.value.ingredients)) {
    recIngredients = activeRecipe.value.ingredients;
  }

  const matchedMap = new Map<number, DeductCandidate>();
=======
  const recIngredients = activeRecipe.value.ingredients || [];
  const list: DeductCandidate[] = [];
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465

  for (const recIng of recIngredients) {
    const ingName = (recIng.name || '').trim();
    if (!ingName) continue;

<<<<<<< HEAD
    // 匹配在库在库食材
=======
    // match against in-stock ingredients
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
    const matched = ingredients.value.find((i) =>
      i.name.toLowerCase().includes(ingName.toLowerCase()) ||
      ingName.toLowerCase().includes(i.name.toLowerCase())
    );

<<<<<<< HEAD
    if (matched && !matchedMap.has(matched.id)) {
      matchedMap.set(matched.id, {
=======
    if (matched) {
      list.push({
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
        pantryId: matched.id,
        name: matched.name,
        unit: matched.unit || "份",
        currentQty: matched.quantity,
        recipeAmount: recIng.amount || "适量",
        consumeQuantity: extractNumber(recIng.amount) || "1",
        markFinished: false,
        checked: true,
      });
    }
  }

<<<<<<< HEAD
  deductItems.value = Array.from(matchedMap.values());
=======
  deductItems.value = list;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  showDeductModal.value = true;
}

async function confirmDeductions() {
  const checkedList = deductItems.value.filter((d) => d.checked);
  if (checkedList.length === 0) {
    uni.showToast({ title: "未勾选任何扣减项", icon: "none" });
    showDeductModal.value = false;
    activeRecipe.value = null;
    return;
  }

  submittingDeduct.value = true;
  uni.showLoading({ title: "正在扣减食材...", mask: true });
  try {
    const deductions = checkedList.map((d) => ({
      id: d.pantryId,
      consumeQuantity: d.markFinished ? undefined : d.consumeQuantity,
      markFinished: d.markFinished,
    }));
    const res = await api.consumePantryBatch(deductions);
    uni.hideLoading();
    if (res.code === 200) {
      uni.showToast({ title: "食材扣减完成！", icon: "success" });
      showDeductModal.value = false;
      activeRecipe.value = null;
      await loadPantry();
      currentTab.value = "pantry";
    } else {
      uni.showToast({ title: res.msg || "扣减失败", icon: "none" });
    }
  } catch (err: any) {
    uni.hideLoading();
    uni.showToast({ title: err.message || "扣减异常", icon: "none" });
  } finally {
    submittingDeduct.value = false;
  }
}

onMounted(() => {
  loadPantry();
  loadRecipes();
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f8fafc;
  box-sizing: border-box;
}

/* Tabs */
.tab-header {
  display: flex;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 24rpx 0;
  position: relative;
}

.tab-icon {
  font-size: 32rpx;
}

.tab-title {
  font-size: 28rpx;
  color: #64748b;
  font-weight: 500;
}

.tab-item.active .tab-title {
  color: #d97706;
  font-weight: 600;
}

.tab-line {
  position: absolute;
  bottom: 0;
  width: 64rpx;
  height: 4rpx;
  background: #d97706;
  border-radius: 2rpx;
}

.content-scroll {
  flex: 1;
  height: 0;
  padding: 24rpx;
  box-sizing: border-box;
}

/* Stats Card */
.stats-card {
  display: flex;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx 16rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.stat-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.stat-num {
  font-size: 36rpx;
  font-weight: 800;
  color: #1e293b;
}

.stat-label {
  font-size: 22rpx;
  color: #64748b;
}

.urgent-text {
  color: #ef4444;
}

.fresh-text {
  color: #10b981;
}

.expired-text {
  color: #94a3b8;
}

/* Category Filter */
.cat-filter-scroll {
  white-space: nowrap;
  margin-bottom: 24rpx;
}

.cat-chip {
  display: inline-block;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 24rpx;
  padding: 8rpx 24rpx;
  font-size: 24rpx;
  color: #475569;
  margin-right: 12rpx;
}

.cat-chip.active {
  background: #d97706;
  border-color: #d97706;
  color: #ffffff;
  font-weight: 600;
}

/* Action Row */
.pantry-action-row {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.ai-banner-small {
  flex: 1;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
  color: #ffffff;
}

.ai-btn-icon {
  font-size: 40rpx;
}

.ai-title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
}

.ai-sub {
  display: block;
  font-size: 20rpx;
  opacity: 0.9;
}

.add-pantry-btn {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 26rpx;
  color: #475569;
  font-weight: 600;
}

/* Ingredients List */
.ingredients-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.ingredient-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 20rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 1px solid #e2e8f0;
}

.ingredient-card.urgent {
  border-color: #fca5a5;
  background: #fff1f2;
}

.ingredient-card.warning {
  border-color: #fef08a;
  background: #fefce8;
}

.ing-name-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.ing-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #1e293b;
}

.urgency-badge {
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  font-weight: 600;
}

.urgency-badge.urgent {
  background: #fee2e2;
  color: #b91c1c;
}

.urgency-badge.warning {
  background: #fef3c7;
  color: #b45309;
}

.urgency-badge.fresh {
  background: #dcfce7;
  color: #15803d;
}

.urgency-badge.expired {
  background: #e2e8f0;
  color: #64748b;
}

.ing-meta-row {
  display: flex;
  gap: 16rpx;
  font-size: 22rpx;
  color: #64748b;
}

.ing-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.action-btn.consume {
  background: #07c160;
  color: #ffffff;
  font-size: 22rpx;
  padding: 0 16rpx;
  height: 48rpx;
  line-height: 48rpx;
  border-radius: 8rpx;
}

.del-icon {
  font-size: 30rpx;
  padding: 8rpx;
}

/* AI Recipe Hero */
.ai-recipe-hero {
  background: linear-gradient(135deg, #7c3aed 0%, #a855f7 100%);
  border-radius: 24rpx;
  padding: 32rpx;
  color: #ffffff;
  box-shadow: 0 8rpx 24rpx rgba(124, 58, 237, 0.25);
  margin-bottom: 32rpx;
}

.hero-badge {
  display: inline-block;
  background: rgba(255, 255, 255, 0.2);
  padding: 4rpx 16rpx;
  border-radius: 12rpx;
  font-size: 22rpx;
  margin-bottom: 12rpx;
}

.hero-title {
  font-size: 34rpx;
  font-weight: 800;
  margin-bottom: 8rpx;
}

.hero-desc {
  font-size: 22rpx;
  opacity: 0.9;
  line-height: 1.5;
  margin-bottom: 24rpx;
}

.hero-action-btn {
  display: inline-block;
  background: #ffffff;
  color: #7c3aed;
  font-size: 26rpx;
  font-weight: 700;
  padding: 14rpx 32rpx;
  border-radius: 40rpx;
}

/* Recipe Grid */
.recipes-grid {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.recipe-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.recipe-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8rpx;
}

.recipe-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #1e293b;
}

.recipe-source-tag {
  background: #f3e8ff;
  color: #7c3aed;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  font-weight: 600;
}

.recipe-meta-row {
  display: flex;
  gap: 20rpx;
  font-size: 22rpx;
  color: #64748b;
  margin-bottom: 12rpx;
}

.recipe-tags {
  display: flex;
  gap: 10rpx;
  margin-bottom: 12rpx;
}

.recipe-tag-chip {
  background: #f1f5f9;
  color: #475569;
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
}

.recipe-ing-snippet {
  font-size: 22rpx;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Modal */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  z-index: 9999;
}

.modal-box {
  width: 100%;
  max-height: 85vh;
  background: #ffffff;
  border-radius: 32rpx 32rpx 0 0;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 32rpx 32rpx 20rpx;
  border-bottom: 1px solid #f1f5f9;
}

.modal-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #1e293b;
}

.modal-close {
  font-size: 36rpx;
  color: #94a3b8;
  padding: 8rpx;
}

.modal-body-pad {
  padding: 24rpx 32rpx;
}

.modal-scroll {
  flex: 1;
  max-height: 65vh;
  padding: 24rpx 32rpx;
  box-sizing: border-box;
}

.ai-notice-box {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12rpx;
  padding: 16rpx;
  display: flex;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.notice-text {
  font-size: 22rpx;
  color: #1d4ed8;
  line-height: 1.4;
}

.form-item {
  margin-bottom: 24rpx;
}

.form-label {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: #475569;
  margin-bottom: 12rpx;
}

.chip-options {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.option-chip {
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 16rpx;
  padding: 10rpx 24rpx;
  font-size: 24rpx;
  color: #475569;
}

.option-chip.active {
  background: #f59e0b;
  border-color: #f59e0b;
  color: #ffffff;
  font-weight: 600;
}

.form-input {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12rpx;
  padding: 14rpx 20rpx;
  font-size: 26rpx;
  color: #1e293b;
}

.picker-display-tag {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12rpx;
  padding: 14rpx 20rpx;
  font-size: 26rpx;
  color: #1e293b;
}

/* Priority Banner in Recipe Detail */
.priority-used-banner {
  background: #fff1f2;
  border: 1px solid #fecdd3;
  border-radius: 16rpx;
  padding: 16rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.priority-icon {
  font-size: 36rpx;
}

.priority-title {
  font-size: 24rpx;
  font-weight: 700;
  color: #e11d48;
}

.priority-items {
  font-size: 24rpx;
  color: #be123c;
  font-weight: 600;
}

.recipe-meta-summary {
  display: flex;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.meta-item-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8rpx;
  padding: 6rpx 16rpx;
  font-size: 24rpx;
  color: #475569;
}

.recipe-desc-text {
  font-size: 26rpx;
  color: #475569;
  line-height: 1.5;
  margin-bottom: 24rpx;
}

.detail-section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 16rpx;
}

.ingredients-check-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  background: #f8fafc;
  border-radius: 16rpx;
  padding: 16rpx;
}

.check-ing-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.ing-check-name {
  flex: 1;
  font-size: 26rpx;
  font-weight: 600;
  color: #1e293b;
}

.ing-check-amount {
  font-size: 24rpx;
  color: #64748b;
}

.expiring-pill {
  background: #ffe4e6;
  color: #e11d48;
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  font-weight: 600;
}

.missing-condiments-box {
  margin-top: 16rpx;
  font-size: 22rpx;
  color: #64748b;
  background: #fffbeb;
  border: 1px dashed #fde68a;
  border-radius: 12rpx;
  padding: 12rpx 16rpx;
}

.condiment-label {
  color: #b45309;
  font-weight: 600;
}

.recipe-steps-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.step-card {
  display: flex;
  gap: 16rpx;
  background: #f8fafc;
  border-radius: 16rpx;
  padding: 16rpx;
}

.step-num {
  width: 44rpx;
  height: 44rpx;
  background: #d97706;
  color: #ffffff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
  flex-shrink: 0;
}

.step-body {
  flex: 1;
}

.step-title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 4rpx;
}

.step-desc {
  font-size: 24rpx;
  color: #475569;
  line-height: 1.5;
}

.tips-box {
  margin-top: 24rpx;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 12rpx;
  padding: 16rpx;
  display: flex;
  gap: 12rpx;
}

.tips-text {
  font-size: 22rpx;
  color: #065f46;
  line-height: 1.4;
}

.modal-footer {
  display: flex;
  padding: 24rpx 32rpx;
  border-top: 1px solid #f1f5f9;
  gap: 20rpx;
}

.btn-cancel {
  flex: 1;
  background: #f1f5f9;
  color: #64748b;
  font-size: 28rpx;
  border-radius: 16rpx;
}

.btn-confirm {
  flex: 2;
  background: #d97706;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
  border-radius: 16rpx;
}

.btn-save-recipe {
  flex: 1;
  background: #f1f5f9;
  color: #334155;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 16rpx;
}

.btn-finish-cook {
  flex: 1.4;
  background: #07c160;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 700;
  border-radius: 16rpx;
}

/* Deduct Modal Specifics */
.deduct-intro-bar {
  background: #fffbeb;
  border-bottom: 1px solid #fef3c7;
  padding: 16rpx 32rpx;
}

.intro-tip {
  font-size: 22rpx;
  color: #b45309;
  line-height: 1.4;
}

.empty-deduct-tip {
  padding: 40rpx 20rpx;
  text-align: center;
  font-size: 24rpx;
  color: #94a3b8;
}

.deduct-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.deduct-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 16rpx;
  padding: 20rpx;
  transition: all 0.2s ease;
}

.deduct-card.disabled {
  opacity: 0.5;
  background: #f1f5f9;
}

.deduct-top-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.checkbox-circle {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  border: 2px solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
  color: transparent;
  background: #ffffff;
  flex-shrink: 0;
}

.checkbox-circle.checked {
  border-color: #07c160;
  background: #07c160;
  color: #ffffff;
}

.deduct-name-info {
  flex: 1;
}

.deduct-name {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #1e293b;
}

.deduct-stock {
  display: block;
  font-size: 22rpx;
  color: #64748b;
  margin-top: 4rpx;
}

.recipe-req-tag {
  font-size: 22rpx;
  color: #d97706;
  background: #fef3c7;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  font-weight: 600;
}

.deduct-input-row {
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1px dashed #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.consume-mode-toggle {
  display: inline-block;
}

.toggle-badge {
  display: inline-block;
  font-size: 22rpx;
  padding: 6rpx 14rpx;
  border-radius: 8rpx;
  background: #ecfdf5;
  color: #059669;
  border: 1px solid #a7f3d0;
  font-weight: 600;
}

.toggle-badge.active {
  background: #fee2e2;
  color: #dc2626;
  border-color: #fca5a5;
}

.qty-adjust-box {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.adjust-label {
  font-size: 22rpx;
  color: #64748b;
}

.qty-input {
  width: 140rpx;
  height: 48rpx;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8rpx;
  font-size: 24rpx;
  text-align: center;
  color: #1e293b;
}

.unit-text {
  font-size: 22rpx;
  color: #64748b;
}
<<<<<<< HEAD

/* ══════════ Generating Progress Animation & Stage Hint ══════════ */
.generating-progress-box {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 32rpx;
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  border-top: 1px solid #fde68a;
}

.gen-spinner {
  font-size: 48rpx;
  animation: floatSpin 1.8s ease-in-out infinite;
}

@keyframes floatSpin {
  0% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-8rpx) rotate(15deg); }
  100% { transform: translateY(0) rotate(0deg); }
}

.gen-progress-text {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.gen-main-status {
  font-size: 28rpx;
  font-weight: 700;
  color: #b45309;
}

.gen-sub-hint {
  font-size: 22rpx;
  color: #92400e;
}

/* ══════════ Meal Plan Modal Header & Badges ══════════ */
.modal-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.meal-sub-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sub-badge {
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

.sub-badge.people {
  background: #fef3c7;
  color: #b45309;
}

.sub-badge.count {
  background: #dbeafe;
  color: #1d4ed8;
}

.sub-badge.taste {
  background: #f3e8ff;
  color: #7e22ce;
}

.meal-summary-box {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  display: flex;
  gap: 12rpx;
  align-items: flex-start;
  margin-bottom: 24rpx;
}

.meal-summary-icon {
  font-size: 28rpx;
  flex-shrink: 0;
}

.meal-summary-text {
  font-size: 24rpx;
  color: #166534;
  line-height: 1.5;
}

/* ══════════ Dishes Container & Cards ══════════ */
.dishes-container {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.dish-item-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 14rpx rgba(0, 0, 0, 0.04);
}

.dish-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.dish-title-group {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.dish-index-badge {
  width: 36rpx;
  height: 36rpx;
  background: #0f172a;
  color: #ffffff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  font-weight: 700;
  flex-shrink: 0;
}

.dish-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #0f172a;
}

.dish-type-pill {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}

.dish-type-pill.meat {
  background: #fee2e2;
  color: #b91c1c;
}

.dish-type-pill.veg {
  background: #dcfce7;
  color: #15803d;
}

.dish-type-pill.soup {
  background: #e0f2fe;
  color: #0369a1;
}

.dish-type-pill.staple {
  background: #fef3c7;
  color: #b45309;
}

/* Main Ingredient Highlight Banner */
.dish-main-ingredient-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  background: #ecfdf5;
  border: 1px dashed #6ee7b7;
  border-radius: 10rpx;
  padding: 8rpx 16rpx;
  margin-bottom: 14rpx;
}

.main-ing-tag {
  font-size: 22rpx;
  font-weight: 700;
  color: #065f46;
}

.main-ing-val {
  font-size: 24rpx;
  font-weight: 800;
  color: #047857;
}

.main-ing-note {
  font-size: 20rpx;
  color: #059669;
}

.dish-meta-row {
  display: flex;
  gap: 16rpx;
  margin-bottom: 12rpx;
}

.dish-meta-chip {
  font-size: 22rpx;
  color: #64748b;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

.dish-desc {
  font-size: 24rpx;
  color: #475569;
  line-height: 1.5;
  margin-bottom: 16rpx;
}

.dish-sub-section-title {
  font-size: 24rpx;
  font-weight: 700;
  color: #334155;
  margin-bottom: 10rpx;
}

.dish-ingredients-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.ing-pill-item {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  padding: 6rpx 14rpx;
  border-radius: 12rpx;
  font-size: 22rpx;
}

.ing-pill-item.from-pantry {
  background: #f0fdf4;
  border-color: #86efac;
}

.ing-pill-item.expiring {
  background: #fff1f2;
  border-color: #fda4af;
}

.ing-status-dot {
  font-size: 20rpx;
}

.ing-pill-name {
  font-weight: 600;
  color: #1e293b;
}

.ing-pill-amt {
  color: #64748b;
  font-size: 20rpx;
}

.ing-type-label {
  font-size: 18rpx;
  padding: 2rpx 6rpx;
  border-radius: 4rpx;
  background: #fee2e2;
  color: #dc2626;
  font-weight: 700;
}

.ing-type-label.in-stock {
  background: #dcfce7;
  color: #16a34a;
}

.ing-type-label.self {
  background: #e2e8f0;
  color: #475569;
}

.missing-condiments-bar {
  background: #fffbeb;
  border: 1px dashed #fde68a;
  border-radius: 10rpx;
  padding: 8rpx 14rpx;
  font-size: 22rpx;
  margin-bottom: 16rpx;
}

.condiment-hint {
  color: #b45309;
  font-weight: 600;
}

.condiment-items {
  color: #78350f;
}

/* Steps Collapsible */
.steps-toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12rpx 16rpx;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10rpx;
  margin-bottom: 12rpx;
}

.steps-toggle-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
}

.steps-toggle-arrow {
  font-size: 22rpx;
  color: #0284c7;
  font-weight: 600;
}

.dish-steps-body {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-bottom: 14rpx;
}

.dish-tips-box {
  background: #f0fdfa;
  border: 1px solid #99f6e4;
  border-radius: 10rpx;
  padding: 10rpx 16rpx;
  display: flex;
  gap: 10rpx;
  font-size: 22rpx;
  color: #0f766e;
  line-height: 1.4;
  margin-bottom: 16rpx;
}

.dish-action-bar {
  display: flex;
  justify-content: flex-end;
}

.btn-save-single {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #334155;
  font-size: 24rpx;
  font-weight: 600;
  padding: 8rpx 20rpx;
  border-radius: 12rpx;
  margin: 0;
}

.btn-save-single.saved {
  background: #ecfdf5;
  border-color: #34d399;
  color: #059669;
}

.meal-plan-footer {
  gap: 16rpx;
}
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
</style>

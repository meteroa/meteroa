<template>
  <view class="page-container">
    <!-- 顶栏 (App Header) -->
    <view class="app-header">
      <view class="header-back" @click="goBack" aria-label="返回">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </view>
      <view class="header-logo">
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="logo-icon" style="color: #1fbe6b;">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
          <circle cx="18" cy="26" r="1.2" fill="#f5a623" opacity="0.25"/>
          <circle cx="84" cy="28" r="1" fill="#f5a623" opacity="0.18"/>
          <circle cx="86" cy="55" r="0.8" fill="#f5a623" opacity="0.12"/>
        </svg>
        <text style="font-size: 34rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
      <view class="header-actions">
        <button class="add-btn" @click="openAddModal">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <text>添加</text>
        </button>
      </view>
    </view>

    <!-- 主体可滚动区 -->
    <scroll-view scroll-y class="content-scroll">
      <!-- 统计卡片 (锚定汇总) -->
      <view class="stats-row">
        <view v-for="tab in filterTabs.slice(1)" :key="tab.value" class="stat-card" @click="filterType(tab.value)">
          <text class="icon">{{ tab.icon }}</text>
          <text class="value">{{ getCount(tab.value) }}</text>
          <text class="label">{{ typeLabels[tab.value] || tab.label }}</text>
        </view>
      </view>

      <!-- 数据列表 (Data List) -->
      <view class="list-section">
        <view class="section-title">
          <text>📋 归档明细</text>
        </view>

        <view v-if="loading" class="list-empty">
          <view class="icon">⌛</view>
          <p>加载中...</p>
        </view>

        <view v-else-if="filteredEntities.length === 0" class="list-empty">
          <view class="icon">{{ getActiveIcon() }}</view>
          <p>暂无{{ getActiveName() }}记录</p>
          <button class="add-btn" style="margin-top: 24rpx;" @click="openAddModal">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <text>添加{{ getActiveName() }}</text>
          </button>
        </view>

        <view v-else class="card-grid">
          <view v-for="item in filteredEntities" :key="item.id" class="item-card" @click="viewDetail(item)">
            <view class="avatar">
              <image v-if="isCustomImage(item.icon)" :src="getEntityIconUrl(item.icon, item.type)" mode="aspectFill" class="avatar-img"></image>
              <text v-else class="avatar-emoji">{{ typeIcons[item.type] || '📁' }}</text>
            </view>
            <view class="info">
              <view class="name">{{ getPrimaryValue(item) }}</view>
              <view class="meta">
                <span class="type-tag">{{ typeIcons[item.type] }} {{ typeLabels[item.type] }}</span>
                <span v-for="(metaText, mIdx) in getMetaHtml(item)" :key="mIdx">{{ metaText }}</span>
              </view>
            </view>
            <view class="actions">
              <button class="action-btn" @click.stop="openEditModal(item)" title="编辑">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
              <button class="action-btn delete" @click.stop="openDeleteConfirm(item.id)" title="删除">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            </view>
          </view>
        </view>
      </view>

       <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- 1. 新增档案模态框 (Add Modal) -->
    <view class="modal-overlay" :class="{ active: openCreate }" @click.self="openCreate = false">
      <view class="modal">
        <view class="modal-header" style="justify-content: center;">
          <text class="modal-title">添加档案</text>
        </view>
        <view class="modal-body">
          <!-- 类型选择 -->
          <view class="type-selector">
            <button 
              v-for="opt in typePickerOptions" 
              :key="opt.value" 
              class="type-btn" 
              :class="{ active: form.type === opt.value }" 
              @click="selectAddType(opt.value)"
            >
              <text class="icon">{{ opt.icon }}</text>
              <text>{{ opt.label }}</text>
            </button>
          </view>

          <!-- 图片上传 -->
          <view class="image-upload">
            <view class="image-preview" :class="{ 'has-image': form.icon }" @click="uploadEntityImage(form)">
              <image v-if="form.icon" :src="getEntityIconUrl(form.icon, form.type)" mode="aspectFit" class="upload-img"></image>
              <block v-else>
                <span class="placeholder-icon">📷</span>
                <span class="placeholder-text">点击上传图片</span>
              </block>
            </view>
            <view class="image-actions" v-if="form.icon" style="margin-top: 12rpx;">
              <button class="change-btn" @click="uploadEntityImage(form)">更换图片</button>
              <button class="remove-btn" @click="form.icon = ''">删除</button>
            </view>
          </view>

          <!-- 动态表单字段 -->
          <!-- 1. 成员 Person -->
          <block v-if="form.type === 'person'">
            <view class="attr-group">
              <view class="attr-group-title">基础身份</view>
              <view class="form-field">
                <label>姓名 *</label>
                <input type="text" v-model="form.name" placeholder="请输入姓名" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>生日</label>
                  <picker mode="date" :value="form.birthday" @change="e => form.birthday = e.detail.value">
                    <view class="picker-box-style">{{ form.birthday || '请选择生日' }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>账号角色</label>
                  <picker :range="roleOptions" @change="e => form.role = roleOptions[e.detail.value]">
                    <view class="picker-box-style">{{ form.role }}</view>
                  </picker>
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">健康生活</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>血型</label>
                  <picker :range="bloodOptions" @change="e => form.bloodType = bloodOptions[e.detail.value]">
                    <view class="picker-box-style">{{ form.bloodType }}型</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>过敏史</label>
                  <input type="text" v-model="form.allergyHistory" placeholder="输入过敏史" />
                </view>
              </view>
              <view class="form-field">
                <label>紧急联系人</label>
                <input type="text" v-model="form.emergencyContact" placeholder="姓名及联系方式" />
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">系统权限</view>
              <view class="form-field half">
                <label>读写权限</label>
                <picker :range="permissionOptions" @change="e => form.sysPermission = permissionOptions[e.detail.value]">
                  <view class="picker-box-style">{{ form.sysPermission }}</view>
                </picker>
              </view>
            </view>
          </block>

          <!-- 2. 车辆 Vehicle -->
          <block v-if="form.type === 'vehicle'">
            <view class="attr-group">
              <view class="attr-group-title">车辆信息</view>
              <view class="form-field">
                <label>车牌号 *</label>
                <input type="text" v-model="form.name" placeholder="请输入车牌号" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>品牌</label>
                  <input type="text" v-model="form.brand" placeholder="例如: 比亚迪" />
                </view>
                <view class="form-field half">
                  <label>型号/车系</label>
                  <input type="text" v-model="form.series" placeholder="例如: 汉EV" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">归属与状态</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>所有者 / 负责人</label>
                  <picker :range="members" range-key="nickname" @change="e => { form.ownerId = members[e.detail.value]?.userId }">
                    <view class="picker-box-style">{{ getOwnerNickname(form.ownerId) }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>能源类型</label>
                  <picker :range="fuelTypeOptions" @change="e => form.fuelType = fuelTypeOptions[e.detail.value]">
                    <view class="picker-box-style">{{ form.fuelType }}</view>
                  </picker>
                </view>
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>当前里程 (公里)</label>
                  <input type="number" v-model="form.currentMileage" placeholder="请输入当前里程" />
                </view>
                <view class="form-field half">
                  <label>能耗默认单价 (元)</label>
                  <input type="digit" v-model="form.defaultPrice" placeholder="单价" />
                </view>
              </view>
            </view>
          </block>

          <!-- 3. 房产 Property (house) -->
          <block v-if="form.type === 'house'">
            <view class="attr-group">
              <view class="attr-group-title">物理空间</view>
              <view class="form-field">
                <label>地址/名称 *</label>
                <input type="text" v-model="form.name" placeholder="房产别名或地址" />
              </view>
              <view class="form-field">
                <label>详细地址</label>
                <input type="text" v-model="form.address" placeholder="详细地址" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>面积 (㎡)</label>
                  <input type="number" v-model="form.area" placeholder="面积" />
                </view>
                <view class="form-field half">
                  <label>户型</label>
                  <input type="text" v-model="form.layout" placeholder="例如: 三室两厅" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">产权财务</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>产权所有人</label>
                  <picker :range="members" range-key="nickname" @change="e => { form.ownerId = members[e.detail.value]?.userId }">
                    <view class="picker-box-style">{{ getOwnerNickname(form.ownerId) }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>购入价格 (万)</label>
                  <input type="number" v-model="form.purchasePrice" placeholder="购入价" />
                </view>
              </view>
              <view class="form-field">
                <label>房产证号</label>
                <input type="text" v-model="form.certificateNo" placeholder="不动产权证编号" />
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">生活运维</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>水费户号</label>
                  <input type="text" v-model="form.waterNo" placeholder="自来水账号" />
                </view>
                <view class="form-field half">
                  <label>电费户号</label>
                  <input type="text" v-model="form.electricityNo" placeholder="电网户号" />
                </view>
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>燃气户号</label>
                  <input type="text" v-model="form.gasNo" placeholder="燃气账号" />
                </view>
                <view class="form-field half">
                  <label>物业信息</label>
                  <input type="text" v-model="form.propertyInfo" placeholder="物业公司及电话" />
                </view>
              </view>
            </view>
          </block>

          <!-- 4. 宠物 Pet -->
          <block v-if="form.type === 'pet'">
            <view class="attr-group">
              <view class="attr-group-title">基本特征</view>
              <view class="form-field">
                <label>名字 *</label>
                <input type="text" v-model="form.name" placeholder="请输入宠物名字" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>品种</label>
                  <input type="text" v-model="form.breed" placeholder="品种, 如金毛、短耳猫" />
                </view>
                <view class="form-field half">
                  <label>年龄</label>
                  <input type="text" v-model="form.age" placeholder="年龄, 如3岁" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">医疗防疫</view>
              <view class="form-field">
                <label>疫苗记录</label>
                <input type="text" v-model="form.vaccineInfo" placeholder="疫苗接种记录" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>驱虫日期</label>
                  <picker mode="date" :value="form.dewormingInfo" @change="e => form.dewormingInfo = e.detail.value">
                    <view class="picker-box-style">{{ form.dewormingInfo || '选择驱虫日期' }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>特殊饮食</label>
                  <input type="text" v-model="form.dietInfo" placeholder="特殊饮食或禁忌" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">照料绑定</view>
              <view class="form-field half">
                <label>主养人 / 负责人</label>
                <picker :range="members" range-key="nickname" @change="e => { form.ownerId = members[e.detail.value]?.userId }">
                  <view class="picker-box-style">{{ getOwnerNickname(form.ownerId) }}</view>
                </picker>
              </view>
            </view>
          </block>

          <!-- 5. 设备 Device -->
          <block v-if="form.type === 'device'">
            <view class="attr-group">
              <view class="attr-group-title">硬件参数</view>
              <view class="form-field">
                <label>设备名称 *</label>
                <input type="text" v-model="form.name" placeholder="请输入设备名称" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>品牌</label>
                  <input type="text" v-model="form.brand" placeholder="品牌" />
                </view>
                <view class="form-field half">
                  <label>型号</label>
                  <input type="text" v-model="form.model" placeholder="型号" />
                </view>
              </view>
              <view class="form-field">
                <label>SN序列号</label>
                <input type="text" v-model="form.sn" placeholder="唯一序列号" />
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">运行状态</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>购置日期</label>
                  <picker mode="date" :value="form.purchaseDate" @change="e => form.purchaseDate = e.detail.value">
                    <view class="picker-box-style">{{ form.purchaseDate || '选择购置日期' }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>保修截止日期</label>
                  <picker mode="date" :value="form.warrantyExpiry" @change="e => form.warrantyExpiry = e.detail.value">
                    <view class="picker-box-style">{{ form.warrantyExpiry || '选择截止日期' }}</view>
                  </picker>
                </view>
              </view>
              <view class="form-field">
                <label>摆放所属房产/位置</label>
                <picker :range="houses" range-key="name" @change="e => { form.parentId = houses[e.detail.value]?.id }">
                  <view class="picker-box-style">{{ getParentHouseName(form.parentId) }}</view>
                </picker>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">联网凭证</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>IP地址</label>
                  <input type="text" v-model="form.ipAddress" placeholder="192.168.x.x" />
                </view>
                <view class="form-field half">
                  <label>MAC地址</label>
                  <input type="text" v-model="form.macAddress" placeholder="MAC地址" />
                </view>
              </view>
              <view class="form-field half">
                <label>关联负责人</label>
                <picker :range="members" range-key="nickname" @change="e => { form.ownerId = members[e.detail.value]?.userId }">
                  <view class="picker-box-style">{{ getOwnerNickname(form.ownerId) }}</view>
                </picker>
              </view>
            </view>
          </block>

          <!-- 自定义属性 -->
          <view class="custom-attrs">
            <view class="custom-attrs-title">
              <text>自定义属性</text>
              <button class="add-custom-btn" @click="addCustomProperty(form)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="margin-right: 2rpx;">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                添加属性
              </button>
            </view>
            <view v-for="(prop, idx) in form.customProperties" :key="idx" class="custom-attr-row">
              <input type="text" v-model="prop.key" placeholder="属性名" class="custom-key-input" />
              <input type="text" v-model="prop.val" placeholder="属性值" class="custom-val-input" />
              <button class="remove-btn" @click="removeCustomProperty(form, idx)">✕</button>
            </view>
          </view>
      </view> <!-- .modal-body -->
      <view class="modal-footer">
        <button class="cancel-btn" @click="openCreate = false">取消</button>
        <button class="save-btn" @click="handleCreate">保存</button>
      </view>
      </view> <!-- .modal -->
    </view> <!-- .modal-overlay -->

    <!-- 2. 档案详情模态框 (Detail Modal) -->
    <view class="modal-overlay" :class="{ active: showDetail }" @click.self="showDetail = false">
      <view class="modal">
        <view class="modal-header">
          <text class="modal-title">{{ detail?.name || '档案详情' }}</text>
          <button class="modal-close" @click="showDetail = false">✕</button>
        </view>
        <view class="modal-body" v-if="detail">
          <!-- 头部大图 (Banner) -->
        <view v-if="isCustomImage(detail.icon)" class="detail-banner">
          <image :src="getEntityIconUrl(detail.icon, detail.type)" mode="aspectFill" class="banner-img"></image>
        </view>

        <view style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 24rpx; padding: 0 12rpx;">
          <view style="display: flex; align-items: center; gap: 16rpx;">
            <view v-if="!isCustomImage(detail.icon)" class="fallback-avatar-circle">
              {{ typeIcons[detail.type] || '📁' }}
            </view>
            <view>
              <view style="font-size: 32rpx; font-weight: 700; color: var(--fg);">{{ detail.name }}</view>
              <view style="margin-top: 4rpx; display: flex; align-items: center; gap: 8rpx;">
                <text class="detail-type-tag">{{ typeIcons[detail.type] }} {{ typeLabels[detail.type] }}</text>
                <text v-if="detail.ownerName" class="detail-owner-label">负责人: @{{ detail.ownerName }}</text>
              </view>
            </view>
          </view>
          <view style="display: flex; gap: 8rpx;">
            <button class="detail-action-btn edit" @click="openEditModal(detail)">编辑</button>
            <button class="detail-action-btn delete" @click="openDeleteConfirm(detail.id)">删除</button>
          </view>
        </view>

        <!-- 详细数据展示 (动态) -->
        <!-- 成员 Person -->
        <block v-if="detail.type === 'person'">
          <view class="detail-section">
            <view class="detail-section-title">基础身份</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">姓名</text><text class="detail-value">{{ detail.name }}</text></view>
              <view class="detail-cell"><text class="detail-label">生日</text><text class="detail-value">{{ getMetaValue(detail, 'birthday', '未填') }}</text></view>
              <view class="detail-cell"><text class="detail-label">账号角色</text><text class="detail-value">{{ getMetaValue(detail, 'role', '成员') }}</text></view>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-title">健康生活</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">血型</text><text class="detail-value">{{ getMetaValue(detail, 'bloodType', '未知') }}型</text></view>
              <view class="detail-cell"><text class="detail-label">过敏史</text><text class="detail-value">{{ getMetaValue(detail, 'allergyHistory', '无') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">紧急联系人</text><text class="detail-value">{{ getMetaValue(detail, 'emergencyContact', '无') }}</text></view>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-title">系统权限</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">读写权限</text><text class="detail-value">{{ getMetaValue(detail, 'sysPermission', '读写') }}</text></view>
            </view>
          </view>
        </block>

        <!-- 车辆 Vehicle -->
        <block v-if="detail.type === 'vehicle'">
          <view class="detail-section">
            <view class="detail-section-title">车辆档案</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">车牌号</text><text class="detail-value">{{ detail.vehicleDetail?.plate || detail.name }}</text></view>
              <view class="detail-cell"><text class="detail-label">品牌/车系</text><text class="detail-value">{{ detail.vehicleDetail?.brand || '--' }} {{ detail.vehicleDetail?.series || '--' }}</text></view>
              <view class="detail-cell"><text class="detail-label">当前里程</text><text class="detail-value">{{ detail.vehicleDetail?.currentMileage || 0 }} km</text></view>
              <view class="detail-cell"><text class="detail-label">能源类型</text><text class="detail-value">{{ detail.vehicleDetail?.fuelType || '92# 汽油' }}</text></view>
              <view class="detail-cell"><text class="detail-label">能耗默认单价</text><text class="detail-value">¥ {{ detail.vehicleDetail?.defaultPrice || '0.00' }}</text></view>
            </view>
          </view>
        </block>

        <!-- 房产 House (property) -->
        <block v-if="detail.type === 'house'">
          <view class="detail-section">
            <view class="detail-section-title">物理空间</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">地址名称</text><text class="detail-value">{{ detail.name }}</text></view>
              <view class="detail-cell"><text class="detail-label">面积</text><text class="detail-value">{{ getMetaValue(detail, 'area', '未填') }} ㎡</text></view>
              <view class="detail-cell"><text class="detail-label">户型</text><text class="detail-value">{{ getMetaValue(detail, 'layout', '未填') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">详细地址</text><text class="detail-value">{{ getMetaValue(detail, 'address', '未填') }}</text></view>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-title">产权财务</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">所有人</text><text class="detail-value">{{ detail.ownerName || '未填' }}</text></view>
              <view class="detail-cell"><text class="detail-label">购入价格</text><text class="detail-value">{{ getMetaValue(detail, 'purchasePrice', '未填') }} 万</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">房产证号</text><text class="detail-value">{{ getMetaValue(detail, 'certificateNo', '未填') }}</text></view>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-title">生活运维</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">水费户号</text><text class="detail-value">{{ getMetaValue(detail, 'waterNo', '未填') }}</text></view>
              <view class="detail-cell"><text class="detail-label">电费户号</text><text class="detail-value">{{ getMetaValue(detail, 'electricityNo', '未填') }}</text></view>
              <view class="detail-cell"><text class="detail-label">燃气户号</text><text class="detail-value">{{ getMetaValue(detail, 'gasNo', '未填') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">物业服务信息</text><text class="detail-value">{{ getMetaValue(detail, 'propertyInfo', '未填') }}</text></view>
            </view>
          </view>
        </block>

        <!-- 宠物 Pet -->
        <block v-if="detail.type === 'pet'">
          <view class="detail-section">
            <view class="detail-section-title">基本特征</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">名字</text><text class="detail-value">{{ detail.name }}</text></view>
              <view class="detail-cell"><text class="detail-label">品种</text><text class="detail-value">{{ getMetaValue(detail, 'breed', '未知') }}</text></view>
              <view class="detail-cell"><text class="detail-label">年龄</text><text class="detail-value">{{ getMetaValue(detail, 'age', '未知') }}</text></view>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-title">医疗防疫 & 照料</view>
            <view class="detail-grid">
              <view class="detail-cell" style="grid-column: span 2;"><text class="detail-label">疫苗记录</text><text class="detail-value">{{ getMetaValue(detail, 'vaccineInfo', '未填') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">驱虫记录</text><text class="detail-value">{{ getMetaValue(detail, 'dewormingInfo', '未填') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">特殊饮食</text><text class="detail-value">{{ getMetaValue(detail, 'dietInfo', '未填') }}</text></view>
            </view>
          </view>
        </block>

        <!-- 设备 Device -->
        <block v-if="detail.type === 'device'">
          <view class="detail-section">
            <view class="detail-section-title">硬件参数</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">设备名称</text><text class="detail-value">{{ detail.name }}</text></view>
              <view class="detail-cell"><text class="detail-label">品牌</text><text class="detail-value">{{ getMetaValue(detail, 'brand', '未填') }}</text></view>
              <view class="detail-cell"><text class="detail-label">型号</text><text class="detail-value">{{ getMetaValue(detail, 'model', '未填') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">SN序列号</text><text class="detail-value">{{ getMetaValue(detail, 'sn', '未填') }}</text></view>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-title">运行与网络</view>
            <view class="detail-grid">
              <view class="detail-cell"><text class="detail-label">购置日期</text><text class="detail-value">{{ getMetaValue(detail, 'purchaseDate', '未填') }}</text></view>
              <view class="detail-cell"><text class="detail-label">保修截止</text><text class="detail-value">{{ getMetaValue(detail, 'warrantyExpiry', '未填') }}</text></view>
              <view class="detail-cell" style="grid-column: span 2; margin-top: 10rpx;"><text class="detail-label">摆放房产</text><text class="detail-value">{{ parentName || '未关联' }}</text></view>
              <view class="detail-cell"><text class="detail-label">IP地址</text><text class="detail-value">{{ getMetaValue(detail, 'ipAddress', '未填') }}</text></view>
              <view class="detail-cell"><text class="detail-label">MAC地址</text><text class="detail-value">{{ getMetaValue(detail, 'macAddress', '未填') }}</text></view>
            </view>
          </view>
        </block>

        <!-- 自定义扩展属性 -->
        <view v-if="detail.meta?.customProperties && detail.meta.customProperties.length > 0" class="detail-section">
          <view class="detail-section-title">自定义属性</view>
          <view class="detail-grid">
            <view v-for="(p, idx) in detail.meta.customProperties" :key="idx" class="detail-cell">
              <text class="detail-label">{{ p.key }}</text>
              <text class="detail-value">{{ p.val }}</text>
            </view>
          </view>
        </view>
      </view> <!-- .modal-body -->
      <view class="modal-footer">
        <button class="save-btn" style="width: 100%;" @click="showDetail = false">确定</button>
      </view>
      </view> <!-- .modal -->
    </view> <!-- .modal-overlay -->

    <!-- 3. 编辑档案模态框 (Edit Modal) -->
    <view class="modal-overlay" :class="{ active: openEdit }" @click.self="openEdit = false">
      <view class="modal">
        <view class="modal-header">
          <text class="modal-title">编辑档案</text>
          <button class="modal-close" @click="openEdit = false">✕</button>
        </view>
        <view class="modal-body" v-if="editForm">
          <!-- 图片上传 -->
          <view class="image-upload">
            <view class="image-preview" :class="{ 'has-image': editForm.icon }" @click="uploadEntityImage(editForm)">
              <image v-if="editForm.icon" :src="getEntityIconUrl(editForm.icon, editForm.type)" mode="aspectFit" class="upload-img"></image>
              <block v-else>
                <span class="placeholder-icon">📷</span>
                <span class="placeholder-text">点击上传图片</span>
              </block>
            </view>
            <view class="image-actions" v-if="editForm.icon" style="margin-top: 12rpx;">
              <button class="change-btn" @click="uploadEntityImage(editForm)">更换图片</button>
              <button class="remove-btn" @click="editForm.icon = ''">删除</button>
            </view>
          </view>

          <!-- 动态表单字段 -->
          <!-- 1. 成员 Person -->
          <block v-if="editForm.type === 'person'">
            <view class="attr-group">
              <view class="attr-group-title">基础身份</view>
              <view class="form-field">
                <label>姓名 *</label>
                <input type="text" v-model="editForm.name" placeholder="请输入姓名" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>生日</label>
                  <picker mode="date" :value="editForm.birthday" @change="e => editForm.birthday = e.detail.value">
                    <view class="picker-box-style">{{ editForm.birthday || '请选择生日' }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>账号角色</label>
                  <picker :range="roleOptions" @change="e => editForm.role = roleOptions[e.detail.value]">
                    <view class="picker-box-style">{{ editForm.role }}</view>
                  </picker>
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">健康生活</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>血型</label>
                  <picker :range="bloodOptions" @change="e => editForm.bloodType = bloodOptions[e.detail.value]">
                    <view class="picker-box-style">{{ editForm.bloodType }}型</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>过敏史</label>
                  <input type="text" v-model="editForm.allergyHistory" placeholder="输入过敏史" />
                </view>
              </view>
              <view class="form-field">
                <label>紧急联系人</label>
                <input type="text" v-model="editForm.emergencyContact" placeholder="姓名及联系方式" />
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">系统权限</view>
              <view class="form-field half">
                <label>读写权限</label>
                <picker :range="permissionOptions" @change="e => editForm.sysPermission = permissionOptions[e.detail.value]">
                  <view class="picker-box-style">{{ editForm.sysPermission }}</view>
                </picker>
              </view>
            </view>
          </block>

          <!-- 2. 车辆 Vehicle -->
          <block v-if="editForm.type === 'vehicle'">
            <view class="attr-group">
              <view class="attr-group-title">车辆信息</view>
              <view class="form-field">
                <label>车牌号 *</label>
                <input type="text" v-model="editForm.name" placeholder="请输入车牌号" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>品牌</label>
                  <input type="text" v-model="editForm.brand" placeholder="例如: 比亚迪" />
                </view>
                <view class="form-field half">
                  <label>型号/车系</label>
                  <input type="text" v-model="editForm.series" placeholder="例如: 汉EV" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">归属与状态</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>所有者 / 负责人</label>
                  <picker :range="members" range-key="nickname" @change="e => { editForm.ownerId = members[e.detail.value]?.userId }">
                    <view class="picker-box-style">{{ getOwnerNickname(editForm.ownerId) }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>能源类型</label>
                  <picker :range="fuelTypeOptions" @change="e => editForm.fuelType = fuelTypeOptions[e.detail.value]">
                    <view class="picker-box-style">{{ editForm.fuelType }}</view>
                  </picker>
                </view>
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>当前里程 (公里)</label>
                  <input type="number" v-model="editForm.currentMileage" placeholder="请输入当前里程" />
                </view>
                <view class="form-field half">
                  <label>能耗默认单价 (元)</label>
                  <input type="digit" v-model="editForm.defaultPrice" placeholder="单价" />
                </view>
              </view>
            </view>
          </block>

          <!-- 3. 房产 Property (house) -->
          <block v-if="editForm.type === 'house'">
            <view class="attr-group">
              <view class="attr-group-title">物理空间</view>
              <view class="form-field">
                <label>地址/名称 *</label>
                <input type="text" v-model="editForm.name" placeholder="房产别名或地址" />
              </view>
              <view class="form-field">
                <label>详细地址</label>
                <input type="text" v-model="editForm.address" placeholder="详细地址" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>面积 (㎡)</label>
                  <input type="number" v-model="editForm.area" placeholder="面积" />
                </view>
                <view class="form-field half">
                  <label>户型</label>
                  <input type="text" v-model="editForm.layout" placeholder="例如: 三室两厅" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">产权财务</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>产权所有人</label>
                  <picker :range="members" range-key="nickname" @change="e => { editForm.ownerId = members[e.detail.value]?.userId }">
                    <view class="picker-box-style">{{ getOwnerNickname(editForm.ownerId) }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>购入价格 (万)</label>
                  <input type="number" v-model="editForm.purchasePrice" placeholder="购入价" />
                </view>
              </view>
              <view class="form-field">
                <label>房产证号</label>
                <input type="text" v-model="editForm.certificateNo" placeholder="不动产权证编号" />
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">生活运维</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>水费户号</label>
                  <input type="text" v-model="editForm.waterNo" placeholder="自来水账号" />
                </view>
                <view class="form-field half">
                  <label>电费户号</label>
                  <input type="text" v-model="editForm.electricityNo" placeholder="电网户号" />
                </view>
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>燃气户号</label>
                  <input type="text" v-model="editForm.gasNo" placeholder="燃气账号" />
                </view>
                <view class="form-field half">
                  <label>物业信息</label>
                  <input type="text" v-model="editForm.propertyInfo" placeholder="物业公司及电话" />
                </view>
              </view>
            </view>
          </block>

          <!-- 4. 宠物 Pet -->
          <block v-if="editForm.type === 'pet'">
            <view class="attr-group">
              <view class="attr-group-title">基本特征</view>
              <view class="form-field">
                <label>名字 *</label>
                <input type="text" v-model="editForm.name" placeholder="请输入宠物名字" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>品种</label>
                  <input type="text" v-model="editForm.breed" placeholder="品种" />
                </view>
                <view class="form-field half">
                  <label>年龄</label>
                  <input type="text" v-model="editForm.age" placeholder="年龄, 如3岁" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">医疗防疫</view>
              <view class="form-field">
                <label>疫苗记录</label>
                <input type="text" v-model="editForm.vaccineInfo" placeholder="疫苗接种记录" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>驱虫日期</label>
                  <picker mode="date" :value="editForm.dewormingInfo" @change="e => editForm.dewormingInfo = e.detail.value">
                    <view class="picker-box-style">{{ editForm.dewormingInfo || '选择驱虫日期' }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>特殊饮食</label>
                  <input type="text" v-model="editForm.dietInfo" placeholder="特殊饮食" />
                </view>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">照料绑定</view>
              <view class="form-field half">
                <label>主养人 / 负责人</label>
                <picker :range="members" range-key="nickname" @change="e => { editForm.ownerId = members[e.detail.value]?.userId }">
                  <view class="picker-box-style">{{ getOwnerNickname(editForm.ownerId) }}</view>
                </picker>
              </view>
            </view>
          </block>

          <!-- 5. 设备 Device -->
          <block v-if="editForm.type === 'device'">
            <view class="attr-group">
              <view class="attr-group-title">硬件参数</view>
              <view class="form-field">
                <label>设备名称 *</label>
                <input type="text" v-model="editForm.name" placeholder="请输入设备名称" />
              </view>
              <view class="form-row">
                <view class="form-field half">
                  <label>品牌</label>
                  <input type="text" v-model="editForm.brand" placeholder="品牌" />
                </view>
                <view class="form-field half">
                  <label>型号</label>
                  <input type="text" v-model="editForm.model" placeholder="型号" />
                </view>
              </view>
              <view class="form-field">
                <label>SN序列号</label>
                <input type="text" v-model="editForm.sn" placeholder="唯一序列号" />
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">运行状态</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>购置日期</label>
                  <picker mode="date" :value="editForm.purchaseDate" @change="e => editForm.purchaseDate = e.detail.value">
                    <view class="picker-box-style">{{ editForm.purchaseDate || '选择购置日期' }}</view>
                  </picker>
                </view>
                <view class="form-field half">
                  <label>保修截止日期</label>
                  <picker mode="date" :value="editForm.warrantyExpiry" @change="e => editForm.warrantyExpiry = e.detail.value">
                    <view class="picker-box-style">{{ editForm.warrantyExpiry || '选择截止日期' }}</view>
                  </picker>
                </view>
              </view>
              <view class="form-field">
                <label>摆放所属房产/位置</label>
                <picker :range="houses" range-key="name" @change="e => { editForm.parentId = houses[e.detail.value]?.id }">
                  <view class="picker-box-style">{{ getParentHouseName(editForm.parentId) }}</view>
                </picker>
              </view>
            </view>
            <view class="attr-group">
              <view class="attr-group-title">联网凭证</view>
              <view class="form-row">
                <view class="form-field half">
                  <label>IP地址</label>
                  <input type="text" v-model="editForm.ipAddress" placeholder="192.168.x.x" />
                </view>
                <view class="form-field half">
                  <label>MAC地址</label>
                  <input type="text" v-model="editForm.macAddress" placeholder="MAC地址" />
                </view>
              </view>
              <view class="form-field half">
                <label>关联负责人</label>
                <picker :range="members" range-key="nickname" @change="e => { editForm.ownerId = members[e.detail.value]?.userId }">
                  <view class="picker-box-style">{{ getOwnerNickname(editForm.ownerId) }}</view>
                </picker>
              </view>
            </view>
          </block>

          <!-- 自定义属性 -->
          <view class="custom-attrs">
            <view class="custom-attrs-title">
              <text>自定义属性</text>
              <button class="add-custom-btn" @click="addCustomProperty(editForm)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="margin-right: 2rpx;">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                添加属性
              </button>
            </view>
            <view v-for="(prop, idx) in editForm.customProperties" :key="idx" class="custom-attr-row">
              <input type="text" v-model="prop.key" placeholder="属性名" class="custom-key-input" />
              <input type="text" v-model="prop.val" placeholder="属性值" class="custom-val-input" />
              <button class="remove-btn" @click="removeCustomProperty(editForm, idx)">✕</button>
            </view>
          </view>
      </view> <!-- .modal-body -->
      <view class="modal-footer">
        <button class="cancel-btn" @click="openEdit = false">取消</button>
        <button class="save-btn" @click="handleUpdate">保存修改</button>
      </view>
      </view> <!-- .modal -->
    </view> <!-- .modal-overlay -->

    <!-- 4. 删除确认模态框 (Delete Confirm Modal) -->
    <view class="modal-overlay" :class="{ active: showDeleteConfirm }" @click.self="showDeleteConfirm = false">
      <view class="modal">
        <view class="modal-header">
          <text class="modal-title">确认删除？</text>
          <button class="modal-close" @click="showDeleteConfirm = false">✕</button>
        </view>
        <view class="modal-body">
          <view class="delete-confirm-body">
            <view class="warning-icon">⚠️</view>
            <view class="warning-title">确认要删除此档案吗？</view>
            <view class="warning-desc">删除后数据将无法恢复，请谨慎操作</view>
          </view>
        </view>
        <view class="modal-footer" style="padding-top: 0;">
          <button class="cancel-btn" @click="showDeleteConfirm = false">取消</button>
          <button class="save-btn" style="background-color: var(--danger);" @click="confirmDelete">确认删除</button>
        </view>
      </view>
    </view>

    <!-- Tabbar (Current = -1, as it's a sub-page but has a tabbar) -->
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue';
import FHTabbar from "../../components/FHTabbar.vue";
import { api } from '../../utils/api';
import config from '../../config/index.js';

// Types display translations
const typeLabels: Record<string, string> = { person: '成员', vehicle: '车辆', house: '房产', pet: '宠物', device: '设备' };
const typeIcons: Record<string, string> = { person: '👤', vehicle: '🚗', house: '🏠', pet: '🐾', device: '📱' };

// Filter Tabs layout
const filterTabs = [
  { value: 'all', label: '全部', icon: '📋' },
  { value: 'person', label: '成员', icon: '👤' },
  { value: 'vehicle', label: '车辆', icon: '🚗' },
  { value: 'house', label: '房产', icon: '🏠' },
  { value: 'pet', label: '宠物', icon: '🐾' },
  { value: 'device', label: '设备', icon: '📱' },
];

// Type Selector Options inside modal
const typePickerOptions = [
  { value: 'person', label: '成员', icon: '👤' },
  { value: 'vehicle', label: '车辆', icon: '🚗' },
  { value: 'house', label: '房产', icon: '🏠' },
  { value: 'pet', label: '宠物', icon: '🐾' },
  { value: 'device', label: '设备', icon: '📱' },
];

// Options lists
const roleOptions = ['成员', '家长', '管理员', '访客'];
const bloodOptions = ['A', 'B', 'AB', 'O', '未知'];
const permissionOptions = ['全部权限', '记账权限', '仅查看'];
const fuelTypeOptions = ['纯电动', '插电混动', '增程式', '92# 汽油', '95# 汽油', '98# 汽油', '柴油'];

// Entities lists states
const allEntities = ref<any[]>([]);
const detail = ref<any>(null);
const summary = ref<any>(null);
const loading = ref(false);
const currentFilter = ref('all');

// Modals states
const openCreate = ref(false);
const openEdit = ref(false);
const showDetail = ref(false);
const showDeleteConfirm = ref(false);
const targetDeleteId = ref<number | null>(null);

// Relational options states
const members = ref<any[]>([]);
const houses = ref<any[]>([]);

// Filtered list computed locally for fast switching
const filteredEntities = computed(() => {
  if (currentFilter.value === 'all') return allEntities.value;
  return allEntities.value.filter(item => item.type === currentFilter.value);
});

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: '/pages/tabbar/my/index' });
  }
}

// Counts map
function getCount(type: string) {
  if (type === 'all') return allEntities.value.length;
  return allEntities.value.filter(item => item.type === type).length;
}

function getActiveIcon() {
  const found = filterTabs.find(t => t.value === currentFilter.value);
  if (!found || currentFilter.value === 'all') return '📁';
  return found.label.split(' ')[0];
}

function getActiveName() {
  const found = filterTabs.find(t => t.value === currentFilter.value);
  if (!found || currentFilter.value === 'all') return '档案';
  return found.label.split(' ')[1];
}

// Tab switches
function filterType(type: string) {
  currentFilter.value = type;
}

// Helper methods for list layout mapping
function getPrimaryValue(item: any) {
  if (item.type === 'vehicle' && item.vehicleDetail) {
    return item.vehicleDetail.plate || item.name || '未命名';
  }
  return item.name || '未命名';
}

function getMetaHtml(item: any): string[] {
  const metaTexts: string[] = [];
  if (item.type === 'person') {
    const role = getMetaValue(item, 'role', '成员');
    const bday = getMetaValue(item, 'birthday');
    if (role) metaTexts.push(`角色: ${role}`);
    if (bday) metaTexts.push(`生日: ${bday}`);
  } else if (item.type === 'vehicle') {
    const brand = item.vehicleDetail?.brand || getMetaValue(item, 'brand');
    const series = item.vehicleDetail?.series || getMetaValue(item, 'series') || getMetaValue(item, 'model');
    if (brand) metaTexts.push(`品牌: ${brand}`);
    if (series) metaTexts.push(`型号: ${series}`);
  } else if (item.type === 'house') {
    const owner = getOwnerNickname(item.ownerId) || getMetaValue(item, 'owner');
    const area = getMetaValue(item, 'area');
    if (owner && owner !== '选择负责人') metaTexts.push(`所有人: ${owner}`);
    if (area) metaTexts.push(`面积: ${area}㎡`);
  } else if (item.type === 'pet') {
    const breed = getMetaValue(item, 'breed') || getMetaValue(item, 'species');
    const age = getMetaValue(item, 'age');
    if (breed) metaTexts.push(`品种: ${breed}`);
    if (age) metaTexts.push(`年龄: ${age}`);
  } else if (item.type === 'device') {
    const brand = getMetaValue(item, 'brand');
    const model = getMetaValue(item, 'model');
    if (brand) metaTexts.push(`品牌: ${brand}`);
    if (model) metaTexts.push(`型号: ${model}`);
  }
  return metaTexts;
}

// Relational values mappings
function getOwnerNickname(userId: any) {
  if (!userId) return '选择负责人';
  const found = members.value.find(m => m.userId === userId);
  if (found) return found.nickname || found.user?.nickname || '未知';
  return '选择负责人';
}

function getParentHouseName(id: any) {
  if (!id) return '选择摆放位置/房产';
  const found = houses.value.find(h => h.id === id);
  return found ? found.name : '选择摆放位置/房产';
}

function isCustomImage(icon: string) {
  if (!icon) return false;
  return icon !== 'default' && icon !== 'car' && icon !== 'home' && (icon.startsWith('http') || icon.startsWith('blob:') || icon.includes('/uploads/'));
}

function getEntityIconUrl(icon: string, type: string) {
  if (!icon || icon === 'default' || icon === 'car' || icon === 'home') {
    return '';
  }
  if (icon.startsWith('http') || icon.startsWith('blob:')) {
    return icon;
  }
  return config.baseUrl + icon;
}

function getMetaValue(entity: any, key: string, defaultValue: string = ''): string {
  if (!entity || !entity.meta) return defaultValue;
  const metaObj = typeof entity.meta === 'string' ? JSON.parse(entity.meta) : entity.meta;
  return metaObj?.[key] || defaultValue;
}

const parentName = computed(() => {
  if (!detail.value || !detail.value.parentId) return '';
  const p = allEntities.value.find(e => e.id === detail.value.parentId);
  return p ? p.name : '';
});

// Image Upload
async function uploadEntityImage(targetForm: any) {
  uni.chooseImage({
    count: 1,
    success: async (res) => {
      const path = res.tempFilePaths[0];
      uni.showLoading({ title: '上传中...' });
      try {
        const uploadRes: any = await api.upload(path);
        if (uploadRes && uploadRes.url) {
          targetForm.icon = uploadRes.url;
        } else if (uploadRes && uploadRes.data && uploadRes.data.url) {
          targetForm.icon = uploadRes.data.url;
        } else if (uploadRes && uploadRes.path) {
          targetForm.icon = uploadRes.path;
        }
        uni.showToast({ title: '上传成功', icon: 'success' });
      } catch (e) {
        uni.showToast({ title: '上传失败', icon: 'none' });
      } finally {
        uni.hideLoading();
      }
    }
  });
}

// Custom properties
function addCustomProperty(targetForm: any) {
  if (!targetForm.customProperties) {
    targetForm.customProperties = [];
  }
  targetForm.customProperties.push({ key: '', val: '' });
}

function removeCustomProperty(targetForm: any, index: number) {
  targetForm.customProperties.splice(index, 1);
}

// Form state creators
function createEmptyFormState(type: string = 'person') {
  return {
    name: '',
    icon: '',
    type: type,
    ownerId: null as number | null,
    parentId: null as number | null,
    
    // Vehicle specs
    brand: '',
    series: '',
    currentMileage: '',
    fuelType: '92# 汽油',
    defaultPrice: '8.4',
    
    // Person meta
    birthday: '',
    role: '成员',
    bloodType: '未知',
    allergyHistory: '',
    emergencyContact: '',
    sysPermission: '全部权限',
    
    // Pet meta
    breed: '',
    age: '',
    vaccineInfo: '',
    dewormingInfo: '',
    dietInfo: '',
    
    // House meta
    address: '',
    area: '',
    layout: '',
    purchasePrice: '',
    certificateNo: '',
    waterNo: '',
    electricityNo: '',
    gasNo: '',
    propertyInfo: '',
    
    // Device meta
    model: '',
    sn: '',
    purchaseDate: '',
    warrantyExpiry: '',
    ipAddress: '',
    macAddress: '',
    
    customProperties: [] as any[]
  };
}

const form = ref(createEmptyFormState());
const editForm = ref(createEmptyFormState());

// Add modal logic
function openAddModal() {
  const defType = currentFilter.value === 'all' ? 'person' : currentFilter.value;
  form.value = createEmptyFormState(defType);
  
  // Set default owner to current user
  const userStr = uni.getStorageSync("familyhub_user");
  if (userStr) {
    const currentUser = JSON.parse(userStr);
    form.value.ownerId = currentUser.id;
  }
  openCreate.value = true;
}

function selectAddType(type: string) {
  form.value.type = type;
  if (type === 'vehicle') {
    form.value.icon = 'car';
  } else if (type === 'house') {
    form.value.icon = 'home';
  } else {
    form.value.icon = '';
  }
}

// API loaders
async function loadMembers() {
  try {
    const res = await api.getFamilyMembers();
    if (res.code === 200 && Array.isArray(res.data)) {
      members.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadHouses() {
  try {
    const res = await api.getEntities('house');
    if (res.code === 200 && res.data) {
      houses.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadEntities() {
  loading.value = true;
  try {
    const res = await api.getEntities(); // Fetch all entities
    if (res.code === 200 && res.data) {
      allEntities.value = (res.data as any).items || res.data || [];
    }
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
}

async function viewDetail(e: any) {
  try {
    const [detailRes, summaryRes] = await Promise.all([
      api.getEntity(e.id),
      api.getEntitySummary(e.id),
    ]);
    if (detailRes.code === 200) detail.value = (detailRes as any).data;
    if (summaryRes.code === 200) summary.value = (summaryRes as any).data;
    showDetail.value = true;
  } catch (e) {
    uni.showToast({ title: '加载详情失败', icon: 'none' });
  }
}

// Add operations
async function handleCreate() {
  if (!form.value.name.trim()) {
    const nameLabel = form.value.type === 'vehicle' ? '车牌号' : (form.value.type === 'person' ? '姓名' : (form.value.type === 'pet' ? '宠物名字' : '名称'));
    return uni.showToast({ title: `请输入${nameLabel}`, icon: 'none' });
  }

  uni.showLoading({ title: '保存中...' });
  try {
    let res: any;
    if (form.value.type === 'vehicle') {
      res = await api.createVehicle({
        brand: form.value.brand,
        series: form.value.series,
        plate: form.value.name.trim(),
        currentMileage: parseInt(form.value.currentMileage) || 0,
        fuelType: form.value.fuelType,
        defaultPrice: form.value.defaultPrice,
        icon: form.value.icon || 'car',
        parentId: form.value.parentId || undefined,
        ownerId: form.value.ownerId || undefined,
        meta: {
          customProperties: form.value.customProperties.filter((p: any) => p.key.trim() !== '')
        }
      });
    } else {
      const metaObj: any = {};
      const type = form.value.type;
      
      if (type === 'person') {
        metaObj.birthday = form.value.birthday;
        metaObj.role = form.value.role;
        metaObj.bloodType = form.value.bloodType;
        metaObj.allergyHistory = form.value.allergyHistory;
        metaObj.emergencyContact = form.value.emergencyContact;
        metaObj.sysPermission = form.value.sysPermission;
      } else if (type === 'pet') {
        metaObj.breed = form.value.breed;
        metaObj.age = form.value.age;
        metaObj.vaccineInfo = form.value.vaccineInfo;
        metaObj.dewormingInfo = form.value.dewormingInfo;
        metaObj.dietInfo = form.value.dietInfo;
      } else if (type === 'house') {
        metaObj.address = form.value.address;
        metaObj.area = form.value.area;
        metaObj.layout = form.value.layout;
        metaObj.purchasePrice = form.value.purchasePrice;
        metaObj.certificateNo = form.value.certificateNo;
        metaObj.waterNo = form.value.waterNo;
        metaObj.electricityNo = form.value.electricityNo;
        metaObj.gasNo = form.value.gasNo;
        metaObj.propertyInfo = form.value.propertyInfo;
      } else if (type === 'device') {
        metaObj.brand = form.value.brand;
        metaObj.model = form.value.model;
        metaObj.sn = form.value.sn;
        metaObj.purchaseDate = form.value.purchaseDate;
        metaObj.warrantyExpiry = form.value.warrantyExpiry;
        metaObj.ipAddress = form.value.ipAddress;
        metaObj.macAddress = form.value.macAddress;
        metaObj.ipMac = `${form.value.ipAddress} / ${form.value.macAddress}`;
      }
      
      metaObj.customProperties = form.value.customProperties.filter((p: any) => p.key.trim() !== '');
      
      res = await api.createEntity({
        type: form.value.type,
        name: form.value.name.trim(),
        icon: form.value.icon || undefined,
        parentId: form.value.parentId || undefined,
        ownerId: form.value.ownerId || undefined,
        meta: metaObj
      });
    }

    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      openCreate.value = false;
      loadEntities();
      loadHouses();
    } else {
      uni.showToast({ title: res.msg || '添加失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
}

// Edit operations
function openEditModal(item: any) {
  editForm.value = createEmptyFormState(item.type);
  editForm.value.id = item.id;
  editForm.value.name = item.name || '';
  editForm.value.icon = item.icon || '';
  editForm.value.ownerId = item.ownerId || null;
  editForm.value.parentId = item.parentId || null;

  if (item.type === 'vehicle' && item.vehicleDetail) {
    editForm.value.name = item.vehicleDetail.plate || item.name || '';
    editForm.value.brand = item.vehicleDetail.brand || '';
    editForm.value.series = item.vehicleDetail.series || '';
    editForm.value.currentMileage = String(item.vehicleDetail.currentMileage || '');
    editForm.value.fuelType = item.vehicleDetail.fuelType || '92# 汽油';
    editForm.value.defaultPrice = String(item.vehicleDetail.defaultPrice || '8.4');
  }

  if (item.meta) {
    const metaObj = typeof item.meta === 'string' ? JSON.parse(item.meta) : item.meta;
    if (metaObj) {
      Object.keys(metaObj).forEach(key => {
        if (key !== 'customProperties') {
          editForm.value[key] = metaObj[key];
        }
      });
      editForm.value.customProperties = metaObj.customProperties ? JSON.parse(JSON.stringify(metaObj.customProperties)) : [];
    }
  }

  showDetail.value = false;
  openEdit.value = true;
}

async function handleUpdate() {
  if (!editForm.value.name.trim()) {
    const nameLabel = editForm.value.type === 'vehicle' ? '车牌号' : (editForm.value.type === 'person' ? '姓名' : '名称');
    return uni.showToast({ title: `请输入${nameLabel}`, icon: 'none' });
  }

  uni.showLoading({ title: '保存中...' });
  try {
    let res: any;
    if (editForm.value.type === 'vehicle') {
      res = await api.updateVehicle(editForm.value.id, {
        brand: editForm.value.brand,
        series: editForm.value.series,
        plate: editForm.value.name.trim(),
        currentMileage: parseInt(editForm.value.currentMileage) || 0,
        fuelType: editForm.value.fuelType,
        defaultPrice: editForm.value.defaultPrice,
        icon: editForm.value.icon || 'car',
        parentId: editForm.value.parentId || undefined,
        ownerId: editForm.value.ownerId || undefined,
        meta: {
          customProperties: editForm.value.customProperties.filter((p: any) => p.key.trim() !== '')
        }
      });
    } else {
      const metaObj: any = {};
      const type = editForm.value.type;
      
      if (type === 'person') {
        metaObj.birthday = editForm.value.birthday;
        metaObj.role = editForm.value.role;
        metaObj.bloodType = editForm.value.bloodType;
        metaObj.allergyHistory = editForm.value.allergyHistory;
        metaObj.emergencyContact = editForm.value.emergencyContact;
        metaObj.sysPermission = editForm.value.sysPermission;
      } else if (type === 'pet') {
        metaObj.breed = editForm.value.breed;
        metaObj.age = editForm.value.age;
        metaObj.vaccineInfo = editForm.value.vaccineInfo;
        metaObj.dewormingInfo = editForm.value.dewormingInfo;
        metaObj.dietInfo = editForm.value.dietInfo;
      } else if (type === 'house') {
        metaObj.address = editForm.value.address;
        metaObj.area = editForm.value.area;
        metaObj.layout = editForm.value.layout;
        metaObj.purchasePrice = editForm.value.purchasePrice;
        metaObj.certificateNo = editForm.value.certificateNo;
        metaObj.waterNo = editForm.value.waterNo;
        metaObj.electricityNo = editForm.value.electricityNo;
        metaObj.gasNo = editForm.value.gasNo;
        metaObj.propertyInfo = editForm.value.propertyInfo;
      } else if (type === 'device') {
        metaObj.brand = editForm.value.brand;
        metaObj.model = editForm.value.model;
        metaObj.sn = editForm.value.sn;
        metaObj.purchaseDate = editForm.value.purchaseDate;
        metaObj.warrantyExpiry = editForm.value.warrantyExpiry;
        metaObj.ipAddress = editForm.value.ipAddress;
        metaObj.macAddress = editForm.value.macAddress;
        metaObj.ipMac = `${editForm.value.ipAddress} / ${editForm.value.macAddress}`;
      }
      
      metaObj.customProperties = editForm.value.customProperties.filter((p: any) => p.key.trim() !== '');
      
      res = await api.updateEntity(editForm.value.id, {
        type: editForm.value.type,
        name: editForm.value.name.trim(),
        icon: editForm.value.icon || undefined,
        parentId: editForm.value.parentId || undefined,
        ownerId: editForm.value.ownerId || undefined,
        meta: metaObj
      });
    }

    if (res.code === 200) {
      uni.showToast({ title: '保存成功', icon: 'success' });
      openEdit.value = false;
      loadEntities();
      loadHouses();
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
}

// Delete operations
function openDeleteConfirm(id: number) {
  targetDeleteId.value = id;
  showDeleteConfirm.value = true;
}

async function confirmDelete() {
  if (!targetDeleteId.value) return;
  
  uni.showLoading({ title: '正在删除...' });
  try {
    const res = await api.deleteEntity(targetDeleteId.value);
    if (res.code === 200) {
      uni.showToast({ title: '删除成功', icon: 'success' });
      showDeleteConfirm.value = false;
      showDetail.value = false;
      openEdit.value = false;
      loadEntities();
      loadHouses();
    } else {
      uni.showToast({ title: res.msg || '删除失败', icon: 'none' });
    }
  } catch {
    uni.showToast({ title: '删除失败', icon: 'none' });
  } finally {
    uni.hideLoading();
    targetDeleteId.value = null;
  }
}

onMounted(() => {
  loadEntities();
  loadMembers();
  loadHouses();
});
</script>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f6f7f8;
  box-sizing: border-box;
  overflow: hidden;

  --bg: #f6f7f8;
  --surface: #ffffff;
  --fg: #111827;
  --muted: #6b7280;
  --border: #e5e7eb;
  --accent: #1fbe6b;
  --accent-hover: #19a85a;
  --accent-light: rgba(31,190,107,0.1);
  --danger: #ef4444;
  --warning: #f59e0b;
  --info: #3b82f6;
  --radius: 24rpx;
  --radius-sm: 16rpx;
}

/* ═══════════ 顶栏 ═══════════ */
.app-header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #f1f1f1; box-sizing: border-box; position: relative; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 60rpx; height: 60rpx; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-actions { position: absolute; right: 16rpx; display: flex; align-items: center; }
.add-btn {
  background: var(--accent);
  color: #fff;
  border: none;
  padding: 12rpx 24rpx;
  border-radius: 12rpx;
  font-size: 24rpx;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8rpx;
  transition: background .15s;
  line-height: 1;
}
.add-btn:active { background: var(--accent-hover); }
.add-btn svg { flex-shrink: 0; }

.content-scroll {
  flex: 1;
  overflow-x: hidden;
}

/* ═══════════ 统计卡片 (锚定汇总) ═══════════ */
.stats-row {
  display: flex;
  gap: 12rpx;
  padding: 16rpx 24rpx;
  background: var(--surface);
}
.stat-card {
  flex: 1;
  min-width: 0;
  background: var(--bg);
  border-radius: 16rpx;
  padding: 14rpx 4rpx;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  cursor: pointer;
  transition: background .15s;
}
.stat-card:active { background: #eef0f2; }
.stat-card .icon { font-size: 28rpx; opacity: .8; line-height: 1; }
.stat-card .value { font-size: 28rpx; font-weight: 700; color: var(--accent); line-height: 1; }
.stat-card .label { font-size: 20rpx; color: var(--muted); line-height: 1.2; }

/* ═══════════ 数据列表 ═══════════ */
.list-section {
  padding: 24rpx;
}
.list-section .section-title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: 20rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.list-empty {
  background: var(--surface);
  border-radius: var(--radius);
  padding: 80rpx 40rpx;
  text-align: center;
  border: 1rpx solid var(--border);
}
.list-empty .icon { font-size: 80rpx; opacity: .3; margin-bottom: 24rpx; }
.list-empty p { color: var(--muted); font-size: 28rpx; }

/* 卡片列表 */
.card-grid {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}
.item-card {
  background: var(--surface);
  border-radius: 20rpx;
  border: 1rpx solid var(--border);
  padding: 24rpx;
  display: flex;
  gap: 24rpx;
  cursor: pointer;
  transition: all .15s;
  align-items: center;
}
.item-card:active { border-color: var(--accent); }
.item-card .avatar {
  width: 80rpx; height: 80rpx;
  border-radius: 20rpx;
  background: var(--accent-light);
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.item-card .avatar-img {
  width: 100%; height: 100%;
}
.item-card .avatar-emoji {
  font-size: 40rpx;
}
.item-card .info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.item-card .name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.item-card .meta {
  font-size: 22rpx;
  color: var(--muted);
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  line-height: 1.4;
}
.item-card .meta span {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
}
.item-card .type-tag {
  display: inline-flex;
  align-items: center;
  background: var(--accent-light);
  color: var(--accent);
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  font-weight: 600;
}
.item-card .actions {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  flex-shrink: 0;
}
.item-card .action-btn {
  width: 72rpx; height: 72rpx;
  border-radius: 16rpx;
  background: transparent;
  border: 1rpx solid var(--border);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: all .15s;
}
.item-card .action-btn:active { border-color: var(--accent); color: var(--accent); background: var(--accent-light); }
.item-card .action-btn.delete:active { border-color: var(--danger); color: var(--danger); background: rgba(239,68,68,0.1); }

/* ═══════════ 模态框 ═══════════ */
.type-selector {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 24rpx;
}
.type-btn {
  flex: 1 1 calc(33.33% - 8rpx);
  min-width: 0;
  max-width: calc(33.33% - 8rpx);
  padding: 16rpx 10rpx;
  border-radius: 14rpx;
  background: #f3f4f6;
  border: 1rpx solid var(--border);
  color: var(--muted);
  font-size: 22rpx;
  cursor: pointer;
  text-align: center;
  transition: all .15s;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  line-height: 1;
}
.type-btn:active { border-color: var(--accent); }
.type-btn.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.type-btn .icon { font-size: 32rpx; display: block; line-height: 1; }

/* 图片上传区 */
.image-upload {
  margin-bottom: 24rpx;
}
.image-preview {
  width: 100%;
  aspect-ratio: 16/9;
  max-height: 300rpx;
  border-radius: 16rpx;
  background: #f9fafb;
  border: 2rpx dashed var(--border);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all .15s;
  overflow: hidden;
}
.image-preview.has-image { border-style: solid; border-color: var(--accent); }
.upload-img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.image-preview .placeholder-icon { font-size: 48rpx; opacity: .4; margin-bottom: 8rpx; }
.image-preview .placeholder-text { font-size: 22rpx; color: var(--muted); }
.image-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 12rpx;
}
.image-actions button {
  flex: 1;
  padding: 14rpx;
  border-radius: 12rpx;
  font-size: 22rpx;
  font-weight: 500;
  cursor: pointer;
  transition: all .15s;
}
.image-actions .change-btn {
  background: var(--accent-light);
  border: 1rpx solid var(--accent);
  color: var(--accent);
}
.image-actions .remove-btn {
  background: transparent;
  border: 1rpx solid var(--border);
  color: var(--muted);
}

/* 属性分组 */
.attr-group {
  margin-bottom: 24rpx;
}
.attr-group-title {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--accent);
  margin-bottom: 16rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.attr-group-title::before {
  content: '';
  width: 6rpx;
  height: 6rpx;
  background: var(--accent);
  border-radius: 50%;
  flex-shrink: 0;
}

/* 表单字段 — 单列布局 */
.form-row {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 16rpx;
}
.form-row.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}
.form-field {
  width: 100%;
}
.form-field.half {
  min-width: 0;
}
.form-field label {
  font-size: 22rpx;
  color: var(--muted);
  margin-bottom: 8rpx;
  display: block;
  font-weight: 500;
}
.form-field input,
.form-field select,
.form-field textarea {
  width: 100%;
  height: 72rpx;
  padding: 0 20rpx;
  border-radius: 12rpx;
  border: 1rpx solid var(--border);
  background: #f9fafb;
  color: var(--fg);
  font-size: 26rpx;
  box-sizing: border-box;
  font-family: inherit;
  transition: border-color .15s, background .15s;
}
.form-field input:focus,
.form-field select:focus,
.form-field textarea:focus {
  outline: none;
  border-color: var(--accent);
  background: #fff;
}
.form-field textarea { min-height: 80rpx; }
.form-field select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 20rpx center;
  padding-right: 40rpx;
}
.picker-box-style {
  height: 72rpx;
  background: #f9fafb;
  border-radius: 12rpx;
  padding: 0 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 26rpx;
  color: var(--fg);
  border: 1rpx solid var(--border);
  box-sizing: border-box;
}

/* 自定义属性 */
.custom-attrs {
  margin-top: 24rpx;
}
.custom-attrs-title {
  font-size: 22rpx;
  color: var(--muted);
  margin-bottom: 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.add-custom-btn {
  font-size: 22rpx;
  color: var(--accent);
  background: transparent;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-weight: 500;
}
.custom-attr-row {
  display: flex;
  gap: 12rpx;
  margin-bottom: 12rpx;
  align-items: center;
}
.custom-key-input {
  flex: 1;
  padding: 16rpx 18rpx;
  border-radius: 10rpx;
  border: 1rpx solid var(--border);
  font-size: 24rpx;
  background: #f9fafb;
  box-sizing: border-box;
  font-family: inherit;
}
.custom-val-input {
  flex: 2;
  padding: 16rpx 18rpx;
  border-radius: 10rpx;
  border: 1rpx solid var(--border);
  font-size: 24rpx;
  background: #f9fafb;
  box-sizing: border-box;
  font-family: inherit;
}
.custom-attr-row .remove-btn {
  width: 52rpx; height: 52rpx;
  border-radius: 10rpx;
  background: transparent;
  border: 1rpx solid var(--border);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.custom-attr-row .remove-btn:active { border-color: var(--danger); color: var(--danger); }

/* ═══════════ 模态框 (参照 screens_family-archive.html) ═══════════ */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.5);
  z-index: 200;
  display: none;
  align-items: flex-end;
  justify-content: center;
  animation: fadeIn .2s ease;
}
.modal-overlay.active { display: flex; }
.modal {
  width: 100%;
  max-width: 100vw;
  max-height: 92vh;
  background: var(--surface);
  border-radius: 30rpx 30rpx 0 0;
  overflow: hidden;
  animation: slideUp .3s ease;
  display: flex;
  flex-direction: column;
}
.modal-header {
  padding: 24rpx 24rpx 16rpx;
  border-bottom: 1rpx solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}
.modal-title { font-size: 30rpx; font-weight: 600; color: var(--fg); }
.modal-close {
  width: 48rpx; height: 48rpx;
  border-radius: 12rpx;
  background: transparent;
  border: none;
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  font-size: 28rpx;
  transition: all .15s;
}
.modal-close:active { background: var(--accent-light); color: var(--accent); }
.modal-body {
  padding: 20rpx 24rpx;
  overflow-y: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  flex: 1;
  min-height: 0;
}
.modal-body::-webkit-scrollbar { display: none; }

/* 模态框底部 */
.modal-footer {
  padding: 24rpx;
  padding-bottom: 24rpx;
  border-top: 1rpx solid var(--border);
  display: flex;
  gap: 20rpx;
  flex-shrink: 0;
}
.modal-footer button {
  flex: 1;
  padding: 22rpx 0;
  border-radius: var(--radius-sm);
  font-size: 28rpx;
  font-weight: 600;
  cursor: pointer;
  border: none;
  text-align: center;
  line-height: 1.4;
  transition: all .15s;
}
.modal-footer .cancel-btn {
  background: var(--bg);
  border: 1rpx solid var(--border);
  color: var(--muted);
}
.modal-footer .cancel-btn:active { background: var(--surface); color: var(--fg); }
.modal-footer .save-btn {
  background: var(--accent);
  color: #fff;
}
.modal-footer .save-btn:active { background: var(--accent-hover); }

@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }

/* 详情模态框特有 */
.detail-banner {
  width: 100%;
  height: 320rpx;
  border-radius: var(--radius-sm);
  overflow: hidden;
  margin-bottom: 24rpx;
  border: 1rpx solid var(--border);
}
.banner-img {
  width: 100%; height: 100%;
}
.fallback-avatar-circle {
  width: 96rpx; height: 96rpx;
  border-radius: 20rpx;
  background: var(--accent-light);
  display: flex; align-items: center; justify-content: center;
  font-size: 48rpx;
  border: 1rpx solid rgba(31,190,107,0.15);
}
.detail-type-tag {
  display: inline-flex;
  align-items: center;
  background: var(--accent-light);
  color: var(--accent);
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  font-weight: 600;
}
.detail-owner-label {
  font-size: 24rpx;
  color: var(--muted);
  font-weight: 500;
}
.detail-action-btn {
  padding: 10rpx 20rpx;
  border-radius: 12rpx;
  font-size: 22rpx;
  font-weight: 600;
  border: none;
  cursor: pointer;
  line-height: 1;
}
.detail-action-btn.edit {
  background: var(--accent-light);
  color: var(--accent);
}
.detail-action-btn.delete {
  background: rgba(239,68,68,0.1);
  color: var(--danger);
}
.detail-section {
  margin-top: 24rpx;
  background: #f9fafb;
  border-radius: var(--radius-sm);
  padding: 24rpx;
  border: 1rpx solid #f1f5f9;
}
.detail-section-title {
  font-size: 26rpx;
  color: #4b5563;
  font-weight: 700;
  margin-bottom: 20rpx;
  border-left: 6rpx solid var(--accent);
  padding-left: 12rpx;
}
.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx 24rpx;
}
.detail-cell {
  display: flex;
  flex-direction: column;
}
.detail-label {
  font-size: 22rpx;
  color: var(--muted);
  font-weight: 500;
}
.detail-value {
  font-size: 26rpx;
  color: var(--fg);
  font-weight: 700;
  margin-top: 6rpx;
  word-break: break-all;
}

/* 删除确认模态框特有 */
.delete-confirm-body {
  text-align: center;
  padding: 40rpx 24rpx;
}
.delete-confirm-body .warning-icon {
  font-size: 80rpx;
  color: var(--danger);
  margin-bottom: 20rpx;
}
.delete-confirm-body .warning-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--fg);
  margin-bottom: 12rpx;
}
.delete-confirm-body .warning-desc {
  font-size: 24rpx;
  color: var(--muted);
}
</style>
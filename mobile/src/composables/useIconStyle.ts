import { ref } from "vue";

/**
 * 图标风格全局状态（首页宫格 / 底部导航共用）
 *
 * - emoji : 彩色系统表情图标（默认，风格活泼，但外观随手机厂商字体而异）
 * - linear: RemixIcon 线性图标（项目内置 TMUI 图标字体，base64 内嵌在
 *   uni_modules/tm-ui/css/remixicon.css，App 端无需外部加载，风格统一简洁）
 *
 * 注意：linear 模式只能使用 remixicon.css 子集内实际存在的图标名，
 * 子集外的名字会渲染为空白（历史上 tabbar 用 home-4-line 因此翻过车）。
 */
export type IconStyle = "emoji" | "linear";

const STYLE_KEY = "fh_icon_style";

function readStored(): IconStyle {
  try {
    return uni.getStorageSync(STYLE_KEY) === "linear" ? "linear" : "emoji";
  } catch {
    return "emoji";
  }
}

// 模块级单例：跨组件共享同一响应式状态
const iconStyle = ref<IconStyle>(readStored());

export function useIconStyle() {
  function setIconStyle(style: IconStyle) {
    iconStyle.value = style;
    try {
      uni.setStorageSync(STYLE_KEY, style);
    } catch { /* ignore */ }
  }
  return { iconStyle, setIconStyle };
}

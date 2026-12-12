// 手机始终用同一个横向视口运行游戏。屏幕旋转时只改变视口的几何位置，
// 浏览器负责将触点投射到游戏坐标，摇杆、地图、时间轴和双指操作共用同一套坐标。
export function mountLandscape() {
  if (window.parent !== window || !matchMedia('(pointer: coarse)').matches) return false
  if (Math.min(innerWidth, innerHeight) > 600 && !navigator.userAgentData?.mobile) return false
  const frame = document.createElement('iframe')
  frame.id = 'landscape-game'
  frame.title = document.title
  frame.allowFullscreen = true
  frame.srcdoc = '<!doctype html>' + document.documentElement.outerHTML
  document.body.replaceChildren(frame)
  return true
}

/* 园子穴头模拟器 · 云服务公开配置
   取自 workbuddy_cloud_service activate 的 publicConfig，可以随前端下发；
   endpoint / oauthRelayBaseUrl / publishableKey 都只用于同一应用的云库与登录，
   不含任何长期密钥。app.js / cloud.js 里的 key 是同一个 publishableKey。 */
window.DANG_CLOUD_CFG = {
  endpoint: 'https://dangjianghu.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_H1xWfZSRfom6LI77iALbo3_khG199sXmCYZtjIzNN8PNX6vvis822Jq',
  sdkUrl: 'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js'
};

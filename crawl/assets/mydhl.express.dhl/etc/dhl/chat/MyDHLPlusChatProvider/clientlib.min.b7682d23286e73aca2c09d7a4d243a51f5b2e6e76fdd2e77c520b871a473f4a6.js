/* 
VA Widget code inclusion for myDHL+
Version 1.10.0
*/

// Global var for Chinese specific hosting
const chinaWidgetSrc = 'https://gva.cndhl.com/GVA/v2.23.1/embed.js'
const uatAPIUrl = 'https://api-uat.dhl.com/gbs/virtual-assistants/webchat/v2'
const prdAPIUrl = 'https://api.dhl.com/gbs/virtual-assistants/webchat/v2'

// Init config
const env = window.ewfChat && window.ewfChat.environment ? window.ewfChat.environment : undefined
const id = window.ewfChat && window.ewfChat.id ? window.ewfChat.id : undefined
const languageCode = window.ewfChat && window.ewfChat.languageCode ? window.ewfChat.languageCode : 'en'
const countryCode = window.ewfChat && window.ewfChat.countryCode ? window.ewfChat.countryCode : undefined
const topBarText = window.ewfChat && window.ewfChat.topBarText ? window.ewfChat.topBarText : undefined
const iconText = window.ewfChat && window.ewfChat.iconText ? window.ewfChat.iconText : undefined
const ref = window.ewfChat && window.ewfChat.ref ? window.ewfChat.ref : undefined

// Release
let release = 'latest'
if (env && (env === 'test' || env === 'uat')) {
  release = 'beta'
} else if (env && env === 'dev') {
  release = 'alpha'
}

// Init config with mandatory variables
let initConfig = {
  languageCode: languageCode,
  id: id,
  countryCode: countryCode
}

// If top bar or icon text is present, put it in
if (((topBarText && topBarText !== '') || (iconText && iconText !== '')) && languageCode !== '') {
  initConfig.personalityDetail = {
    locales: {}
  }
  initConfig.personalityDetail.locales[languageCode] = {}
  initConfig.availableLanguageCodes = []

  if (topBarText && topBarText !== '') {
    initConfig.personalityDetail.locales[languageCode].name = topBarText
  }
  if (iconText && iconText !== '') {
    initConfig.personalityDetail.locales[languageCode].bubbleIconText = iconText
  }
}

// Page/site ref parameter
if (ref) {
  initConfig.customParameters = {}
  initConfig.customParameters.ref = ref
}

// Map country code to widget region
let region = 'eu'
let ap = ['af', 'as', 'am', 'au', 'az', 'bh', 'bd', 'bt', 'bn', 'kh', 'cn', 'cx', 'cc', 'ck', 'cy', 'fj', 'pf', 'ge', 'gu', 'hm', 'hk', 'in', 'id', 'ir', 'iq', 'il', 'jp', 'jo', 'kz', 'ki', 'kp', 'kr', 'kw', 'kg', 'la', 'lb', 'mo', 'my', 'mv', 'mh', 'fm', 'mn', 'mm', 'nr', 'np', 'nc', 'nz', 'nu', 'nf', 'mp', 'om', 'pk', 'pw', 'ps', 'pg', 'ph', 'pn', 'qa', 'ws', 'sa', 'sg', 'sb', 'lk', 'sy', 'tw', 'tj', 'th', 'tl', 'tk', 'to', 'tr', 'tm', 'tv', 'ae', 'um', 'uz', 'vu', 'vn', 'wf', 'ye']
let us = ['ai', 'ag', 'ar', 'aw', 'bs', 'bb', 'bz', 'bm', 'bo', 'bq', 'bv', 'br', 'ca', 'ky', 'cl', 'co', 'cr', 'cu', 'cw', 'dm', 'do', 'ec', 'sv', 'fk', 'gf', 'gl', 'gd', 'gp', 'gt', 'gy', 'ht', 'hn', 'jm', 'mq', 'mx', 'ms', 'ni', 'pa', 'py', 'pe', 'pr', 'bl', 'kn', 'lc', 'mf', 'pm', 'vc', 'sx', 'gs', 'sr', 'tt', 'tc', 'us', 'uy', 've', 'vg', 'vi']
if (ap.indexOf(countryCode) > -1) { region = 'ap' }
if (us.indexOf(countryCode) > -1) { region = 'us' }

// Map country specific language codes
if (countryCode === 'cn' && languageCode === 'zh') initConfig.languageCode = 'zh-CN'
if (countryCode === 'hk' && languageCode === 'zh') initConfig.languageCode = 'zh-HK'
if (countryCode === 'tw' && languageCode === 'zh') initConfig.languageCode = 'zh-TW'
if (countryCode === 'br' && languageCode === 'pt') initConfig.languageCode = 'pt-BR'
if (countryCode === 'be' && languageCode === 'fr') initConfig.languageCode = 'fr-CA'
if (countryCode === 'mo' && languageCode === 'zh') initConfig.languageCode = 'zh-HK'

// Global CDN
let domain = '.dhl.com/'
if (window.location.host === 'mydhl.express.dhl') {
  domain = '.express.dhl/'
}
let widgetSrc = 'https://vawidget-' + region + domain + release + '/embed.js'

// Specific hosting for China
if (countryCode === 'cn') {
  widgetSrc = chinaWidgetSrc
  window.DHL_VAW_USE_MANAGED_CONFIG = false // China cannot use managed configs
  initConfig = getChinaConfig()
}

// Embed the widget
let script = document.createElement('script')
script.src = widgetSrc
script.id = 'dhl-va-widget'
script.onload = function () {
  window.dhlVAWidget.init(initConfig)
}
document.getElementsByTagName('head')[0].appendChild(script)

// China cannot use managed bot configs
// We need to generate a new one here
function getChinaConfig() {
  let apiUrl = prdAPIUrl
  if (env === 'dev' || env === 'test' || env === 'uat') { 
    apiUrl = uatAPIUrl
  }

  let chinaConfig = {
    apiUrl: apiUrl,
    pollingUrl: apiUrl,
    customParameters: {
      useVapWSProxy: false,
      useVapCustomLongPolling: true
    },
    apiAccessToken: 'af18ee0f-3668-4040-a992-8b5af83b8abf',
    showWidgetOnlyAtPathnames: [
      "/cn/en/tracking.html",
      "/cn/zh/tracking.html",
      "/cn/en/mobile.html",
      "/cn/zh/mobile.html",
      "/cn/en/shipment.html",
      "/cn/zh/shipment.html",
      "/cn/en/help-and-support.html",
      "/cn/zh/help-and-support.html",
      "/cn/en/help-and-support/shipping-advice/what-can-i-ship/dangerous-goods.html",
      "/cn/zh/help-and-support/shipping-advice/what-can-i-ship/dangerous-goods.html",
      "/cn/en/help-and-support/shipping-advice/what-can-i-ship/lithium-batteries.html",
      "/cn/zh/help-and-support/shipping-advice/what-can-i-ship/lithium-batteries.html",
      "/cn/en/help-and-support/shipping-advice/what-can-i-ship/prohibited-items.html",
      "/cn/zh/help-and-support/shipping-advice/what-can-i-ship/prohibited-items.html",
      "/cn/en/ship/surcharges.html",
      "/cn/zh/ship/surcharges.html",
      "/cn/en/help-and-support/shipping-advice/what-can-i-ship.html",
      "/cn/zh/help-and-support/shipping-advice/what-can-i-ship.html",
      "/cn/en/help-and-support/shipping-advice/what-documents-do-i-need.html",
      "/cn/zh/help-and-support/shipping-advice/what-documents-do-i-need.html",
      "/cn/en/ship/optional-services.html",
      "/cn/zh/ship/optional-services.html",
      "/cn/en/help-and-support/faqs/payment-billing.html",
      "/cn/zh/help-and-support/faqs/payment-billing.html",
      "/cn/en/help-and-support/faqs/tracking-monitoring.html",
      "/cn/zh/help-and-support/faqs/tracking-monitoring.html"
    ],
    reportWidgetEvents: ['online', 'minimized', 'maximized', 'sessionExpired'],
    personality: 'express-cs-cn',
    countryCode: initConfig.countryCode,
    id: id,
    availableLanguageCodes: ['en', 'zh-CN'],
    languageCode: initConfig.languageCode,
    enableGeolocationAPI: false,
    enableDarkMode: false,
    design: 'mydhlplus',
    lightTheme: {
      text: '#323232',
      background: '#FFFFFF',
      white: 'white',
      black: '#323232',
      primary: '#2BB82B',
      secondary: '#FFCC00',
      topBarGradient: false,
      decorateLinks: false,
      smallIconWidth: '40px',
      topBar: '#007ACC',
      highContrastQuickReplies: false,
      topBarTextAlignment: 'left',
      multilineQuickRepliesOnMobile: false
    },
	widgetIconOffsetX: -2,
	widgetIconOffsetY: 15,
	useWidgetOffsetOnMobile: true,
	widgetIconOffsetXmob: -2,
	widgetIconOffsetYmob: 125,
    widgetAnchor: 'right',
    startWithChatScreen: true,
    personalityDetail: {
      botIcon: 'default1',
      botIconHasTransparentBackground: false,
      locales: {
        en: {
          name: 'DHL Express',
          greeting: 'Helps with package tracking, quoting and more.',
          bubbleTitle: 'DHL Express',
          bubbleText: 'Hi, I\'m your Digital Assistant. Talk to me to track packages and more.'
        },
        'zh-CN': {
          name: '中外运-敦豪',
          greeting: '我可以为您追踪快件、报价或提供其他需要的帮助。',
          bubbleTitle: '中外运-敦豪',
          bubbleText: '您好，我是您的在线自助客服，需要我帮助您追踪快件吗？或请告诉我您需要哪些协助。'
        }
      }
    }
  }
  return chinaConfig
}
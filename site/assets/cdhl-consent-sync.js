(function () {
  try {
    var host = location.hostname;
    if (/(^|\.)dhl\.com$/i.test(host)) return;
    var CLOSED = 'OptanonAlertBoxClosed', CONSENT = 'OptanonConsent', ACTIVE = 'OnetrustActiveGroups';
    var ORDER = ['C0001', 'C0002', 'C0003', 'C0004', 'YOU01', 'C0007', 'MAP01', 'BIN01'];
    var VERSION = '202605.1.0', YEAR = 31536000;
    function read(name) {
      var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : null;
    }
    function write(name, value) {
      document.cookie = name + '=' + value + '; max-age=' + YEAR + '; path=/; SameSite=Lax';
    }
    function uuid() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    }
    function dateParam() {
      return encodeURIComponent(new Date().toString()).replace(/%20/g, '+').replace(/%28/g, '(').replace(/%29/g, ')');
    }
    function parseConsent(v) {
      var o = {};
      if (!v) return o;
      v.split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) o[p.slice(0, i)] = p.slice(i + 1); });
      return o;
    }
    function active() {
      var v = read(ACTIVE) || '';
      return v.split(',').filter(Boolean);
    }
    function groupsString(act) {
      return ORDER.map(function (g) { return g + ':' + (act.indexOf(g) >= 0 ? '1' : '0'); }).join(',');
    }
    function sync(intType) {
      var prev = parseConsent(read(CONSENT));
      var act = active();
      if (!act.length) act = ['C0001'];
      var count = (parseInt(prev.interactionCount || '0', 10) || 0) + 1;
      var value = ['isGpcEnabled=0', 'datestamp=' + dateParam(), 'version=' + VERSION, 'browserGpcFlag=0',
        'isDntEnabled=0', 'isIABGlobal=false', 'hosts=', 'consentId=' + (prev.consentId || uuid()),
        'interactionCount=' + count, 'isAnonUser=1', 'prevHadToken=0', 'landingPath=NotLandingPage',
        'groups=' + groupsString(act), 'fclco=', 'lastConsentTs=' + Math.floor(Date.now() / 1000),
        'intType=' + intType].join('&');
      if (read(CLOSED) === null) write(CLOSED, encodeURIComponent(new Date().toISOString()));
      write(CONSENT, value);
    }
    if (read(CONSENT) === null) {
      var initial = ['isGpcEnabled=0', 'datestamp=' + dateParam(), 'version=' + VERSION, 'browserGpcFlag=0',
        'isDntEnabled=0', 'isIABGlobal=false', 'hosts=', 'consentId=' + uuid(), 'interactionCount=0',
        'isAnonUser=1', 'prevHadToken=0', 'landingPath=' + location.origin + location.pathname,
        'groups=' + groupsString(active().length ? active() : ['C0001'])].join('&');
      write(CONSENT, initial);
    }
    var pending = null;
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#onetrust-accept-btn-handler,#accept-recommended-btn-handler,#onetrust-reject-all-handler,.ot-pc-refuse-all-handler,.save-preference-btn-handler,#save-preference-btn-handler') : null;
      if (!t) return;
      if (t.matches('#onetrust-accept-btn-handler,#accept-recommended-btn-handler')) pending = 1;
      else if (t.matches('#onetrust-reject-all-handler,.ot-pc-refuse-all-handler')) pending = 2;
      else pending = 6;
    }, true);
    document.addEventListener('dataLayer.push', function (e) {
      if (!e.detail || e.detail.event !== 'OneTrustGroupsUpdated') return;
      if (pending === null) return;
      var t = pending;
      pending = null;
      setTimeout(function () { sync(t); }, 150);
    });
  } catch (e) {}
})();

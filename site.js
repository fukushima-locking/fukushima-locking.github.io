/* FLC：ホームページ共通の小道具（config.js のあとに読み込む）
   - flcSite()：管理者ページで設定した内容（お知らせ・開催日・LINEなど）を1回だけ取りに行き、各ページで使い回す
   - LINEのお問い合わせURLが設定されていれば、[data-line] のリンクを表示する */
(function () {
  var EP = window.FLC_ENDPOINT || '';
  var p = null;
  window.flcSite = function () {
    if (!p) p = EP ? fetch(EP + '?site=1').then(function (r) { return r.json(); }) : Promise.resolve(window.FLC_PREVIEW_SITE || null);
    return p;
  };
  function showLine(u) {
    if (!u || !/^https:\/\/(lin\.ee|line\.me|page\.line\.me)\//.test(u)) return;
    [].forEach.call(document.querySelectorAll('[data-line]'), function (a) { a.href = u; a.hidden = false; });
    [].forEach.call(document.querySelectorAll('[data-line-wrap]'), function (w) { w.hidden = false; });
  }
  function run() { window.flcSite().then(function (s) { if (s) showLine(s.line); }).catch(function () {}); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

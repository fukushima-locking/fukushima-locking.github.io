/* 日本語を言葉のまとまり（文節）で改行するための処理。
   iPhoneのSafariは日本語をどの文字の間でも改行するため、文節の切れ目にだけ改行位置（<wbr>）を入れ、
   それ以外では改行しないようにする（word-break: keep-all）。あとから表示される文章にも自動で効く。 */
(function () {
  if (!window.Intl || !Intl.Segmenter) return;
  var seg;
  try { seg = new Intl.Segmenter('ja', { granularity: 'word' }); } catch (e) { return; }
  var JA = /[぀-ヿ㐀-鿿ｦ-ﾟ]/;
  var HIRA = /^[ぁ-ゟー]+$/;
  var CLOSE = /^[、。，．！？!?…‥）」』】〕〉》”’:：;；%％)\]\s]+$/;
  var OPEN = /^[（「『【〔〈《“‘(\[]+$/;
  var PREFIX = /^(お|ご|御|この|その|あの|どの|各|全|毎|約|第|計|総|非|未|再)$/;
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, CODE: 1, PRE: 1, NOSCRIPT: 1, TITLE: 1, SVG: 1 };

  var KANJI = /^[\u3400-\u9fff々〆ヶ]+$/;
  var KATA = /^[\u30a0-\u30ff\uff66-\uff9f]+$/;
  var GLUE = /^[・〜~ー\-–—\/／&＆]+$/;           // 前後どちらともくっつける記号
  var END = /[。！？!?、，]$/;                      // 文や句の終わり：次は新しいまとまり

  function split(text) {
    var out = [], cur = '', last = '', content = false, glue = false, inBr = 0;
    var parts = Array.from(seg.segment(text));
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i].segment;
      var word = JA.test(w) || /[A-Za-z0-9０-９]/.test(w);
      var attach;
      if (!cur || glue) attach = true;
      else if (inBr && inBr + w.length <= 12) attach = true;                 // 短いかっこ書きは1まとまり（約25MB以上）
      else if (GLUE.test(w) || CLOSE.test(w)) attach = true;
      else if (OPEN.test(w)) attach = !content;
      else if (!word) attach = true;
      else if (!content) attach = true;
      else if (END.test(cur)) attach = false;
      else if (KANJI.test(w) && KANJI.test(last)) attach = true;          // 開催＋日、出欠＋連絡
      else if (KATA.test(w) && KATA.test(last)) attach = true;            // ロ＋ッ＋キン
      else if (HIRA.test(w) && w.length <= 4 && !PREFIX.test(w)) attach = true;  // 助詞・語尾
      else if (/[0-9０-９]$/.test(cur) && w.length <= 2 && !/^[0-9０-９]/.test(w)) attach = true; // 2回、5,000円
      else if (/^[0-9０-９,，.:：]+$/.test(w) && /[0-9０-９,，.:：]$/.test(cur)) attach = true;
      else attach = false;
      if (!attach) { out.push(cur); cur = ''; content = false; }
      cur += w;
      if (OPEN.test(w)) inBr = 1; else if (/[）」』】〕〉》)\]]/.test(w)) inBr = 0; else if (inBr) inBr += w.length;
      glue = OPEN.test(w) || PREFIX.test(w) || GLUE.test(w);
      if (word) { content = true; last = w; }
    }
    if (cur) out.push(cur);
    // 最後のまとまりが短いとき（「担当。」「（1人）」など）は前とくっつけて、1語だけの行を作らない
    if (out.length > 1 && out[out.length - 1].replace(/\s/g, '').length <= 4) out[out.length - 2] += out.pop();
    return out;
  }

  function fix(node) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (!t || t.length < 6 || !JA.test(t)) return;
      var p = node.parentNode;
      if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[data-nophrase],.nw'))) return;
      var ph = split(t);
      if (ph.length < 2) return;
      var f = document.createDocumentFragment();
      ph.forEach(function (s, i) { if (i) f.appendChild(document.createElement('wbr')); f.appendChild(document.createTextNode(s)); });
      p.replaceChild(f, node);
      return;
    }
    if (node.nodeType !== 1 || SKIP[node.nodeName] || node.isContentEditable) return;
    // 手で区切ったまとまり（.nw）の後ろには改行できる位置を置く
    if (node.classList && node.classList.contains('nw') && node.nextSibling && node.nextSibling.nodeName !== 'WBR' && node.parentNode) node.parentNode.insertBefore(document.createElement('wbr'), node.nextSibling);
    var kids = Array.prototype.slice.call(node.childNodes);
    for (var i = 0; i < kids.length; i++) fix(kids[i]);
  }

  var css = document.createElement('style');
  css.textContent = 'html.phrased body{word-break:keep-all;overflow-wrap:break-word;line-break:strict}html.phrased input,html.phrased textarea,html.phrased select{word-break:normal}';
  document.head.appendChild(css);

  var busy = false, queue = [];
  function run() {
    busy = true;
    var q = queue; queue = [];
    q.forEach(function (n) { if (n.isConnected) fix(n); });
    obs.takeRecords();
    busy = false;
  }
  var obs = new MutationObserver(function (ms) {
    if (busy) return;
    ms.forEach(function (m) {
      if (m.type === 'characterData') queue.push(m.target);
      else m.addedNodes.forEach(function (n) { queue.push(n); });
    });
    if (queue.length) requestAnimationFrame(run);
  });

  function start() {
    document.documentElement.classList.add('phrased');
    queue.push(document.body); run();
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

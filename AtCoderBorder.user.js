// ==UserScript==
// @name         AtCoder パフォーマンスボーダー
// @namespace    local.atcoder.border
// @version      0.5.1
// @description  順位表で目標Perfを達成した最下位のRated参加者を表示
// @homepageURL  https://github.com/nnnnnnekoooooo/AtCoder-Performance-Border
// @match        https://atcoder.jp/contests/*/standings*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==
(() => {
  'use strict';
  const id = location.pathname.match(/^\/contests\/([\w-]+)\/standings\/?$/)?.[1];
  if (!id || document.querySelector('#ac-border')) return;
  const base = '/contests/' + id;
  const key = 'ac-border.v1';
  let goals = [{name:'水色', value:1200, user:''}];
  const maxGoals = 100;
  const validID = id => typeof id === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(id);
  const validGoal = g => g && typeof g === 'object' && !Array.isArray(g) &&
    typeof g.name === 'string' && g.name.trim().length > 0 && g.name.length <= 40 &&
    (g.user === '' || validID(g.user)) && Number.isSafeInteger(g.value);
  let original = null;
  try {
    original = localStorage.getItem(key);
    if (original !== null) {
      const saved = JSON.parse(original);
      if (Array.isArray(saved)) {
        goals = [];
        for (const g of saved) {
          if (validGoal(g)) goals.push({name:g.name,user:g.user,value:g.value});
          if (goals.length === maxGoals) break;
        }
        if (goals.length === saved.length) original = null;
      }
    }
  } catch {} // Keep malformed source intact until a backup can be made.
  const box = document.createElement('details');
  box.id = 'ac-border';
  box.innerHTML = `
  <style>
  #ac-border{position:static!important;margin:14px 0;border:1px solid #ccd6df;border-radius:7px;background:white;color:#273849;text-align:left;font-size:14px}
  #ac-border summary{cursor:pointer;padding:11px 14px;font-weight:bold;color:#165787;background:#f3f8fc}
  #ac-border section{padding:12px}
  #ac-border form,#ac-border header{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
  #ac-border input,#ac-border select,#ac-border button{border:1px solid #bbcbd8;background:white;padding:5px 8px;border-radius:4px;color:#234}
  #ac-border input{width:145px}
  #ac-border input[type=checkbox]{width:auto;vertical-align:middle}
  #ac-border td button:last-child{margin-left:8px}
  #ac-border button:disabled{opacity:.4;cursor:not-allowed}
  #ac-border button:enabled:hover{background:#edf6ff}
  #ac-border button[type=submit]{background:#176398;color:white}
  #ac-border .acb-me{display:flex;flex-wrap:wrap;align-items:center;gap:6px 20px;margin-top:10px;padding:10px;background:#edf6ff;color:#163d59;border-radius:6px}
  #ac-border .acb-me span{white-space:nowrap}
  #ac-border table{width:100%;white-space:nowrap;margin:10px 0}
  #ac-border td,#ac-border th{padding:7px 10px;border-bottom:1px solid #e6edf2;text-align:right}
  #ac-border td:first-child,#ac-border th:first-child{text-align:left}
  #ac-border td:nth-child(3){font-weight:bold;color:#146953}
  #ac-border small{display:block;margin-top:8px;color:#536477}
  </style>
  <summary>パフォーマンスボーダー</summary>
  <section>
  <header><button type="button">更新</button><span role="status"></span></header>
  <div class="acb-me"><strong>自分の成績</strong>
    <span>ユーザー名 <b id="acb-name">—</b></span>
    <span>総合順位 <b id="acb-rank">—</b></span>
    <span>得点 <b id="acb-score">—</b></span>
    <span>時間 <b id="acb-time">—</b></span>
    <span id="acb-note"></span>
  </div>
  <div style="overflow:auto"><table><thead><tr><th>ボーダー</th><th>目標Perf</th><th>総合順位</th><th>得点</th><th>時間</th><th>該当ユーザー</th><th>該当ユーザーのPerf</th><th>設定</th></tr></thead><tbody></tbody></table></div>
  <form>
  <input name="label" placeholder="ボーダー名" required maxlength="40" aria-label="ボーダー名">
  <select name="mode" aria-label="指定方法"><option value="abs">絶対指定</option><option value="rel">相対指定</option></select>
  <input name="handle" placeholder="AtCoder ID" aria-label="AtCoder ID" maxlength="64" pattern="[A-Za-z0-9_]+" hidden>
  <label>目標Perf</label><input name="num" type="number" required value="1200" step="1" aria-label="目標または加算値">
  <button type="submit">追加</button></form>
  <small>相対指定は参加者の参加前レート、不参加者の現在レートに整数を加算します。0 で同じ値です。時間は順位表の合計時間です。</small>
  <small><label><input type="checkbox" id="acb-external"> data.ac-predictor.com の平均Perfを使用（次回更新から）</label> オフ時はレート等で推定します。不参加者のIDはAtCoderの成績履歴の取得にのみ使用します。</small>
  <small class="warn"></small></section>`;
  // 順位表の再描画時にも、固定ナビゲーションの外に配置する。
  function place() {
    const table = document.querySelector('table#standings, table#standings-table, #standings table, #standings-table table, table.standings')
      || document.querySelector('td.standings-result, td.standings-rank')?.closest('table');
    if (!table) return;
    const anchor = table.closest('.table-responsive') || table;
    if (anchor.previousElementSibling !== box) anchor.before(box);
  }
  new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
  place();
  const $ = s => box.querySelector(s);
  const f = $('form').elements, status = $('[role=status]'), refresh = $('header button');
  let snapshot, last = 0, timer;
  f.mode.onchange = () => {
    const rel = f.mode.value === 'rel';
    f.handle.hidden = !rel;
    f.handle.required = rel;
    $('label').textContent = rel ? 'レート加算値' : '目標Perf';
    f.num.value = rel ? 0 : 1200;
  };
  const warn = $('.warn');
  if (original !== null) warn.textContent = '不正な設定や100件を超える分を除外しました。次の保存時に元データを退避します。';
  function save() {
    try {
      if (original !== null) {
        const backup = key+'.backup.'+Date.now();
        localStorage.setItem(backup,original);
        original = null;
        warn.textContent = '元の設定を '+backup+' に退避しました。';
      } else warn.textContent = '';
      localStorage.setItem(key, JSON.stringify(goals));
    }
    catch { $('.warn').textContent = '設定を保存できません。'; }
    render();
  }
  $('form').onsubmit = e => {
    e.preventDefault();
    if (goals.length >= maxGoals) {
      warn.textContent = 'ボーダーは100件までです。';
      return;
    }
    const relative = f.mode.value === 'rel';
    const goal = {name:f.label.value.trim(),user:relative ? f.handle.value : '',value:+f.num.value};
    if (!validGoal(goal) || (relative && !goal.user) || !f.num.value.trim()) {
      warn.textContent = '名前は40文字以内、IDは半角英数字と_で64文字以内、数値は整数で入力してください。';
      return;
    }
    goals.push(goal);
    f.label.value = '';
    save();
  };
  function clock(ns) {
    if (!Number.isFinite(ns) || ns < 0) return '—';
    const t = Math.floor(ns / 1e9);
    return Math.floor(t/60) + ':' + String(t%60).padStart(2,'0');
  }
  // 外部データの取得は利用者が有効化した場合のみ。
  const external = $('#acb-external');
  try { external.checked = localStorage.getItem(key+'.external') === '1'; } catch {}
  external.onchange = () => {
    try { localStorage.setItem(key+'.external', external.checked ? '1' : '0'); } catch {}
  };
  const histories = new Map(), queue = [];
  let active = 0, nextStart = 0, pendingTimer;
  function pump() {
    if (!box.open || document.hidden || active >= 2 || !queue.length) return;
    const delay = Math.min(2147483647, Math.max(nextStart,blockedUntil("atcoder")) - Date.now());
    if (delay > 0) {
      if (!pendingTimer) pendingTimer = setTimeout(()=>{ pendingTimer=null; pump(); }, delay);
      return;
    }
    const {user,entry} = queue.shift();
    if (!goals.some(g=>g.user.toLowerCase()===user.toLowerCase()) ||
        snapshot?.ratings.has(user.toLowerCase())) {
      histories.delete(user.toLowerCase());
      queueMicrotask(pump);
      return;
    }
    active++;
    nextStart = Date.now()+1000;
    fetchRating(user,entry).finally(()=>{ active--; pump(); });
    pump();
  }
  document.addEventListener('visibilitychange',pump);
  function currentRating(user) {
    const k = user.toLowerCase();
    const old = histories.get(k);
    if (old && old.until > Date.now()) return old;
    const entry = {message:'取得中…', until:Infinity};
    histories.set(k,entry);
    queue.push({user,entry});
    pump();
    return entry;
  }
  function fetchRating(user,entry) {
    const suffix = /^ahc/i.test(id) ? '?contestType=heuristic' : '';
    return json('/users/'+encodeURIComponent(user)+'/history/json'+suffix)
      .then(history=>{
        if (!Array.isArray(history)) throw Error();
        entry.until = Date.now()+30*60000;
        const rated = history.filter(x=>x.IsRated && Number.isFinite(x.NewRating));
        rated.sort((a,b)=>Date.parse(b.EndTime)-Date.parse(a.EndTime));
        if (rated.length) entry.rating = rated[0].NewRating;
        else entry.message = 'レートなし';
      })
      .catch(e=>{
        entry.until = Math.max(Date.now()+60000, blockedUntil('atcoder'));
        entry.message = e.message==='HTTP 404' ? 'ID未確認' : e.message;
      })
      .finally(()=>{if (box.open) render();});
  }
  function render() {
    const body = $('tbody');
    body.replaceChildren();
    goals.forEach(({name,user,value},i) => {
      const tr = body.insertRow();
      const cell = v => tr.insertCell().textContent = v;
      const k = user.toLowerCase();
      const absent = user && snapshot && !snapshot.ratings.has(k);
      const live = absent && box.open ? currentRating(user) : null;
      const rating = user ? (absent ? live?.rating : snapshot?.ratings.get(k)) : 0;
      const target = rating + value;
      cell(name + (user ? ' (' + user + (value >= 0 ? '+' : '') + value + ')' : '') + (absent ? '［現在レート］' : ''));
      cell(Number.isFinite(target) ? target : live?.message ?? '—');
      const hit = Number.isFinite(target) && snapshot?.lookup(target);
      if (hit) {
        const {row,perf} = hit;
        cell(row.Rank+'位');
        cell(row.TotalResult.Score/100);
        cell(clock(row.TotalResult.Elapsed));
        cell(row.UserScreenName);
        cell(perf);
      } else {
        const td = tr.insertCell();
        td.colSpan = 5;
        td.textContent = !snapshot || !Number.isFinite(target) ? '—' : '該当者なし';
      }
      const actions = tr.insertCell();
      for (const [step,arrow,direction] of [[-1,'↑','上'],[1,'↓','下']]) {
        const j = i + step;
        const move = document.createElement('button');
        move.type = 'button';
        move.textContent = arrow;
        move.title = move.ariaLabel = name + 'を1つ' + direction + 'へ移動';
        move.disabled = j < 0 || j >= goals.length;
        move.onclick = () => {
          if (move.disabled) return;
          [goals[i], goals[j]] = [goals[j], goals[i]];
          save();
        };
        actions.append(move);
      }
      const del = document.createElement('button');
      del.textContent = '削除';
      del.onclick = () => { goals.splice(i,1); save(); };
      actions.append(del);
    });
  }
  const pauses = new Map();
  function blockedUntil(host) {
    let until = pauses.get(host) || 0;
    try {
      const saved = Number(localStorage.getItem(key+'.pause.'+host));
      if (Number.isSafeInteger(saved) && saved <= 8640000000000000) until = Math.max(until,saved);
    } catch {}
    return until;
  }
  function blocked(host) {
    return new Error('HTTP 429 ・ '+host+' あと'+Math.ceil((blockedUntil(host)-Date.now())/1000)+'秒待機');
  }
  let averages, validUntil = 0;
  // Keep only the latest contest in this tab to bound storage use.
  const averageKey = key+'.aperfs';
  const averageTTL = 30*60000;
  const maxBytes = 5 * 1024 * 1024;
  function cleanAverages(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const data = Object.create(null);
    let count = 0, valid = 0;
    for (const user in input) {
      if (!Object.hasOwn(input,user)) continue;
      if (++count > 100000) return null;
      const value = input[user];
      if (!validID(user) || !Number.isFinite(value) || value < -10000 || value > 15000) continue;
      data[user] = value;
      valid++;
    }
    return valid ? data : null;
  }
  async function readAverages(response) {
    // Count decoded bytes even when Content-Length is missing or compressed.
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let bytes = 0, text = '';
    try {
      if (Number(response.headers.get('Content-Length')) > maxBytes) throw Error('size');
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) throw Error('size');
        text += decoder.decode(value,{stream:true});
      }
      return JSON.parse(text + decoder.decode());
    } catch (error) {
      reader.cancel().catch(()=>{});
      throw error;
    } finally { reader.releaseLock(); }
  }
  async function averagePerf() {
    if (!external.checked) return null;
    if (Date.now() < validUntil) return averages;
    try {
      const raw = sessionStorage.getItem(averageKey);
      if (!raw || raw.length > maxBytes || new TextEncoder().encode(raw).length > maxBytes) throw Error();
      const cached = JSON.parse(raw);
      const remaining = cached?.until - Date.now();
      if (cached?.id === id && Number.isSafeInteger(cached.until) &&
          remaining > 0 && remaining <= averageTTL) {
        const clean = cleanAverages(cached.data);
        if (!clean) throw Error();
        validUntil = cached.until;
        averages = clean;
        return averages;
      }
    } catch {} // Storage may be disabled or contain invalid JSON.
    try {
      const data = cleanAverages(await json('https://data.ac-predictor.com/aperfs/'+id+'.json'));
      if (!data) throw Error();
      averages = data;
      validUntil = Date.now()+averageTTL;
      try {
        const raw = JSON.stringify({id,until:validUntil,data});
        if (new TextEncoder().encode(raw).length <= maxBytes) sessionStorage.setItem(averageKey,raw);
      } catch {} // Continue with the in-memory cache if storage is full.
    } catch {
      averages = null;
      validUntil = Math.max(Date.now()+60000,blockedUntil('predictor'));
    }
    return averages;
  }
  async function json(url) {
    const host = url.startsWith('/') ? 'atcoder' : 'predictor';
    if (blockedUntil(host)>Date.now()) throw blocked(host);
    const outside = host === 'predictor';
    const r = await fetch(url,{
      credentials:outside ? 'omit' : 'same-origin',
      redirect:outside ? 'error' : 'follow',
      referrerPolicy:'no-referrer',
      cache:'no-store',
      signal:AbortSignal.timeout(outside ? 5000 : 15000)
    });
    if (r.status===429) {
      const value = (r.headers.get('Retry-After') || '').trim();
      const now = Date.now();
      const retry = /^\d+$/.test(value) ? now+Number(value)*1000 : Date.parse(value);
      const until = Math.max(now+60000, Number.isFinite(retry)?retry:0, blockedUntil(host));
      pauses.set(host,until);
      try { localStorage.setItem(key+'.pause.'+host,String(until)); } catch {}
      throw blocked(host);
    }
    if (!r.ok) throw Error('HTTP '+r.status);
    return outside ? readAverages(r) : r.json();
  }
  function showMyResult(rows) {
    const name = window.userScreenName ||
      document.querySelector('.navbar .dropdown-menu a[href^="/users/"]')?.getAttribute('href')?.split('/')[2];
    const me = name && rows.find(row=>row.UserScreenName.toLowerCase()===name.toLowerCase());
    const result = me?.TotalResult;
    $('#acb-name').textContent = me?.UserScreenName || name || '—';
    $('#acb-rank').textContent = me?.Rank > 0 ? me.Rank+'位' : '—';
    $('#acb-score').textContent = Number.isFinite(result?.Score) ? String(result.Score/100) : '—';
    $('#acb-time').textContent = clock(result?.Elapsed);
    $('#acb-note').textContent = !name ? 'ログインユーザーを確認できません' :
      !me ? '順位表に掲載されていません' : '';
  }
  async function build() {
    const [s,results] = await Promise.all([json(base+'/standings/json'),json(base+'/results/json').catch(()=>null)]);
    const rows = s.StandingsData.slice().sort((a,b)=>a.Rank-b.Rank);
    showMyResult(rows);
    const official = new Map((Array.isArray(results)?results:[]).filter(x=>x.IsRated && Number.isFinite(x.Performance)).map(x=>[x.UserScreenName,x]));
    const ratings = new Map(rows.map(x=>[x.UserScreenName.toLowerCase(),official.get(x.UserScreenName)?.OldRating ?? (s.Fixed ? x.OldRating : x.Rating) ?? x.Rating]));
    if (official.size) {
      const list = rows.reverse().filter(x=>official.has(x.UserScreenName)).map(row=>({row,perf:official.get(row.UserScreenName).Performance}));
      return {ratings,mode:'公式結果',lookup:t=>list.find(x=>x.perf>=t)};
    }
    const type = id.match(/^(abc|arc|agc)\d+$/)?.[1];
    if (!type) throw Error('この大会は公式結果の公開後に対応します。');
    const rated = rows.filter(x=>x.IsRated && x.TotalResult.Count !== 0);
    if (!rated.length) throw Error('提出済みのRated参加者がいません。');
    const center = {abc:800,arc:1000,agc:1200}[type];
    const cap = {abc:2400,arc:3200,agc:Infinity}[type];
    const dict = await averagePerf();
    let missing = 0;
    const ap = rated.map(x=>{
      const a = dict?.[x.UserScreenName];
      if (Number.isFinite(a)) return a;
      if (!x.Competitions) return center;
      missing++;
      return x.Rating || center;
    });
    // 同順位のRated参加者が占める順位の平均を使う。
    const groups = [];
    for (let i=0,j;i<rated.length;i=j) {
      j=i+1;
      while (j<rated.length && rated[j].Rank===rated[i].Rank) j++;
      groups.push({row:rated[i],rank:(i+1+j)/2});
    }
    const expected = p=>ap.reduce((r,a)=>r+1/(1+6**((p-a)/400)),0.5);
    const cache = new Map();
    function lookup(t) {
      if (t>cap) return;
      const limit = expected(t-0.5);
      const g = groups.findLast(x=>x.rank<=limit);
      if (!g) return;
      if (!cache.has(g.rank)) {
        let lo=-10000,hi=15000;
        while (hi-lo>1) {
          const mid=Math.floor((lo+hi)/2);
          if (expected(mid-0.5)>=g.rank) lo=mid; else hi=mid;
        }
        cache.set(g.rank,Math.min(cap,lo));
      }
      return {row:g.row,perf:'≈'+cache.get(g.rank)};
    }
    return {ratings,lookup,mode:'推定'+(!dict ? (blockedUntil('predictor')>Date.now() && external.checked ? '（外部429待機・レート等で代用）' : '（レート等で代用）') : '')+(dict && missing?'（'+missing+'人の平均Perfをレート等で代用）':'')};
  }
  let nextRefresh = 0;
  async function update() {
    if (refresh.disabled || !box.open) return;
    if (Date.now()<nextRefresh) {
      status.textContent = '更新まであと'+Math.ceil((nextRefresh-Date.now())/1000)+'秒';
      return;
    }
    nextRefresh = Date.now()+10000;
    refresh.disabled = true;
    status.textContent = '取得中…';
    try {
      snapshot = await build();
      last = Date.now();
      status.textContent = snapshot.mode+' ・ '+new Date().toLocaleTimeString('ja-JP');
    } catch (e) {
      status.textContent = (snapshot?'前回の表示を維持 ・ ':'')+'更新失敗 ・ '+e.message;
    } finally { refresh.disabled=false; render(); }
  }
  refresh.onclick = update;
  box.ontoggle = () => {
    clearInterval(timer);
    if (!box.open) return;
    pump();
    if (Date.now()-last>60000) update(); else render();
    timer=setInterval(()=>{if (!document.hidden && snapshot?.mode !== '公式結果') update();},60000);
  };
  render();
})();

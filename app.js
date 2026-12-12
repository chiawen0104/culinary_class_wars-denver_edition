(() => {
  'use strict';

  const STORE_KEY = 'ccw-denver-v5';

  const STEPS = [
    { title: '分隊與角色', desc: '自訂人數，大家輪流輸入名字，偷看自己的隊伍與角色（你可能是臥底！）' },
    { title: '採購戰', desc: '兩隊一起採買兩道料理的食材，總花費較少的隊伍獲勝' },
    { title: '採購戰抽卡', desc: '花費較少的隊伍抽 2 張技能卡，另一隊抽 1 張' },
    { title: '料理時間', desc: '不限時，每隊完成自由料理、指定料理各一道' },
    { title: '派出評審', desc: '每隊隊員分兩組，一組評對方自由料理、一組評對方指定料理' },
    { title: '評分與冠軍揭曉', desc: '評審為對方料理打分，公布黑白大廚總冠軍' },
    { title: '猜臥底', desc: '兩隊各猜自己隊上的臥底，猜中就移除臥底的評分，改比平均分數' },
  ];

  const DEFAULT_SETTINGS = {
    criteria: [
      { name: '味道', weight: 50, hint: '風味、調味、口感與整體平衡' },
      { name: '創意', weight: 20, hint: '原創性、料理巧思與特色' },
      { name: '食材運用', weight: 20, hint: '食材處理、烹飪技巧、搭配合理性' },
      { name: '擺盤', weight: 10, hint: '視覺美感、整潔度、呈現方式' },
    ],
    deck: [
      { icon: '🥩', title: '食材搶奪', desc: '要求對手提出 3 種可被搶走的非必要食材，從中選擇 1 種奪取。', note: '', duration: 0 },
      { icon: '🤐', title: '主廚惦惦', desc: '指定對手一位選手，禁止說話 5 分鐘，只能用手勢溝通。', note: '', duration: 5 },
      { icon: '🔄', title: '將心比心', desc: '指定我方與對手各一位選手，互換手上的工作 5 分鐘，例如我方切菜的去對方那邊炒、對方炒菜的來我方切。', note: '', duration: 5 },
      { icon: '🎲', title: '強制加料', desc: '對手要從我方指定的 3 樣現有食材中挑 1 樣，必須加進他們其中一道料理裡。', note: '', duration: 0 },
      { icon: '👅', title: '偷吃一口', desc: '可以去試吃對手正在煮的料理一口，順便偷看他們在煮什麼。', note: '', duration: 0 },
      { icon: '🤝', title: '過來一下', desc: '向對手借一位選手幫忙 5 分鐘。對方派誰由他們決定，那個人可能剛好是臥底！', note: '', duration: 5 },
    ],
    r1Min: 50,
    r2Min: 40,
  };

  const DEFAULT_PLAYERS = 8, MIN_PLAYERS = 4, MAX_PLAYERS = 20;   // total players (odd is fine: one team gets one more player)
  // team size once roles are dealt (counted from the slots); before that, the larger team is only a guess
  const teamSize = (t) => (state.roleSlots && state.roleSlots.length === state.total
    ? state.roleSlots.filter((x) => x.team === t).length
    : (t === 'black' ? Math.ceil(state.total / 2) : Math.floor(state.total / 2)));
  // judges needed per dish: a team's members are split between the two dishes (free gets the extra one if odd)
  // dishId like 'black-free': the other team's members judge it
  const judgesNeeded = (id) => { const [t, key] = id.split('-'); const n = teamSize(other(t)); return key === 'free' ? Math.ceil(n / 2) : Math.floor(n / 2); };
  const TEAM_NAME = { black: '黑隊', white: '白隊' };
  const DISHES = [
    { key: 'free', name: '自由料理', sub: () => '想煮什麼都可以' },
    { key: 'ing', name: '指定料理', sub: (t) => `主食材：${state.ingredientFor[t] || '—'}` },
  ];
  const TEAM_EN = { black: 'BLACK', white: 'WHITE' };

  // ---------------- utils ----------------
  const $ = (s) => document.querySelector(s);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rand = () => {
    try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch (e) { return Math.random(); }
  };
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const other = (t) => (t === 'black' ? 'white' : 'black');
  const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const pill = (t) => `<span class="pill ${t}">${TEAM_NAME[t]}</span>`;

  // ---------------- state ----------------
  function freshState(settings) {
    return {
      step: 0,
      maxStep: 0,
      total: DEFAULT_PLAYERS,   // number of players, chosen before names are entered
      roleSlots: null,      // 8 shuffled {team, role} slots, dealt in name-entry order
      entries: [],          // [{ name, team, role }]
      revealIdx: null,      // entry whose role card is on screen right now
      ingredientFor: { black: null, white: null },
      assigned: false,
      spies: { black: null, white: null },   // entry index of each team's spy
      judging: {},                           // dishId ('black-free') -> [entry index, entry index] from the other team
      black: [],
      white: [],
      spend: { black: '', white: '' },
      purchaseWinner: null,
      draws: {},
      timers: {},
      used: {},
      scores: { v: {} },        // v[entryIndex][dishId] = criterion values
      submitted: { v: {} },     // v[entryIndex] = true once that judge submits
      revealed: false,
      spiesRevealed: false,
      guess: { black: null, white: null },   // entry index each guessing team picked as their spy
      settings: settings ? clone(settings) : clone(DEFAULT_SETTINGS),
    };
  }

  let state;
  try {
    state = JSON.parse(localStorage.getItem(STORE_KEY)) || freshState();
  } catch (e) {
    state = freshState();
  }
  state = Object.assign(freshState(), state);
  // migrate saved decks: replace the retired time-based cards with the new defaults
  (function migrateDeck() {
    // saved decks from older versions (4 cards incl. retired ones) switch to the current 6-card deck
    const retired = ['時間先鋒', '時間凍結', '神祕食材', '評審幫手'];
    const deck = state.settings.deck || [];
    if (!deck.length || deck.some((c) => retired.includes(c.title))) {
      state.settings.deck = clone(DEFAULT_SETTINGS.deck);
      const d = state.draws && state.draws.purchase;
      if (d && (!d.picks || !d.picks.length)) delete state.draws.purchase;
    }
  })();
  // renamed cards: update saved settings and any cards already drawn
  (function migrateCardNames() {
    const rename = { '食材搶奪權': '食材搶奪', '主廚禁言令': '主廚惦惦' };
    const fix = (c) => { if (c && rename[c.title]) c.title = rename[c.title]; };
    (state.settings.deck || []).forEach(fix);
    const d = state.draws && state.draws.purchase;
    if (d && d.cards) d.cards.forEach(fix);
    Object.values(state.used || {}).forEach((u) => fix(u.card));
    // reworded card text
    (state.settings.deck || []).forEach((c) => { if (c.desc === '指定對手兩位選手交換手上的工作 5 分鐘，例如切菜的去炒、炒的去切。') c.desc = '指定我方與對手各一位選手，互換手上的工作 5 分鐘，例如我方切菜的去對方那邊炒、對方炒菜的來我方切。'; });
  })();
  // migrate saved settings to the current scoring hints (keeps custom hints)
  (function migrateHints() {
    const OLD = ['', '① 主食材突出程度　② 烹飪方式是否適合　③ 食材、調味搭配是否合理'];
    const byName = Object.fromEntries(DEFAULT_SETTINGS.criteria.map((c) => [c.name, c.hint]));
    (state.settings.criteria || []).forEach((c) => {
      if (byName[c.name] && OLD.includes(c.hint || '')) c.hint = byName[c.name];
    });
  })();

  const save = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  };

  const ui = { tab: { v: null }, error: '', fullscreen: false, peek: null };

  // ---------------- derived ----------------
  const crit = () => state.settings.criteria;

  function getVals(round, j, id) {
    const v = (state.scores[round][j] || {})[id] || [];
    return crit().map((_, k) => (typeof v[k] === 'number' ? v[k] : 5));
  }
  function dishScore(round, j, id) {
    const vals = getVals(round, j, id);
    const totalW = crit().reduce((s, c) => s + Number(c.weight || 0), 0) || 1;
    return (vals.reduce((s, v, k) => s + v * Number(crit()[k].weight || 0), 0) / totalW) * 10;
  }
  const nameOf = (i) => (state.entries[i] ? state.entries[i].name : '');
  const judgeList = () => [...new Set(Object.values(state.judging).flat())].sort((a, b) => a - b);
  const dishesFor = (j) => ['black', 'white'].flatMap((t) => DISHES
    .filter((x) => (state.judging[`${t}-${x.key}`] || []).includes(j))
    .map((x) => ({ t, x, id: `${t}-${x.key}` })));
  const allSubmitted = () => judgeList().length > 0 && judgeList().every((j) => state.submitted.v[j]);

  // excluded: entry indexes of judges whose scores are dropped (a correctly guessed spy)
  function finalResults(excluded = []) {
    const rows = [];
    const tot = { black: 0, white: 0 };
    const cnt = { black: 0, white: 0 };
    ['black', 'white'].forEach((t) => DISHES.forEach((x) => {
      const id = `${t}-${x.key}`;
      const js = (state.judging[id] || []).map((j) => ({ j, sc: dishScore('v', j, id), out: excluded.includes(j) }));
      const kept = js.filter((o) => !o.out);
      const sum = kept.reduce((a, b) => a + b.sc, 0);
      tot[t] += sum;
      cnt[t] += kept.length;
      rows.push({ t, x, id, js, sum });
    }));
    const avg = { black: cnt.black ? tot.black / cnt.black : 0, white: cnt.white ? tot.white / cnt.white : 0 };
    const winner = Math.abs(avg.black - avg.white) < 1e-9 ? null : avg.black > avg.white ? 'black' : 'white';
    return { rows, tot, cnt, avg, winner };
  }

  // purchase-battle draw: winner (lower spend) picks 2, the other team picks 1, from one shared deck of 4
  const drawOrder = () => (state.purchaseWinner ? [state.purchaseWinner, state.purchaseWinner, other(state.purchaseWinner)] : []);

  function heldCards(team) {
    const d = state.draws.purchase;
    if (!d || !d.picks) return [];
    return d.picks.filter((x) => x.team === team).map((x) => Object.assign({ id: 'purchase-' + x.p }, d.cards[x.p]));
  }

  // ---------------- rules text ----------------
  const critListHtml = () => `
    <ul class="rules">${crit().map((c) => `<li><b>${esc(c.name)} ${c.weight}%</b>${c.hint ? `<div class="muted small">${esc(c.hint)}</div>` : ''}</li>`).join('')}</ul>`;
  const cardListHtml = () => `
    <ul class="rules cards">${state.settings.deck.map((c) => `
      <li><span class="ic">${esc(c.icon || '🃏')}</span><div><b>${esc(c.title)}</b>${Number(c.duration) > 0 ? ` <span class="pill gray">${c.duration} 分鐘</span>` : ''}
      <div class="small">${esc(c.desc)}</div>${c.note ? `<div class="muted small">${esc(c.note)}</div>` : ''}</div></li>`).join('')}</ul>`;

  function overviewHtml() {
    return `
      <h3>📖 比賽規則</h3>
      <ol class="rules">
        <li><b>分隊與角色</b>：可自訂總人數，輪流輸入名字，隨機分成黑隊、白隊（人數單數時其中一隊多一人）。<b>每隊都藏著一位臥底</b>，他偷偷決定自己隊伍「指定料理」的主食材。</li>
        <li><b>採購戰</b>：兩隊一起採買兩道料理需要的食材，以隊為單位，總花費較少的隊伍獲勝。</li>
        <li><b>採購戰抽卡</b>：採購勝隊從 ${state.settings.deck.length} 張技能卡中選 <b>2 張</b>，另一隊再選 <b>1 張</b>，都選完才一起公布。</li>
        <li><b>料理時間</b>：不限時，每隊完成兩道料理：<b>自由料理</b>、<b>指定料理</b>（必須使用指定主食材），可隨時使用技能卡。</li>
        <li><b>派出評審</b>：每隊隊員平分成兩組，<b>一組評對方的自由料理、另一組評對方的指定料理</b>，不能重複。臥底要偷偷幫對方評高一點！</li>
        <li><b>評分與冠軍揭曉</b>：評審為對方料理打分，總分高的隊伍暫時成為冠軍。</li>
        <li><b>猜臥底</b>：兩隊各自點選他們覺得是自己隊上臥底的人，<b>猜中就把臥底打的分數移除</b>，再比兩隊的平均分數決定總冠軍。最後公布兩隊臥底。</li>
      </ol>
      <p class="muted small">評分比例：${crit().map((c) => `${esc(c.name)} ${c.weight}%`).join('、')}</p>`;
  }

  function procureRulesHtml() {
    return `
      <h3>📋 採購戰規則</h3>
      <ul class="rules">
        <li>兩隊一起採買<b>兩道料理</b>需要的所有食材，以<b>隊</b>為單位。</li>
        <li>別忘了買「指定料理」的<b>主食材</b>！</li>
        <li>總花費較少的隊伍獲勝，抽 <b>2 張</b>技能卡；另一隊抽 <b>1 張</b>。花費相同時擲硬幣決定。</li>
      </ul>`;
  }

  const STEP_RULES = [
    () => overviewHtml(),
    () => procureRulesHtml(),
    () => `<ul class="rules"><li>採購勝隊先從 ${state.settings.deck.length} 張蓋著的技能卡中選 <b>2 張</b>，另一隊再從剩下的卡中選 <b>1 張</b>。</li><li>兩隊都選完才一起翻開公布，剩下的卡不使用。</li><li>技能卡在料理時間使用。</li></ul><h3>技能卡</h3>${cardListHtml()}`,
    () => `<ul class="rules">
        <li>每隊完成兩道料理：</li>
        <li><b>自由料理</b>：想煮什麼都可以。</li>
        <li><b>指定料理</b>：必須使用隊上臥底偷偷決定的主食材。</li>
        <li><b>不限時</b>，兩隊都煮完後進入下一步。</li>
        <li>要使用技能卡時，在這一頁按該隊的「使用」，畫面會出現說明與效果倒數。</li>
      </ul><h3>技能卡</h3>${cardListHtml()}`,
    () => `<ul class="rules"><li>每隊討論後，派隊員去評<b>對方</b>的料理：<b>一組評自由料理、一組評指定料理</b>，每個人剛好評一道、不重複（隊員人數是單數時，自由料理多一位評審）。</li><li>點名字就能選；已經評另一道的人，點了會換過來。</li><li>臥底當評審，要偷偷幫對方評高一點！</li></ul>`,
    () => `<ul class="rules"><li>每位評審只評自己被派到的料理，送出後分數會隱藏。</li><li>所有評審都送出後才能揭曉冠軍。</li><li>每道料理依下列比例換算成 100 分，最後比較各隊所有評審分數的<b>平均</b>，平均高的隊伍為總冠軍。</li></ul><h3>評分比例</h3>${critListHtml()}`,
    () => `<ul class="rules"><li>兩隊各自討論後，點選他們覺得是<b>自己隊上臥底</b>的人。</li><li><b>猜中就把臥底打的分數移除</b>（不會反殺）；猜錯則分數照算。</li><li>最後比兩隊的<b>平均分數</b>，較高者成為總冠軍。</li><li>最後公布兩隊的臥底，以及他們選的主食材、打的分數。</li></ul>`,
  ];

  function cardUsePanel() {
    const fx = Object.entries(state.used).filter(([, u]) => !u.dismissed).map(([id, u]) => `
      <div class="effect ${u.team}">
        <div class="ic">${esc(u.card.icon || '🃏')}</div>
        <div class="body">
          <div><b>${TEAM_NAME[u.team]}</b> 使用「${esc(u.card.title)}」</div>
          <div class="small">${esc(u.card.desc)}</div>
          ${u.card.note ? `<div class="small op">${esc(u.card.note)}</div>` : ''}
        </div>
        ${u.endAt ? `<div class="fx-cd" data-end="${u.endAt}">--:--</div>` : ''}
        <button class="ghost" onclick="A.dismissFx('${id}')">關閉</button>
      </div>`).join('');
    const cols = ['black', 'white'].map((t) => {
      const cards = heldCards(t);
      return `
        <div class="use-col">
          <div class="use-head">${pill(t)} 技能卡</div>
          ${cards.length ? cards.map((c) => {
            const u = state.used[c.id];
            return `
              <div class="use-row ${u ? 'used' : ''}">
                <span>${esc(c.icon || '🃏')} ${esc(c.title)}</span>
                ${u ? `<button class="ghost small" onclick="A.undoCard('${c.id}')">已使用 · 復原</button>`
                    : `<button class="gold" onclick="A.useCard('${t}', '${c.id}')">使用</button>`}
              </div>`;
          }).join('') : '<div class="muted small">沒有技能卡</div>'}
        </div>`;
    }).join('');
    return `<div class="card-use">${fx ? `<div class="effects">${fx}</div>` : ''}<div class="use-grid">${cols}</div></div>`;
  }

  // ---------------- render ----------------
  function render() {
    renderStepper();
    const pages = [pageSetup, pageProcure, pageDrawPurchase, pageCook, pageJudges, pageFinal, pageSpies];
    $('#app').innerHTML = `
      <div class="page-head">
        <div class="num">STEP ${String(state.step + 1).padStart(2, '0')}</div>
        <h1>${STEPS[state.step].title}</h1>
        <p>${STEPS[state.step].desc}</p>
      </div>
      ${pages[state.step]()}
    `;
    const en = $('#entry-name'); if (en) en.focus();
    tickTimer();
  }

  function renderStepper() {
    $('#stepper').innerHTML = STEPS.map((s, i) => {
      const cls = i === state.step ? 'active' : i <= state.maxStep ? 'done' : '';
      const click = i <= state.maxStep ? `onclick="A.go(${i})" style="cursor:pointer"` : '';
      return `<div class="s ${cls}" ${click}><b>${String(i + 1).padStart(2, '0')}</b>${s.title}</div>`;
    }).join('');
  }

  const nav = (canNext = true, nextLabel = '下一步 →') => `
    <div class="actions">
      ${state.step > 0 ? `<button onclick="A.go(${state.step - 1})">← 上一步</button>` : ''}
      ${state.step < STEPS.length - 1 ? `<button class="primary" id="btn-next" ${canNext ? '' : 'disabled'} onclick="A.next()">${nextLabel}</button>` : ''}
    </div>`;

  // ---- Step 1: name entry + secret roles ----
  function ensureSlots() {
    if (!state.roleSlots || state.roleSlots.length !== state.total) {
      const slots = [];
      const bigger = Math.random() < 0.5 ? 'black' : 'white';   // with an odd total, one team gets the extra player
      ['black', 'white'].forEach((team) => {
        const size = Math.floor(state.total / 2) + (state.total % 2 && team === bigger ? 1 : 0);
        slots.push({ team, role: 'spy' });
        for (let k = 1; k < size; k++) slots.push({ team, role: 'member' });
      });
      state.roleSlots = shuffle(slots);
      save();
    }
  }

  function roleCard(i, live) {
    const e = state.entries[i];
    if (!e) return '';
    const opp = other(e.team);
    const isSpy = e.role === 'spy';
    const cur = state.ingredientFor[e.team] || '';
    const last = state.entries.length >= state.total;
    const nextLabel = `我記住了，${last ? '完成分隊' : '交給下一位'} →`;
    const picker = isSpy ? `
      <div class="rc-pick">
        <div class="rc-pick-title">請輸入 <b>${TEAM_NAME[e.team]}</b>「指定料理」的主食材</div>
        <input type="text" class="rc-input" id="spy-ing" value="${esc(cur)}" placeholder="輸入主食材" autocomplete="off" ${live ? '' : 'disabled'}
          oninput="A.setSpyIngredient('${e.team}', this.value)">
        <div class="rc-pick-note">提示：雞蛋、豆腐、蝦仁、茄子……想挑什麼都可以<br>只有你知道這是你選的 🤫</div>
      </div>` : '';
    return `
      <div class="role-screen ${e.team}">
        <div class="rc-inner">
          <div class="rc-hello">${esc(e.name)}，你是</div>
          <div class="rc-team">${TEAM_EN[e.team]}</div>
          <div class="rc-team-zh">${TEAM_NAME[e.team]}</div>
          <div class="rc-role ${isSpy ? 'judge' : ''}">${isSpy ? '🕵️ 臥底' : '👩‍🍳 隊員'}</div>
          <p class="rc-desc">${isSpy
            ? `你潛伏在${TEAM_NAME[e.team]}，其實是<b>${TEAM_NAME[opp]}</b>的人！幫自己的隊伍挑一個主食材；當評審，記得偷偷幫${TEAM_NAME[opp]}評高一點。最後會揭曉身分，千萬別被發現！`
            : '和隊友一起合作料理，拿下冠軍！小心：你的隊上藏著一位臥底。'}</p>
          ${picker}
          ${live
            ? `<button class="big rc-next" id="rc-next" ${isSpy && !cur.trim() ? 'disabled' : ''} onclick="A.handOff()" data-label="${nextLabel}">${isSpy && !cur.trim() ? '先輸入主食材' : nextLabel}</button>`
            : `<button class="big rc-next" onclick="A.closePeek()">看完了，關閉</button>`}
        </div>
      </div>`;
  }

  function pageSetup() {
    ensureSlots();
    const n = state.entries.length;
    if (state.revealIdx !== null && state.revealIdx !== undefined) return roleCard(state.revealIdx, true);
    if (n < state.total) {
      return `
        <div class="card rule-card">${overviewHtml()}</div>
        <div class="card entry-card">
          <div class="entry-progress"><span>第 <b>${n + 1}</b> / ${state.total} 位</span>
            <span class="dots">${Array.from({ length: state.total }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span></div>
          ${n === 0 ? `
            <div class="count-pick">
              <label>總人數（隨機分成黑、白兩隊${state.total % 2 ? '，其中一隊多 1 人' : `，每隊 ${state.total / 2} 人`}）</label>
              <div class="count-row">
                <button onclick="A.setTotal(${state.total - 1})" ${state.total <= MIN_PLAYERS ? 'disabled' : ''}>−</button>
                <b>${state.total}</b>
                <button onclick="A.setTotal(${state.total + 1})" ${state.total >= MAX_PLAYERS ? 'disabled' : ''}>＋</button>
              </div>
            </div>` : ''}
          <h3>請輸入你的名字</h3>
          <p class="muted small">輸入後畫面會顯示你的隊伍和角色，<b>只有你自己看</b>。看完按「交給下一位」，把電腦交給下一個人。</p>
          <div class="entry-row">
            <input type="text" id="entry-name" placeholder="你的名字" autocomplete="off"
              onkeydown="if(event.key==='Enter' && !event.isComposing && event.keyCode!==229){A.submitName()}">
            <button class="primary" onclick="A.submitName()">看我的角色 →</button>
          </div>
          ${ui.error ? `<div class="error">${esc(ui.error)}</div>` : ''}
          ${n ? `
            <div class="entered">
              <span class="muted small">已加入：</span>
              ${state.entries.map((e) => `<span class="chip">${esc(e.name)}</span>`).join('')}
              <button class="ghost small" onclick="A.undoEntry()">↩ 刪除最後一位</button>
            </div>` : ''}
        </div>`;
    }
    return `
      <div class="result-banner reveal" style="margin-top:0">
        <div class="big">分隊完成！</div>
        <p class="muted">每隊都藏著一位臥底，是誰呢？🤫</p>
      </div>
      <div class="grid-2" style="margin-top:16px">
        ${['black', 'white'].map((t, k) => `
          <div class="team ${t} reveal" style="animation-delay:${0.2 + k * 0.25}s">
            <div class="label">${TEAM_EN[t]}<small>${TEAM_NAME[t]}</small></div>
            <ul>${state[t].map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
            <div class="assigned-ing">指定料理主食材<b>${esc(state.ingredientFor[t] || '—')}</b></div>
          </div>`).join('')}
      </div>
      <div class="card" style="margin-top:16px">
        <h3>🔒 忘記自己的角色？</h3>
        <p class="muted small" style="margin-top:-6px">點自己的名字，偷偷再看一次。</p>
        <div class="peek-list">${state.entries.map((e, i) => `<button onclick="A.peek(${i})">${esc(e.name)}</button>`).join('')}</div>
      </div>
      <div class="actions">
        <button onclick="A.redoTeams()">↺ 重新分隊</button>
        <button class="primary" onclick="A.next()">下一步 →</button>
      </div>
      ${ui.peek !== null && ui.peek !== undefined ? roleCard(ui.peek, false) : ''}`;
  }

  function teamBox(cls, en, zh, members, delay) {
    return `
      <div class="team ${cls} reveal" style="animation-delay:${delay * 0.25}s">
        <div class="label">${en}<small>${zh}</small></div>
        <ul>${members.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
      </div>`;
  }

  // ---- Step 2: procurement ----
  function pageProcure() {
    const spendOk = state.spend.black !== '' && state.spend.white !== '';
    let result = '';
    if (spendOk) {
      const b = Number(state.spend.black), w = Number(state.spend.white);
      if (b === w) {
        result = `
          <div class="result-banner">
            <div class="big">平手！</div>
            <p class="muted">兩隊花費相同，擲硬幣決定採購勝隊</p>
            ${state.purchaseWinner
              ? `<div class="big reveal">${TEAM_NAME[state.purchaseWinner]} 🪙</div><p class="muted">抽 2 張技能卡；${TEAM_NAME[other(state.purchaseWinner)]}抽 1 張</p>`
              : `<div class="actions center"><button class="primary big" onclick="A.coinFlip()">🪙 擲硬幣</button></div>`}
          </div>`;
      } else {
        const win = b < w ? 'black' : 'white';
        result = `
          <div class="result-banner reveal">
            <div class="muted">採購戰勝隊</div>
            <div class="big">${TEAM_NAME[win]} 🛒</div>
            <p class="muted">花費少 $${Math.abs(b - w).toLocaleString()}，抽 2 張技能卡；${TEAM_NAME[other(win)]}抽 1 張</p>
          </div>`;
      }
    }
    return `
      <div class="card rule-card">${procureRulesHtml()}</div>
      <div class="grid-2">
        ${['black', 'white'].map((t) => `
          <div class="team ${t}">
            <div class="label">${TEAM_EN[t]}<small>${TEAM_NAME[t]}總花費</small></div>
            <div class="spend-input">
              <span>$</span>
              <input type="number" min="0" step="0.01" inputmode="decimal" value="${esc(state.spend[t])}" onchange="A.setSpend('${t}', this.value)" placeholder="0">
            </div>
            <div class="assigned-ing">指定料理主食材<b>${esc(state.ingredientFor[t] || '—')}</b></div>
          </div>`).join('')}
      </div>
      ${result}
      ${nav(spendOk && !!state.purchaseWinner)}`;
  }

  // ---- Step 3: shared draw (winner 2 cards, other team 1) ----
  function pageDrawPurchase() {
    const win = state.purchaseWinner;
    if (!win) return `<div class="result-banner" style="margin-top:0"><div class="big">還沒決定採購勝隊</div><p class="muted">請回上一步輸入兩隊總花費</p></div>${nav(false)}`;
    let d = state.draws.purchase;
    if (!d || !d.picks) { d = state.draws.purchase = { cards: shuffle(clone(state.settings.deck)), picks: [] }; save(); }
    const order = drawOrder();
    const done = d.picks.length >= order.length;
    const turn = done ? null : order[d.picks.length];
    const left = done ? 0 : order.slice(d.picks.length).filter((t) => t === turn).length;
    const ownerOf = (p) => (d.picks.find((x) => x.p === p) || {}).team;
    return `
      <div class="result-banner" style="margin-top:0">
        <div class="muted">${TEAM_NAME[win]}抽 2 張 · ${TEAM_NAME[other(win)]}抽 1 張</div>
        <div class="big">${done ? '抽卡完成！' : `輪到 ${TEAM_NAME[turn]}`}</div>
        <p class="muted">${done ? '全部公布！剩下的卡不使用' : `點一張卡（還剩 ${left} 張）· 兩隊都抽完才一起翻開`}</p>
      </div>
      <div class="deck">
        ${d.cards.map((c, p) => {
          const by = ownerOf(p);
          const flipped = done && !ui.flipPending;
          return `
            <button class="pcard ${flipped ? 'flipped' : ''} ${by ? 'mine chosen owner-' + by : done ? 'other' : ''}" ${by || done ? 'disabled' : ''} onclick="A.pick(${p})">
              <div class="inner">
                <div class="face back">${by ? `<span class="pill ${by} owner-tag">${TEAM_NAME[by]}</span>` : ''}?</div>
                <div class="face front">
                  ${by ? `<span class="pill ${by} owner-tag">${TEAM_NAME[by]}</span>` : ''}
                  ${c.icon ? `<div class="ic">${esc(c.icon)}</div>` : ''}
                  <div class="t">${esc(c.title)}</div>
                  <div class="d">${esc(c.desc)}</div>
                  ${c.note ? `<div class="n">${esc(c.note)}</div>` : ''}
                </div>
              </div>
            </button>`;
        }).join('')}
      </div>
      ${done ? heldSummary() : ''}
      ${nav(done)}`;
  }

  function heldSummary() {
    return `
      <div class="grid-2" style="margin-top:20px">
        ${['black', 'white'].map((t) => {
          const cards = heldCards(t);
          return `
            <div class="card" style="margin:0">
              <h3>${pill(t)} 持有技能卡（${cards.length}）</h3>
              ${cards.length ? cards.map((c) => `
                <div class="held-card">
                  <div class="ic">${esc(c.icon || '🃏')}</div>
                  <div><b>${esc(c.title)}</b><div class="small">${esc(c.desc)}</div>${c.note ? `<div class="small muted">${esc(c.note)}</div>` : ''}</div>
                </div>`).join('') : '<span class="muted small">尚無</span>'}
            </div>`;
        }).join('')}
      </div>`;
  }

  // ---- Step 4: cooking (no time limit) ----
  function pageCook() {
    return `
      <div class="card no-timer"><div class="nt-icon">🍳</div><div><b>不限時，兩隊各完成兩道料理！</b><div class="muted small">兩隊都煮完後，按「下一步」派出評審。</div></div></div>
      <div class="grid-2">
        ${['black', 'white'].map((t) => `
          <div class="team ${t}">
            <div class="label">${TEAM_EN[t]}<small>${TEAM_NAME[t]}</small></div>
            <div class="members-line">${state[t].map(esc).join('、')}</div>
            <ol class="dish-list">${DISHES.map((x) => `<li><b>${x.name}</b><span>${esc(x.sub(t))}</span></li>`).join('')}</ol>
          </div>`).join('')}
      </div>
      <div class="card" style="margin-top:16px"><h3>技能卡使用</h3>${cardUsePanel()}</div>
      ${nav(true, '兩隊都煮完了 →')}`;
  }

  // ---- Step 5: each team sends 2 judges for each of the other team's dishes ----
  function pageJudges() {
    const ok = ['black', 'white'].every((t) => DISHES.every((x) => (state.judging[`${t}-${x.key}`] || []).length === judgesNeeded(`${t}-${x.key}`)));
    return `
      <div class="card rule-card">
        <h3>⚖️ 派出評審</h3>
        <ul class="rules">
          <li>每隊討論後，派隊員去評<b>對方</b>的料理。</li>
          <li>點名字選評審。每隊隊員剛好分成兩組，各評一道，同一個人不能評兩道（畫面上會顯示每道需要幾位評審；隊員是單數時，自由料理多一位）。</li>
        </ul>
      </div>
      ${['black', 'white'].map((t) => {
        const jt = other(t);
        const members = state.entries.map((e, i) => ({ e, i })).filter((o) => o.e.team === jt);
        return `
          <div class="card">
            <h3>${pill(jt)} 派評審 → 評${TEAM_NAME[t]}的料理</h3>
            ${DISHES.map((x) => {
              const id = `${t}-${x.key}`;
              const sel = state.judging[id] || [];
              const otherSel = DISHES.filter((y) => y.key !== x.key).flatMap((y) => state.judging[`${t}-${y.key}`] || []);
              return `
                <div class="judge-pick">
                  <div class="jp-dish"><b>${TEAM_NAME[t]} · ${x.name}</b><span>${esc(x.sub(t))}</span></div>
                  <div class="jp-names">${members.map((o) => `<button class="${sel.includes(o.i) ? 'on' : otherSel.includes(o.i) ? 'taken' : ''}" onclick="A.toggleJudge('${id}', ${o.i})">${esc(o.e.name)}</button>`).join('')}</div>
                  <span class="jp-count ${sel.length === judgesNeeded(id) ? 'ok' : ''}">${sel.length}/${judgesNeeded(id)}</span>
                </div>`;
            }).join('')}
          </div>`;
      }).join('')}
      ${nav(ok, '開始評分 →')}`;
  }

  // ---- Scoring helpers ----
  function dishCard(round, j, id, title, sub) {
    const vals = getVals(round, j, id);
    return `
      <div class="dish">
        <h4>${title}</h4>
        ${sub ? `<div class="sub">${sub}</div>` : ''}
        ${crit().map((c, k) => `
          <div class="crit">
            <label>${esc(c.name)} <small>${c.weight}%</small></label>
            <input type="range" min="0" max="10" step="0.5" value="${vals[k]}" oninput="A.score('${round}', ${j}, '${id}', ${k}, this.value)">
            <output id="o-${round}-${j}-${id}-${k}">${vals[k]}</output>
          </div>
          ${c.hint ? `<div class="crit-hint">${esc(c.hint)}</div>` : ''}`).join('')}
        <div class="total">加權總分 <b id="t-${round}-${j}-${id}">${fmt(dishScore(round, j, id))}</b> / 100</div>
      </div>`;
  }

  // ---- Step 6: scoring + champion ----
  function pageFinal() {
    const js = judgeList();
    if (!js.length) return `<div class="result-banner" style="margin-top:0"><div class="big">還沒派出評審</div><p class="muted">請回上一步選評審</p></div>${nav(false)}`;
    if (ui.tab.v !== 'res' && !js.includes(ui.tab.v)) ui.tab.v = js.find((j) => !state.submitted.v[j]) ?? 'res';
    const tab = ui.tab.v;
    const all = allSubmitted();
    const tabs = `
      <div class="tabs">
        ${js.map((j) => `<button class="${tab === j ? 'on' : ''}" onclick="A.tabV(${j})">${pill(state.entries[j].team)} ${esc(nameOf(j))} ${state.submitted.v[j] ? '✓' : ''}</button>`).join('')}
        <button class="${tab === 'res' ? 'on' : ''}" ${all ? '' : 'disabled'} onclick="A.tabV('res')">🏆 冠軍揭曉</button>
      </div>`;
    let body;
    if (tab !== 'res') {
      if (state.submitted.v[tab]) {
        body = `
          <div class="card locked">
            <div class="icon">🔒</div>
            <p>評審 <b>${esc(nameOf(tab))}</b> 已送出評分（分數已隱藏）</p>
            <button onclick="A.unsubmitV(${tab})">解鎖修改</button>
          </div>`;
      } else {
        const ds = dishesFor(tab);
        body = `
          <div class="card">
            <p class="muted small" style="margin-top:0">評審 <b>${esc(nameOf(tab))}</b> 請為下列料理評分。每項 0–10 分，依權重換算為 100 分制；送出後分數會隱藏。</p>
            <div class="grid-2">${ds.map((d) => dishCard('v', tab, d.id, `${TEAM_NAME[d.t]} · ${d.x.name}`, esc(d.x.sub(d.t)))).join('')}</div>
            <div class="actions"><button class="gold" onclick="A.submitV(${tab})">送出 ${esc(nameOf(tab))} 的評分</button></div>
          </div>`;
      }
    } else if (!state.revealed) {
      body = `
        <div class="card curtain">
          <div class="q">?</div>
          <p>所有評審都完成評分了</p>
          <button class="gold big" onclick="A.revealChampion()">🏆 揭曉黑白大廚總冠軍</button>
        </div>`;
    } else {
      const r = finalResults();
      const w = r.winner;
      const rowsOf = (t) => r.rows.filter((x) => x.t === t).map((x) => `
        <tr><td>${pill(t)} ${x.x.name}</td><td>${x.js.map((o) => `${esc(nameOf(o.j))} <b>${fmt(o.sc)}</b>`).join('<br>')}</td><td>${fmt(x.sum)}</td></tr>`).join('');
      const totalRow = (t) => `<tr class="total-row"><td><b>${TEAM_NAME[t]}總分</b></td><td></td><td class="${w === t ? 'win' : ''}">${fmt(r.tot[t])}</td></tr>`;
      body = `
        <div class="champion ${w || 'tie'} reveal">
          <div class="trophy">🏆</div>
          <div class="muted" style="color:inherit;opacity:.7">黑白大廚：丹佛版 暫定冠軍</div>
          <div class="title">${w ? `${TEAM_EN[w]} TEAM` : 'DRAW'}</div>
          <div class="members">${w ? esc(state[w].join('、')) : '黑白不分勝負！'}</div>
        </div>
        <div class="result-banner">
          <div class="big">還沒結束！</div>
          <p class="muted">兩隊都要猜自己的臥底，猜中就移除他打的分數，再比平均分數</p>
        </div>
        <div class="card" style="margin-top:16px">
          <h3>評分結果</h3>
          <div style="overflow-x:auto">
          <table class="results">
            <tr><th>料理</th><th>評審與分數</th><th>小計</th></tr>
            ${rowsOf('black')}${totalRow('black')}
            ${rowsOf('white')}${totalRow('white')}
          </table>
          </div>
        </div>`;
    }
    return `${tabs}${body}${nav(state.revealed, '猜臥底 →')}`;
  }

  // ---- Step 7: guess the spy (a right guess removes that spy's scores; teams are then compared by average) ----
  const guessTeams = () => ['black', 'white'];
  const spyGuessedRight = (t) => state.guess[t] !== null && state.guess[t] !== undefined && state.guess[t] === state.spies[t];
  function finalChampion() {
    const removed = ['black', 'white'].filter(spyGuessedRight).map((t) => state.spies[t]);
    const r = finalResults(removed);
    return { team: r.winner, removed, r };
  }

  function championHtml(team, label) {
    return `
      <div class="champion ${team || 'tie'} reveal">
        <div class="trophy">🏆</div>
        <div class="muted" style="color:inherit;opacity:.7">${label}</div>
        <div class="title">${team ? `${TEAM_EN[team]} TEAM` : 'DRAW'}</div>
        <div class="members">${team ? esc(state[team].join('、')) : '黑白不分勝負！'}</div>
      </div>`;
  }

  function pageSpies() {
    if (!state.revealed) return `<div class="result-banner" style="margin-top:0"><div class="big">還沒揭曉冠軍</div><p class="muted">請先完成上一步的評分</p></div>${nav(false)}`;
    const teams = guessTeams();
    if (!state.spiesRevealed) {
      const ready = teams.every((t) => state.guess[t] !== null && state.guess[t] !== undefined);
      return `
        <div class="card rule-card">
          <h3>🕵️ 猜臥底，移除臥底的分數！</h3>
          <ul class="rules">
            <li>${teams.length === 1 ? `<b>${TEAM_NAME[teams[0]]}</b>輸了，但還有機會` : '<b>平手！</b>兩隊都要猜'}：點選你們覺得是<b>自己隊上臥底</b>的人。</li>
            <li>猜中就把臥底打的分數移除，最後比兩隊的平均分數。猜錯則分數照算。小心，臥底也在你們之中，可能會誤導大家。</li>
          </ul>
        </div>
        ${teams.map((t) => `
          <div class="team ${t} guess-box">
            <div class="label">${TEAM_EN[t]}<small>${TEAM_NAME[t]}：誰是臥底？</small></div>
            <div class="guess-names">
              ${state.entries.map((e, i) => ({ e, i })).filter((o) => o.e.team === t).map((o) => `
                <button class="${state.guess[t] === o.i ? 'on' : ''}" onclick="A.setGuess('${t}', ${o.i})">${esc(o.e.name)}</button>`).join('')}
            </div>
          </div>`).join('')}
        <div class="actions center"><button class="gold big" ${ready ? '' : 'disabled'} onclick="A.revealSpies()">🕵️ 確定答案，揭曉臥底</button></div>
        ${nav(false)}`;
    }
    const fc = finalChampion();
    const verdict = teams.map((t) => {
      const ok = state.guess[t] === state.spies[t];
      return `<p><b>${TEAM_NAME[t]}</b>猜「${esc(nameOf(state.guess[t]))}」，${ok ? '<b>猜中了！</b>臥底的分數已移除' : `猜錯了，臥底是「${esc(nameOf(state.spies[t]))}」，分數照算`}</p>`;
    }).join('');
    return `
      <div class="result-banner reveal" style="margin-top:0">
        <div class="big">${fc.team ? '🏆 平均分數較高的隊伍獲勝' : '🤝 平手'}</div>
        ${verdict}
        <p class="muted">${['black', 'white'].map((t) => `${TEAM_NAME[t]}平均 <b>${fmt(fc.r.avg[t])}</b>（${fc.r.cnt[t]} 筆分數）`).join('　')}</p>
      </div>
      <div style="margin-top:16px">${championHtml(fc.team, '黑白大廚：丹佛版 總冠軍')}</div>
      <h3 class="section-title">兩隊的臥底</h3>
      <div class="grid-2">
        ${['black', 'white'].map((t, k) => {
          const i = state.spies[t];
          const judged = dishesFor(i);
          return `
            <div class="team ${t} reveal judge-reveal" style="animation-delay:${0.4 + k * 0.5}s">
              <div class="label">${TEAM_EN[t]}<small>${TEAM_NAME[t]}的臥底</small></div>
              <div class="jr-name">🕵️ ${esc(nameOf(i))}</div>
              <div class="jr-note">偷偷選了主食材「${esc(state.ingredientFor[t] || '—')}」</div>
              <div class="jr-note">${judged.length
                ? judged.map((d) => `給${TEAM_NAME[d.t]}${d.x.name}打了 <b>${fmt(dishScore('v', i, d.id))}</b> 分`).join('<br>')
                : '這次沒有當評審'}</div>
            </div>`;
        }).join('')}
      </div>
      <div class="actions center"><button onclick="A.newGame()">🔁 開新的一局</button></div>
      ${nav(false)}`;
  }

  // ---------------- timer engine ----------------
  function fmtTime(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function tickTimer() {
    document.querySelectorAll('.fx-cd').forEach((el) => {
      const rem = Math.max(0, Math.ceil((Number(el.dataset.end) - Date.now()) / 1000));
      el.textContent = rem ? fmtTime(rem) : '時間到';
      el.classList.toggle('done', !rem);
    });
    Object.values(state.used || {}).forEach((u) => {
      if (u.endAt && !u.beeped && Date.now() >= u.endAt) { u.beeped = true; beep(); save(); }
    });
    // beep check for any running timer
    Object.values(state.timers).forEach((t) => {
      if (t.endAt && timerRemaining(t) <= 0) {
        t.remaining = 0;
        t.endAt = null;
        if (!t.beeped) { t.beeped = true; beep(); }
        save();
        if ($('#timer-wrap')) render();
      }
    });
    const wrap = $('#timer-wrap');
    if (!wrap) return;
    const t = state.timers[wrap.dataset.key];
    if (!t) return;
    const rem = timerRemaining(t);
    const el = $('#timer-display');
    el.textContent = fmtTime(rem);
    el.className = 'timer' + (rem === 0 ? ' over' : rem <= 60 ? ' danger' : rem <= 300 ? ' warn' : '');
    if (!t.started) return;
    $('#timer-bar').style.width = `${t.total ? (rem / t.total) * 100 : 0}%`;
    $('#timer-msg').textContent = rem === 0 ? '⏰ 時間到！請停止料理' : t.endAt ? '料理進行中…' : rem === t.total ? '準備好就按開始' : '已暫停';
  }
  setInterval(tickTimer, 250);

  let audioCtx;
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < 3; i++) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = 880;
        o.connect(g); g.connect(audioCtx.destination);
        const t0 = audioCtx.currentTime + i * 0.5;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
        o.start(t0); o.stop(t0 + 0.4);
      }
    } catch (e) { /* ignore */ }
  }

  function confetti() {
    const colors = ['#161513', '#ffffff', '#161513', '#cfc4ad'];
    for (let i = 0; i < 140; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.border = '1px solid rgba(128,128,128,.4)';
      c.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      c.style.animationDelay = Math.random() * 0.8 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 6000);
    }
  }

  // ---------------- actions ----------------
  const A = {
    go(i) {
      state.step = Math.max(0, Math.min(i, STEPS.length - 1));
      // every time a draw page is opened, deal the 4 cards in a fresh random order
      // (kept only once a card has been flipped, so results can't be re-rolled)
      const dp = state.draws.purchase;
      if (state.step === 2 && dp && (!dp.picks || dp.picks.length === 0)) delete state.draws.purchase;
      state.maxStep = Math.max(state.maxStep, state.step);
      ui.fullscreen = false;
      save(); render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    next() {
      if (state.step === 0 && !state.assigned) return;
      A.go(state.step + 1);
    },
    setTotal(v) {
      v = Math.round(Number(v));
      if (!Number.isFinite(v) || state.entries.length) return;
      state.total = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, v));
      state.roleSlots = null;
      save(); render();
    },
    submitName() {
      const el = $('#entry-name');
      const name = (el ? el.value : '').trim();
      if (!name) { ui.error = '請輸入名字'; render(); return; }
      if (state.entries.some((e) => e.name === name)) { ui.error = '這個名字已經有人用了，請換一個'; render(); return; }
      ensureSlots();
      const slot = state.roleSlots[state.entries.length];
      state.entries.push({ name, team: slot.team, role: slot.role });
      state.revealIdx = state.entries.length - 1;
      ui.error = '';
      save(); render(); window.scrollTo(0, 0);
    },
    setSpyIngredient(team, v) {
      // no re-render while typing (keeps Chinese IME composition intact)
      state.ingredientFor[team] = v; save();
      const b = $('#rc-next');
      if (b) { const ok = !!v.trim(); b.disabled = !ok; b.textContent = ok ? b.dataset.label : '先輸入主食材'; }
    },

    handOff() {
      state.revealIdx = null;
      if (state.entries.length >= state.total) {
        state.black = state.entries.filter((e) => e.team === 'black').map((e) => e.name);
        state.white = state.entries.filter((e) => e.team === 'white').map((e) => e.name);
        ['black', 'white'].forEach((t) => { state.spies[t] = state.entries.findIndex((e) => e.team === t && e.role === 'spy'); });
        state.assigned = true;
      }
      save(); render(); window.scrollTo(0, 0);
    },
    undoEntry() {
      const e = state.entries[state.entries.length - 1];
      if (!e || !confirm(`刪除「${e.name}」？（他的角色會留給下一位輸入的人）`)) return;
      if (e.role === 'spy') state.ingredientFor[e.team] = null;
      state.entries.pop();
      save(); render();
    },
    peek(i) {
      if (!confirm(`確定是「${state.entries[i].name}」本人在看嗎？`)) return;
      ui.peek = i; render();
    },
    closePeek() { ui.peek = null; render(); },
    redoTeams() {
      if (!confirm('重新分隊？所有人要重新輸入名字，之後的進度也會清除。')) return;
      const settings = state.settings;
      state = freshState(settings);
      ui.peek = null;
      save(); render();
    },
    setSpend(t, v) {
      state.spend[t] = v;
      const b = state.spend.black, w = state.spend.white;
      const before = state.purchaseWinner;
      state.purchaseWinner = b !== '' && w !== '' && Number(b) !== Number(w) ? (Number(b) < Number(w) ? 'black' : 'white') : null;
      if (state.purchaseWinner !== before) delete state.draws.purchase;
      save(); render();
    },
    setPurchaseWinner(t) { state.purchaseWinner = t; save(); render(); },
    coinFlip() { state.purchaseWinner = rand() < 0.5 ? 'black' : 'white'; save(); render(); },
    pick(p) {
      const d = state.draws.purchase;
      const order = drawOrder();
      if (!d || !d.picks || d.picks.length >= order.length || d.picks.some((x) => x.p === p)) return;
      d.picks.push({ team: order[d.picks.length], p });
      const done = d.picks.length >= order.length;
      if (done) ui.flipPending = true;   // render face-down first, then flip all cards together
      save(); render();
      if (done) setTimeout(() => {
        ui.flipPending = false;
        document.querySelectorAll('.pcard').forEach((el) => el.classList.add('flipped'));
        setTimeout(render, 800);
      }, 350);
    },
    setGuess(t, i) { state.guess[t] = i; save(); render(); },
    revealSpies() {
      if (!confirm('確定答案了嗎？')) return;
      state.spiesRevealed = true; save(); render(); window.scrollTo(0, 0); confetti(); beep();
    },
    toggleJudge(id, i) {
      const sel = (state.judging[id] || []).slice();
      const at = sel.indexOf(i);
      if (at >= 0) sel.splice(at, 1);
      else {
        // one person judges only one dish: move them off the other dish of the same team
        const [t] = id.split('-');
        DISHES.forEach((x) => {
          const oid = `${t}-${x.key}`;
          if (oid !== id && state.judging[oid]) state.judging[oid] = state.judging[oid].filter((k) => k !== i);
        });
        while (sel.length >= judgesNeeded(id)) sel.shift();
        sel.push(i);
      }
      state.judging[id] = sel;
      save(); render();
    },
    tabV(j) { ui.tab.v = j; render(); },
    submitV(j) {
      if (!confirm(`確認送出評審「${nameOf(j)}」的評分？`)) return;
      state.submitted.v[j] = true;
      state.scores.v[j] = state.scores.v[j] || {};
      ui.tab.v = judgeList().find((x) => !state.submitted.v[x]) ?? 'res';
      save(); render(); window.scrollTo(0, 0);
    },
    unsubmitV(j) {
      if (!confirm('解鎖後分數會顯示在畫面上，確定嗎？')) return;
      state.submitted.v[j] = false;
      state.revealed = false;
      state.spiesRevealed = false;
      save(); render();
    },
    timerToggle(key) {
      const t = state.timers[key];
      if (t.endAt) { t.remaining = timerRemaining(t); t.endAt = null; }
      else if (t.remaining > 0) { t.endAt = Date.now() + t.remaining * 1000; t.beeped = false; t.started = true; }
      // unlock audio on user gesture
      try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) { /* ignore */ }
      save(); render();
    },
    timerAdd(key, sec) {
      const t = state.timers[key];
      if (t.endAt) t.endAt = Math.max(Date.now(), t.endAt + sec * 1000);
      else t.remaining = Math.max(0, t.remaining + sec);
      if (sec > 0) { t.beeped = false; t.total = Math.max(t.total, timerRemaining(t)); }
      save(); render();
    },
    timerSet(key, v) {
      const m = Math.max(1, Math.min(600, Math.round(Number(v)) || 1));
      const t = state.timers[key];
      t.total = t.remaining = m * 60;
      state.settings[key + 'Min'] = m; // remember as default for next game
      save(); tickTimer();
    },
    timerReset(key) {
      if (!confirm('確定要停止計時並重新設定時間嗎？')) return;
      const t = state.timers[key];
      const m = Math.round(t.total / 60) || 1;
      state.timers[key] = { total: m * 60, remaining: m * 60, endAt: null, beeped: false, started: false };
      ui.fullscreen = false;
      save(); render();
    },
    useCard(team, id) {
      const c = heldCards(team).find((x) => x.id === id);
      if (!c || !confirm(`${TEAM_NAME[team]} 使用「${c.title}」？`)) return;
      const d = Number(c.duration) || 0;
      state.used[id] = { team, card: c, endAt: d > 0 ? Date.now() + d * 60000 : null, beeped: false, dismissed: false };
      try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) { /* ignore */ }
      save(); render();
    },
    undoCard(id) {
      if (!confirm('復原這張卡（視為未使用）？')) return;
      delete state.used[id]; save(); render();
    },
    dismissFx(id) { state.used[id].dismissed = true; save(); render(); },
    toggleFs() { ui.fullscreen = !ui.fullscreen; render(); },
    score(round, j, id, k, v) {
      const vals = getVals(round, j, id);
      vals[k] = Number(v);
      state.scores[round][j] = state.scores[round][j] || {};
      state.scores[round][j][id] = vals;
      save();
      $(`#o-${round}-${j}-${id}-${k}`).textContent = v;
      $(`#t-${round}-${j}-${id}`).textContent = fmt(dishScore(round, j, id));
    },
    revealChampion() {
      state.revealed = true;
      save(); render();
      confetti();
      beep();
    },
    newGame() {
      if (!confirm('開新的一局？（保留設定與人數，所有人重新輸入名字分隊）')) return;
      const total = state.total;
      state = freshState(state.settings);
      state.total = total;
      ui.tab = { v: null };
      save(); render();
    },
    reset() {
      if (!confirm('確定要清除所有資料重新開始嗎？')) return;
      state = freshState(state.settings);
      ui.tab = { v: null };
      save(); render();
    },
  };
  window.A = A;

  // ---------------- settings dialog ----------------
  function critRow(c) {
    return `
      <div class="set-card">
        <div class="set-row" style="margin:0">
          <input type="text" name="cname" value="${esc(c.name)}" placeholder="項目名稱">
          <input type="number" min="0" name="cweight" value="${c.weight}">
        </div>
        <input type="text" name="chint" value="${esc(c.hint || '')}" placeholder="評分說明（選填）">
      </div>`;
  }

  function openSettings() {
    const s = state.settings;
    $('#settings-form').innerHTML = `
      <h2>⚙ 設定</h2>
      <h3>評分項目與權重（%）</h3>
      <div id="crit-list">
        ${s.criteria.map((c) => critRow(c)).join('')}
      </div>
      <button type="button" class="add-btn" id="add-crit">＋ 新增評分項目</button>
      <p class="hint">名稱留空即刪除該項目。權重會自動依比例換算成 100 分制。比賽不限時。</p>
      <h3>技能卡</h3>
      ${s.deck.map((c) => `
        <div class="set-card">
          <div class="set-row" style="grid-template-columns:60px 1fr;margin:0">
            <input type="text" name="dicon" value="${esc(c.icon || '')}" placeholder="圖示" style="text-align:center">
            <input type="text" name="dtitle" value="${esc(c.title)}" placeholder="卡片名稱">
          </div>
          <textarea name="ddesc" placeholder="卡片效果">${esc(c.desc)}</textarea>
          <input type="text" name="dnote" value="${esc(c.note || '')}" placeholder="補充規則（選填）">
          <label class="small muted">效果倒數（分鐘，0 = 不倒數）<input type="number" min="0" name="ddur" value="${Number(c.duration) || 0}"></label>
        </div>`).join('')}
      <div class="actions">
        <button type="button" id="restore-defaults" class="ghost">恢復預設</button>
        <button value="cancel" formnovalidate>取消</button>
        <button value="save" class="primary">儲存</button>
      </div>`;
    $('#add-crit').onclick = () => {
      $('#crit-list').insertAdjacentHTML('beforeend', critRow({ name: '', weight: 10, hint: '' }));
    };
    $('#restore-defaults').onclick = () => {
      if (!confirm('恢復預設設定？')) return;
      state.settings = clone(DEFAULT_SETTINGS);
      save(); $('#settings').close(); render();
    };
    $('#settings').showModal();
  }

  $('#settings').addEventListener('close', () => {
    if ($('#settings').returnValue !== 'save') return;
    const f = $('#settings-form');
    const names = [...f.querySelectorAll('[name=cname]')].map((e) => e.value.trim());
    const weights = [...f.querySelectorAll('[name=cweight]')].map((e) => Number(e.value) || 0);
    const hints = [...f.querySelectorAll('[name=chint]')].map((e) => e.value.trim());
    const criteria = names.map((n, i) => ({ name: n, weight: weights[i], hint: hints[i] })).filter((c) => c.name);
    const val = (n) => [...f.querySelectorAll(`[name=${n}]`)].map((e) => e.value.trim());
    const icons = val('dicon'), titles = val('dtitle'), descs = val('ddesc'), notes = val('dnote');
    state.settings = {
      r1Min: state.settings.r1Min,
      r2Min: state.settings.r2Min,
      criteria: criteria.length ? criteria : clone(DEFAULT_SETTINGS.criteria),
      deck: titles.map((t, i) => ({ icon: icons[i], title: t || `技能卡 ${i + 1}`, desc: descs[i], note: notes[i], duration: Number(val('ddur')[i]) || 0 })),
    };
    save(); render();
  });

  $('#btn-settings').onclick = openSettings;
  $('#btn-rules').onclick = () => {
    $('#rules-body').innerHTML = `
      <div class="num">STEP ${String(state.step + 1).padStart(2, '0')} · 規則說明</div>
      <h2>${STEPS[state.step].title}</h2>
      ${STEP_RULES[state.step]()}
      <div class="actions"><button class="primary" onclick="document.getElementById('rules').close()">我知道了</button></div>`;
    $('#rules').showModal();
  };
  $('#btn-reset').onclick = A.reset;

  render();
})();

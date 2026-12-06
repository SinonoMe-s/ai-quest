(function () {
  "use strict";

  const COLS = 6;
  const ROWS = 4;
  const ACTIONS = [
    { name: "上", icon: "↑", dr: -1, dc: 0 },
    { name: "右", icon: "→", dr: 0, dc: 1 },
    { name: "下", icon: "↓", dr: 1, dc: 0 },
    { name: "左", icon: "←", dr: 0, dc: -1 }
  ];
  const START = 18;
  const GOAL = 5;
  const WALLS = new Set([7, 8, 15, 19]);
  const TRAPS = new Set([0, 23]);

  const seededRandom = (seed) => {
    let value = seed >>> 0;
    return () => ((value = (value * 1664525 + 1013904223) >>> 0) / 4294967296);
  };

  function createEngine(rewards = {}) {
    const config = { goal: 20, trap: -10, move: -1, wall: -2, alpha: 0.3, gamma: 0.9, epsilon: 0.25, maxSteps: 80, ...rewards };
    const q = Array.from({ length: COLS * ROWS }, () => [0, 0, 0, 0]);
    let trainedEpisodes = 0;
    let lastUpdate = null;
    let lastPath = [START];

    const bestAction = (state, randomizeTies = false, rng = Math.random) => {
      const values = q[state];
      const max = Math.max(...values);
      const choices = values.map((v, i) => v === max ? i : -1).filter((i) => i >= 0);
      return randomizeTies ? choices[Math.floor(rng() * choices.length)] : choices[0];
    };
    const transition = (state, actionIndex) => {
      const row = Math.floor(state / COLS);
      const col = state % COLS;
      const action = ACTIONS[actionIndex];
      const nr = row + action.dr;
      const nc = col + action.dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return { next: state, reward: config.wall, done: false, kind: "wall" };
      const next = nr * COLS + nc;
      if (WALLS.has(next)) return { next: state, reward: config.wall, done: false, kind: "wall" };
      if (next === GOAL) return { next, reward: config.goal, done: true, kind: "goal" };
      if (TRAPS.has(next)) return { next, reward: config.trap, done: false, kind: "trap" };
      return { next, reward: config.move, done: false, kind: "move" };
    };
    const update = (state, actionIndex, result) => {
      const old = q[state][actionIndex];
      const future = result.done ? 0 : Math.max(...q[result.next]);
      const target = result.reward + config.gamma * future;
      const nextValue = old + config.alpha * (target - old);
      q[state][actionIndex] = nextValue;
      lastUpdate = { state, action: actionIndex, old, reward: result.reward, future, target, nextValue };
      return lastUpdate;
    };
    const learningStep = (state, rng = Math.random) => {
      const explore = rng() < config.epsilon;
      const action = explore ? Math.floor(rng() * ACTIONS.length) : bestAction(state, true, rng);
      const result = transition(state, action);
      const change = update(state, action, result);
      return { ...result, action, explore, change };
    };
    const runEpisode = (epsilon = config.epsilon, rng = Math.random, learn = true) => {
      let current = START;
      let total = 0;
      const path = [current];
      for (let step = 1; step <= config.maxSteps; step += 1) {
        const action = rng() < epsilon ? Math.floor(rng() * ACTIONS.length) : bestAction(current, learn, rng);
        const result = transition(current, action);
        if (learn) update(current, action, result);
        total += result.reward;
        current = result.next;
        path.push(current);
        if (result.done) return { success: true, steps: step, total, path };
      }
      return { success: false, steps: config.maxSteps, total, path };
    };
    const train = (episodes, seed = 20261109) => {
      const rng = seededRandom(seed + trainedEpisodes * 17);
      const batch = [];
      for (let i = 0; i < episodes; i += 1) batch.push(runEpisode(config.epsilon, rng, true));
      trainedEpisodes += episodes;
      lastPath = batch.at(-1)?.path || [START];
      return batch;
    };
    const evaluate = (episodes = 100, seed = 4242) => {
      const rng = seededRandom(seed);
      const runs = Array.from({ length: episodes }, () => runEpisode(0, rng, false));
      const successes = runs.filter((run) => run.success);
      return {
        episodes,
        successes: successes.length,
        successRate: Math.round((successes.length / episodes) * 100),
        averageSteps: successes.length ? Math.round((successes.reduce((sum, run) => sum + run.steps, 0) / successes.length) * 10) / 10 : null,
        path: successes[0]?.path || runs[0].path
      };
    };
    const recordEpisode = () => { trainedEpisodes += 1; };
    return { config, q, transition, update, learningStep, recordEpisode, bestAction, train, evaluate, get trainedEpisodes() { return trainedEpisodes; }, get lastUpdate() { return lastUpdate; }, get lastPath() { return lastPath; } };
  }

  window.AIQuestRL = {
    create({ app, navigate, resetHome, openReferences, escapeHtml, transition, shuffleChoices, arrangeChoices, hintBox, showBattleReview, showBossReview }) {
      const content = window.AIQuestContent.reinforcement;
      let engine = createEngine();
      let step = 0;
      let activeScreen = "lesson";
      let agentState = START;
      let manualPath = [START];
      let manualDirection = "";
      let actionMessage = "行動を選ぶと、ロボットが1マス動きます。";
      let updateMessage = "更新ボタンを押すと、実際のQ値を1回更新します。";
      let selectedTrapReward = -10;
      let beforeMetrics = engine.evaluate(100);
      let afterMetrics = engine.evaluate(100);
      let battleAnswered = false;
      let battleChoice = -1;
      let battleOrder = [];
      let bossIndex = 0;
      let bossScore = 0;
      let bossAnswered = false;
      let bossChoice = -1;
      let bossOrder = [];
      let skippedBoss = false;
      let observer = { state: START, path: [START], steps: 0, total: 0, done: false, running: false, speed: 450, last: null };
      let observerTimer = null;
      let observerRunToken = 0;
      let observerRng = seededRandom(7319);

      const stopObserver = () => {
        observer.running = false;
        observerRunToken += 1;
        if (observerTimer) clearTimeout(observerTimer);
        observerTimer = null;
      };
      const resetObserver = () => { stopObserver(); observer = { state: START, path: [START], steps: 0, total: 0, done: false, running: false, speed: observer.speed || 450, last: null }; observerRng = seededRandom(7319 + engine.trainedEpisodes); };

      const reset = () => {
        stopObserver(); activeScreen = "home"; engine = createEngine(); step = 0; agentState = START; manualPath = [START]; manualDirection = ""; selectedTrapReward = -10;
        beforeMetrics = engine.evaluate(100); afterMetrics = beforeMetrics;
        resetObserver();
        battleAnswered = false; battleChoice = -1; battleOrder = []; bossIndex = 0; bossScore = 0; bossAnswered = false; bossChoice = -1; bossOrder = []; skippedBoss = false;
      };
      const startBattle = () => {
        stopObserver(); battleAnswered = false; battleChoice = -1; battleOrder = shuffleChoices(content.battle.choices.length);
        transition({ stage: "試練のダンジョン", enemy: "ごうけいミミックが現れた！" }, () => navigate("battle"));
      };
      const heading = (number, title, lead) => `<div class="stage-heading rl-heading"><div><p class="eyebrow">${String(number).padStart(2, "0")} / TRIAL & REWARD</p><h1>${title}</h1><p>${lead}</p></div></div>`;
      const roadmapEntries = () => [
        ...content.roadmap.slice(0, 9).map((item, sourceStep) => ({ ...item, sourceStep })),
        { title: "ミニバトル：ルート報酬", kind: "battle", event: "battle" },
        ...content.roadmap.slice(9).map((item, offset) => ({ ...item, sourceStep: offset + 9 }))
      ];
      const activeRoadmapIndex = () => step >= 9 ? step + 1 : step;
      const roadmap = (locked = false, active = activeRoadmapIndex()) => {
        if (locked && activeScreen === "battle") active = 9;
        if (locked && activeScreen === "boss") active = 12;
        const entries = roadmapEntries();
        const items = entries.map((item, index) => `<button class="roadmap-item ${index === active ? "current" : ""} ${item.kind === "battle" ? "roadmap-battle" : ""} ${item.kind === "boss" ? "roadmap-boss" : ""}" type="button" ${locked ? "disabled" : item.event ? `data-rl-event="${item.event}"` : `data-rl-step="${item.sourceStep}"`}><span class="roadmap-number">${item.kind === "battle" ? "⚔" : item.kind === "boss" ? "♛" : String(item.sourceStep + 1).padStart(2, "0")}</span><span>${item.title}</span></button>`).join("");
        return `<aside class="roadmap-panel rl-roadmap ${locked ? "combat-roadmap" : ""}" aria-label="強化学習AIロードマップ"><div class="roadmap-header"><p class="eyebrow">QUEST 02</p><h2>試練のダンジョン</h2><p>強化学習AIの冒険</p></div><div class="progress-wrap"><div class="progress-label"><span>冒険のロードマップ</span><span>${active + 1} / ${entries.length}</span></div><div class="progress-track"><span style="width:${((active + 1) / entries.length) * 100}%"></span></div></div><nav class="roadmap-list">${items}</nav><div class="roadmap-bottom"><span class="party-dot">${locked ? "⚔" : "✦"}</span><span><strong>${locked ? "戦闘中" : "ダンジョンの案内"}</strong><small>${locked ? "工程移動を一時停止中" : "工程・イベントを選べます"}</small></span></div></aside>`;
      };

      const cellLabel = (state, robotState, policy, direction = "", path = []) => {
        if (WALLS.has(state)) return `<span class="dungeon-wall" aria-label="壁">▦</span>`;
        const marks = [];
        if (state === START) marks.push('<small class="cell-tag">START</small>');
        if (state === GOAL) marks.push('<span class="treasure" aria-label="宝箱">▣</span><small class="cell-tag">+20</small>');
        if (TRAPS.has(state)) marks.push(`<span class="trap" aria-label="罠">✹</span><small class="cell-tag">${engine.config.trap}</small>`);
        if (policy && state !== GOAL) marks.push(`<b class="policy-arrow">${ACTIONS[engine.bestAction(state)].icon}</b>`);
        if (path.includes(state)) marks.push(`<i class="trail-dot">${path.lastIndexOf(state) + 1}</i>`);
        if (state === robotState) marks.push(`<span class="rl-robot move-${direction || "idle"}" aria-label="AIロボット">AI${direction ? `<i>${direction}</i>` : ""}</span>`);
        return marks.join("");
      };
      const grid = ({ robot = null, policy = false, path = [], direction = "" } = {}) => `<div class="dungeon-grid" style="--cols:${COLS}">${Array.from({ length: COLS * ROWS }, (_, state) => `<div class="dungeon-cell ${WALLS.has(state) ? "is-wall" : ""} ${TRAPS.has(state) ? "is-trap" : ""} ${state === GOAL ? "is-goal" : ""} ${path.includes(state) ? "is-path" : ""}" data-state="${state}">${cellLabel(state, robot, policy, direction, path)}<span class="state-number">S${state}</span></div>`).join("")}</div>`;
      const conceptCards = () => `<div class="rl-concepts"><article><span>現在地</span><h3>状態</h3><p>AIが今いるマスなど、判断するときの状況。</p></article><article><span>上下左右</span><h3>行動</h3><p>その状態でAIが選べる動き。</p></article><article><span>+20 / −10</span><h3>報酬</h3><p>行動の結果がどれくらいよかったかを表す数値。</p></article><article><span>矢印</span><h3>方策</h3><p>各状態で、どの行動を選ぶかという作戦。</p></article></div>`;
      const metric = (label, value, tone = "") => `<div class="metric-card ${tone}"><span>${label}</span><strong>${value}</strong></div>`;

      function lessonContent() {
        const item = content.roadmap[step];
        if (item.kind === "boss") return "";
        const views = {
          "rl-overview": `${heading(1, "冒険の全体像", "AIは失敗と成功を何度も経験し、宝箱へ向かう作戦を育てます。")}<div class="rl-overview-flow"><div><b>1</b><span>ダンジョンを観察</span></div><i>→</i><div><b>2</b><span>行動を選ぶ</span></div><i>→</i><div><b>3</b><span>報酬を受け取る</span></div><i>→</i><div><b>4</b><span>Q値を更新</span></div><i>↻</i><div><b>5</b><span>方策が育つ</span></div></div>${grid({ robot: START })}<div class="note-box"><strong>今回扱うもの</strong><p>ニューラルネットワークを使わない、表形式Q-learningです。深層強化学習ではありません。</p></div>`,
          "rl-basics": `${heading(2, "強化学習って何？", "AIが環境で行動し、得られた報酬を手がかりに作戦を改善する学習です。")}${conceptCards()}<div class="rl-cycle"><span>状態</span><b>→</b><span>行動</span><b>→</b><span>次の状態・報酬</span><b>→</b><span>方策を改善</span></div>`,
          "rl-agent": `${heading(3, "今回のAIを紹介", "Q-learningで行動の価値を覚え、ε-greedyで探索と活用を使い分けます。")}${grid({ robot: START })}<div class="rl-split"><article><h2>Q値</h2><p>「この状態で、この行動をすると、将来どのくらい報酬を得られそうか」を表す値です。24状態×4行動の表に保存します。</p></article><article><h2>ε-greedy</h2><p>多くの場合はQ値が高い行動を活用し、ときどきランダムな行動を探索します。今回は探索率ε＝0.25です。</p></article></div>`,
          "rl-state": `${heading(4, "ダンジョンを観察", "6列×4行の24マスを、それぞれ別の状態として扱います。")}<div class="rl-board-layout">${grid({ robot: START })}<div class="map-legend"><p><span class="legend-robot">AI</span> 現在の状態</p><p><span>▣</span> 宝箱：終了</p><p><span>✹</span> 罠：通過できる</p><p><span>▦</span> 壁：通れない</p></div></div><div class="note-box"><strong>状態とは？</strong><p>この教材では「どのマスにいるか」が状態です。スタートはS18、宝箱はS5です。</p></div>`,
          "rl-action": `${heading(5, "AIが行動を選ぶ", "ここではプレイヤーが環境を操作します。手動移動ではQ値を更新しません。")}<div class="manual-mode-banner"><strong>手動体験モード</strong><span>WASD・矢印キー・画面ボタンで移動</span></div><div class="rl-board-layout">${grid({ robot: agentState, path: manualPath, direction: manualDirection })}<div><div class="action-pad">${ACTIONS.map((action, index) => `<button type="button" data-rl-action="${index}" aria-label="${action.name}へ移動">${action.icon}<small>${action.name}</small></button>`).join("")}</div><p class="rl-live-message" aria-live="polite">${actionMessage}</p><button class="text-button" id="reset-agent">スタートへ戻す</button></div></div><div class="explore-compare"><div><strong>手動操作</strong><span>プレイヤーが環境を理解する体験。Q値は変わりません。</span></div><div><strong>AIの学習</strong><span>工程8でε-greedyにより行動し、Q値を更新します。</span></div></div>`,
          "rl-reward": `${heading(6, "行動の結果と報酬", "報酬は、行動の結果を数字で伝える合図です。")}<div class="reward-cards"><article class="reward-good"><span>宝箱</span><strong>+${engine.config.goal}</strong><p>到達するとエピソード終了</p></article><article class="reward-bad"><span>罠</span><strong>${engine.config.trap}</strong><p>通過できるペナルティマス</p></article><article><span>1歩移動</span><strong>${engine.config.move}</strong><p>短い道を選ぶ手がかり</p></article><article><span>壁へ衝突</span><strong>${engine.config.wall}</strong><p>同じ状態にとどまる</p></article></div>${grid()}<div class="note-box"><strong>報酬が行動を教える</strong><p>AIに正解ルートを直接渡しません。各行動の結果として数値を返します。</p></div>`,
          "rl-update": `${heading(7, "Q値を更新する", "今の予想と、実際に得た報酬・移動先の価値との差を使って更新します。")}<div class="q-formula"><span>新しいQ値</span><b>=</b><span>今のQ値</span><b>+</b><span>学習率 α</span><b>×</b><span>［報酬 + γ×次の最大Q − 今のQ］</span></div><div class="q-demo"><div>${grid({ robot: START })}</div><div><h2>S18から上へ動く例</h2><p>α=${engine.config.alpha}、γ=${engine.config.gamma}</p><button class="primary-button" id="update-q-once" type="button">Q値を1回更新する</button><p class="rl-live-message" aria-live="polite">${updateMessage}</p></div></div><div class="note-box"><strong>Q値は表の数字</strong><p>今回はニューラルネットワークを使わず、状態と行動の組み合わせごとに数値を保存します。</p></div>`,
          "rl-train": `${heading(8, "何度も挑戦する", "観察モードでは実際のε-greedy選択とQ値更新を、1ステップずつ確認できます。")}<div class="learning-observer"><div class="observer-board">${grid({ path: observer.path, robot: observer.state, policy: true, direction: observer.last ? ACTIONS[observer.last.action].icon : "" })}${observer.last ? `<span class="reward-pop ${observer.last.reward >= 0 ? "positive" : "negative"}">${observer.last.reward > 0 ? "+" : ""}${observer.last.reward}</span>` : ""}</div><div class="observer-panel"><div class="decision-badge ${observer.last?.explore ? "explore" : "exploit"}">${observer.last ? (observer.last.explore ? "探索：ランダム行動" : "活用：Q値を利用") : "行動を待っています"}</div><div class="observer-stats"><span>エピソード <b>${engine.trainedEpisodes + 1}</b></span><span>ステップ <b>${observer.steps}/${engine.config.maxSteps}</b></span><span>合計報酬 <b>${observer.total}</b></span></div>${observer.last ? `<div class="q-change"><span>Q(S${observer.last.change.state}, ${ACTIONS[observer.last.action].icon})</span><strong>${observer.last.change.old.toFixed(2)} → ${observer.last.change.nextValue.toFixed(2)}</strong></div>` : ""}<div class="observer-controls"><button id="observe-step">1ステップ進める</button><button class="primary-button" id="observe-toggle">${observer.running ? "一時停止" : "自動再生"}</button><label>速度<select id="observe-speed"><option value="900" ${observer.speed === 900 ? "selected" : ""}>ゆっくり</option><option value="450" ${observer.speed === 450 ? "selected" : ""}>標準</option><option value="160" ${observer.speed === 160 ? "selected" : ""}>速い</option></select></label></div><button class="text-button" id="reset-learning">学習をすべてリセット</button></div></div><div class="fast-train"><span><strong>高速学習</strong><small>アニメーションなしでまとめて計算</small></span><button data-train="20">20回学習</button><button class="primary-button" data-train="300">300回学習</button></div>`,
          "rl-policy": `${heading(9, "学習した方策を見る", "各マスでQ値が最大の行動を矢印にすると、AIの作戦が見えます。")}<div class="policy-board">${grid({ policy: true, path: afterMetrics.path })}</div><div class="rl-stats">${metric("学習回数", `${engine.trainedEpisodes}回`)}${metric("評価成功率", `${afterMetrics.successRate}%`, "good")}${metric("成功時の平均歩数", afterMetrics.averageSteps === null ? "—" : `${afterMetrics.averageSteps}歩`)}</div><div class="note-box"><strong>方策とは？</strong><p>各状態で、どの行動を選ぶかという作戦です。矢印は現在のQ値が最大の行動を示します。</p></div>`,
          "rl-change": `${heading(10, "報酬を変えてみる", "罠のペナルティを変え、Qテーブルを初期化して同じ回数だけ再学習します。")}<div class="reward-selector"><button data-trap-reward="-2">罠 −2<br><small>近道を選びやすい</small></button><button data-trap-reward="-10">罠 −10<br><small>標準</small></button><button data-trap-reward="-18">罠 −18<br><small>遠回りして避けやすい</small></button></div><div class="policy-board">${grid({ policy: true, path: afterMetrics.path })}</div><p class="rl-live-message">現在：罠 ${selectedTrapReward} ／ 300回学習後の方策</p><div class="note-box"><strong>比較条件</strong><p>罠の報酬以外は同じです。Q値を0に戻し、探索率・学習率・学習回数をそろえて比較します。</p></div>`,
          "rl-compare": `${heading(11, "学習前後を比較", "学習によって攻略法は変わった？ 同じスタート・ゴール・報酬・最大歩数で比べます。")}<div class="compare-purpose"><strong>ここで比べるもの</strong><span>宝箱への到達率</span><span>平均歩数</span><span>選んだルート</span></div><div class="route-comparison"><section class="route-before"><h3>学習前：まだ作戦がない</h3><p>Q値はすべて0。上方向を選び続け、宝箱までの作戦を作れていません。</p><div class="route-metrics">${metric("成功率", `${beforeMetrics.successRate}%`)}${metric("平均歩数", beforeMetrics.averageSteps === null ? "到達できず" : `${beforeMetrics.averageSteps}歩`)}</div>${grid({ path: [...new Set(beforeMetrics.path)], robot: beforeMetrics.path.at(-1) })}<strong class="route-result route-failed">罠の先で停止：宝箱に届かない</strong></section><section class="route-after"><h3>学習後：Q値から道を選ぶ</h3><p>左下のSTARTから壁を避けて曲がり、右上の宝箱を目指します。</p><div class="route-metrics">${metric("成功率", `${afterMetrics.successRate}%`, "good")}${metric("平均歩数", afterMetrics.averageSteps === null ? "到達できず" : `${afterMetrics.averageSteps}歩`, "good")}</div>${grid({ policy: true, path: afterMetrics.path, robot: afterMetrics.path.at(-1) })}<strong class="route-result route-success">曲がりながら宝箱へ到達</strong></section></div><div class="note-box compare-condition"><strong>同じ条件で確認</strong><p>評価時は探索を止め（ε＝0）、現在のQ値が最大の行動を選びます。学習前はQ値が同点のため「上」を選び続けます。</p></div>`
        };
        return views[item.key] || "";
      }

      function moveManually(actionIndex) {
        if (activeScreen !== "lesson" || step !== 4) return;
        const result = engine.transition(agentState, actionIndex);
        manualDirection = ACTIONS[actionIndex].icon;
        agentState = result.done ? GOAL : result.next;
        manualPath.push(agentState);
        if (manualPath.length > 24) manualPath.shift();
        actionMessage = result.kind === "goal" ? `宝箱に到達！ 報酬 +${engine.config.goal}（手動体験なのでQ値は更新しません）` : result.kind === "trap" ? `罠を通過。報酬 ${engine.config.trap}（Q値は更新しません）` : result.kind === "wall" ? `壁またはマップ外。報酬 ${engine.config.wall}、同じマスにとどまります。` : `${ACTIONS[actionIndex].name}へ移動。報酬 ${engine.config.move}（Q値は更新しません）`;
        renderLesson();
      }

      function observeOneStep() {
        if (observer.done || observer.steps >= engine.config.maxSteps) {
          observer = { ...observer, state: START, path: [START], steps: 0, total: 0, done: false, last: null };
        }
        const result = engine.learningStep(observer.state, observerRng);
        observer.state = result.next;
        observer.path.push(result.next);
        if (observer.path.length > 30) observer.path.shift();
        observer.steps += 1;
        observer.total += result.reward;
        observer.done = result.done || observer.steps >= engine.config.maxSteps;
        observer.last = result;
        if (observer.done) engine.recordEpisode();
        afterMetrics = engine.evaluate(100);
      }

      function scheduleObserver(runToken = observerRunToken) {
        if (!observer.running || activeScreen !== "lesson" || step !== 7 || runToken !== observerRunToken) return;
        observerTimer = setTimeout(() => {
          observerTimer = null;
          if (!observer.running || runToken !== observerRunToken || activeScreen !== "lesson" || step !== 7) return;
          observeOneStep();
          renderLesson();
          scheduleObserver(runToken);
        }, observer.speed);
      }

      function toggleObserver() {
        if (observer.running) {
          stopObserver();
        } else {
          observer.running = true;
          observerRunToken += 1;
          scheduleObserver(observerRunToken);
        }
        renderLesson();
      }

      app.addEventListener("pointerdown", (event) => {
        const button = event.target.closest?.("#observe-toggle");
        if (!button) return;
        event.preventDefault();
        toggleObserver();
      });
      app.addEventListener("keydown", (event) => {
        if (event.target.id !== "observe-toggle" || !["Enter", " "].includes(event.key)) return;
        event.preventDefault();
        toggleObserver();
      });

      window.addEventListener("keydown", (event) => {
        if (activeScreen !== "lesson" || step !== 4 || event.repeat) return;
        if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(document.activeElement?.tagName)) return;
        const keys = { ArrowUp: 0, w: 0, W: 0, ArrowRight: 1, d: 1, D: 1, ArrowDown: 2, s: 2, S: 2, ArrowLeft: 3, a: 3, A: 3 };
        if (keys[event.key] === undefined) return;
        event.preventDefault();
        moveManually(keys[event.key]);
      });

      function bindLesson() {
        document.querySelectorAll("[data-rl-step]").forEach((button) => button.addEventListener("click", () => {
          const next = Number(button.dataset.rlStep);
          if (next === 11) { startBoss(); return; }
          if (next !== 7) stopObserver();
          step = next; renderLesson();
        }));
        document.querySelectorAll("[data-rl-event='battle']").forEach((button) => button.addEventListener("click", startBattle));
        document.getElementById("rl-references")?.addEventListener("click", openReferences);
        document.getElementById("rl-prev")?.addEventListener("click", () => { stopObserver(); step = Math.max(0, step - 1); renderLesson(); });
        document.getElementById("rl-next")?.addEventListener("click", () => {
          stopObserver();
          if (step === 8) { startBattle(); return; }
          if (step >= 10) { startBoss(); return; }
          step += 1; renderLesson();
        });
        document.querySelectorAll("[data-rl-action]").forEach((button) => button.addEventListener("click", () => {
          moveManually(Number(button.dataset.rlAction));
        }));
        document.getElementById("reset-agent")?.addEventListener("click", () => { agentState = START; manualPath = [START]; manualDirection = ""; actionMessage = "スタートへ戻りました。Q値は変更していません。"; renderLesson(); });
        document.getElementById("update-q-once")?.addEventListener("click", () => {
          const result = engine.transition(START, 0);
          const info = engine.update(START, 0, result);
          updateMessage = `${info.old.toFixed(2)} → ${info.nextValue.toFixed(2)}（報酬 ${info.reward}、次の最大Q ${info.future.toFixed(2)}）`;
          afterMetrics = engine.evaluate(100); renderLesson();
        });
        document.querySelectorAll("[data-train]").forEach((button) => button.addEventListener("click", () => {
          stopObserver(); engine.train(Number(button.dataset.train)); afterMetrics = engine.evaluate(100); resetObserver(); renderLesson();
        }));
        document.querySelectorAll("[data-trap-reward]").forEach((button) => button.addEventListener("click", () => {
          selectedTrapReward = Number(button.dataset.trapReward);
          engine = createEngine({ trap: selectedTrapReward });
          beforeMetrics = engine.evaluate(100); engine.train(300); afterMetrics = engine.evaluate(100); renderLesson();
        }));
        document.getElementById("observe-step")?.addEventListener("click", () => { stopObserver(); observeOneStep(); renderLesson(); });
        document.getElementById("observe-speed")?.addEventListener("change", (event) => {
          observer.speed = Number(event.target.value);
          if (observer.running) {
            if (observerTimer) clearTimeout(observerTimer);
            observerTimer = null;
            observerRunToken += 1;
            scheduleObserver(observerRunToken);
          }
          renderLesson();
        });
        document.getElementById("reset-learning")?.addEventListener("click", () => { engine = createEngine({ trap: selectedTrapReward }); beforeMetrics = engine.evaluate(100); afterMetrics = beforeMetrics; resetObserver(); updateMessage = "Qテーブルと学習回数をリセットしました。"; renderLesson(); });
      }

      function renderLesson() {
        activeScreen = "lesson";
        const lessonKey = content.roadmap[step]?.key || "event";
        app.innerHTML = `<section class="quest-layout rl-layout">${roadmap(false)}<section class="lesson-main"><div class="lesson-topline"><span class="crumb">試練のダンジョン <span>›</span> 強化学習AI</span><button class="text-button" id="rl-references">参考文献・技術補足 ↗</button></div><div class="lesson-content rl-content lesson-${lessonKey}">${lessonContent()}</div><div class="lesson-controls"><button class="secondary-button" id="rl-prev" ${step === 0 ? "disabled" : ""}>← 前の工程</button><div class="control-hint">左の工程を自由に選べます</div><button class="primary-button" id="rl-next">${step >= 10 ? "ボス戦へ進む" : step === 8 ? "ミニバトルへ" : "次の工程へ"} <span>→</span></button></div></section></section>`;
        bindLesson();
      }

      function renderBattle() {
        activeScreen = "battle";
        stopObserver();
        const q = content.battle;
        const correct = battleChoice === q.answer;
        const hp = battleAnswered && correct ? 0 : 1;
        app.innerHTML = `<section class="quest-layout combat-layout rl-combat">${roadmap(true, 8)}<section class="encounter-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>ROUTE BATTLE</small></span></div><span class="encounter-count">寄り道バトル · 単純な報酬合計</span></div><div class="battle-arena"><div class="battle-card"><p class="eyebrow">MINI BATTLE</p><h1>${q.prompt}</h1><p class="battle-instructions">ミニバトル！ ここまで学んだAIの仕組みをクイズで確認しよう！ 正解してモンスターを倒そう！</p><div class="route-choices">${q.choices.map((choice, i) => `<button data-rl-battle="${i}" ${battleAnswered ? "disabled" : ""} class="${battleAnswered && i === q.answer ? "correct-answer" : ""} ${battleAnswered && i === battleChoice && i !== q.answer ? "wrong-answer" : ""}">${choice}</button>`).join("")}</div>${battleAnswered ? `<div class="battle-feedback ${correct ? "feedback-good" : "feedback-review"}"><strong>${correct ? "正解！報酬計算の剣がヒット！" : "おしい！計算を確認しよう"}</strong><span>${q.explanation}</span><button class="primary-button" id="rl-battle-next">工程10へ進む →</button></div>` : ""}</div><div class="enemy-stage rl-enemy-stage"><p class="battle-location">計算の間 · ごうけいミミックが現れた</p><div class="mimic ${battleAnswered ? (correct ? "enemy-hit" : "enemy-dodge") : ""}" aria-label="宝箱の姿をしたミミック"><span>▣</span><i></i></div><div class="enemy-name">ごうけいミミック</div><div class="hp-line"><span>ENEMY HP</span><b>${hp} / 1</b></div><div class="hp-track"><span class="${correct ? "hp-damaged" : ""}" style="width:${hp * 100}%"></span></div></div></div><div class="combat-skip"><span>ここでは割引将来報酬やQ値ではなく、単純な合計を比べます</span><button class="skip-button" id="rl-battle-skip">戦闘をスキップ</button></div>${battleAnswered ? `<div class="combat-result-flash ${correct ? "is-critical" : "is-miss"}"><strong>${correct ? "正解！" : "おしい！"}</strong><span>${correct ? "CRITICAL!" : "MISS"}</span></div>` : ""}</section></section>`;
        if (!battleOrder.length) battleOrder = shuffleChoices(q.choices.length);
        arrangeChoices("[data-rl-battle]", "data-rl-battle", battleOrder);
        document.querySelector(".battle-card .route-choices")?.insertAdjacentHTML("afterend", hintBox(q.hint));
        document.querySelectorAll("[data-rl-battle]").forEach((button) => button.addEventListener("click", () => { battleChoice = Number(button.dataset.rlBattle); battleAnswered = true; renderBattle(); }));
        const go = () => { step = 9; navigate("lesson"); };
        document.getElementById("rl-battle-next")?.addEventListener("click", go);
        document.getElementById("rl-battle-skip").addEventListener("click", go);
        if (battleAnswered) setTimeout(() => showBattleReview({ correct, selected: q.choices[battleChoice], answer: q.choices[q.answer], explanation: q.explanation, buttonText: "OK・工程10へ", onContinue: go }), 1020);
      }

      function startBoss() { stopObserver(); bossIndex = 0; bossScore = 0; bossAnswered = false; bossChoice = -1; bossOrder = shuffleChoices(content.bossQuestions[0].choices.length); skippedBoss = false; transition({ boss: true, stage: "試練のダンジョン · 最深部" }, () => navigate("boss")); }
      function renderBoss() {
        activeScreen = "boss";
        stopObserver();
        const q = content.bossQuestions[bossIndex];
        const hit = bossAnswered && bossChoice === q.answer;
        const hp = 3 - bossScore;
        app.innerHTML = `<section class="quest-layout combat-layout rl-combat">${roadmap(true, 11)}<section class="boss-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>FINAL BATTLE</small></span></div><span class="encounter-count">最終ボス · 全3問</span></div><div class="boss-arena"><div class="boss-question-panel"><div class="boss-question-top"><p class="eyebrow">問題 ${bossIndex + 1} / 3</p><div class="boss-progress"><span style="width:${((bossIndex + 1) / 3) * 100}%"></span></div></div><h1>${q.prompt}</h1><div class="boss-options">${q.choices.map((choice, i) => `<button data-rl-boss="${i}" ${bossAnswered ? "disabled" : ""} class="${bossAnswered && i === q.answer ? "correct-answer" : ""} ${bossAnswered && i === bossChoice && i !== q.answer ? "wrong-answer" : ""}"><span>${String.fromCharCode(65 + i)}</span>${choice}</button>`).join("")}</div>${bossAnswered ? `<div class="boss-feedback ${hit ? "feedback-good" : "feedback-review"}"><strong>${hit ? "正解！ゴーレムにヒット！" : "おしい！正解を確認しよう"}</strong><span>${q.explanation}</span><button class="primary-button" id="rl-boss-next">${bossIndex === 2 ? "結果を見る" : "次の問題へ"} →</button></div>` : ""}</div><div class="boss-visual rl-boss-visual"><p class="battle-location">試練の最深部 · むげんループゴーレム</p><div class="rl-golem ${bossAnswered ? (hit ? "boss-hit" : "boss-dodge") : ""}" aria-label="石造りのゴーレム"><span>Q</span><i></i><i></i></div><h2>むげんループゴーレム</h2><p>学んだ仕組みでループを止めよう</p><div class="hp-line"><span>BOSS HP</span><b>${hp} / 3</b></div><div class="hp-track boss-hp-track"><span style="width:${(hp / 3) * 100}%"></span></div></div></div><div class="combat-skip"><span>スキップ時は勝敗を付けず、まとめへ進みます</span><button class="skip-button" id="rl-boss-skip">ボス戦をスキップ</button></div>${bossAnswered ? `<div class="combat-result-flash ${hit ? "is-critical" : "is-miss"}"><strong>${hit ? "正解！" : "おしい！"}</strong><span>${hit ? "CRITICAL!" : "MISS"}</span></div>` : ""}</section></section>`;
        if (!bossOrder.length) bossOrder = shuffleChoices(q.choices.length);
        arrangeChoices("[data-rl-boss]", "data-rl-boss", bossOrder, true);
        document.querySelector(".boss-question-panel .boss-options")?.insertAdjacentHTML("afterend", hintBox(q.hint));
        document.querySelectorAll("[data-rl-boss]").forEach((button) => button.addEventListener("click", () => { bossChoice = Number(button.dataset.rlBoss); bossAnswered = true; if (bossChoice === q.answer) bossScore += 1; renderBoss(); }));
        document.getElementById("rl-boss-next")?.addEventListener("click", advanceBoss);
        document.getElementById("rl-boss-skip").addEventListener("click", () => { skippedBoss = true; bossAnswered = false; navigate("result"); });
        if (bossAnswered) setTimeout(advanceBoss, 950);
      }
      function advanceBoss() { if (!bossAnswered || document.querySelector(".battle-review-overlay")) return; if (bossIndex < 2) { bossIndex += 1; bossAnswered = false; bossChoice = -1; bossOrder = shuffleChoices(content.bossQuestions[bossIndex].choices.length); renderBoss(); } else showBossReview({ score: bossScore, questions: content.bossQuestions, onContinue: () => navigate("result") }); }

      function renderResult() {
        activeScreen = "result";
        stopObserver();
        const outcome = skippedBoss ? "ボス戦をスキップしました" : bossScore === 3 ? "完全勝利！" : bossScore === 2 ? "勝利！" : "敗北 — 学びは続く";
        app.innerHTML = `<section class="result-screen"><div class="result-hero"><span class="result-rune">${bossScore >= 2 ? "★" : "◇"}</span><p class="eyebrow">QUEST COMPLETE</p><h1>${outcome}</h1><p>${skippedBoss ? "勝敗なしで、強化学習AI編を振り返ります。" : `${bossScore} / 3 問正解`}</p></div><div class="result-summary"><div class="result-summary-head"><div><p class="eyebrow">WHAT YOU DISCOVERED</p><h2>試練のダンジョンで学んだこと</h2></div><span class="score-seal">${skippedBoss ? "—" : `${bossScore}/3`}</span></div><ul class="takeaways"><li><span>01</span><p>状態・行動・報酬を使い、AIが試行錯誤から方策を改善しました。</p></li><li><span>02</span><p>Q-learningは、今の報酬と移動先で期待できる報酬からQ値を更新しました。</p></li><li><span>03</span><p>ε-greedyは、よい行動の活用と新しい行動の探索を使い分けました。</p></li></ul><details class="answer-review"><summary>3問の正答と解説を見る</summary><ol>${content.bossQuestions.map((q) => `<li><strong>${q.choices[q.answer]}</strong><span>${q.explanation}</span></li>`).join("")}</ol></details><p class="result-caveat">この教材は表形式Q-learningの小さなグリッド例です。深層強化学習ではありません。</p><div class="result-actions"><button class="primary-button" id="rl-home">ホームへ戻る ⌂</button><button class="text-button" id="rl-result-references">参考文献を見る</button></div></div></section>`;
        document.getElementById("rl-home").addEventListener("click", resetHome);
        document.getElementById("rl-result-references").addEventListener("click", openReferences);
      }

      function render(screen) {
        if (screen === "lesson") renderLesson();
        else if (screen === "battle") renderBattle();
        else if (screen === "boss") renderBoss();
        else if (screen === "result") renderResult();
      }
      return { reset, render, createEngine };
    },
    createEngine
  };
})();

(function () {
  "use strict";

  const app = document.getElementById("app");
  const homeButton = document.getElementById("home-button");
  const refDialog = document.getElementById("references-dialog");
  const roadmap = window.AIQuestContent.roadmap;
  const material = window.AIQuestContent;
  const chat = { user: material.dialogue.question, assistant: material.dialogue.answer, followupUser: material.dialogue.followupQuestion, followupAssistant: material.dialogue.followupAnswer };
  const state = { screen: "home", theme: "conversation", homeTopic: "conversation", step: 0, battleAnswered: false, battleCorrect: false, battleChoice: -1, battleOrder: [], bossIndex: 0, bossScore: 0, bossAnswered: false, bossChoice: -1, bossOrder: [], skippedBoss: false, attention: "", continuation: "", ranking: "", tokenIndex: -1, generatedCount: 0 };
  let rlController;
  let imageController;
  let drivingController;
  let phaseTimer = null;
  let phaseSwapTimer = null;
  let phaseOpenTimer = null;

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const shuffleChoices = (length) => {
    const order = Array.from({ length }, (_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [order[index], order[target]] = [order[target], order[index]];
    }
    return order;
  };
  const hintBox = (hint) => `<details class="battle-hint"><summary>ヒントを見る</summary><p>${escapeHtml(hint)}</p></details>`;
  const showBattleReview = ({ correct, selected, answer, explanation, buttonText = "OK・次へ", onContinue }) => {
    document.querySelector(".battle-review-overlay")?.remove();
    document.querySelector(".battle-feedback")?.remove();
    const overlay = document.createElement("div");
    overlay.className = `battle-review-overlay ${correct ? "review-correct" : "review-wrong"}`;
    overlay.innerHTML = `<section class="battle-review-panel" role="dialog" aria-modal="true" aria-labelledby="battle-review-title"><p class="eyebrow">BATTLE RESULT</p><h2 id="battle-review-title">${correct ? "正解！" : "おしい！"}</h2><div class="review-answer-grid"><p><small>選んだ答え</small><strong>${escapeHtml(selected)}</strong></p>${correct ? "" : `<p><small>正しい答え</small><strong>${escapeHtml(answer)}</strong></p>`}</div><p class="review-explanation">${escapeHtml(explanation)}</p><button class="primary-button" type="button">${escapeHtml(buttonText)} →</button></section>`;
    document.querySelector(".combat-layout")?.append(overlay);
    requestAnimationFrame(() => overlay.classList.add("is-visible"));
    const button = overlay.querySelector("button");
    button.addEventListener("click", onContinue);
    button.focus();
  };
  const showBossReview = ({ score, questions, buttonText = "クエスト結果へ", onContinue }) => {
    document.querySelector(".battle-review-overlay")?.remove();
    const outcome = score === 3 ? "完全勝利！" : score === 2 ? "勝利！" : "戦いを振り返ろう";
    const overlay = document.createElement("div");
    overlay.className = "battle-review-overlay boss-review-overlay";
    overlay.innerHTML = `<section class="battle-review-panel boss-review-panel" role="dialog" aria-modal="true" aria-labelledby="boss-review-title"><p class="eyebrow">FINAL BATTLE RESULT</p><h2 id="boss-review-title">${outcome}</h2><p class="boss-review-score">${score} / 3 問正解</p><ol>${questions.map((q, index) => `<li><span>${index + 1}</span><div><strong>${escapeHtml(q.choices[q.answer])}</strong><p>${escapeHtml(q.explanation)}</p></div></li>`).join("")}</ol><button class="primary-button" type="button">${escapeHtml(buttonText)} →</button></section>`;
    document.querySelector(".combat-layout")?.append(overlay);
    requestAnimationFrame(() => overlay.classList.add("is-visible"));
    const button = overlay.querySelector("button");
    button.addEventListener("click", onContinue);
    button.focus();
  };
  const arrangeChoices = (selector, attribute, order, relabel = false) => {
    const buttons = order.map((choiceIndex) => document.querySelector(`${selector}[${attribute}="${choiceIndex}"]`)).filter(Boolean);
    const parent = buttons[0]?.parentElement;
    const current = parent ? [...parent.querySelectorAll(selector)] : [];
    if (parent && buttons.some((button, position) => current[position] !== button)) buttons.forEach((button) => parent.append(button));
    buttons.forEach((button, position) => {
      if (relabel) {
        const label = String.fromCharCode(65 + position);
        const badge = button.querySelector("span");
        if (badge && badge.textContent !== label) badge.textContent = label;
      }
    });
  };
  const clearBattlePhase = () => {
    if (phaseTimer) clearTimeout(phaseTimer);
    if (phaseSwapTimer) clearTimeout(phaseSwapTimer);
    if (phaseOpenTimer) clearTimeout(phaseOpenTimer);
    phaseTimer = null;
    phaseSwapTimer = null;
    phaseOpenTimer = null;
    document.querySelector(".battle-phase-transition")?.remove();
    document.body.classList.remove("phase-transition-mode");
  };
  const showBattlePhase = ({ boss = false, stage = "", enemy = "敵が現れた！" }, next) => {
    clearBattlePhase();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const overlay = document.createElement("section");
    overlay.className = `battle-phase-transition ${boss ? "is-boss" : "is-mini"}`;
    overlay.tabIndex = -1;
    overlay.setAttribute("aria-live", "assertive");
    overlay.setAttribute("aria-label", `${boss ? "ボス戦" : "ミニバトル"}へ移ります`);
    overlay.innerHTML = `<div class="phase-door phase-door-left" aria-hidden="true"></div><div class="phase-door phase-door-right" aria-hidden="true"></div><div class="phase-speed-lines" aria-hidden="true"></div><div class="phase-center"><div class="phase-emblem" aria-hidden="true">${boss ? "♛" : "⚔"}</div><p>${boss ? "FINAL BATTLE" : "BATTLE PHASE"}</p><h1>${boss ? "最終決戦が始まる！" : enemy}</h1><span>${stage}</span></div></section>`;
    document.body.classList.add("phase-transition-mode");
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("is-closing"));
    overlay.focus({ preventScroll: true });
    phaseSwapTimer = setTimeout(() => {
      phaseSwapTimer = null;
      overlay.classList.add("is-sealed");
      next();
    }, reducedMotion ? 60 : 950);
    phaseOpenTimer = setTimeout(() => {
      phaseOpenTimer = null;
      overlay.classList.add("is-opening");
    }, reducedMotion ? 160 : 1750);
    phaseTimer = setTimeout(() => {
      clearBattlePhase();
      app.focus({ preventScroll: true });
    }, reducedMotion ? 320 : 2800);
  };
  const setScreen = (screen) => {
    state.screen = screen;
    document.body.classList.toggle("combat-mode", screen === "battle" || screen === "boss");
    homeButton.hidden = screen === "home";
    render();
    app.focus({ preventScroll: true });
  };
  const reset = () => {
    clearBattlePhase();
    Object.assign(state, { screen: "home", theme: "conversation", homeTopic: "conversation", step: 0, battleAnswered: false, battleCorrect: false, battleChoice: -1, battleOrder: [], bossIndex: 0, bossScore: 0, bossAnswered: false, bossChoice: -1, bossOrder: [], skippedBoss: false, attention: "", continuation: "", ranking: "", tokenIndex: -1, generatedCount: 0 });
    rlController?.reset();
    imageController?.reset();
    drivingController?.reset();
    setScreen("home");
  };

  document.getElementById("home-button").addEventListener("click", reset);
  document.getElementById("references-button").addEventListener("click", () => refDialog.showModal());
  document.getElementById("close-references").addEventListener("click", () => refDialog.close());
  refDialog.addEventListener("click", (event) => { if (event.target === refDialog) refDialog.close(); });

  function render() {
    if (state.screen === "home") renderHome();
    else if (state.theme === "reinforcement") rlController.render(state.screen);
    else if (state.theme === "image") imageController.render(state.screen);
    else if (state.theme === "driving") drivingController.render(state.screen);
    else if (state.screen === "lesson") renderLesson();
    else if (state.screen === "battle") renderBattle();
    else if (state.screen === "boss") renderBoss();
    else if (state.screen === "result") renderResult();
  }

  function stageArt(topicId) {
    const scenes = {
      conversation: `<svg viewBox="0 0 760 360" aria-hidden="true"><defs><linearGradient id="forestSky" x2="0" y2="1"><stop stop-color="#173b48"/><stop offset="1" stop-color="#86a276"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="7"/></filter></defs><rect width="760" height="360" fill="url(#forestSky)"/><circle cx="590" cy="74" r="42" fill="#f4d994" opacity=".8"/><path d="M0 296Q150 218 300 290T760 264V360H0Z" fill="#173e36"/><g fill="#14372f"><path d="m70 296 54-176 54 176Z"/><path d="m158 310 66-222 66 222Z"/><path d="m568 307 66-213 66 213Z"/></g><path d="M300 360 350 150h96l54 210" fill="#b9a773" opacity=".62"/><path d="M345 285V170q0-62 53-62t53 62v115" fill="#17322f" stroke="#d5c284" stroke-width="12"/><g fill="#f5d486" font-family="serif" font-size="32"><text x="88" y="100">A</text><text x="256" y="93">あ</text><text x="520" y="137">語</text><text x="676" y="78">?</text></g><g fill="#f6dc92"><circle cx="215" cy="160" r="4"/><circle cx="527" cy="82" r="5"/><circle cx="485" cy="194" r="4"/></g></svg>`,
      image: `<svg viewBox="0 0 760 360" aria-hidden="true"><defs><linearGradient id="forgeSky" x2="1" y2="1"><stop stop-color="#3b294d"/><stop offset="1" stop-color="#9a625e"/></linearGradient></defs><rect width="760" height="360" fill="url(#forgeSky)"/><path d="M0 300 120 180 220 250 330 130 440 260 585 150 760 285V360H0Z" fill="#2f2b3c"/><rect x="248" y="62" width="264" height="226" rx="12" fill="#e9dcc0" stroke="#f2c879" stroke-width="9"/><path d="m282 245 58-91 45 56 36-39 61 74Z" fill="#669f89"/><circle cx="427" cy="122" r="27" fill="#e7a65e"/><g fill="#f4cf82"><circle cx="138" cy="83" r="8"/><circle cx="623" cy="92" r="6"/><path d="m105 126 7 18 18 7-18 7-7 18-7-18-18-7 18-7Zm520 47 6 15 15 6-15 6-6 15-6-15-15-6 15-6Z"/></g><path d="m162 302 64-154 17 8-48 161" fill="#c98564"/><ellipse cx="172" cy="310" rx="54" ry="16" fill="#d7ad6d"/></svg>`,
      driving: `<svg viewBox="0 0 760 360" aria-hidden="true"><defs><linearGradient id="roadSky" x2="0" y2="1"><stop stop-color="#173d55"/><stop offset="1" stop-color="#73999b"/></linearGradient></defs><rect width="760" height="360" fill="url(#roadSky)"/><g fill="#254e59"><rect x="40" y="130" width="108" height="150"/><rect x="165" y="88" width="126" height="192"/><rect x="590" y="110" width="120" height="170"/></g><path d="m250 360 105-220h70l105 220Z" fill="#26343d"/><path d="M390 166v46m0 31v46m0 30v41" stroke="#f1d98b" stroke-width="9"/><g transform="translate(322 235)"><path d="m0 52 18-48h100l27 48v40H0Z" fill="#89c5bd" stroke="#d6eee2" stroke-width="6"/><circle cx="30" cy="92" r="17" fill="#18282e"/><circle cx="115" cy="92" r="17" fill="#18282e"/><path d="M28 49h86L97 17H45Z" fill="#20495a"/></g><g fill="none" stroke="#9ee4dc" stroke-width="4" opacity=".8"><path d="M394 251q-72-57-142-6"/><path d="M394 251q87-69 172-2"/><path d="M394 251q0-111 0-151"/></g><g fill="#b3eee5"><circle cx="250" cy="246" r="6"/><circle cx="566" cy="249" r="6"/><circle cx="394" cy="100" r="6"/></g></svg>`
    };
    if (topicId === "reinforcement") return `<svg viewBox="0 0 760 360" aria-hidden="true"><defs><linearGradient id="dungeonSky" x2="0" y2="1"><stop stop-color="#292842"/><stop offset="1" stop-color="#5d674f"/></linearGradient></defs><rect width="760" height="360" fill="url(#dungeonSky)"/><g fill="#3b3b4c" stroke="#7e806d" stroke-width="4"><path d="M0 50h170v80H90v82H0Zm760 0H590v80h80v82h90Z"/><path d="M0 300h760v60H0Z"/></g><path d="M105 318 222 116h318l115 202Z" fill="#34343d" stroke="#9b8f68" stroke-width="8"/><path d="M377 292V126M246 211h264" stroke="#645c54" stroke-width="5"/><g transform="translate(184 235)"><rect width="82" height="67" rx="15" fill="#8fc6ae" stroke="#d9edbd" stroke-width="6"/><circle cx="25" cy="28" r="7" fill="#18352f"/><circle cx="58" cy="28" r="7" fill="#18352f"/><text x="41" y="57" fill="#18352f" font-size="20" text-anchor="middle">AI</text></g><g transform="translate(512 116)"><path d="M0 32h106v75H0Z" fill="#b47c43" stroke="#f0c875" stroke-width="7"/><path d="M0 32 18 0h70l18 32" fill="#d29b52" stroke="#f0c875" stroke-width="7"/><circle cx="53" cy="66" r="9" fill="#f3d88f"/></g><g fill="#d66d67"><path d="m400 244 18-34 18 34-18 12Z"/><path d="m310 165 18-34 18 34-18 12Z"/></g><path d="M273 268q88-82 212-105" fill="none" stroke="#f0cf75" stroke-width="7" stroke-dasharray="16 13"/><text x="376" y="82" fill="#f2d58d" font-size="30" text-anchor="middle">試して、学んで、宝箱へ</text></svg>`;
    return scenes[topicId] || scenes.conversation;
  }

  function roadmapAside(activeIndex, locked = false) {
    const nav = roadmap.map((item, index) => `<button class="roadmap-item ${index === activeIndex ? "current" : ""} ${item.kind === "battle" ? "roadmap-battle" : ""} ${item.kind === "boss" ? "roadmap-boss" : ""}" type="button" ${locked ? "disabled" : `data-step="${index}"`}><span class="roadmap-number">${item.kind === "battle" ? "⚔" : item.kind === "boss" ? "♛" : index === 0 ? "00" : String(roadmap.slice(1, index + 1).filter((entry) => entry.kind === "learn").length).padStart(2, "0")}</span><span>${escapeHtml(item.title)}</span></button>`).join("");
    return `<aside class="roadmap-panel ${locked ? "combat-roadmap" : ""}" aria-label="学習ロードマップ"><div class="roadmap-header"><p class="eyebrow">QUEST 01</p><h2>ことばの森</h2><p>会話AIのしくみをたどる</p></div><div class="progress-wrap"><div class="progress-label"><span>冒険のロードマップ</span><span>${activeIndex + 1} / ${roadmap.length}</span></div><div class="progress-track"><span style="width:${((activeIndex + 1) / roadmap.length) * 100}%"></span></div></div><nav class="roadmap-list">${nav}</nav><div class="roadmap-bottom"><span class="party-dot">${locked ? "⚔" : "✦"}</span><span><strong>${locked ? "戦闘中" : "案内人のヒント"}</strong><small>${locked ? "誤操作防止のため工程移動を一時停止中" : "好きな工程を選んで見られます"}</small></span></div></aside>`;
  }

  function startConversationBoss() {
    state.bossIndex = 0;
    state.bossScore = 0;
    state.bossAnswered = false;
    state.bossChoice = -1;
    state.bossOrder = shuffleChoices(material.bossQuestions[0].choices.length);
    state.skippedBoss = false;
    showBattlePhase({ boss: true, stage: "ことばの森 · 最深部" }, () => setScreen("boss"));
  }

  function startConversationBattle() {
    state.battleAnswered = false;
    state.battleCorrect = false;
    state.battleChoice = -1;
    state.battleOrder = shuffleChoices(material.skirmish.choices.length);
    showBattlePhase({ stage: "ことばの森", enemy: "ことばスライムが現れた！" }, () => setScreen("battle"));
  }

  function renderHome() {
    document.querySelector(".topbar .brand small").textContent = "AI学習アドベンチャー";
    app.innerHTML = `
      <section class="home-screen">
        <div class="home-copy">
          <p class="eyebrow">WELCOME, EXPLORER</p>
          <h1>AIのふしぎを、<br><em>冒険しながら</em>解き明かそう。</h1>
          <p class="home-lead">AI QUESTは、普段使っているAIがどのように情報を受け取り、答えを出しているのかを、ゲーム感覚で学べる体験型教材です。</p>
          <div class="home-facts"><span>⌁ 工程を自由に見られる</span><span>◈ 戦闘はいつでもスキップ</span><span>▣ 通信・保存なし</span></div>
          <button class="primary-button start-button" id="start-quest">冒険をはじめる <span aria-hidden="true">→</span></button>
          <p class="scope-caption">会話AI・強化学習AI・画像生成AI・自動運転AIの4つの世界を冒険しながら学ぼう。</p>
        </div>
        <div class="home-art topic-conversation" role="img" aria-label="会話AIの森のイメージ">
          <div class="stage-art-canvas">${stageArt("conversation")}</div>
          <div class="art-label"><span class="tiny-label">THE FIRST QUEST</span><strong>会話AIの森</strong><small>会話AIのしくみをたどる</small></div>
        </div>
        <div class="world-select">
          <div class="section-heading"><div><p class="eyebrow">CHOOSE YOUR ADVENTURE</p><h2>冒険の行き先</h2></div><span class="world-guidance"><b>気になるテーマをひとつ選ぼう</b><small>体験時間の目安：約10分</small></span></div>
          <div class="world-map">
            <div class="map-trail" aria-hidden="true"></div>
            <div class="world-cards">
            <button class="world-card active-world map-conversation selected-world" data-topic="conversation" id="world-conversation" type="button">
              <span class="world-icon conversation-icon" aria-hidden="true">〽</span><span class="world-meta">QUEST 01 <b>公開中</b></span><strong>会話AIの森</strong><span class="world-subtitle">AIが質問の言葉を受け取り、返事を作る仕組みを学ぼう。</span><span class="world-enter">冒険へ進む <span aria-hidden="true">↗</span></span>
            </button>
            <button class="world-card active-world map-reinforcement" data-topic="reinforcement" type="button" aria-label="AIの訓練場、公開中">
              <span class="world-icon reinforcement-icon" aria-hidden="true">⚔</span><span class="world-meta">QUEST 02 <b>公開中</b></span><strong>AIの訓練場</strong><span class="world-subtitle">AIが何度も挑戦し、もらった点数を手がかりに行動を学ぶ仕組みを知ろう。</span><span class="world-enter">冒険へ進む <span aria-hidden="true">↗</span></span>
            </button>
            <button class="world-card active-world map-image" data-topic="image" type="button" aria-label="画像生成AIのアトリエ、公開中">
              <span class="world-icon create-icon" aria-hidden="true">✳</span><span class="world-meta">QUEST 03 <b>公開中</b></span><strong>画像生成AIのアトリエ</strong><span class="world-subtitle">入力した言葉を手がかりに、AIが画像を作る仕組みを学ぼう。</span><span class="world-enter">冒険へ進む <span aria-hidden="true">↗</span></span>
            </button>
            <button class="world-card active-world map-driving" data-topic="driving" type="button" aria-label="自動運転AIの街、公開中">
              <span class="world-icon road-icon" aria-hidden="true">⌁</span><span class="world-meta">QUEST 04 <b>公開中</b></span><strong>自動運転AIの街</strong><span class="world-subtitle">AIが周りの様子を調べ、安全に走るための判断をする仕組みを学ぼう。</span><span class="world-enter">冒険へ進む <span aria-hidden="true">↗</span></span>
            </button>
            </div>
          </div>
        </div>
      </section>`;
    const chooseTopic = (id) => {
      const topic = material.topics.find((item) => item.id === id);
      state.homeTopic = id;
      document.querySelectorAll(".world-card").forEach((card) => card.classList.toggle("selected-world", card.dataset.topic === id));
      const title = document.querySelector(".art-label strong");
      const subtitle = document.querySelector(".art-label small");
      const eyebrow = document.querySelector(".art-label .tiny-label");
      if (title) title.textContent = document.querySelector(`[data-topic="${id}"] > strong`).textContent;
      if (subtitle) subtitle.textContent = topic.active ? topic.subtitle : "このエリアは準備中です";
      if (eyebrow) eyebrow.textContent = topic.status.toUpperCase();
      const art = document.querySelector(".home-art");
      const canvas = document.querySelector(".stage-art-canvas");
      if (art && canvas) {
        art.className = `home-art topic-${id} art-switching`;
        art.setAttribute("aria-label", `${title.textContent}のイメージ`);
        canvas.innerHTML = stageArt(id);
        requestAnimationFrame(() => art.classList.remove("art-switching"));
      }
      const start = document.getElementById("start-quest");
      start.disabled = !topic.active;
      start.textContent = topic.active ? "冒険をはじめる →" : "準備中";
    };
    const startSelectedQuest = () => {
      if (!material.topics.find((item) => item.id === state.homeTopic)?.active) return;
      state.theme = state.homeTopic;
      document.querySelector(".topbar .brand small").textContent = material.topics.find((item) => item.id === state.theme).title;
      if (state.theme === "reinforcement") rlController.reset();
      if (state.theme === "image") imageController.reset();
      if (state.theme === "driving") drivingController.reset();
      setScreen("lesson");
    };
    document.getElementById("start-quest").addEventListener("click", startSelectedQuest);
    document.querySelectorAll(".world-card").forEach((card) => {
      card.addEventListener("pointerenter", () => chooseTopic(card.dataset.topic));
      card.addEventListener("focus", () => chooseTopic(card.dataset.topic));
      card.addEventListener("click", () => {
        chooseTopic(card.dataset.topic);
        if (material.topics.find((item) => item.id === card.dataset.topic)?.active) startSelectedQuest();
      });
    });
  }

  function renderLesson() {
    const current = roadmap[state.step];
    app.innerHTML = `
      <section class="quest-layout">
        ${roadmapAside(state.step)}
        <section class="lesson-main" aria-label="学習内容">
          <div class="lesson-topline"><span class="crumb">ことばの森 <span>›</span> 学習</span><button class="text-button" id="open-references-inline" type="button">参考文献・技術補足 ↗</button></div>
          <div class="lesson-content lesson-${escapeHtml(current.key || "event")}">${stepContent(state.step)}</div>
          <div class="lesson-controls"><button class="secondary-button" id="previous-step" type="button" ${state.step === 0 ? "disabled" : ""}>← 前の工程</button><div class="control-hint">工程は左の一覧から自由に選べます</div>${state.step === roadmap.length - 1 ? '<button class="primary-button" id="go-boss">ボス戦へ進む <span aria-hidden="true">→</span></button>' : `<button class="primary-button" id="next-step">次の工程へ <span aria-hidden="true">→</span></button>`}</div>
        </section>
      </section>`;
    document.querySelectorAll("[data-step]").forEach((button) => button.addEventListener("click", () => {
      const next = Number(button.dataset.step);
      if (roadmap[next].kind === "battle") startConversationBattle();
      else if (roadmap[next].kind === "boss") startConversationBoss();
      else { state.step = next; render(); }
    }));
    document.getElementById("open-references-inline").addEventListener("click", () => refDialog.showModal());
    document.getElementById("previous-step").addEventListener("click", () => {
      const previous = Math.max(0, state.step - 1);
      if (roadmap[previous].kind === "battle") startConversationBattle();
      else { state.step = previous; render(); }
    });
    const nextButton = document.getElementById("next-step");
    if (nextButton) nextButton.addEventListener("click", () => { state.step = Math.min(roadmap.length - 1, state.step + 1); if (roadmap[state.step].kind === "battle") startConversationBattle(); else if (roadmap[state.step].kind === "boss") startConversationBoss(); else render(); });
    const bossButton = document.getElementById("go-boss");
    if (bossButton) bossButton.addEventListener("click", startConversationBoss);
    bindStepInteractions();
  }

  function stepContent(step) {
    const stage = roadmap[step];
    const shared = sharedConversation();
    const heading = (number, title, lead) => `<div class="stage-heading"><div><p class="eyebrow">${number} / 推論の流れ</p><h1>${title}</h1><p>${lead}</p></div></div>`;
    const chip = (text, i) => `<button type="button" class="token-chip ${state.tokenIndex === i ? "selected" : ""}" data-input-token="${i}">${escapeHtml(text)}</button>`;
    const pieces = material.inputPieces;
    const views = {
      overview: `${heading("00", "全体像：会話AIはどうやって返事を作るの？", "質問を受け取ってから回答を届けるまで、Decoder-only Transformerによる推論の流れを先に見渡します。")}<div class="conversation-overview-flow"><div><b>1</b><span>質問を受け取る</span></div><i>→</i><div><b>2</b><span>トークンに分ける</span></div><i>→</i><div><b>3</b><span>数値表現に変える</span></div><i>→</i><div><b>4</b><span>Transformerで<br>文脈を処理</span></div><i>→</i><div><b>5</b><span>次のトークンを予測</span></div><i>↻</i><div><b>6</b><span>生成を繰り返す</span></div><i>→</i><div><b>7</b><span>回答を届ける</span></div></div><div class="overview-transformer-note"><span>Decoder-only Transformer</span><p>入力より前にあるトークンを手がかりに処理し、次のトークンを1つずつ予測します。生成したトークンを文脈に加え、回答が完成するまで繰り返します。</p></div><div class="note-box"><strong>この図は推論時の全体像</strong><p>モデルを学習させる工程ではなく、学習済みのGPT-3系モデルが入力から文章を生成する流れを模式的に示しています。</p></div>`,
      arrival: `${heading("01", "AIに質問が届く", "まずはいつものチャットから。AIはこの返事をどうやって作るのでしょう？")}<div class="lesson-hero-grid">${shared}<div class="process-portal" aria-label="質問がAIへ届く模式図"><span class="portal-user">あなた</span><i>質問</i><b>→</b><span class="portal-ai">AI</span><i>返事を生成</i></div></div><div class="note-box"><strong>ここから探検</strong><p>画面の返事は完成例です。このあと、入力を受け取って返事を作る処理を順番にたどります。</p></div>`,
      tokenize: `${heading("02", "文章をトークンに分ける", "AIは入力文を、トークンという小さな処理単位に分けます。")}<div class="visual-process token-visual"><div class="raw-sentence">${escapeHtml(chat.user)}</div><b class="flow-arrow">↓ 小さな単位へ分割</b><div class="token-chips">${pieces.map(chip).join("")}</div><div class="token-scan" aria-hidden="true"></div></div><div class="interactive-card compact-card"><h2>質問のトークンを押してみよう</h2><p class="interaction-feedback">${state.tokenIndex < 0 ? "チップを押すと、質問の一部分を選べます。" : `選んだ部分：${escapeHtml(pieces[state.tokenIndex])}`}</p></div><div class="note-box"><strong>トークンとは？</strong><p>モデルが文章を処理するときの小さな単位です。単語ぴったりとは限らず、単語の一部や記号などで分かれることもあります。ここでの区切りは模式例で、GPT-3の実際の分割結果ではありません。</p></div>`,
      numbers: `${heading("03", "トークンを数字に変える", "トークンはIDで示され、モデルの計算に使う数値表現へ変換されます。")}<div class="visual-process embedding-visual"><div class="token-chips">${pieces.map(chip).join("")}</div><div class="conversion-arrow">選択したトークンを数値表現へ <b>↓</b></div><div class="number-panels"><p><b>トークンID</b><span>${state.tokenIndex < 0 ? "例: 1042" : `例: ${1042 + state.tokenIndex * 317}`}</span><small>辞書の番号（模式値）</small></p><p class="vector-card"><b>Embedding</b><span><i style="--v:72%"></i><i style="--v:35%"></i><i style="--v:88%"></i><i style="--v:54%"></i></span><small>数値の並び（模式値）</small></p><p><b>位置情報</b><span>${state.tokenIndex < 0 ? "位置 0〜6" : `位置 ${state.tokenIndex}`}</span><small>文の中の並び順</small></p></div></div><div class="note-box"><strong>区別しよう</strong><p>IDは番号、Embeddingは計算に使う数値の並びです。位置情報は、トークンの順番をモデルが扱う手がかりです。数値は説明用で、GPT-3の実データではありません。</p></div>`,
      attention: `${heading("04", "ことば同士の関係を調べる", "Self-Attention（自己注意）は、文脈の中で他のトークンの情報を取り込む計算です。")}<div class="visual-process attention-visual"><svg viewBox="0 0 900 250" aria-hidden="true"><defs><linearGradient id="link" x2="1"><stop stop-color="#efc779"/><stop offset="1" stop-color="#98ddb8"/></linearGradient></defs><path d="M130 92Q420 8 750 90M130 92Q430 230 750 90M330 92Q520 20 750 90" fill="none" stroke="url(#link)" stroke-width="8" opacity=".72"/><g fill="#21483e" stroke="#98ddb8" stroke-width="3"><rect x="40" y="55" width="180" height="74" rx="16"/><rect x="260" y="55" width="180" height="74" rx="16"/><rect x="680" y="55" width="180" height="74" rx="16"/></g><g fill="#f4f2e8" font-size="27" text-anchor="middle"><text x="130" y="100">雨が降りそう</text><text x="350" y="100">遠足</text><text x="770" y="100">雨具を用意</text></g></svg><div class="attention-words"><button data-attention="weather">雨が降りそう</button><button data-attention="trip">遠足</button><button data-attention="need">何を持っていく</button></div><p class="clue-result" id="clue-result" aria-live="polite">手がかりを選ぶと、返事との関係を説明します。</p></div><div class="note-box"><strong>模式図の注意</strong><p>線は説明用で、実際のAttention重みではありません。Attentionは単純なキーワード検索や、人間と同じ意味理解を表すものではありません。</p></div>`,
      layers: `${heading("05", "AI内部で情報を処理する", "GPT-3はデコーダー型Transformerを使い、複数の層を重ねて処理します。")}${shared}<div class="layer-stack"><div>入力されたトークンと位置情報</div><b>↓</b><div>Transformer層 1 <small>Attention + FFNなど</small></div><b>↓</b><div>Transformer層 2 … 多数の層 …</div><b>↓</b><div>次のトークン候補のスコア</div></div><div class="note-box"><strong>FFNとは？</strong><p>各位置の情報をさらに計算する小さなネットワークです。Attentionだけで文章生成が完結するわけではありません。図は模式図です。GPT-3は原論文のTransformerデコーダー系で、元論文のエンコーダー・デコーダー構成そのものではありません。</p></div>`,
      predict: `${heading("06", "次のトークンを予測する", "モデルは、ここまでの文脈から次に続きそうな候補を計算します。")}<div class="visual-process prediction-visual"><p class="prompt-strip">天気予報を見て、雨が降りそうなら …</p><div class="candidate-grid">${[["折りたたみ傘や",46],["水着を",27],["本を",18],["石を",9]].map(([word,p],i)=>`<button type="button" data-candidate="${i}" style="--score:${p}%"><span>${word}</span><i><b></b></i><small>模式値 ${p}%</small></button>`).join("")}</div><p id="candidate-feedback" class="interaction-feedback" aria-live="polite">候補を押すと、続きを選ぶ例を見られます。</p></div><div class="note-box"><strong>数値は模式例</strong><p>候補と割合は理解のために作った値で、GPT-3の実際の確率ではありません。実際の生成では、最も高い候補を必ず選ぶとは限りません。</p></div>`,
      repeat: `${heading("07", "予測を繰り返す", "選んだトークンを文脈に加え、次の予測へ進む処理を繰り返します。")}<div class="visual-process generation-visual"><div class="generation-loop"><span>文脈を読む</span><b>→</b><span>次を予測</span><b>→</b><span>文脈へ追加</span><b class="loop-back">↶ くり返す</b></div><p class="prompt-strip generated-text">${material.replyPieces.slice(0,state.generatedCount).map((piece, i) => `<span style="--delay:${i * 70}ms">${escapeHtml(piece)}</span>`).join("")}<b>${state.generatedCount < material.replyPieces.length ? "▍" : ""}</b></p><div class="conversation-actions"><button class="secondary-button" id="generate-next" type="button">${state.generatedCount >= material.replyPieces.length ? "最初から見る" : "次のトークンを生成"}</button><span class="interaction-feedback">ボタンで一つずつ表示します。</span></div></div><div class="note-box"><strong>繰り返し使う処理</strong><p>生成のたびにTransformerが文脈を処理し、次のトークンを予測します。高速化の工夫はありますが、ここでは基本の流れを模式的に示しています。</p></div>`,
      delivery: `${heading("08", "完成した返事を届ける", "生成したトークン列を文章として表示すると、チャットの返事になります。")}${shared}<div class="flow-summary"><span>質問</span><b>→</b><span>トークン化・数値化</span><b>→</b><span>文脈を処理</span><b>→</b><span>次を予測して反復</span><b>→</b><span>返事</span></div><div class="note-box"><strong>推論と学習は別の時間</strong><p>ここまで見たのは、学習済みモデルが返事を作る「推論」の例です。InstructGPT研究での人の回答例・比較評価による調整は、モデルを準備する「学習時」の工程です。今回の返答づくりの中で人が毎回評価しているわけではありません。</p></div><button class="primary-button" id="go-boss-inline" type="button">ボス戦へ進む →</button>`
    };
    return views[stage.key] || "";
  }

  function chatPair(user, assistant) {
    const reply = assistant === chat.assistant
      ? material.replyPieces.map((part, i) => `<span data-reply-part="${i}">${escapeHtml(part)}</span>`).join("")
      : escapeHtml(assistant);
    return `<div class="chat-row user-row"><span class="chat-avatar">あなた</span><div class="chat-bubble user-bubble">${escapeHtml(user)}</div><time>いま</time></div><div class="chat-row assistant-row"><span class="chat-avatar assistant-avatar">AI</span><div class="chat-bubble assistant-bubble">${reply}</div><time>いま</time></div>`;
  }

  function sharedConversation() {
    return `<div class="chat-window shared-chat" aria-label="共通の会話例"><div class="chat-window-title"><span>会話の例</span><small>各工程で同じやりとりを見ています</small></div>${chatPair(chat.user, chat.assistant)}</div>`;
  }

  function bindStepInteractions() {
    document.querySelectorAll("[data-input-token]").forEach((button) => button.addEventListener("click", () => {
      state.tokenIndex = Number(button.dataset.inputToken);
      renderLesson();
    }));
    document.querySelectorAll("[data-candidate]").forEach((button) => button.addEventListener("click", () => {
      document.querySelectorAll("[data-candidate]").forEach((item) => item.classList.toggle("selected", item === button));
      document.getElementById("candidate-feedback").textContent = `「${button.firstChild.textContent.trim()}」を続きの候補として選ぶ例です。`;
    }));
    const generate = document.getElementById("generate-next");
    if (generate) generate.addEventListener("click", () => { state.generatedCount = state.generatedCount >= material.replyPieces.length ? 0 : state.generatedCount + 1; renderLesson(); });
    const inlineBoss = document.getElementById("go-boss-inline");
    if (inlineBoss) inlineBoss.addEventListener("click", startConversationBoss);
    document.querySelectorAll("[data-token-button]").forEach((button) => button.addEventListener("click", () => {
      const selected = button.dataset.tokenButton;
      document.querySelectorAll("[data-token-button]").forEach((el) => el.classList.toggle("selected", el === button));
      document.querySelectorAll("[data-reply-part]").forEach((el) => el.classList.toggle("token-highlight", el.dataset.replyPart === selected));
      const notes = ["「天気を」から、天気を確かめる話につながります。", "「確認して、」は、これからすることを伝えています。", "「水筒や」は、持ち物の例を始めることばです。", "「雨具を」も、雨の日の持ち物の例です。", "「準備すると」で、用意することを提案しています。", "「安心です。」で、返事の文が終わります。"];
      document.getElementById("token-feedback").textContent = notes[Number(selected)];
    }));
    document.querySelectorAll("[data-attention]").forEach((button) => button.addEventListener("click", () => {
      state.attention = button.dataset.attention;
      document.querySelectorAll("[data-attention]").forEach((el) => el.classList.toggle("selected", el === button));
      const explanations = { weather: "「雨が降りそう」なので、雨具の話が役立ちそうです。", trip: "「遠足」なので、出かけるときの持ち物が役立ちそうです。", need: "「何を持っていく」への返事として、持ち物を提案しています。", tomorrow: "「明日」という時間も、準備について考える手がかりです。" };
      document.getElementById("clue-result").textContent = explanations[state.attention];
    }));
    document.querySelectorAll("[data-continuation]").forEach((button) => button.addEventListener("click", () => {
      state.continuation = button.dataset.continuation;
      document.querySelectorAll("[data-continuation]").forEach((el) => el.classList.toggle("selected", el === button));
      const prefix = document.getElementById("reply-prefix");
      if (prefix) prefix.textContent = state.continuation;
      const answer = state.continuation === "水筒や" ? "雨具を準備すると安心です。" : "遊びを楽しめそうです。";
      document.getElementById("continuation-result").innerHTML = `<strong>${escapeHtml(state.continuation)} ${answer}</strong><small>教材用の固定例です。実際の計算や確率ではありません。</small>`;
    }));
    document.querySelectorAll("[data-ranking]").forEach((button) => button.addEventListener("click", () => {
      state.ranking = button.dataset.ranking;
      document.querySelectorAll("[data-ranking]").forEach((el) => el.classList.toggle("selected", el === button));
      document.getElementById("ranking-feedback").textContent = state.ranking === "helpful" ? "この例では、状況に合った具体的な提案がある返事を選びました。人によって評価が異なることもあります。" : "選んだ理由も考えてみよう。説明としては正しいですが、持ち物を決める質問への助けは少ない返事です。";
    }));
    const addTurn = document.getElementById("add-turn");
    if (addTurn) addTurn.addEventListener("click", () => {
      const chatBox = document.getElementById("mini-chat");
      if (addTurn.dataset.reset === "true") {
        chatBox.querySelector(".extra-turn")?.remove();
        addTurn.textContent = "もう一往復";
        delete addTurn.dataset.reset;
        document.getElementById("turn-feedback").textContent = "最初の会話に戻りました。";
      } else {
        chatBox.insertAdjacentHTML("beforeend", `<div class="extra-turn">${chatPair(chat.followupUser, chat.followupAssistant)}</div>`);
        addTurn.textContent = "最初から見る";
        addTurn.dataset.reset = "true";
        document.getElementById("turn-feedback").textContent = "前のやりとりを受けた会話例が追加されました。";
      }
    });
  }

  function renderBattle() {
    const q = material.skirmish;
    const hp = state.battleAnswered && state.battleCorrect ? 0 : 1;
    app.innerHTML = `<section class="encounter-screen"><div class="combat-top"><div class="brand" aria-label="AI QUEST"><span class="brand-mark">AQ</span><span>AI QUEST <small>MINI BATTLE</small></span></div><span class="encounter-count">寄り道バトル · 固定問題</span></div><div class="battle-arena"><div class="enemy-stage"><p class="battle-location">ことばの森 · ことばスライムが現れた</p><div class="enemy-glow"></div><div class="enemy-figure ${state.battleAnswered ? (state.battleCorrect ? "enemy-hit" : "enemy-dodge") : ""}" role="img" aria-label="大きなことばスライム"><span class="slime-eye eye-left"></span><span class="slime-eye eye-right"></span><span class="slime-mouth"></span><i class="slime-spark">✦</i></div><div class="enemy-name">ことばスライム</div><div class="hp-line"><span>ENEMY HP</span><b>${hp} / 1</b></div><div class="hp-track" role="meter" aria-label="ことばスライムのHP" aria-valuemin="0" aria-valuemax="1" aria-valuenow="${hp}"><span class="${state.battleCorrect ? "hp-damaged" : ""}" style="width:${hp * 100}%"></span></div><p class="battle-message" aria-live="polite">${state.battleAnswered ? (state.battleCorrect ? "ナイス！手がかりを見つけたね。" : `正解は「${escapeHtml(q.choices[q.answer])}」です。`) : `質問：「${escapeHtml(chat.user)}」`}</p></div><div class="battle-card"><p class="eyebrow">MINI BATTLE / 問題 1</p><h1>${escapeHtml(q.prompt)}</h1><p class="battle-instructions">ミニバトル！ ここまで学んだAIの仕組みをクイズで確認しよう！ 正解してモンスターを倒そう！<br>チャットの質問を思い出して選ぼう。</p><div class="battle-choices" role="group" aria-label="答えを選ぶ">${q.choices.map((choice, i) => `<button type="button" data-battle-answer="${i}" ${state.battleAnswered ? "disabled" : ""} class="${state.battleAnswered && i === q.answer ? "correct-answer" : ""} ${state.battleAnswered && i === state.battleChoice && i !== q.answer ? "wrong-answer" : ""}">${escapeHtml(choice)}</button>`).join("")}</div>${state.battleAnswered ? `<div class="battle-feedback ${state.battleCorrect ? "feedback-good" : "feedback-review"}" aria-live="polite"><strong>${state.battleCorrect ? "スライムにヒット！" : "答えと理由を確認しよう"}</strong><span>${escapeHtml(q.explanation)}</span><button class="primary-button" id="return-lesson">学習を続ける <span aria-hidden="true">→</span></button></div>` : ""}</div></div><div class="combat-skip"><span>戦闘を飛ばしても学習の続きへ進めます</span><button class="skip-button" id="skip-battle" type="button">戦闘をスキップ</button></div></section>`;
    const encounter = app.firstElementChild;
    app.innerHTML = `<section class="quest-layout combat-layout">${roadmapAside(5, true)}<div class="combat-content-slot"></div></section>`;
    document.querySelector(".combat-content-slot").replaceWith(encounter);
    if (!state.battleOrder.length) state.battleOrder = shuffleChoices(q.choices.length);
    arrangeChoices("[data-battle-answer]", "data-battle-answer", state.battleOrder);
    document.querySelector(".battle-card .battle-choices")?.insertAdjacentHTML("afterend", hintBox(q.hint));
    if (state.battleAnswered) encounter.insertAdjacentHTML("beforeend", `<div class="combat-result-flash ${state.battleCorrect ? "is-critical" : "is-miss"}" aria-live="assertive"><strong>${state.battleCorrect ? "正解！" : "おしい！"}</strong><span>${state.battleCorrect ? "CRITICAL!" : "MISS"}</span>${state.battleCorrect ? '<i></i><i></i><i></i><i></i><i></i>' : ""}</div>`);
    document.querySelectorAll("[data-battle-answer]").forEach((button) => button.addEventListener("click", () => {
      if (state.battleAnswered) return;
      state.battleAnswered = true;
      state.battleChoice = Number(button.dataset.battleAnswer);
      state.battleCorrect = state.battleChoice === material.skirmish.answer;
      renderBattle();
    }));
    document.getElementById("skip-battle").addEventListener("click", () => { state.step = 6; setScreen("lesson"); });
    const returnLesson = document.getElementById("return-lesson");
    if (returnLesson) returnLesson.addEventListener("click", () => { state.step = 6; setScreen("lesson"); });
    if (state.battleAnswered) setTimeout(() => showBattleReview({ correct: state.battleCorrect, selected: q.choices[state.battleChoice], answer: q.choices[q.answer], explanation: q.explanation, buttonText: "OK・学習を続ける", onContinue: () => { state.step = 6; setScreen("lesson"); } }), 1020);
  }

  function renderBoss() {
    const q = window.AIQuestContent.bossQuestions[state.bossIndex];
    const hp = 3 - state.bossScore;
    const hit = state.bossAnswered && state.bossChoice === q.answer;
    app.innerHTML = `<section class="boss-screen"><div class="combat-top"><div class="brand" aria-label="AI QUEST"><span class="brand-mark">AQ</span><span>AI QUEST <small>FINAL BATTLE</small></span></div><span class="encounter-count">最終ボス · 全3問</span></div><div class="boss-arena"><div class="boss-visual"><p class="battle-location">ことばの森の奥 · あやふやドラゴンが現れた</p><div class="boss-aura"></div><div class="boss-creature ${hit ? "boss-hit" : ""}" role="img" aria-label="大きなあやふやドラゴン"><svg viewBox="0 0 260 190" aria-hidden="true"><path d="M88 91 28 45 47 112 8 132 83 137M169 91l62-49-19 69 38 19-74 7" fill="#648d78" stroke="#b7d9a9" stroke-width="7" stroke-linejoin="round"/><path d="M91 117c-24 36-41 34-63 30 19 24 48 27 77 4" fill="#70a083" stroke="#b7d9a9" stroke-width="7"/><path d="M78 112c0-37 26-64 64-64s69 27 69 67c0 37-32 57-69 57s-64-19-64-60Z" fill="#83ad8c" stroke="#d2e5ac" stroke-width="7"/><path d="m95 66-2-34 27 26m33 0 26-27-3 41" fill="#e2b765" stroke="#f5d793" stroke-width="6" stroke-linejoin="round"/><ellipse cx="116" cy="112" rx="7" ry="10" fill="#213b34"/><ellipse cx="171" cy="112" rx="7" ry="10" fill="#213b34"/><path d="M129 137q15 11 30 0" fill="none" stroke="#31564a" stroke-width="5" stroke-linecap="round"/><path d="M99 164v16m70-16v16" stroke="#d2e5ac" stroke-width="10" stroke-linecap="round"/><circle cx="139" cy="94" r="4" fill="#fff2cd"/></svg></div><h2>あやふやドラゴン</h2><p>学んだことを思い出して答えよう</p><div class="hp-line"><span>BOSS HP</span><b id="boss-hp-label">${hp} / 3</b></div><div class="hp-track boss-hp-track" role="meter" aria-label="あやふやドラゴンのHP" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${hp}"><span style="width:${(hp / 3) * 100}%"></span></div></div><div class="boss-question-panel"><div class="boss-question-top"><p class="eyebrow">問題 ${state.bossIndex + 1} / 3</p><div class="boss-progress"><span style="width:${((state.bossIndex + 1) / 3) * 100}%"></span></div></div><h1>${escapeHtml(q.prompt)}</h1><p class="boss-instruction">一番合う答えを選んでください。</p><div class="boss-options">${q.choices.map((choice, i) => `<button type="button" data-boss-choice="${i}" class="${state.bossAnswered && i === q.answer ? "correct-answer" : ""} ${state.bossAnswered && i === state.bossChoice && i !== q.answer ? "wrong-answer" : ""}" ${state.bossAnswered ? "disabled" : ""}><span>${String.fromCharCode(65 + i)}</span>${escapeHtml(choice)}</button>`).join("")}</div>${state.bossAnswered ? `<div class="boss-feedback ${state.bossChoice === q.answer ? "feedback-good" : "feedback-review"}" aria-live="polite"><strong>${state.bossChoice === q.answer ? "正解！ドラゴンにヒット！" : "今回はヒットしなかったけれど、大丈夫。"}</strong><span>${escapeHtml(q.explanation)}</span><button class="primary-button" id="next-boss-question">${state.bossIndex === 2 ? "結果を見る" : "次の問題へ"} <span aria-hidden="true">→</span></button></div>` : ""}</div></div><div class="combat-skip"><span>スキップしても、勝敗なしのまとめを見られます</span><button class="skip-button" id="skip-boss" type="button">ボス戦をスキップ</button></div></section>`;
    const bossScreen = app.firstElementChild;
    app.innerHTML = `<section class="quest-layout combat-layout">${roadmapAside(roadmap.length - 1, true)}<div class="combat-content-slot"></div></section>`;
    document.querySelector(".combat-content-slot").replaceWith(bossScreen);
    if (!state.bossOrder.length) state.bossOrder = shuffleChoices(q.choices.length);
    arrangeChoices("[data-boss-choice]", "data-boss-choice", state.bossOrder, true);
    document.querySelector(".boss-question-panel .boss-options")?.insertAdjacentHTML("afterend", hintBox(q.hint));
    if (state.bossAnswered && !hit) bossScreen.querySelector(".boss-creature")?.classList.add("boss-dodge");
    if (hit) bossScreen.querySelector(".boss-hp-track span")?.classList.add("hp-damaged-step");
    if (state.bossAnswered) bossScreen.insertAdjacentHTML("beforeend", `<div class="combat-result-flash ${hit ? "is-critical" : "is-miss"}" aria-live="assertive"><strong>${hit ? "正解！" : "おしい！"}</strong><span>${hit ? "CRITICAL!" : "MISS"}</span>${hit ? '<i></i><i></i><i></i><i></i><i></i>' : ""}</div>`);
    document.querySelectorAll("[data-boss-choice]").forEach((button) => button.addEventListener("click", () => {
      if (state.bossAnswered) return;
      state.bossChoice = Number(button.dataset.bossChoice);
      state.bossAnswered = true;
      if (state.bossChoice === q.answer) state.bossScore += 1;
      renderBoss();
    }));
    const next = document.getElementById("next-boss-question");
    if (next) next.addEventListener("click", () => advanceConversationBoss());
    if (state.bossAnswered) setTimeout(advanceConversationBoss, 950);
    document.getElementById("skip-boss").addEventListener("click", () => { state.skippedBoss = true; state.bossAnswered = false; setScreen("result"); });
  }

  function advanceConversationBoss() {
    if (!state.bossAnswered || document.querySelector(".battle-review-overlay")) return;
    if (state.bossIndex < 2) {
      state.bossIndex += 1;
      state.bossAnswered = false;
      state.bossChoice = -1;
      state.bossOrder = shuffleChoices(material.bossQuestions[state.bossIndex].choices.length);
      renderBoss();
    } else showBossReview({ score: state.bossScore, questions: material.bossQuestions, onContinue: () => setScreen("result") });
  }

  function renderResult() {
    const outcome = state.skippedBoss ? "ボス戦をスキップしました" : state.bossScore === 3 ? "完全勝利！" : state.bossScore === 2 ? "勝利！" : "敗北 — もう一度学べます";
    const sub = state.skippedBoss ? "勝敗はつけずに、会話AI編のまとめを見て冒険をしめくくろう。" : `${state.bossScore} / 3 問正解 · ${state.bossScore === 3 ? "学んだことをマスターしました。" : state.bossScore === 2 ? "大切なポイントをつかめています。" : "解説を読んで、気になった工程をもう一度見てみよう。"}`;
    app.innerHTML = `<section class="result-screen"><div class="result-hero"><span class="result-rune">${state.skippedBoss ? "✦" : state.bossScore >= 2 ? "★" : "◇"}</span><p class="eyebrow">QUEST COMPLETE</p><h1>${outcome}</h1><p>${sub}</p></div><div class="result-summary"><div class="result-summary-head"><div><p class="eyebrow">WHAT YOU DISCOVERED</p><h2>ことばの森で学んだこと</h2></div><span class="score-seal">${state.skippedBoss ? "—" : `${state.bossScore}/3`}</span></div><ul class="takeaways"><li><span>01</span><p>GPT-3を題材に、文章の続きをトークン単位で予測する考え方を見ました。</p></li><li><span>02</span><p>会話の流れが、次に続くことばを考える手がかりになります。</p></li><li><span>03</span><p>InstructGPT研究では、人の回答例と比較評価を使った調整が行われました。</p></li></ul><p class="result-caveat">この冒険は、特定の研究をもとにした学習用の模式表現です。会話AIの仕組みはモデルやサービスによって異なります。</p><div class="result-actions"><button class="primary-button" id="return-home-result">ホームへ戻る <span aria-hidden="true">⌂</span></button><button class="text-button" id="result-references">参考文献を見る</button></div></div></section>`;
    document.getElementById("return-home-result").addEventListener("click", reset);
    document.getElementById("result-references").addEventListener("click", () => refDialog.showModal());
  }

  rlController = window.AIQuestRL.create({
    app,
    navigate: setScreen,
    resetHome: reset,
    openReferences: () => refDialog.showModal(),
    escapeHtml,
    transition: showBattlePhase,
    shuffleChoices,
    arrangeChoices,
    hintBox
    ,showBattleReview
    ,showBossReview
  });
  imageController = window.AIQuestImage.create({
    app,
    navigate: setScreen,
    resetHome: reset,
    openReferences: () => refDialog.showModal(),
    escapeHtml,
    transition: showBattlePhase,
    shuffleChoices,
    arrangeChoices,
    hintBox
    ,showBattleReview
    ,showBossReview
  });
  drivingController = window.AIQuestDriving.create({
    app,
    navigate: setScreen,
    resetHome: reset,
    openReferences: () => refDialog.showModal(),
    escapeHtml,
    transition: showBattlePhase,
    shuffleChoices,
    arrangeChoices,
    hintBox
    ,showBattleReview
    ,showBossReview
  });
  render();
})();

(function () {
  "use strict";

  const content = window.AIQuestContent.imageGeneration;
  const ASSET = "assets/image-generation/";
  const CAT_A = `${ASSET}white-cat-morning-seed-a.png`;
  const CAT_B = `${ASSET}white-cat-morning-seed-b.png`;
  const CAT_NIGHT = `${ASSET}white-cat-moonlight.png`;

  window.AIQuestImage = {
    create({ app, navigate, resetHome, openReferences, escapeHtml, transition, shuffleChoices, arrangeChoices, hintBox, showBattleReview, showBossReview }) {
      let routeIndex = 0;
      let battleKind = "battle1";
      let battleAnswered = false;
      let battleChoice = -1;
      let battleOrder = [];
      let orderSelection = [];
      let orderAnswered = false;
      let orderDisplayOrder = [];
      let bossIndex = 0;
      let bossScore = 0;
      let bossAnswered = false;
      let bossChoice = -1;
      let bossOrder = [];
      let skippedBoss = false;
      let promptParts = new Set();
      let selectedSeed = "A";
      let progress = 0;
      let playing = false;
      let playTimer = null;
      let playToken = 0;

      function stopPlayback() {
        playing = false;
        playToken += 1;
        if (playTimer) clearTimeout(playTimer);
        playTimer = null;
      }

      function reset() {
        stopPlayback();
        routeIndex = 0;
        battleKind = "battle1";
        battleAnswered = false;
        battleChoice = -1;
        battleOrder = [];
        orderSelection = [];
        orderAnswered = false;
        orderDisplayOrder = [];
        bossIndex = 0;
        bossScore = 0;
        bossAnswered = false;
        bossChoice = -1;
        bossOrder = [];
        skippedBoss = false;
        promptParts = new Set();
        selectedSeed = "A";
        progress = 0;
      }

      const heading = (number, title, lead) => `<div class="stage-heading image-heading"><div><p class="eyebrow">${String(number).padStart(2, "0")} / LATENT DIFFUSION</p><h1>${title}</h1><p>${lead}</p></div></div>`;
      const note = (title, text) => `<div class="note-box image-note"><strong>${title}</strong><p>${text}</p></div>`;
      const catImage = (src = CAT_A, label = "白い猫の完成例") => `<figure class="cat-art"><img src="${src}" alt="${label}"><figcaption>${label}</figcaption></figure>`;

      function roadmap(locked = false) {
        const items = content.roadmap.map((item, index) => `<button class="roadmap-item ${index === routeIndex ? "current" : ""} ${item.kind === "battle" ? "roadmap-battle" : ""} ${item.kind === "boss" ? "roadmap-boss" : ""}" type="button" ${locked ? "disabled" : `data-image-route="${index}"`}><span class="roadmap-number">${item.kind === "battle" ? "⚔" : item.kind === "boss" ? "♛" : String(content.roadmap.slice(0, index + 1).filter((entry) => entry.kind === "learn").length).padStart(2, "0")}</span><span>${escapeHtml(item.title)}</span></button>`).join("");
        return `<aside class="roadmap-panel image-roadmap ${locked ? "combat-roadmap" : ""}" aria-label="画像生成AI編ロードマップ"><div class="roadmap-header"><p class="eyebrow">QUEST 03</p><h2>画像生成の工房</h2><p>言葉から絵を生み出す冒険</p></div><div class="progress-wrap"><div class="progress-label"><span>工房のロードマップ</span><span>${routeIndex + 1} / ${content.roadmap.length}</span></div><div class="progress-track"><span style="width:${((routeIndex + 1) / content.roadmap.length) * 100}%"></span></div></div><nav class="roadmap-list">${items}</nav><div class="roadmap-bottom"><span class="party-dot">${locked ? "⚔" : "✳"}</span><span><strong>${locked ? "戦闘中" : "工房の案内"}</strong><small>${locked ? "工程移動は一時停止中" : "好きな工程を選べます"}</small></span></div></aside>`;
      }

      function progressVisual() {
        const opacity = Math.max(.06, progress / 100);
        const blur = Math.max(0, (100 - progress) / 12);
        const noise = Math.max(0, 1 - progress / 100);
        return `<div class="generation-view" style="--reveal:${opacity};--blur:${blur}px;--noise:${noise}"><img src="${selectedSeed === "A" ? CAT_A : CAT_B}" alt="白い猫の生成例"><div class="generated-noise" aria-hidden="true"></div><strong>${progress}%</strong><span>${progress === 0 ? "初期ノイズに近い状態" : progress < 50 ? "形を探している途中" : progress < 100 ? "条件へ近づけている途中" : "完成例"}</span></div>`;
      }

      function lessonContent() {
        const key = content.roadmap[routeIndex].key;
        const parts = ["白い猫", "窓辺", "やわらかな朝の光", "絵本風"];
        const partReasons = ["何を描くかを伝えます。", "どこにいるか、どんな構図かを伝えます。", "明るさや時間、画像の雰囲気を伝えます。", "どんな見た目に仕上げるかを伝えます。"];
        const views = {
          "image-overview": `${heading(1, "冒険の全体像", "『こんな画像を作って』という命令を、AIが受け取って画像として届けるまでを追いかけます。")}<div class="quest-purpose"><strong>今回わかること</strong><span>プロンプトをAIはどう受け取り、どう解釈し、どう画像にするのか</span><small>さらに、望む画像の手がかりを伝えやすい書き方も体験します。</small></div><div class="image-overview-flow"><div><b>1</b><span>プロンプトを受け取る</span></div><i>→</i><div><b>2</b><span>AI用の数字にする</span></div><i>→</i><div><b>3</b><span>ノイズから下書き</span></div><i>→</i><div><b>4</b><span>言葉を手がかりに直す</span></div><i>→</i><div><b>5</b><span>見える画像へ戻す</span></div><i>→</i><div><b>6</b><span>完成画像を届ける</span></div></div><div class="image-overview-stage"><div class="prompt-source"><span>命令文（プロンプト）</span><p class="prompt-scroll">「${content.prompt}」</p></div><b class="prompt-to-image">AIが受け取って生成<br>→</b>${catImage(CAT_A, "出力された完成画像の例")}</div>${note("この冒険で見る範囲", "学習済みのStable Diffusion v1系を例に、画像を作るときの流れに集中します。AIを学習させる工程は扱いません。")}`,
          "image-prompt": `${heading(2, "作りたい絵を言葉で伝える", "プロンプトは、描いてほしい内容や雰囲気をAIへ伝える命令文です。")}<div class="prompt-workbench"><div><p class="prompt-scroll">${content.prompt}</p><h2 class="interaction-goal">4つの手がかりを押して、何を伝えているか確かめよう</h2><div class="prompt-parts">${parts.map((part, index) => `<button class="${promptParts.has(index) ? "selected" : ""}" data-prompt-part="${index}"><span>${["主役", "場所・構図", "光・時間", "見た目・画風"][index]}</span>${part}</button>`).join("")}</div><p class="workbench-feedback">${promptParts.size ? `<strong>${[...promptParts].map((index) => parts[index]).at(-1)}</strong>：${partReasons[[...promptParts].at(-1)]}<small>${promptParts.size} / 4 個を確認</small>` : "画像の主役・場所・光・画風を分けて書くと、AIへ手がかりを伝えやすくなります。"}</p></div>${catImage()}</div>${note("持ち帰るコツ", "『何を・どこで・どんな光で・どんな見た目に』を順番に書きます。ただし、必ず指示どおりになる保証ではありません。")}`,
          "image-text": `${heading(3, "言葉を数値に変える", "AIは文章をそのまま読むのではなく、小さく分けて数字の組み合わせとして扱います。")}<div class="text-encoding-flow"><section><small>STEP A / 小さく分ける</small><div class="token-ribbon"><span>窓辺に</span><span>座っている</span><span>白い</span><span>猫</span><span>朝の光</span><span>絵本風</span></div><p>文章をAIが扱う小さなかたまりに分けます。これを<strong>トークン化</strong>と呼びます。単語と同じ区切りとは限りません。</p></section><b>→</b><section><small>STEP B / 数字へ変換</small><div class="encoder-box">ことば<br>→<br>数字</div><p>変換役を<strong>テキストエンコーダー</strong>と呼びます。</p></section><b>→</b><section><small>STEP C / 絵作りの手がかり</small><div class="vector-bars">${[42,76,55,88,36,69,51].map((n) => `<i style="height:${n}%"></i>`).join("")}</div><p>「白い猫」「朝の光」などの情報を、生成中に利用できる形にします。棒の値は説明用です。</p></section></div>${note("ここで大事なこと", "『文章を小さく分ける』ことと、『絵作りに使える数字へ変える』ことは別の処理です。")}`,
          "image-prompt-guide": `${heading(4, "望む絵に近づける伝え方", "AIが使える手がかりを増やし、一つずつ変えて比べると、希望を伝えやすくなります。")}<div class="prompt-recipe"><div><b>1</b><strong>主役</strong><span>白い猫</span></div><i>＋</i><div><b>2</b><strong>場所・構図</strong><span>窓辺に座る</span></div><i>＋</i><div><b>3</b><strong>光・雰囲気</strong><span>やわらかな朝の光</span></div><i>＋</i><div><b>4</b><strong>画風</strong><span>絵本風</span></div></div><div class="prompt-before-after"><section><small>手がかりが少ない</small><p>「猫を描いて」</p><span>AIが選べる範囲が広い</span></section><b>→</b><section><small>手がかりを分けて伝える</small><p>「白い猫。窓辺。朝の光。絵本風。」</p><span>希望を伝えやすくなる</span></section></div>${note("試すときのコツ", "最初から長くしすぎず、結果を見て一つの条件だけを変えます。何を変えたら絵が変わったか比べやすくなります。")}`,
          "image-latent": `${heading(5, "AI専用の下書き帳", "AIは大きな完成画像を直接直し続けず、画像の特徴をまとめた専用の下書きで作業します。")}<div class="latent-workshop"><div class="latent-picture-explain">${catImage()}<span>人が見る大きな画像</span></div><b>特徴をまとめる<br>→</b><div class="latent-card"><div class="latent-grid">${Array.from({length: 48}, (_, i) => `<i style="--h:${(i * 37) % 360}"></i>`).join("")}</div><strong>AI専用の小さな下書き帳</strong><small>普通の縮小画像ではなく、色や形などの特徴をAIが扱いやすくまとめた内部表現です。</small></div></div><div class="latent-jobs"><span>ノイズから始める</span><b>→</b><span>言葉を手がかりに何度も直す</span><b>→</b><span>最後に見える画像へ戻す</span></div>${note("正式な名前", "この下書きを『潜在表現』、下書きの作業場所を『潜在空間』と呼びます。Stable Diffusion v1系は主な更新をここで行います。")}`,
          "image-noise": `${heading(6, "ノイズから生成を始める", "AIは真っ白な紙へ直接描かず、ランダムな模様を少しずつ目的の絵へ変えます。")}<div class="seed-lab"><div><h2>最初の「くじ番号」を選ぶ</h2><p class="seed-explain">シードは、最初のランダム模様を決める番号です。</p><div class="seed-buttons"><button data-seed="A" class="${selectedSeed === "A" ? "selected" : ""}">くじ番号 1842</button><button data-seed="B" class="${selectedSeed === "B" ? "selected" : ""}">くじ番号 7319</button></div><div class="noise-swatch" aria-label="説明用ノイズ模様"></div><p>同じプロンプトでも、スタートの模様が違うと構図や猫の姿が変わることがあります。</p></div>${catImage(selectedSeed === "A" ? CAT_A : CAT_B, `くじ番号${selectedSeed === "A" ? "1842" : "7319"}の完成例`)}</div><details class="image-tech-details"><summary>もっと詳しく：ほかに何が結果へ影響する？</summary><div><span><b>モデル</b>絵を作るAI本体</span><span><b>サンプラー</b>ノイズを減らす進め方</span><span><b>ステップ数</b>何回に分けて直すか</span><span><b>画像サイズ</b>完成画像の縦横</span></div></details>${note("覚えるのはここ", "まずは『プロンプト』と『最初のランダム模様』の両方が結果に関係すると分かれば十分です。番号は教材用ラベルです。")}`,
          "image-condition": `${heading(7, "言葉を手がかりにする", "AIはプロンプトの言葉を一つずつ、絵作りの手がかりとして使います。")}<div class="condition-map condition-map-simple"><div class="condition-words"><span><b>白い猫</b><small>主役と色</small></span><span><b>窓辺</b><small>場所と構図</small></span><span><b>朝の光</b><small>明るさと雰囲気</small></span><span><b>絵本風</b><small>全体の画風</small></span></div><div class="clue-gather"><span>4つの手がかりを<br>作りかけの絵へ渡す</span><b>→</b></div>${catImage()}</div>${note("正式な名前", "Stable Diffusion v1系では、言葉の手がかりを作りかけの画像へ渡す処理の一部を『クロスアテンション』と呼びます。この図は仕組みを理解するための模式図です。")}`,
          "image-denoise": `${heading(8, "少しずつ画像に近づける", "AIは一度で完成させず、作りかけの状態を何度も見直してプロンプトへ近づけます。")}<div class="denoise-lab">${progressVisual()}<div class="denoise-controls"><label>生成の進み具合 <strong>${progress}%</strong><input id="denoise-slider" type="range" min="0" max="100" step="25" value="${progress}"></label><div><button class="secondary-button" id="denoise-step">1ステップ進める</button><button class="secondary-button" id="denoise-play">${playing ? "一時停止" : "自動再生"}</button><button class="text-button" id="denoise-reset">最初から見る</button></div></div></div><div class="simple-caveat"><strong>この画面で体験すること</strong><span>画像が少しずつ形になる考え方を観察します。</span><details><summary>技術的な補足</summary>表示は説明用です。実際のStable Diffusion v1の途中計算ではなく、ブラウザ上で画像生成モデルは実行していません。</details></div>`,
          "image-decode": `${heading(9, "AIの下書きを画像に戻す", "AI専用の下書きは、そのままでは人には見えません。最後に普通の画像へ戻します。")}<div class="decode-flow"><div class="latent-card"><div class="latent-grid">${Array.from({length: 48}, (_, i) => `<i style="--h:${(i * 29 + 80) % 360}"></i>`).join("")}</div><strong>AI専用の下書き</strong></div><b>→</b><div class="decoder-gate"><span>見える絵へ</span><strong>画像へ戻す変換機</strong><small>正式名：VAEデコーダー</small></div><b>→</b>${catImage()}</div>${note("最後の役割分担", "ノイズに近い下書きを何度も直す仕事と、最後に人が見られる画像へ戻す仕事は別々です。")}`,
          "image-compare": `${heading(10, "条件を変えると絵はどう変わる？", "思った絵にならないときは、条件を一つずつ変えて結果を比べます。")}<div class="compare-purpose-image"><strong>この工程の目的</strong><span>どの条件を変えたら、絵のどこが変わったかを見つける</span></div><div class="comparison-tabs"><section><h2>プロンプトは同じ・最初のくじ番号だけ変える</h2><p class="mini-prompt">「${content.prompt}」</p><div class="image-pair">${catImage(CAT_A, "くじ番号 1842")}${catImage(CAT_B, "くじ番号 7319")}</div><p>最初のランダム模様が違うと、同じ命令でも構図が変わる例があります。</p></section><section><h2>構図を保ち・光の言葉だけ変える</h2><div class="prompt-change"><span>やわらかな朝の光</span><b>→</b><span>静かな夜の月明かり</span></div><div class="image-pair">${catImage(CAT_B, "朝の光")}${catImage(CAT_NIGHT, "夜の月明かり")}</div><p>一つだけ変えると、言葉と結果の関係を比べやすくなります。</p></section></div>${note("比較例について", "教材用の生成例であり、Stable Diffusion v1の厳密な同一設定実験ではありません。『一つずつ変えて比べる』考え方を体験する例です。")}`,
          "image-limits": `${heading(11, "AI画像の得意・不得意", "結果を人が確認し、必要ならプロンプトを一つずつ直すことが大切です。")}<div class="limit-cards"><article><b>?</b><h2>指示どおりとは限らない</h2><p>書いた要素が抜けたり、違う構図になる場合があります。</p></article><article><b>⌁</b><h2>細部や文字が不自然</h2><p>指、模様、看板の文字などが崩れることがあります。</p></article><article><b>⚖</b><h2>偏りの影響</h2><p>学習データに含まれる偏りが結果へ表れる場合があります。</p></article><article><b>◫</b><h2>写真＝現実ではない</h2><p>写真らしく見えても、現実を撮影した画像とは限りません。</p></article></div><div class="take-home-tips"><strong>望む画像へ近づける5つのコツ</strong><span>①主役</span><span>②場所・構図</span><span>③光・時間</span><span>④画風</span><span>⑤一度に一つ変えて比較</span></div>${note("最後は人が確認", "目的に合うか、誤解を招かないか、権利や安全に問題がないかを確かめて使います。")}`
        };
        return views[key] || "";
      }

      function goRoute(index) {
        stopPlayback();
        routeIndex = Math.max(0, Math.min(content.roadmap.length - 1, index));
        const item = content.roadmap[routeIndex];
        if (item.event === "battle1" || item.event === "battle2") {
          battleKind = item.event;
          battleAnswered = false;
          battleChoice = -1;
          orderSelection = [];
          orderAnswered = false;
          if (battleKind === "battle1") battleOrder = shuffleChoices(content.battleOne.choices.length);
          else orderDisplayOrder = shuffleChoices(content.orderSteps.length);
          const enemy = battleKind === "battle1" ? "ノイズゴーストが現れた！" : "まぜこぜミミックが現れた！";
          transition({ stage: "画像生成の工房", enemy }, () => navigate("battle"));
        } else if (item.event === "boss") {
          startBoss();
        } else navigate("lesson");
      }

      function bindLesson() {
        document.querySelectorAll("[data-image-route]").forEach((button) => button.addEventListener("click", () => goRoute(Number(button.dataset.imageRoute))));
        document.getElementById("image-references")?.addEventListener("click", openReferences);
        document.getElementById("image-prev")?.addEventListener("click", () => goRoute(routeIndex - 1));
        document.getElementById("image-next")?.addEventListener("click", () => goRoute(routeIndex + 1));
        document.querySelectorAll("[data-prompt-part]").forEach((button) => button.addEventListener("click", () => { const id = Number(button.dataset.promptPart); promptParts.has(id) ? promptParts.delete(id) : promptParts.add(id); renderLesson(); }));
        document.querySelectorAll("[data-seed]").forEach((button) => button.addEventListener("click", () => { selectedSeed = button.dataset.seed; renderLesson(); }));
        document.getElementById("denoise-slider")?.addEventListener("input", (event) => { stopPlayback(); progress = Number(event.target.value); renderLesson(); });
        document.getElementById("denoise-step")?.addEventListener("click", () => { stopPlayback(); progress = progress >= 100 ? 0 : progress + 25; renderLesson(); });
        document.getElementById("denoise-reset")?.addEventListener("click", () => { stopPlayback(); progress = 0; renderLesson(); });
        document.getElementById("denoise-play")?.addEventListener("click", () => { playing ? stopPlayback() : startPlayback(); renderLesson(); });
      }

      function startPlayback() {
        if (progress >= 100) progress = 0;
        playing = true;
        const token = ++playToken;
        const tick = () => {
          if (!playing || token !== playToken || routeIndex !== 8) return;
          progress = Math.min(100, progress + 25);
          renderLesson();
          if (progress >= 100) { stopPlayback(); renderLesson(); return; }
          playTimer = setTimeout(tick, 850);
        };
        playTimer = setTimeout(tick, 850);
      }

      function renderLesson() {
        app.innerHTML = `<section class="quest-layout image-layout">${roadmap(false)}<section class="lesson-main"><div class="lesson-topline"><span class="crumb">画像生成の工房 <span>›</span> 潜在拡散モデル</span><button class="text-button" id="image-references">参考文献・技術補足 ↗</button></div><div class="lesson-content image-content lesson-${content.roadmap[routeIndex].key}">${lessonContent()}</div><div class="lesson-controls"><button class="secondary-button" id="image-prev" ${routeIndex === 0 ? "disabled" : ""}>← 前の工程</button><div class="control-hint">左の工程を自由に選べます</div><button class="primary-button" id="image-next">${content.roadmap[routeIndex + 1]?.kind === "battle" ? "ミニバトルへ" : content.roadmap[routeIndex + 1]?.kind === "boss" ? "ボス戦へ進む" : "次の工程へ"} <span>→</span></button></div></section></section>`;
        bindLesson();
      }

      function battleEnemy(hit, name) {
        return `<div class="enemy-stage image-enemy"><p class="battle-location">魔法の絵画工房 · ${name}が現れた</p><div class="paint-wisp ${battleAnswered || orderAnswered ? (hit ? "enemy-hit" : "enemy-dodge") : ""}"><span>?</span></div><div class="enemy-name">${name}</div><div class="hp-line"><span>ENEMY HP</span><b>${hit ? 0 : 1} / 1</b></div><div class="hp-track"><span class="${hit ? "hp-damaged" : ""}" style="width:${hit ? 0 : 100}%"></span></div></div>`;
      }

      function renderBattleOne() {
        const q = content.battleOne;
        const correct = battleAnswered && battleChoice === q.answer;
        app.innerHTML = `<section class="quest-layout combat-layout image-combat">${roadmap(true)}<section class="encounter-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>MINI BATTLE</small></span></div><span class="encounter-count">プロンプトの作り方 · 固定問題</span></div><div class="battle-arena image-battle-stack">${battleEnemy(correct, "ノイズゴースト")}<div class="battle-card"><p class="eyebrow">MINI BATTLE 1</p><h1>${q.prompt}</h1><p class="battle-instructions">ミニバトル！ ここまで学んだAIの仕組みをクイズで確認しよう！ 正解してモンスターを倒そう！</p><div class="battle-choices">${q.choices.map((choice, i) => `<button data-image-answer="${i}" ${battleAnswered ? "disabled" : ""} class="${battleAnswered && i === q.answer ? "correct-answer" : ""} ${battleAnswered && i === battleChoice && i !== q.answer ? "wrong-answer" : ""}">${choice}</button>`).join("")}</div>${battleAnswered ? `<div class="battle-feedback ${correct ? "feedback-good" : "feedback-review"}"><strong>${correct ? "正解！" : "おしい！正解を確認しよう"}</strong><span>${q.explanation}</span><button class="primary-button" id="image-battle-next">工程6へ進む →</button></div>` : ""}</div></div><div class="combat-skip"><span>スキップしても次の工程へ進めます</span><button class="skip-button" id="image-battle-skip">戦闘をスキップ</button></div>${battleAnswered ? `<div class="combat-result-flash ${correct ? "is-critical" : "is-miss"}"><strong>${correct ? "正解！" : "おしい！"}</strong><span>${correct ? "CRITICAL!" : "MISS"}</span></div>` : ""}</section></section>`;
        if (!battleOrder.length) battleOrder = shuffleChoices(q.choices.length);
        arrangeChoices("[data-image-answer]", "data-image-answer", battleOrder);
        document.querySelector(".battle-card .battle-choices")?.insertAdjacentHTML("afterend", hintBox(q.hint));
        document.querySelectorAll("[data-image-answer]").forEach((button) => button.addEventListener("click", () => { battleChoice = Number(button.dataset.imageAnswer); battleAnswered = true; renderBattleOne(); }));
        const next = () => goRoute(6);
        document.getElementById("image-battle-next")?.addEventListener("click", next);
        document.getElementById("image-battle-skip").addEventListener("click", next);
        if (battleAnswered) setTimeout(() => showBattleReview({ correct, selected: q.choices[battleChoice], answer: q.choices[q.answer], explanation: q.explanation, buttonText: "OK・工程6へ", onContinue: next }), 1020);
      }

      function renderBattleTwo() {
        if (!orderDisplayOrder.length) orderDisplayOrder = shuffleChoices(content.orderSteps.length);
        const displayOrder = orderDisplayOrder;
        const correct = orderAnswered && orderSelection.every((value, index) => value === index);
        app.innerHTML = `<section class="quest-layout combat-layout image-combat">${roadmap(true)}<section class="encounter-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>ORDER BATTLE</small></span></div><span class="encounter-count">生成工程の順番 · 4手</span></div><div class="battle-arena image-battle-stack">${battleEnemy(correct, "まぜこぜミミック")}<div class="battle-card"><p class="eyebrow">MINI BATTLE 2</p><h1>画像ができるまでを、最初から順番に選ぼう。</h1><p class="battle-instructions">ミニバトル！ ここまで学んだAIの仕組みをクイズで確認しよう！ 正解してモンスターを倒そう！</p><div class="order-slots">${[0,1,2,3].map((i) => `<span>${i + 1}. ${orderSelection[i] === undefined ? "未選択" : content.orderSteps[orderSelection[i]]}</span>`).join("")}</div><div class="battle-choices order-choices">${displayOrder.map((i) => `<button data-order-choice="${i}" ${orderAnswered || orderSelection.includes(i) ? "disabled" : ""}>${content.orderSteps[i]}</button>`).join("")}</div>${orderSelection.length && !orderAnswered ? '<button class="text-button" id="order-reset">選び直す</button>' : ""}${orderAnswered ? `<div class="battle-feedback ${correct ? "feedback-good" : "feedback-review"}"><strong>${correct ? "正解！順番どおり！" : "おしい！正しい順番を確認しよう"}</strong><span>文章をAI用の数字にする → 最初のノイズを用意する → 言葉を手がかりに何度も直す → 人が見える画像へ戻す、の順です。</span><button class="primary-button" id="image-order-next">工程10へ進む →</button></div>` : ""}</div></div><div class="combat-skip"><span>順番を飛ばしても次の工程へ進めます</span><button class="skip-button" id="image-order-skip">戦闘をスキップ</button></div>${orderAnswered ? `<div class="combat-result-flash ${correct ? "is-critical" : "is-miss"}"><strong>${correct ? "正解！" : "おしい！"}</strong><span>${correct ? "CRITICAL!" : "MISS"}</span></div>` : ""}</section></section>`;
        document.querySelector(".battle-card .order-choices")?.insertAdjacentHTML("afterend", hintBox("最初は『言葉をAIが扱える形にする』工程です。そのあと、ノイズから画像へ近づけます。"));
        document.querySelectorAll("[data-order-choice]").forEach((button) => button.addEventListener("click", () => { orderSelection.push(Number(button.dataset.orderChoice)); if (orderSelection.length === 4) orderAnswered = true; renderBattleTwo(); }));
        document.getElementById("order-reset")?.addEventListener("click", () => { orderSelection = []; renderBattleTwo(); });
        const next = () => goRoute(11);
        document.getElementById("image-order-next")?.addEventListener("click", next);
        document.getElementById("image-order-skip").addEventListener("click", next);
        if (orderAnswered) setTimeout(() => showBattleReview({ correct, selected: orderSelection.map((value) => content.orderSteps[value]).join(" → "), answer: content.orderSteps.join(" → "), explanation: "文章をAI用の数字にする → 最初のノイズを用意する → 言葉を手がかりに何度も直す → 人が見える画像へ戻す、の順です。", buttonText: "OK・工程10へ", onContinue: next }), 1020);
      }

      function startBoss() {
        routeIndex = 13;
        bossIndex = 0;
        bossScore = 0;
        bossAnswered = false;
        bossChoice = -1;
        bossOrder = shuffleChoices(content.bossQuestions[0].choices.length);
        skippedBoss = false;
        transition({ boss: true, stage: "画像生成の工房 · 最上階" }, () => navigate("boss"));
      }

      function renderBoss() {
        const q = content.bossQuestions[bossIndex];
        const hit = bossAnswered && bossChoice === q.answer;
        const hp = 3 - bossScore;
        app.innerHTML = `<section class="quest-layout combat-layout image-combat">${roadmap(true)}<section class="boss-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>FINAL BATTLE</small></span></div><span class="encounter-count">完成した絵を守れ · 全3問</span></div><div class="boss-arena image-boss-stack"><div class="boss-visual image-boss-visual"><p class="battle-location">工房の最上階 · ノイズワイバーン</p><div class="noise-wyvern ${bossAnswered ? (hit ? "boss-hit" : "boss-dodge") : ""}"><span>✦</span><i></i><i></i></div><h2>ノイズワイバーン</h2><p>完成した白い猫の絵を守ろう</p><div class="hp-line"><span>BOSS HP</span><b>${hp} / 3</b></div><div class="hp-track boss-hp-track"><span style="width:${(hp / 3) * 100}%"></span></div></div><div class="boss-question-panel"><div class="boss-question-top"><p class="eyebrow">問題 ${bossIndex + 1} / 3</p><div class="boss-progress"><span style="width:${((bossIndex + 1) / 3) * 100}%"></span></div></div><h1>${q.prompt}</h1><div class="boss-options">${q.choices.map((choice, i) => `<button data-image-boss="${i}" ${bossAnswered ? "disabled" : ""} class="${bossAnswered && i === q.answer ? "correct-answer" : ""} ${bossAnswered && i === bossChoice && i !== q.answer ? "wrong-answer" : ""}"><span>${String.fromCharCode(65 + i)}</span>${choice}</button>`).join("")}</div>${bossAnswered ? `<div class="boss-feedback ${hit ? "feedback-good" : "feedback-review"}"><strong>${hit ? "正解！魔法がヒット！" : "おしい！正解を確認しよう"}</strong><span>${q.explanation}</span><button class="primary-button" id="image-boss-next">${bossIndex === 2 ? "結果を見る" : "次の問題へ"} →</button></div>` : ""}</div></div><div class="combat-skip"><span>スキップ時は勝敗を付けず、まとめへ進みます</span><button class="skip-button" id="image-boss-skip">ボス戦をスキップ</button></div>${bossAnswered ? `<div class="combat-result-flash ${hit ? "is-critical" : "is-miss"}"><strong>${hit ? "正解！" : "おしい！"}</strong><span>${hit ? "CRITICAL!" : "MISS"}</span></div>` : ""}</section></section>`;
        if (!bossOrder.length) bossOrder = shuffleChoices(q.choices.length);
        arrangeChoices("[data-image-boss]", "data-image-boss", bossOrder, true);
        document.querySelector(".boss-question-panel .boss-options")?.insertAdjacentHTML("afterend", hintBox(q.hint));
        document.querySelectorAll("[data-image-boss]").forEach((button) => button.addEventListener("click", () => { bossChoice = Number(button.dataset.imageBoss); bossAnswered = true; if (bossChoice === q.answer) bossScore += 1; renderBoss(); }));
        document.getElementById("image-boss-next")?.addEventListener("click", advanceBoss);
        document.getElementById("image-boss-skip").addEventListener("click", () => { skippedBoss = true; bossAnswered = false; navigate("result"); });
        if (bossAnswered) setTimeout(advanceBoss, 950);
      }
      function advanceBoss() { if (!bossAnswered || document.querySelector(".battle-review-overlay")) return; if (bossIndex < 2) { bossIndex += 1; bossAnswered = false; bossChoice = -1; bossOrder = shuffleChoices(content.bossQuestions[bossIndex].choices.length); renderBoss(); } else showBossReview({ score: bossScore, questions: content.bossQuestions, onContinue: () => navigate("result") }); }

      function renderResult() {
        const outcome = skippedBoss ? "ボス戦をスキップしました" : bossScore === 3 ? "完全勝利！" : bossScore === 2 ? "勝利！" : "敗北 — 学びは続く";
        app.innerHTML = `<section class="result-screen image-result"><div class="result-hero"><span class="result-rune">${bossScore >= 2 ? "✳" : "◇"}</span><p class="eyebrow">QUEST COMPLETE</p><h1>${outcome}</h1><p>${skippedBoss ? "勝敗なしで画像生成AI編を振り返ります。" : `${bossScore} / 3 問正解`}</p></div><div class="result-summary"><div class="result-summary-head"><div><p class="eyebrow">WHAT YOU DISCOVERED</p><h2>画像生成の工房で学んだこと</h2></div><span class="score-seal">${skippedBoss ? "—" : `${bossScore}/3`}</span></div><ul class="takeaways"><li><span>01</span><p>プロンプトは、作りたい画像の主役・場所・光・画風をAIへ伝える命令文です。</p></li><li><span>02</span><p>AIは言葉を手がかりに、ノイズに近い下書きを何度も直して画像へ近づけます。</p></li><li><span>03</span><p>条件を一つずつ変えて比べると、望む画像へ近づけるヒントを見つけやすくなります。</p></li></ul><details class="answer-review"><summary>3問の正答と解説を見る</summary><ol>${content.bossQuestions.map((q) => `<li><strong>${q.choices[q.answer]}</strong><span>${q.explanation}</span></li>`).join("")}</ol></details><p class="result-caveat">Stable Diffusion v1系を参考にした初心者向け模式教材です。途中表示は実際の潜在状態ではなく、ブラウザ上で画像生成モデルは動作していません。</p><div class="result-actions"><button class="primary-button" id="image-home">ホームへ戻る ⌂</button><button class="text-button" id="image-result-references">参考文献を見る</button></div></div></section>`;
        document.getElementById("image-home").addEventListener("click", resetHome);
        document.getElementById("image-result-references").addEventListener("click", openReferences);
      }

      function render(screen) {
        if (screen === "lesson") renderLesson();
        else if (screen === "battle") battleKind === "battle1" ? renderBattleOne() : renderBattleTwo();
        else if (screen === "boss") renderBoss();
        else if (screen === "result") renderResult();
      }

      return { reset, render };
    }
  };
})();

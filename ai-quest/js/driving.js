(function () {
  "use strict";

  const content = window.AIQuestContent.driving;

  window.AIQuestDriving = {
    create({ app, navigate, resetHome, openReferences, escapeHtml, transition, shuffleChoices, arrangeChoices, hintBox, showBattleReview, showBossReview }) {
      let routeIndex = 0;
      let battleKind = "battle1";
      let battleAnswered = false;
      let battleChoice = -1;
      let battleOrder = [];
      let bossIndex = 0;
      let bossScore = 0;
      let bossAnswered = false;
      let bossChoice = -1;
      let bossOrder = [];
      let bossOrderIndex = -1;
      let skippedBoss = false;
      let sensor = "camera";
      let segmentation = false;
      let detected = false;
      let fused = new Set();
      let behavior = "";
      let brake = 0;
      let feedbackStep = 0;
      let playing = false;
      let timer = null;

      const stop = () => { playing = false; if (timer) clearTimeout(timer); timer = null; };
      function reset() {
        stop(); routeIndex = 0; battleKind = "battle1"; battleAnswered = false; battleChoice = -1; battleOrder = [];
        bossIndex = 0; bossScore = 0; bossAnswered = false; bossChoice = -1; bossOrder = []; bossOrderIndex = -1; skippedBoss = false;
        sensor = "camera"; segmentation = false; detected = false; fused = new Set(); behavior = ""; brake = 0; feedbackStep = 0;
      }

      const heading = (n, title, lead) => `<div class="stage-heading driving-heading"><div><p class="eyebrow">${String(n).padStart(2, "0")} / SAFE DRIVE</p><h1>${title}</h1><p>${lead}</p></div></div>`;
      const note = (title, text) => `<div class="note-box driving-note"><strong>${title}</strong><p>${text}</p></div>`;

      function roadmap(locked = false) {
        const items = content.roadmap.map((item, i) => `<button class="roadmap-item ${i === routeIndex ? "current" : ""} ${item.kind === "battle" ? "roadmap-battle" : ""} ${item.kind === "boss" ? "roadmap-boss" : ""}" type="button" ${locked ? "disabled" : `data-drive-route="${i}"`}><span class="roadmap-number">${item.kind === "battle" ? "⚔" : item.kind === "boss" ? "♛" : String(content.roadmap.slice(0, i + 1).filter(x => x.kind === "learn").length).padStart(2, "0")}</span><span>${escapeHtml(item.title)}</span></button>`).join("");
        return `<aside class="roadmap-panel driving-roadmap ${locked ? "combat-roadmap" : ""}" aria-label="自動運転AI編ロードマップ"><div class="roadmap-header"><p class="eyebrow">QUEST 04</p><h2>未来の街道</h2><p>見て、考えて、安全に止まる冒険</p></div><div class="progress-wrap"><div class="progress-label"><span>街道のロードマップ</span><span>${routeIndex + 1} / 18</span></div><div class="progress-track"><span style="width:${((routeIndex + 1) / 18) * 100}%"></span></div></div><nav class="roadmap-list">${items}</nav><div class="roadmap-bottom"><span class="party-dot">${locked ? "⚔" : "⌁"}</span><span><strong>${locked ? "戦闘中" : "ナビゲーター"}</strong><small>${locked ? "工程移動は一時停止中" : "好きな工程を選べます"}</small></span></div></aside>`;
      }

      function roadScene(mode = "normal") {
        const showDetection = mode === "detection" || mode === "fusion";
        const showPrediction = mode === "prediction" || mode === "risk" || mode === "trajectory" || mode === "feedback" || mode.startsWith("behavior");
        const showTrajectory = mode === "trajectory" || mode === "control" || mode === "feedback";
        const carY = mode === "feedback" ? 390 - Math.min(feedbackStep, 4) * 24 : 365 - brake * .45;
        return `<div class="road-scene mode-${mode} sensor-${sensor} ${segmentation ? "is-segmented" : ""}" role="img" aria-label="学校へ向かう自動運転車と横断歩道の交差点">
          <svg viewBox="0 0 900 500" aria-hidden="true">
            <defs><linearGradient id="driveSky" y2="1"><stop stop-color="#325d66"/><stop offset="1" stop-color="#9ab9a3"/></linearGradient><linearGradient id="driveRoad" y2="1"><stop stop-color="#566064"/><stop offset="1" stop-color="#222d34"/></linearGradient></defs>
            <rect width="900" height="500" fill="url(#driveSky)"/><path class="scene-building" d="M0 70h190v190H0zm690-20h210v210H690z"/><path class="scene-sidewalk" d="M0 250h900v70H0z"/><path class="scene-road" d="M210 500 350 190h200l150 310Z" fill="url(#driveRoad)"/>
            <g class="crosswalk">${[0,1,2,3,4,5].map(i => `<path d="M${300+i*48} ${265+i*2}h38l17 30h-43Z"/>`).join("")}</g>
            <g class="traffic-light" transform="translate(615 122)"><path d="M20 0v145"/><rect x="0" y="0" width="42" height="92" rx="8"/><circle cx="21" cy="22" r="10" class="red"/><circle cx="21" cy="46" r="10"/><circle cx="21" cy="70" r="10"/></g>
            <g class="pedestrian ${mode === "feedback" && feedbackStep >= 2 ? "is-crossing" : ""}" transform="translate(${mode === "feedback" ? 610-Math.max(0,feedbackStep-1)*22 : 605} 223)"><circle cx="0" cy="-28" r="13"/><path d="M0-14v42m0-20-24 17m24-17 22 12M0 28l-17 35m17-35 20 35"/></g>
            ${showPrediction ? '<path class="prediction-path p1" d="M600 268Q540 275 478 286"/><path class="prediction-path p2" d="M600 268Q620 230 640 207"/>' : ""}
            ${showTrajectory ? '<path class="planned-path" d="M455 470Q450 390 451 320T450 245"/>' : ""}
            ${mode === "risk" ? '<circle class="risk-zone" cx="466" cy="291" r="55"/><text class="risk-label" x="466" y="295">進路が重なるかも</text>' : ""}
            <g class="drive-car" transform="translate(390 ${carY})"><path d="M0 50 18 8h94l25 42v48H0Z"/><path class="car-window" d="M26 42h79L91 17H40Z"/><circle cx="27" cy="98" r="16"/><circle cx="111" cy="98" r="16"/><text x="68" y="73">AI</text></g>
            ${showDetection ? '<g class="detect-box pedestrian-box"><rect x="565" y="180" width="82" height="120"/><text x="565" y="173">歩行者 96%</text></g><g class="detect-box light-box"><rect x="607" y="113" width="58" height="112"/><text x="607" y="106">赤信号</text></g>' : ""}
            ${mode === "localization" ? '<g class="location-pin"><circle cx="455" cy="420" r="34"/><path d="m455 470-20-30h40Z"/><text x="455" y="427">自車</text></g><path class="map-match" d="M455 420 450 245"/>' : ""}
            ${mode === "fusion" ? '<g class="fusion-target"><circle cx="606" cy="240" r="70"/><circle cx="606" cy="240" r="48"/><circle cx="606" cy="240" r="24"/></g>' : ""}
            ${sensor === "lidar" ? '<g class="lidar-rays"><path d="M455 410 606 240M455 410 650 170M455 410 270 250M455 410 450 210"/></g>' : ""}
            ${sensor === "radar" ? '<path class="radar-cone" d="M455 410 330 230Q455 160 580 230Z"/>' : ""}
          </svg>
          ${mode === "detection" ? `<button class="pedestrian-hotspot ${detected ? "is-detected" : ""}" type="button" aria-label="歩行者を調べる" data-detect-person>${detected ? "✓ 歩行者を検出" : "ここを押して歩行者を検出"}</button>` : ""}
          <span class="scene-caption">同じ交差点を工程ごとに見ています · 表示は説明用の模式図</span>
        </div>`;
      }

      function lessonContent() {
        const key = content.roadmap[routeIndex].key;
        const views = {
          "drive-overview": `${heading(1,"自動運転の大冒険","車が交差点を見て、安全に止まるまでのつながりを先に見よう。")}<div class="drive-flow">${["情報を集める","周囲を認識","自分の位置","情報を統合","動きを予測","危険を評価","走り方を計画","車を制御","もう一度確認"].map((x,i)=>`<span><b>${i+1}</b>${x}</span>${i<8?'<i>→</i>':''}`).join("")}</div><div class="drive-overview-grid">${roadScene("feedback")}<div class="scenario-card"><strong>今回ずっと使う場面</strong><p>学校へ向かう途中、歩行者が横断歩道を渡り始めました。車は周囲を見て、横断歩道の手前で安全に止まります。</p></div></div>${note("実際のシステムでは", "理解しやすい順番に並べていますが、認識・予測・計画などは同時に何度も更新されます。すべての自動運転車が同じ構成とは限りません。")}`,
          "drive-levels": `${heading(2,"自動運転って何だろう？","人が行う『見る・考える・動かす』を、どこまでシステムが担うかでレベルが分かれます。")}<div class="level-focus"><strong>この冒険で中心に見るもの</strong><span>決められた条件内で、システムが周囲を見て安全に停止する流れ</span><small>レベル4の考え方を理解するための場面です。特定の実車を再現するものではありません。</small></div><div class="driver-compare"><article><b>人が運転</b><span>目と耳で見る</span><span>先を考える</span><span>手足で操作する</span></article><i>⇄</i><article><b>自動運転システム</b><span>センサーで集める</span><span>コンピューターで判断</span><span>制御装置へ指示</span></article></div><div class="level-track">${[0,1,2,3,4,5].map(n=>`<div class="level-${n}"><b>LEVEL ${n}</b><span>${n<2?"人が中心":n===2?"運転支援":n===3?"条件内でシステム・必要時に人へ引継ぎ":n===4?"決められた条件内で自動運転":"人が運転できるすべての条件で自動運転"}</span></div>`).join("")}</div>${note("レベル2とレベル4を区別", "レベル2は人が運転を監視し、必要なら操作する運転支援です。レベル4は、決められた地域・天候・速度などの運行条件内では、人の運転を必要とせずシステムが運転を担います。どこでも走れるという意味ではありません。")}`,
          "drive-sensors": `${heading(3,"車の目と耳を見てみよう","センサーを切り替えて、同じ交差点から集める情報の違いを見よう。")}<div class="sensor-layout"><div class="sensor-controls">${[["camera","カメラ","色や見た目"],["lidar","LiDAR","距離や形"],["radar","レーダー","距離や動き"]].map(x=>`<button data-sensor="${x[0]}" class="${sensor===x[0]?"selected":""}"><b>${x[1]}</b><span>${x[2]}を調べる</span></button>`).join("")}</div>${roadScene("normal")}</div>${note("組み合わせる理由", "それぞれ得意な情報が違います。複数を組み合わせる方式もありますが、車種やシステムによって構成は異なります。")}`,
          "drive-detection": `${heading(4,"写真の中から人を探そう","AIは画像のどこに人・車・信号があるか、四角い枠と種類で表せます。")}${roadScene("detection")}<div class="drive-status detection-result ${detected?"is-complete":""}"><strong>${detected?"✓ 歩行者を検出しました":"黄色い『ここを押す』を選ぼう"}</strong><span>${detected?"種類：歩行者／場所：横断歩道のそば／説明用の信頼度：96%":"歩行者本人でも、黄色い案内ボタンでも反応します。"}</span></div>${note("正式な名前：物体検出", "枠と確率は説明用です。実際の検出結果ではなく、AIが人のように意味を理解していることを示すものでもありません。")}`,
          "drive-segmentation": `${heading(5,"道路を色分けしてみよう","『物を囲む』のではなく、画面全体の場所を種類ごとに塗り分ける処理を比べよう。")}<div class="segmentation-toolbar"><div><strong>${segmentation?"色分け表示中":"通常のカメラ表示"}</strong><span>${segmentation?"青緑＝道路／黄＝歩道／紫＝建物／赤＝歩行者":"ボタンを押すと、AIが場所ごとに分けた説明用表示へ切り替わります。"}</span></div><button id="seg-toggle" class="primary-button">${segmentation?"通常表示と比べる":"色分け表示を見る"}</button></div>${roadScene("segmentation")}<div class="difference-cards"><span><b>物体検出</b>「人はここ」と、物を四角い枠で囲む</span><span><b>セマンティックセグメンテーション</b>「ここは道路、ここは歩道」と、画面の場所を種類別に塗る</span></div>`,
          "drive-localization": `${heading(6,"車は今どこにいる？","周りを安全に見るには、地図のどこにいて、どちらを向いているかも必要です。")}${roadScene("localization")}<div class="localization-sources"><span>衛星測位</span><b>＋</b><span>地図</span><b>＋</b><span>センサーの特徴</span><b>→</b><strong>位置と向きを推定</strong></div>${note("GPSだけではない", "建物などで電波が届きにくい場所もあります。地図やセンサーなど複数の手がかりを使う方式があります。認識とは別の処理です。")}`,
          "drive-fusion": `${heading(7,"バラバラの情報をまとめよう","同じ歩行者について集めた情報を、一つの周辺状況として整理しよう。")}${roadScene("fusion")}<div class="fusion-buttons">${[["camera","カメラ：人らしい見た目"],["lidar","LiDAR：位置と形"],["radar","レーダー：距離や動き"]].map(x=>`<button data-fuse="${x[0]}" class="${fused.has(x[0])?"selected":""}">${fused.has(x[0])?"✓ ":""}${x[1]}</button>`).join("")}<strong>${fused.size}/3 の情報を統合</strong></div>${note("正式な名前：センサーフュージョン", "複数のセンサーや認識結果を組み合わせ、車の周りに何があるかを整理します。")}`,
          "drive-prediction": `${heading(8,"人は次にどこへ行く？","歩行者が次に動きそうな方向を、一つではなく複数の可能性として考えます。")}${roadScene("prediction")}<div class="prediction-legend"><span>太い矢印：横断する可能性</span><span>細い矢印：歩道に残る可能性</span></div>${note("未来を当てる魔法ではない", "予測は確実な未来ではありません。起こりそうな複数の動きを考え、安全側の計画に役立てます。")}`,
          "drive-risk": `${heading(9,"このまま進んだらどうなる？","予測した未来を使って、選択肢を決める前に『危険がないか』を調べます。")}<div class="process-chain"><span>入力：歩行者の予測経路＋車の速さと距離</span><b>→</b><strong>進路が重なる可能性を評価</strong><b>→</b><span>出力：停止できる計画が必要</span></div>${roadScene("risk")}<div class="risk-meter"><b>危険度</b><span><i style="width:82%"></i></span><strong>高い：停止できる計画が必要</strong></div>${note("この工程を分ける理由", "予測は『人がどこへ動くかもしれないか』、リスク評価は『その動きが自分の車にとって危険か』を調べます。次の工程で車の行動を選びます。")}`,
          "drive-behavior": `${heading(10,"車はどうするべき？","危険評価の結果を受けて、進む・減速・停止のどれを選ぶか試そう。")}<div class="process-chain"><span>入力：歩行者が横断する可能性＋赤信号＋停止距離</span><b>→</b><strong>車の行動を選ぶ</strong></div><div class="behavior-demo ${behavior?`choice-${behavior}`:""}">${roadScene(behavior?`behavior-${behavior}`:"risk")}<div class="behavior-outcome"><strong>${behavior==="進む"?"危険！進路が重なる":behavior==="減速する"?"まだ注意：停止位置を決めよう":behavior==="停止する"?"GOOD：横断歩道の手前で停止":"下の3つから行動を選んで結果を見よう"}</strong><span>${behavior==="進む"?"歩行者が渡る場所へ車が進んでしまいます。":behavior==="減速する"?"速さは下がりますが、この場面では停止する計画が必要です。":behavior==="停止する"?"歩行者が渡り終えるまで安全な位置で待ちます。":"選んだ結果に合わせて、この表示が切り替わります。"}</span></div></div><div class="behavior-choices">${["進む","減速する","停止する"].map(x=>`<button data-behavior="${x}" class="${behavior===x?"selected":""}">${x}</button>`).join("")}</div>`,
          "drive-trajectory": `${heading(11,"どの道を通る？","『停止する』という行動を、どこを通り、どの位置で、どんな速さになるかという線へ変えます。")}<div class="process-chain"><span>入力：停止する＋車線＋横断歩道＋今の速さ</span><b>→</b><strong>速度つきの軌道を作る</strong><b>→</b><span>出力：横断歩道の手前で0 km/h</span></div>${roadScene("trajectory")}<div class="route-scale"><span><b>大まかな経路</b>学校までどの道路を通るか</span><i>→</i><span><b>細かな軌道</b>今この瞬間、車線内のどこを何秒後に通るか</span></div>${note("行動計画と軌道計画", "『停止する』が行動計画。そのために横断歩道の手前へ滑らかに減速する線を作るのが軌道計画です。")}`,
          "drive-control": `${heading(12,"ハンドルとブレーキを動かそう","軌道計画が決めた『横断歩道の手前で0 km/h』を、車の装置への指示に変えます。")}<div class="process-chain"><span>計画：この位置で停止</span><b>→</b><strong>制御：必要なブレーキ量を計算</strong><b>→</b><span>車の速度が変わる</span></div><div class="control-lab">${roadScene("control")}<div class="pedal-panel"><label>ブレーキ <strong>${brake}%</strong><input id="brake-slider" type="range" min="0" max="100" step="10" value="${brake}"></label><div class="speed-readout"><span>速度</span><b>${Math.max(0,30-Math.round(brake*.3))} km/h</b><small>${brake===100?"停止しました":"ブレーキを強くすると減速"}</small></div></div></div>${note("判断と制御は別", "前の工程は『どこでどう走るか』を決めました。この工程は、その計画どおりに動くためのハンドル・アクセル・ブレーキ指示を扱います。")}`,
          "drive-feedback": `${heading(13,"もう一度、周りを見よう","歩行者が横断し、車が安全に止まるまで、見る・考える・動かすを連続再生しよう。")}<div class="feedback-timeline">${["待つ","確認","横断開始","予測更新","停止計画","ブレーキ","安全に停止"].map((x,i)=>`<span class="${i===feedbackStep?"current":i<feedbackStep?"done":""}">${i+1}<small>${x}</small></span>`).join("")}</div><div class="feedback-lab">${roadScene("feedback")}<div class="feedback-panel"><strong>${["歩行者は歩道にいる","周囲をもう一度確認","歩行者が横断を開始","横断方向の予測を更新","停止計画へ変更","ブレーキを強めて減速","横断歩道の手前で安全に停止"][feedbackStep]}</strong><div class="feedback-progress"><i style="width:${feedbackStep/6*100}%"></i></div><div><button id="feedback-step" class="secondary-button">1ステップ進める</button><button id="feedback-play" class="secondary-button">${playing?"一時停止":"自動再生"}</button><button id="feedback-reset" class="text-button">リセット</button></div></div></div>${note("フィードバックと再計画", "歩行者は横断歩道の中央方向へ動き、車は途中から減速して停止します。走行中は新しい情報を受け取り、短い間隔で計画を更新します。")}`,
          "drive-limits": `${heading(14,"自動運転にも苦手がある","安全に使える条件を決め、人が確認・改善し続ける必要があります。")}<div class="driving-limit-cards"><article><b>☂</b><strong>悪天候</strong><span>雨・雪・霧で見えにくい</span></article><article><b>◌</b><strong>センサー</strong><span>汚れや逆光、遮蔽物</span></article><article><b>⚠</b><strong>複雑な道路</strong><span>工事や急な飛び出し</span></article><article><b>⌖</b><strong>運行条件</strong><span>地域・速度・時間の制限</span></article></div><div class="challenge-balance"><span><b>技術の確認</b>認識・予測・故障時の安全</span><span><b>制度の確認</b>交通ルール・責任・運行許可</span></div>${note("一つだけの問題ではない", "実用化には技術、安全評価、道路環境、法律・制度、社会の受け入れなど複数の課題が関係します。")}`,
          "drive-cases": `${heading(15,"本当に走っている自動運転車","実際のサービスも、走れる地域や条件、運行の形がそれぞれ違います。")}<div class="case-cards"><article><span>米国の例</span><h2>Waymoの自動運転配車サービス</h2><p>指定されたサービス地域で、Waymo Driverを搭載した車両による配車サービスが提供されています。</p><a href="https://waymo.com/waymo-driver/" target="_blank" rel="noreferrer">Waymo公式資料 ↗</a></article><article><span>日本の例</span><h2>永平寺町のレベル4移動サービス</h2><p>決められた経路・速度などの条件で運行する、地域の移動サービスです。</p><a href="https://www.mlit.go.jp/report/press/jidosha07_hh_000448.html" target="_blank" rel="noreferrer">国土交通省公式資料 ↗</a></article></div>${note("情報確認日：2026年11月9日", "運行地域・時間・利用条件は変わる可能性があります。利用時は各サービスの最新公式情報を確認してください。")}`
        };
        return views[key] || "";
      }

      function goRoute(index) {
        stop(); routeIndex = Math.max(0, Math.min(17, index)); const item = content.roadmap[routeIndex];
        if (item.event === "battle1" || item.event === "battle2") { battleKind = item.event; battleAnswered = false; battleChoice = -1; battleOrder = shuffleChoices((battleKind === "battle1" ? content.battleOne : content.battleTwo).choices.length); transition({ stage: "未来の街道", enemy: "ノイズコーンが現れた！" }, () => navigate("battle")); }
        else if (item.event === "boss") startBoss(); else navigate("lesson");
      }

      function bindLesson() {
        document.querySelectorAll("[data-drive-route]").forEach(b => b.addEventListener("click", () => goRoute(Number(b.dataset.driveRoute))));
        document.getElementById("drive-prev")?.addEventListener("click", () => goRoute(routeIndex - 1));
        document.getElementById("drive-next")?.addEventListener("click", () => goRoute(routeIndex + 1));
        document.getElementById("drive-references")?.addEventListener("click", openReferences);
        document.querySelectorAll("[data-sensor]").forEach(b => b.addEventListener("click", () => { sensor = b.dataset.sensor; renderLesson(); }));
        document.querySelector("[data-detect-person]")?.addEventListener("click", () => { detected = true; renderLesson(); });
        document.querySelector(".lesson-drive-detection .pedestrian")?.addEventListener("click", () => { detected = true; renderLesson(); });
        document.getElementById("seg-toggle")?.addEventListener("click", () => { segmentation = !segmentation; renderLesson(); });
        document.querySelectorAll("[data-fuse]").forEach(b => b.addEventListener("click", () => { fused.add(b.dataset.fuse); sensor = b.dataset.fuse; renderLesson(); }));
        document.querySelectorAll("[data-behavior]").forEach(b => b.addEventListener("click", () => { behavior = b.dataset.behavior; renderLesson(); }));
        document.getElementById("brake-slider")?.addEventListener("input", e => { brake = Number(e.target.value); renderLesson(); });
        document.getElementById("feedback-step")?.addEventListener("click", () => { stop(); feedbackStep = feedbackStep >= 6 ? 0 : feedbackStep + 1; renderLesson(); });
        document.getElementById("feedback-reset")?.addEventListener("click", () => { stop(); feedbackStep = 0; renderLesson(); });
        document.getElementById("feedback-play")?.addEventListener("click", () => { if (playing) stop(); else { playing = true; tick(); } renderLesson(); });
      }
      function tick() { if (!playing) return; timer = setTimeout(() => { feedbackStep = feedbackStep >= 6 ? 0 : feedbackStep + 1; renderLesson(); tick(); }, 900); }

      function renderLesson() {
        app.innerHTML = `<section class="quest-layout driving-layout">${roadmap(false)}<section class="lesson-main"><div class="lesson-topline"><span class="crumb">未来の街道 <span>›</span> 複数センサー型の自動運転</span><button class="text-button" id="drive-references">参考文献・技術補足 ↗</button></div><div class="lesson-content driving-content lesson-${content.roadmap[routeIndex].key}">${lessonContent()}</div><div class="lesson-controls"><button class="secondary-button" id="drive-prev" ${routeIndex===0?"disabled":""}>← 前の工程</button><div class="control-hint">左の工程を自由に選べます</div><button class="primary-button" id="drive-next">${content.roadmap[routeIndex+1]?.kind==="battle"?"ミニバトルへ":content.roadmap[routeIndex+1]?.kind==="boss"?"ボス戦へ進む":"次の工程へ"} →</button></div></section></section>`;
        bindLesson();
      }

      function enemy(hit, boss = false) {
        return `<div class="${boss?"boss-visual drive-boss-visual":"enemy-stage drive-enemy-stage"}"><p class="battle-location">未来の街道 · ${boss?"暴走シグナルゴーレム":"ノイズコーンが現れた"}</p><div class="drive-enemy ${hit?"enemy-hit":""}"><span>${boss?"!":"▲"}</span><i></i><i></i></div><${boss?"h2":"div"} class="enemy-name">${boss?"暴走シグナルゴーレム":"ノイズコーン"}</${boss?"h2":"div"}></div>`;
      }
      function renderBattle() {
        const q = battleKind === "battle1" ? content.battleOne : content.battleTwo;
        const correct = battleAnswered && battleChoice === q.answer; const hp = correct ? 0 : 1;
        app.innerHTML = `<section class="quest-layout combat-layout drive-combat">${roadmap(true)}<section class="encounter-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>MINI BATTLE</small></span></div><span class="encounter-count">安全運転チェック</span></div><div class="battle-arena">${enemy(correct)}<div class="hp-line drive-hp"><span>ENEMY HP</span><b>${hp} / 1</b></div><div class="hp-track drive-hp"><span style="width:${hp*100}%"></span></div><div class="battle-card"><p class="eyebrow">${battleKind==="battle1"?"MINI BATTLE 1":"MINI BATTLE 2"}</p><h1>${escapeHtml(q.prompt)}</h1><p class="battle-instructions">ミニバトル！ ここまで学んだAIの仕組みをクイズで確認しよう！ 正解してモンスターを倒そう！</p><div class="battle-choices">${q.choices.map((x,i)=>`<button data-drive-answer="${i}" ${battleAnswered?"disabled":""} class="${battleAnswered&&i===q.answer?"correct-answer":""} ${battleAnswered&&i===battleChoice&&i!==q.answer?"wrong-answer":""}">${escapeHtml(x)}</button>`).join("")}</div>${battleAnswered?`<div class="battle-feedback ${correct?"feedback-good":"feedback-review"}"><strong>${correct?"正解！安全ルートへ！":"おしい！解説を確認しよう"}</strong><span>${escapeHtml(q.explanation)}</span><button class="primary-button" id="drive-battle-next">次の工程へ →</button></div>`:""}</div></div><div class="combat-skip"><span>スキップしても次の工程へ進めます</span><button class="skip-button" id="drive-battle-skip">戦闘をスキップ</button></div>${battleAnswered?`<div class="combat-result-flash ${correct?"is-critical":"is-miss"}"><strong>${correct?"正解！":"おしい！"}</strong><span>${correct?"CRITICAL!":"MISS"}</span></div>`:""}</section></section>`;
        document.querySelectorAll("[data-drive-answer]").forEach(b=>b.addEventListener("click",()=>{battleChoice=Number(b.dataset.driveAnswer);battleAnswered=true;renderBattle();}));
        const next=()=>goRoute(battleKind==="battle1"?8:13); document.getElementById("drive-battle-next")?.addEventListener("click",next); document.getElementById("drive-battle-skip").addEventListener("click",next); if(battleAnswered)setTimeout(()=>showBattleReview({correct,selected:q.choices[battleChoice],answer:q.choices[q.answer],explanation:q.explanation,buttonText:"OK・次の工程へ",onContinue:next}),1020);
      }
      function startBoss(){routeIndex=17;bossIndex=0;bossScore=0;bossAnswered=false;bossChoice=-1;bossOrder=shuffleChoices(content.bossQuestions[0].choices.length);bossOrderIndex=0;skippedBoss=false;transition({boss:true,stage:"未来の街道 · 最終試験"},()=>navigate("boss"));}
      function renderBoss(){const q=content.bossQuestions[bossIndex];const hit=bossAnswered&&bossChoice===q.answer;const hp=3-bossScore;app.innerHTML=`<section class="quest-layout combat-layout drive-combat">${roadmap(true)}<section class="boss-screen"><div class="combat-top"><div class="brand"><span class="brand-mark">AQ</span><span>AI QUEST <small>FINAL BATTLE</small></span></div><span class="encounter-count">安全運転の試練 · 全3問</span></div><div class="boss-arena">${enemy(hit,true)}<div class="hp-line drive-hp"><span>BOSS HP</span><b>${hp} / 3</b></div><div class="hp-track drive-hp"><span style="width:${hp/3*100}%"></span></div><div class="boss-question-panel"><div class="boss-question-top"><p class="eyebrow">問題 ${bossIndex+1} / 3</p><div class="boss-progress"><span style="width:${(bossIndex+1)/3*100}%"></span></div></div><h1>${escapeHtml(q.prompt)}</h1><div class="boss-options">${q.choices.map((x,i)=>`<button data-drive-boss="${i}" ${bossAnswered?"disabled":""} class="${bossAnswered&&i===q.answer?"correct-answer":""} ${bossAnswered&&i===bossChoice&&i!==q.answer?"wrong-answer":""}"><span>${String.fromCharCode(65+i)}</span>${escapeHtml(x)}</button>`).join("")}</div>${bossAnswered?`<div class="boss-feedback ${hit?"feedback-good":"feedback-review"}"><strong>${hit?"正解！ゴーレムにヒット！":"おしい！正解を確認しよう"}</strong><span>${escapeHtml(q.explanation)}</span><button class="primary-button" id="drive-boss-next">${bossIndex===2?"結果を見る":"次の問題へ"} →</button></div>`:""}</div></div><div class="combat-skip"><span>スキップ時は勝敗を付けず、まとめへ進みます</span><button class="skip-button" id="drive-boss-skip">ボス戦をスキップ</button></div>${bossAnswered?`<div class="combat-result-flash ${hit?"is-critical":"is-miss"}"><strong>${hit?"正解！":"おしい！"}</strong><span>${hit?"CRITICAL!":"MISS"}</span></div>`:""}</section></section>`;document.querySelectorAll("[data-drive-boss]").forEach(b=>b.addEventListener("click",()=>{bossChoice=Number(b.dataset.driveBoss);bossAnswered=true;if(bossChoice===q.answer)bossScore++;renderBoss();}));document.getElementById("drive-boss-next")?.addEventListener("click",advanceBoss);document.getElementById("drive-boss-skip").addEventListener("click",()=>{skippedBoss=true;bossAnswered=false;navigate("result");});if(bossAnswered)setTimeout(advanceBoss,950);}
      function advanceBoss(){if(!bossAnswered||document.querySelector(".battle-review-overlay"))return;if(bossIndex<2){bossIndex++;bossAnswered=false;bossChoice=-1;bossOrder=shuffleChoices(content.bossQuestions[bossIndex].choices.length);bossOrderIndex=bossIndex;renderBoss();}else showBossReview({score:bossScore,questions:content.bossQuestions,onContinue:()=>navigate("result")});}
      function renderResult(){const outcome=skippedBoss?"ボス戦をスキップしました":bossScore===3?"完全勝利！":bossScore===2?"勝利！":"敗北 — 学びは続く";app.innerHTML=`<section class="result-screen driving-result"><div class="result-hero"><span class="result-rune">⌁</span><p class="eyebrow">QUEST COMPLETE</p><h1>${outcome}</h1><p>${skippedBoss?"勝敗なしで自動運転AI編を振り返ります。":`${bossScore} / 3 問正解`}</p></div><div class="result-summary"><div class="result-summary-head"><div><p class="eyebrow">WHAT YOU DISCOVERED</p><h2>未来の街道で学んだこと</h2></div><span class="score-seal">${skippedBoss?"—":`${bossScore}/3`}</span></div><ul class="takeaways"><li><span>01</span><p>センサーで集めた情報から、人・信号・道路と自分の位置を整理します。</p></li><li><span>02</span><p>周りの動きを予測し、危険を評価して、安全な行動と軌道を計画します。</p></li><li><span>03</span><p>車両制御が計画をブレーキなどの操作へ変え、周囲を見直して再計画します。</p></li></ul><details class="answer-review"><summary>3問の正答と解説を見る</summary><ol>${content.bossQuestions.map(q=>`<li><strong>${escapeHtml(q.choices[q.answer])}</strong><span>${escapeHtml(q.explanation)}</span></li>`).join("")}</ol></details><p class="result-caveat">複数センサー型システムを参考にした模式教材です。自動運転の構成や運行条件は車両・サービスごとに異なります。</p><div class="result-actions"><button class="primary-button" id="drive-home">ホームへ戻る ⌂</button><button class="text-button" id="drive-result-references">参考文献を見る</button></div></div></section>`;document.getElementById("drive-home").addEventListener("click",resetHome);document.getElementById("drive-result-references").addEventListener("click",openReferences);}
      const battleEnhancer = new MutationObserver(() => {
        if (app.querySelector("[data-drive-answer]")) {
          const q = battleKind === "battle1" ? content.battleOne : content.battleTwo;
          if (!battleOrder.length) battleOrder = shuffleChoices(q.choices.length);
          arrangeChoices("[data-drive-answer]", "data-drive-answer", battleOrder);
          if (!app.querySelector(".battle-card .battle-hint")) app.querySelector(".battle-card .battle-choices")?.insertAdjacentHTML("afterend", hintBox(q.hint));
        }
        if (app.querySelector("[data-drive-boss]")) {
          const q = content.bossQuestions[bossIndex];
          if (bossOrderIndex !== bossIndex || !bossOrder.length) { bossOrder = shuffleChoices(q.choices.length); bossOrderIndex = bossIndex; }
          arrangeChoices("[data-drive-boss]", "data-drive-boss", bossOrder, true);
          if (!app.querySelector(".boss-question-panel .battle-hint")) app.querySelector(".boss-question-panel .boss-options")?.insertAdjacentHTML("afterend", hintBox(q.hint));
        }
      });
      battleEnhancer.observe(app, { childList: true, subtree: true });
      function render(screen){if(screen==="lesson")renderLesson();else if(screen==="battle")renderBattle();else if(screen==="boss")renderBoss();else if(screen==="result")renderResult();}
      return { reset, render };
    }
  };
})();

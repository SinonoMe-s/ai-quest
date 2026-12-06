/* Local, fixed learning material for AI QUEST. No network-backed content. */
window.AIQuestContent = {
  topics: [
    { id: "conversation", title: "ことばの森", subtitle: "会話AIの返事ができるまで", status: "公開中", active: true, description: "いつものチャットを入り口に、入力から返事が届くまでを一歩ずつ探検します。", icon: "〽" },
    { id: "reinforcement", title: "試練のダンジョン", subtitle: "強化学習AIはどうやって攻略法を学ぶ？", status: "公開中", active: true, description: "AIが試行錯誤し、報酬を手がかりに宝箱までの方策を学ぶ冒険です。", icon: "⚔" },
    { id: "image", title: "画像生成の工房", subtitle: "言葉から絵ができるまで", status: "公開中", active: true, description: "見習い絵師になって、潜在拡散モデルが白い猫の絵を作る流れをたどります。", icon: "✳" },
    { id: "driving", title: "未来の街道", subtitle: "見て、考えて、安全に止まるまで", status: "公開中", active: true, description: "同じ交差点を見ながら、センサー・認識・予測・計画・制御が安全運転につながる流れをたどります。", icon: "⌁" }
  ],
  dialogue: {
    question: "明日の遠足、雨が降りそう。何を持っていけばいい？",
    answer: "天気予報を見て、雨が降りそうなら折りたたみ傘やレインコートを用意するといいよ。",
    followupQuestion: "荷物を軽くしたいな。",
    followupAnswer: "小さくたためる傘や、薄手のレインコートがよさそうです。"
  },
  inputPieces: ["明日の", "遠足、", "雨が", "降りそう。", "何を", "持っていけば", "いい？"],
  replyPieces: ["天気予報を見て、", "雨が降りそうなら", "折りたたみ傘や", "レインコートを", "用意すると", "いいよ。"],
  roadmap: [
    { title: "全体像：会話AIはどうやって返事を作るの？", kind: "learn", key: "overview" },
    { title: "AIに質問が届く", kind: "learn", key: "arrival" },
    { title: "文章をトークンに分ける", kind: "learn", key: "tokenize" },
    { title: "トークンを数字に変える", kind: "learn", key: "numbers" },
    { title: "ことば同士の関係を調べる", kind: "learn", key: "attention" },
    { title: "ミニバトル：手がかりを見つける", kind: "battle" },
    { title: "AI内部で情報を処理する", kind: "learn", key: "layers" },
    { title: "次のトークンを予測する", kind: "learn", key: "predict" },
    { title: "予測を繰り返す", kind: "learn", key: "repeat" },
    { title: "完成した返事を届ける", kind: "learn", key: "delivery" },
    { title: "ボス戦：会話AIの仕組み", kind: "boss", key: "conversation-boss" }
  ],
  skirmish: {
    prompt: "質問の中から、雨具の提案に役立つ手がかりを選ぼう。",
    choices: ["雨が降りそう", "明日", "いい？"],
    answer: 0,
    hint: "返事で『雨具』をすすめる理由になった言葉を探してみよう。",
    explanation: "『雨が降りそう』は、雨具を提案する理由になる手がかりです。ほかのことばも文全体の一部として使われます。"
  },
  bossQuestions: [
    {
      prompt: "AIが読むために、文章を小さなトークンに分けるのはなぜ？",
      choices: ["文章をモデルが扱う単位にするため", "文字を大きく表示するため", "質問をインターネットで探すため", "答えを一つに決めるため"],
      answer: 0,
      hint: "AIが文章をそのまま一気に読むのではなく、小さな単位で扱うことを思い出そう。",
      explanation: "トークンは、モデルが文章を処理するときの小さな単位です。単語と同じ区切りとは限りません。"
    },
    {
      prompt: "ことばの順番をモデルに伝える情報は、どんな役に立つ？",
      choices: ["どの順で並んでいるかを伝える", "単語の意味を辞書から探す", "答えの正しさを保証する", "人の声の大きさを測る"],
      answer: 0,
      hint: "同じ言葉でも、並ぶ順番が変わると文章の意味が変わることがあります。",
      explanation: "位置の情報を加えると、モデルはトークンがどの順番にあるかを扱えます。"
    },
    {
      prompt: "GPT-3を題材にした文章生成では、返事はどうやって作られる？",
      choices: ["前までの文脈を使い、次のトークンを順に予測する", "完成した返事を毎回本から探す", "人が一文字ずつ選ぶ", "最初の質問を画像に変える"],
      answer: 0,
      hint: "完成文を一度に出すのではなく、『次に続くもの』を考える工程を思い出そう。",
      explanation: "モデルは前までの文脈から次のトークンを予測し、それを文脈に加えて続きを作ります。"
    }
  ],
  reinforcement: {
    roadmap: [
      { title: "冒険の全体像", key: "rl-overview" },
      { title: "強化学習って何？", key: "rl-basics" },
      { title: "今回のAIを紹介", key: "rl-agent" },
      { title: "ダンジョンを観察", key: "rl-state" },
      { title: "AIが行動を選ぶ", key: "rl-action" },
      { title: "行動の結果と報酬", key: "rl-reward" },
      { title: "Q値を更新する", key: "rl-update" },
      { title: "何度も挑戦する", key: "rl-train" },
      { title: "学習した方策を見る", key: "rl-policy" },
      { title: "報酬を変えてみる", key: "rl-change" },
      { title: "学習前後を比較", key: "rl-compare" },
      { title: "ボス戦", key: "rl-boss", kind: "boss" }
    ],
    battle: {
      prompt: "宝箱までの単純な報酬合計が一番大きいルートはどれ？",
      choices: [
        "A：8歩・宝箱 +20・罠なし",
        "B：6歩・宝箱 +20・罠 −10",
        "C：10歩・宝箱 +20・罠なし"
      ],
      totals: [12, 4, 10],
      answer: 0,
      hint: "1歩ごとの−1と、罠の−10を、宝箱の+20から引いて比べよう。",
      explanation: "Aは +20−8＝+12、Bは +20−6−10＝+4、Cは +20−10＝+10。最も大きいのはAです。ここでは割引将来報酬やQ値ではなく、単純な合計だけを比べています。"
    },
    bossQuestions: [
      {
        prompt: "AIは行動したあと、何を手がかりに次の行動を学ぶ？",
        choices: ["受け取った報酬と次の状態", "画面の色だけ", "人が決めた一本道", "行動した回数だけ"],
        answer: 0,
        hint: "行動した直後にもらうものと、移動先で起こることに注目しよう。",
        explanation: "Q-learningは、行動でもらった報酬と、移動先で期待できる将来の報酬を手がかりにQ値を更新します。"
      },
      {
        prompt: "よい行動が分かっていても、ときどき別の行動を試すのはなぜ？",
        choices: ["もっとよい道を見つける可能性があるから", "Q値を消すため", "必ず罠を踏むため", "宝箱を遠ざけるため"],
        answer: 0,
        hint: "知っている道だけでは、まだ試していない近道を見つけられません。",
        explanation: "探索を少し残すと、まだ試していない道に、より大きな報酬があるか確かめられます。"
      },
      {
        prompt: "学習でQ値が変わると、AIの行動はどう変わる？",
        choices: ["高いQ値の行動を選びやすくなる", "上下左右を選べなくなる", "報酬を見なくなる", "毎回同じ失敗だけを繰り返す"],
        answer: 0,
        hint: "Q値は『その場所で、その行動を選ぶよさ』を表していました。",
        explanation: "方策は状態ごとのQ値を手がかりにします。学習後は、高い将来報酬につながる行動を活用しやすくなります。"
      }
    ]
  },
  driving: {
    roadmap: [
      { title: "自動運転の大冒険", key: "drive-overview", kind: "learn" },
      { title: "自動運転って何だろう？", key: "drive-levels", kind: "learn" },
      { title: "車の目と耳を見てみよう", key: "drive-sensors", kind: "learn" },
      { title: "写真の中から人を探そう", key: "drive-detection", kind: "learn" },
      { title: "道路を色分けしてみよう", key: "drive-segmentation", kind: "learn" },
      { title: "車は今どこにいる？", key: "drive-localization", kind: "learn" },
      { title: "バラバラの情報をまとめよう", key: "drive-fusion", kind: "learn" },
      { title: "ミニバトル：車は何を見つけた？", key: "drive-battle-one", kind: "battle", event: "battle1" },
      { title: "人は次にどこへ行く？", key: "drive-prediction", kind: "learn" },
      { title: "このまま進んだらどうなる？", key: "drive-risk", kind: "learn" },
      { title: "車はどうするべき？", key: "drive-behavior", kind: "learn" },
      { title: "どの道を通る？", key: "drive-trajectory", kind: "learn" },
      { title: "ミニバトル：安全な走り方", key: "drive-battle-two", kind: "battle", event: "battle2" },
      { title: "ハンドルとブレーキを動かそう", key: "drive-control", kind: "learn" },
      { title: "もう一度、周りを見よう", key: "drive-feedback", kind: "learn" },
      { title: "自動運転にも苦手がある", key: "drive-limits", kind: "learn" },
      { title: "本当に走っている自動運転車", key: "drive-cases", kind: "learn" },
      { title: "ボス戦：安全運転の試練", key: "drive-boss", kind: "boss", event: "boss" }
    ],
    battleOne: {
      prompt: "横断歩道の手前で安全に止まるため、車が確かめたい情報はどれ？",
      choices: ["歩行者の位置・信号・車の速さ", "車内の音楽の曲名", "近くの建物の壁の色"],
      answer: 0,
      hint: "安全に止まるには、車の周りと車自身の動きの両方が必要です。",
      explanation: "歩行者の位置や動き、信号、車の速さと距離は、安全に止まれるか考える大切な手がかりです。"
    },
    battleTwo: {
      prompt: "歩行者が横断歩道を渡り始めた。いちばん安全な走行計画はどれ？",
      choices: ["横断歩道の手前で減速して停止する", "同じ速さのまま横断歩道へ進む", "歩行者より先に急加速して通り抜ける"],
      answer: 0,
      hint: "歩行者が進む場所を先に確保する走り方を考えよう。",
      explanation: "歩行者の横断を予測し、余裕をもって横断歩道の手前で止まる計画へ変えるのが安全です。"
    },
    bossQuestions: [
      { prompt: "センサーと物体認識は、何のために使う？", choices: ["周りの人・車・道路などを知るため", "目的地を勝手に変えるため", "車の色を毎秒変えるため", "必ず晴れにするため"], answer: 0, hint: "車が安全に考える前に、まず周囲の何を知る必要があるか考えよう。", explanation: "センサーで周囲の情報を集め、物体認識で人・車・信号などを見つけます。" },
      { prompt: "『歩行者の動きを予測する』ことと『走り方を決める』ことの違いは？", choices: ["予測は起こりそうな動き、計画は車が取る行動を考える", "どちらも車のブレーキを直接動かす", "どちらも地図を描くだけ", "違いはない"], answer: 0, hint: "『人がどう動くか』と『車がどう動くか』を分けて考えよう。", explanation: "予測は周囲がどう動く可能性があるかを考え、行動計画はそれを受けて進む・減速・停止を決めます。" },
      { prompt: "車が安全に停止するまで、判断と制御はどうつながる？", choices: ["停止を計画し、制御がブレーキへ指示を出す", "カメラが直接タイヤを止める", "地図だけで自動的に止まる", "歩行者が車を操作する"], answer: 0, hint: "『止まると決める役割』と『実際に車を動かす役割』は別でした。", explanation: "計画が『止まる』と決め、車両制御が必要な減速度を計算してブレーキなどへ指示します。" }
    ]
  },
  imageGeneration: {
    prompt: "窓辺に座っている白い猫。やわらかな朝の光。絵本風。",
    roadmap: [
      { title: "冒険の全体像", key: "image-overview", kind: "learn" },
      { title: "作りたい絵を言葉で伝える", key: "image-prompt", kind: "learn" },
      { title: "言葉を数値に変える", key: "image-text", kind: "learn" },
      { title: "望む絵に近づける伝え方", key: "image-prompt-guide", kind: "learn" },
      { title: "潜在空間という作業場", key: "image-latent", kind: "learn" },
      { title: "ミニバトル：学習の仕組み", key: "image-battle-one", kind: "battle", event: "battle1" },
      { title: "ノイズから生成を始める", key: "image-noise", kind: "learn" },
      { title: "言葉を手がかりにする", key: "image-condition", kind: "learn" },
      { title: "少しずつ画像に近づける", key: "image-denoise", kind: "learn" },
      { title: "潜在表現を画像に戻す", key: "image-decode", kind: "learn" },
      { title: "ミニバトル：生成工程の順番", key: "image-battle-two", kind: "battle", event: "battle2" },
      { title: "条件を変えると絵はどう変わる？", key: "image-compare", kind: "learn" },
      { title: "AI画像の得意・不得意", key: "image-limits", kind: "learn" },
      { title: "ボス戦：完成した絵を守れ", key: "image-boss", kind: "boss", event: "boss" }
    ],
    battleOne: {
      prompt: "作りたい画像をAIへ伝えやすいプロンプトはどれ？",
      choices: ["白い猫が窓辺に座る。朝の光。絵本風。", "きれいにして", "何かを描いて"],
      answer: 0,
      hint: "主役だけでなく、場所・光・画風まで伝わる文を探そう。",
      explanation: "主役・場所・光・画風を分けて書くと、作りたい画像の手がかりをAIへ伝えやすくなります。ただし、必ず指示どおりになる保証ではありません。"
    },
    orderSteps: ["プロンプトをAI用の数字にする", "最初のノイズを用意する", "言葉を手がかりに何度も直す", "人が見える画像へ戻す"],
    bossQuestions: [
      { prompt: "画像を作るAIは、ノイズからどうやって絵へ近づける？", choices: ["プロンプトを手がかりに何度も直す", "完成画像を検索してコピーする", "毎回答えを人に描いてもらう", "文字をそのまま絵として並べる"], answer: 0, hint: "工程8で、スライダーを少しずつ進めたときの変化を思い出そう。", explanation: "AIはプロンプトの手がかりを使い、ノイズに近い下書きを何段階も直して画像へ近づけます。" },
      { prompt: "プロンプトは生成中にどんな役割を持つ？", choices: ["作りたい内容を伝える条件になる", "画像の著作権を自動で決める", "必ず同じ画像を保証する", "画像のサイズだけを決める"], answer: 0, hint: "白い猫・窓辺・朝の光は、AIに何を作るか伝える手がかりでした。", explanation: "テキストエンコーダーがプロンプトを表現に変え、画像を条件へ近づける手がかりとして使われます。" },
      { prompt: "同じプロンプトでも違う画像ができることがあるのはなぜ？", choices: ["初期ノイズや生成設定などが結果に影響するから", "AIが文章を読んでいないから", "白い猫は生成できないから", "画像は必ずランダムに壊れるから"], answer: 0, hint: "工程6で選んだ『最初のくじ番号』が何を変えたか思い出そう。", explanation: "シードが定める初期ノイズだけでなく、モデル、設定、プロンプトなど複数の条件が結果に影響します。" }
    ]
  }
};

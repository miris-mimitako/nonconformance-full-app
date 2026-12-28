# FTA（故障の木解析）を不具合・故障・事故解決に用いた公開実例調査（Antigravity担当：ソフトウェア・電子・電力・鉄道・化学プラント）

- **作成日**: 2026-12-28
- **担当**: Antigravity（ソースコード変更なし・調査と実装示唆のみ）
- **収録実例数**: **9件**（ソフトウェア2件、電子・組込み2件、電力2件、鉄道1件、化学プラント2件）
- **出典ポリシー**: 合法的に公開されている学術論文・国際会議論文・公的機関調査報告書（IEEE、MDPI OA、E3S OA、AIJASET OA、CET OA、NASA/NHTSA、U.S. CSB）のみを採用。検索で実在と書誌・URL/DOIを確認できた事例のみを記載し、公開確認範囲に記載がない詳細（導入後の再発率減少幅や厳密なMCS件数など）は推測で補わず **「不明（公開確認範囲に記載なし）」** と明記する。
- **参照した既存アプリ合意・ソース**: `31_取り込み方針_合意案_2026-12-28.md`、`apps/server/src/db/001_init.sql`、`apps/server/src/index.ts`、`apps/web/src/App.tsx`、`apps/web/src/HypothesisLinks.tsx`、`apps/web/src/Timeline.tsx`

---

## 1. 結論サマリーと実例一覧表

### 1.1 実例9件の横断サマリー
1. **FTAが最も威力を発揮した場面は「単一原因では説明できない複合条件（ANDゲート）」と「単一点故障（1次最小カットセット）」の切り分け**であった。特に宇宙機制御ソフト（事例1）、自動車電子スロットル（事例3）、大規模系統停電（事例6）、高速鉄道追突（事例7）、製油所爆発（事例8）では、ハード故障・ソフト分岐・計装誤差・安全障壁の機能喪失が重なる構造を可視化することで、「どの防壁が欠ければ事故に至るか」が明確になった。
2. **実務の不具合・事故調査では「定性FTA＋最小カットセット（MCS）」が主役であり、定量確率計算はソフトウェア・新規事象では機能しにくい**。特にNASA NESCによるトヨタETCS-i調査（事例3）は、ソフトウェア欠陥に信頼できる確率故障率を割り当てられない現実と、共通原因故障（CCF）による独立性仮定の破綻を鮮明に示し、定性FTA＋静的解析・HIL・EMC試験の併用で結論を導いた。
3. **静的FTA最大の弱点は「時間順序・遅延・動的状態遷移の欠落」である**。温州高速鉄道事故のTimed FTA（事例7）やT2 Laboratories反応器暴走（事例9）が示す通り、時間窓や反応ダイナミクスは静的AND/OR木だけでは表現できない。本アプリでは **既存の `Timeline.tsx`（イベントタイムライン）とFTAノードを双方向リンクさせることで、静的FTAの弱点をアプリ設計レベルで補完**できる。

### 1.2 公開実例一覧表（計9件）

| 番号 | 分野 | 対象システム・実不具合/事故 | 出典（著者/機関・年・DOI/URL） | ゲート・MCS・定量評価 |
|---|---|---|---|---|
| **C01** | ソフトウェア | カリフォルニア大学 宇宙機 飛行・テレメトリ制御ソフト | Leveson & Harvey (1983), *IEEE TSE*, DOI: `10.1109/TSE.1983.235116` | AND/OR（コード構文逆トレース）、MCS：不明、定量：なし（定性SFTA） |
| **C02** | 組込みソフト | C言語ベース組込み制御ソフトウェア（車載・医療・産業機器系） | Takahashi (2020), *Information* (MDPI OA), DOI: `10.3390/info11090402` | 命令テンプレート(FTT)によるAND/OR逆トレース、MCS：不明、定量：なし |
| **C03** | 電子・組込みソフト | トヨタ自動車 ETCS-i（電子スロットル制御）急加速問題調査 | NASA NESC / NHTSA (2011), NESC Assessment `TI-10-00618`, [PDF](https://www.nhtsa.gov/staticfiles/nvs/pdf/NASA-UA_report.pdf) | 機能・システムFTA（AND/OR）、単一点/多重故障経路の定性検証、定量：主要根拠としては不使用 |
| **C04** | 電子・電池/BMS | 電気自動車（EV）用リチウムイオン電池パック発火リスク | Ditto et al. (2026), *Batteries* (MDPI OA), DOI: `10.3390/batteries12070252` | AND/OR、MCSあり（単一点故障 vs 共通原因故障の識別）、定量：あり（ファジィ確率評価等） |
| **C05** | 電力（配電網） | インドネシア PT PLN ULP Kuranji 配電網の実運用障害 | Azmi, Julsam, & Abadi (2026), *AIJASET* (OA), DOI: `10.25077/aijaset.v6i1.237` | AND/OR、ブール代数によるMCS抽出（5基本事象群へ集約）、定量：不明（実故障データ＋定性MCS中心） |
| **C06** | 電力（大停電） | 大規模系統停電事故（2003年北米大停電・2009年成都双流空港停電等） | Fu et al. (2019), *E3S Web of Conferences* (OA), DOI: `10.1051/e3sconf/201911801049` | OR 8個・AND 6個・基本事象22個、**MCS 28個**・最小パスセット12個、定量：構造重要度評価あり |
| **C07** | 鉄道（信号・制御） | 2011年 中国・甬温線（温州）高速鉄道追突事故（D3115・D301） | Lu et al. (2014), *IEEE AMS 2014*, DOI: `10.1109/AMS.2014.34` | **時間幅 `[min, max]` 付きAND/OR（Timed FTA）**、MCSあり、定量：最短/最長到達時間・安全介入窓を算出 |
| **C08** | 化学プラント | 2005年 BP Texas City 製油所爆発事故（ISOM装置ラフィネート分離塔） | U.S. CSB (2007), Report `2005-04-I-TX`, [PDF](https://www.csb.gov/assets/document/CSBFinalReportBP.pdf) | 計装・安全装置（液面計LT-5100等）の調査FTA、MCS詳細数：不明、定量：なし（公的事故原因調査） |
| **C09** | 化学プラント | 2007年 T2 Laboratories 反応器熱暴走・爆発事故 | Contini et al. (2016), *Chemical Engineering Transactions* (OA), DOI: `10.3303/CET1653019` | ROA/ROA-CCDによるFTA生成（AND/OR）、MCSあり（従来ROAと一致確認）、定量：故障頻度評価に言及 |

---

## 2. 分野別のFTA公開実例詳細（9件）

### 2.1 ソフトウェア分野（2件）

#### 【事例 C01】宇宙機 飛行・テレメトリ制御ソフトウェアの安全欠陥検出（SFTA原典実例）
- **出典**: Leveson, N. G., & Harvey, P. R. (1983). *Analyzing Software Safety*. *IEEE Transactions on Software Engineering*, Vol. SE-9, No. 5, pp. 569–579. DOI: `https://doi.org/10.1109/TSE.1983.235116`
- **対象不具合**: カリフォルニア大学の宇宙機における飛行・テレメトリ制御用マイクロコンピュータプログラムの潜在的論理欠陥・安全要件漏れ（あわせてVoyagerやGalileo等の統合試験で遭遇したソフトウェア不具合知見を背景とする）。
- **トップ事象**: 宇宙機システムにおける望ましくないハザード状態（例：意図しないスラスタ噴射、機器の早すぎる展開、テレメトリ破損など）。
- **FTAの使い方**:
  - **ゲート**: ハードウェアFTAのAND/ORゲートをソースコードの制御構造（`if-then-else` 分岐、条件ループ、並行処理・割込み）へ翻訳した **ソフトウェアFTA（SFTA）** を適用。最弱事前条件（weakest precondition）に類似した手続きでトップ事象からコード実行パス・変数条件を逆方向トレースした。特に複数条件や並行タスク状態が同時成立する場合をANDゲートで表現。
  - **最小カットセット**: 不明（公開確認範囲に具体的MCS件数の記載なし。コード上の到達可能な危険実行条件の抽出が主目的）。
  - **定量評価の有無**: なし（定性的な論理到達可能性検証）。
- **得られた原因／対策**: 通常の機能テストや従来のハードウェアFMEAで見逃されていた、微妙な論理エラー・不正な変数状態・未処理分岐条件を特定し、ソフトウェア側の安全要件・保護ロジックへ反映する枠組みを実証した。
- **効果**: 従来テストで検出困難だった「ハードウェア状態とソフトウェア条件が同時成立するハザード経路」を系統的に洗い出せた。導入後の運用故障率変化の定量数値は不明。
- **限界**: ソースコード構文単位での逆トレースは人手負荷が高く、大規模・高度並行ソフトウェアへそのまま適用すると木の爆発（組合せ爆発）が起きやすい。

#### 【事例 C02】C言語ベース組込み制御ソフトウェアのテンプレート逆トレースFTA
- **出典**: Takahashi, M. (2020). *A Proposal of Fault Tree Analysis for Embedded Control Software*. *Information*, Vol. 11, No. 9, Article 402. DOI: `https://doi.org/10.3390/info11090402`（MDPI Open Access）
- **対象不具合**: 自動車・医療機器・家電等の産業製品に搭載されるC言語ベース組込み制御ソフトウェア（ECSW）における予期しない誤動作・制御異常。
- **トップ事象**: 組込み制御ソフトウェアの異常挙動（意図しないアクチュエータ動作、不正な信号出力、予期しない機器応答など）。
- **FTAの使い方**:
  - **ゲート**: プログラミング命令・構文（代入文、`if-else` 条件分岐ブロック等）ごとに標準化した **Fault Tree Templates (FTT)** を定義し、命令実行順序を逆方向にたどる（reverse software slicing / back-tracing）規則でAND/ORゲートを機械的・規則的に展開。
  - **最小カットセット**: 不明（公開確認範囲に具体的MCS件数の記載なし）。
  - **定量評価の有無**: なし（定性的なコード原因展開と分析者間一貫性の検証）。
- **得られた原因／対策**: 制御プログラム内の異常出力に至るコードレベルの根本原因パスを体系的に特定し、ソフトウェア側の安全対策設計へ接続した。
- **効果**: 実在の組込み制御ソフトウェアへの適用検証により、**計算機科学・安全工学の経験が2〜3年程度の分析者でも、提案規則とテンプレートに従うことで熟練安全専門家と同等の一貫したFTA結果を導出できる**ことを示した（個人の熟練度依存を低減）。実製品リリース後の市場不良率低下幅は不明。
- **限界**: 複雑なポインタ演算・深い関数呼び出し階層・動的メモリ管理を含む大規模コードでは手作業／半自動逆トレースの労力が急増する。またC言語等の手続き型構文に強く依存し、競合状態（race condition）や精密なハードウェア-ソフト間のタイミング不整合は静的FTA単体では扱いにくい。

---

### 2.2 電子・組込みシステム分野（2件）

#### 【事例 C03】トヨタ ETCS-i（電子スロットル制御システム）急加速問題の公的調査
- **出典**: NASA Engineering and Safety Center (NESC) / National Highway Traffic Safety Administration (NHTSA) (2011). *Technical Support to the National Highway Traffic Safety Administration (NHTSA) on the Reported Toyota Motor Corporation (TMC) Unintended Acceleration (UA) Investigation*, NESC Assessment #: TI-10-00618. URL: `https://www.nhtsa.gov/staticfiles/nvs/pdf/NASA-UA_report.pdf`（NHTSA調査ポータル: `https://www.nhtsa.gov/UA`）
- **対象不具合**: トヨタ車の電子スロットル制御システム（ETCS-i）搭載車両で報告された、意図しない急加速（Unintended Acceleration: UA）の電子・ソフトウェア原因有無の究明。
- **トップ事象**: **高エンジン回転数または高出力をもたらすシステム故障（意図しない急加速／非指令スロットル開動作）**（報告書 Section 6.5 *High-Level Functional Fault Tree* および *Functional System Level Fault Tree*）。
- **FTAの使い方**:
  - **ゲート**: ハードウェア異常、センサ故障（アクセルペダル位置センサAPPS等）、電気的短絡、電磁干渉（EMI）、ソフトウェア論理異常が、デュアルCPU（Main/Sub-CPU）・ウォッチドッグタイマ・診断トラブルコード（DTC）・フェイルセーフ（リンプホーム・燃料カット）をどう突破し得るかを、AND/ORゲートを含む高水準・システム機能FTA（および魚骨図・イベントシーケンス図）で体系的に展開した。
  - **最小カットセット**: 単一点故障（1次）および多重故障（2点以上）の経路を定性的に網羅検証したが、数十万行規模のソフトウェア状態空間すべてに対する網羅的MCS列挙は困難として、FTAと静的解析（Coverity, CodeSonar, Spin）・HIL試験・過酷EMC照射試験を組み合わせて検証した。
  - **定量評価の有無**: **最終結論の根拠としては定量FTA（確率算出）を不採用**。ソフトウェアの系統的バグに物理部品のような確率故障率（$\lambda$）を割り当てることは事実上不可能であり、また電源・EMI等の共通原因故障（CCF）がANDゲートの独立性仮定を崩すため、定性的な脆弱性探索へ軸足を置いた。
- **得られた原因／対策**:
  - ①通常の運転条件下で大規模な急加速を引き起こす電子・ソフトウェア欠陥は確認されず、過去の主要急加速事例の真因は機械的要因（ペダル固着・フロアマット干渉）であることを裏付けた。
  - ②一方で、特定の単一故障と特殊な運転操作パターンの組合せにより、直ちにDTCを発報せず **15度程度のスロットル開度跳ね上がり** が生じ得る稀な例外経路を特定した（ただしアクセル解放または通常ブレーキ操作で容易に無効化可能であることを確認）。
  - ③ハードウェア過電流/過熱遮断や、ペダルアイドル信号かつ2,500 RPM超過時に作動する独立の燃料カット機能など、多重防壁の有効性を検証した。
- **効果**: 社会的不安が大きかった電子制御原因説に対し、仮説経路を構造化して「何が起き得て、どの防壁がどこで止めるか」を検証可能な証拠（静的解析・HIL・EMC実験結果）とともに公開し、調査の再現性と説明責任を担保した。
- **限界**: ソフトウェアを含む複雑な車載電子系では、FTA単体で「欠陥が存在しないことの完全証明」や「正確な発生確率算出」はできず、静的コード解析・HIL・物理環境試験との併用が必須となる。また多点潜在故障や共通原因故障の評価には独立性仮定の制約が伴う。

#### 【事例 C04】電気自動車（EV）用リチウムイオン電池パック発火リスクのFTA・MCS解析
- **出典**: Ditto, A., Dauchy, J., Vincent, R., Gevet, D., Payan, C., Bonnaud, C., & Weick, C. (2026). *Fault Tree Analysis of Lithium-Ion Battery Pack Fire Risk for Electric Vehicle Applications*. *Batteries*, Vol. 12, No. 7, Article 252. DOI: `https://doi.org/10.3390/batteries12070252`（MDPI Open Access）
- **対象不具合**: EV用リチウムイオン電池（LiB）パックにおける熱暴走および発火（セル・モジュール・パック構造、熱管理系、BMS［バッテリーマネジメントシステム］、センサ・無線セル監視等の複合故障）。
- **トップ事象**: **電気自動車用リチウムイオン電池パックの発火（熱暴走による火災リスク）**。
- **FTAの使い方**:
  - **ゲート**: ハードウェア、電気、熱、ソフトウェア（BMS誤動作、過充電・過放電制御逸脱、センサ故障等）の異常が組み合わさる経路をAND/ORゲートで階層分解。
  - **最小カットセット**: あり。基本事象の最小組合せ（MCS）を抽出し、**単一点故障（Single Points of Failure）と冗長系・共有ゾーンBMS構造における共通原因故障（Common-Cause Failures）**を切り分けた（正確なMCS総数は公開確認範囲では不明）。
  - **定量評価の有無**: あり（部品故障確率の評価にファジィ論理等を活用し、リスク寄与・重要度を評価）。
- **得られた原因／対策**: 過充電・過放電・局所過熱を引き起こすセンサ故障、BMS異常、熱管理不全の支配的経路を特定し、無線セル監視や共有ゾーンBMS構成において安全冗長性と診断境界を強化すべき箇所を明らかにした。
- **効果**: 設計・安全チームが「単なる部品交換」ではなく「単一点故障の排除と共通原因故障に対する冗長分離」の優先順位を付ける指針を提供した。特定車種への適用後の市場火災減少率等の実測効果は不明。
- **限界**: リチウムイオン電池の電気化学的劣化・熱暴走伝播は時間経過と温度履歴に依存する動的現象であり、基本事象の故障確率データ不足をファジィ論理や専門家見積りで補う場合、評価結果が前提データ・主観見積りに依存する制約が残る。

---

### 2.3 電力分野（2件）

#### 【事例 C05】配電事業者（PT PLN ULP Kuranji）の配電網実故障データに基づくFTA
- **出典**: Azmi, N., Julsam, & Abadi, A. (2026). *Analysis of Cause of Power Distribution Network Failures Using the Fault Tree Analysis Method at PT PLN Persero ULP Kuranji*. *Andalasian International Journal of Applied Science, Engineering and Technology (AIJASET)*, Vol. 6, No. 1, March 2026. DOI: `https://doi.org/10.25077/aijaset.v6i1.237`（Open Access）
- **対象不具合**: インドネシア国営電力会社 PT PLN (Persero) ULP Kuranji 管内の実配電網で発生した停電・配電障害（現場の実運用故障データを使用）。
- **トップ事象**: **配電ネットワークにおける電力供給障害（$A$: Disturbance in the electrical power distribution network）**。
- **FTAの使い方**:
  - **ゲート**: トップ事象 $A$ を3つの主要中間事象（$B_1$: 変電所故障、$B_2$: 中圧配電網［MVN］故障、$B_3$: 配電用変圧器故障）へ分解し、さらに部品層（$C_1 \sim C_{10}, D_1, D_2$）を経て基本事象へ展開（AND/OR論理）。
  - **最小カットセット**: あり。ブール代数を用いて基本事象群（$E_1 \sim E_5$）までの最小カットセット式を導出。
  - **定量評価の有無**: 不明（公開確認範囲では実故障データ整理とブール代数による定性MCS導出が中心であり、確率定量計算の詳細有無は未確認）。
- **得られた原因／対策**: 最小カットセット分解により、配電信頼性低下を駆動する5つの基本原因群を特定した：①$E_1$ 自然要因（豪雨・暴風・倒木/枝接触）、②$E_2$ 動物・第三者接触（ジャコウネコ・リス等の接触、断線した通信/Wi-Fiケーブルの中圧線接触）、③$E_3$ 部品劣化・破損（碍子・開閉器・ヒューズ・避雷器等）、④$E_4$ 主要設備故障（遮断器・リクローザ・負荷開閉器・変圧器）、⑤$E_5$ 施工・接続不良（コネクタ不安定、ジャンパ配置不良）。これらに対し、樹木伐採・動物侵入対策・劣化部品交換・施工品質改善の重点対策領域を整理した。
- **効果**: 現場で混在していた多様な停電事象を系統構造（変電所／中圧線／変圧器）と5基本原因群へ構造化し、保守・対策の優先対象を可視化した。対策実施後の停電時間（SAIDI/SAIFI等）の実測改善幅は不明。
- **限界**: 特定地域の一営業所（ULP Kuranji）の運用故障データに基づく事例であり、基本事象が5大カテゴリに集約されているため、個別設備の経年劣化メカニズムや保護協調の時刻差（連鎖トリップ）の分析には追加調査を要する。

#### 【事例 C06】大規模系統停電事故（2003年北米大停電・2009年成都双流空港停電等）のFTA
- **出典**: Fu, D., Gao, S., Yan, Z., Wu, H., Xu, X., & Xu, K. (2019). *Fault tree analysis of large-scale blackout accidents*. *E3S Web of Conferences*, Vol. 118, 01049. DOI: `https://doi.org/10.1051/e3sconf/201911801049`（Open Access）
- **対象不具合**: 2003年北米大停電や2009年成都双流空港停電（変電所起因）など、実際に発生した大規模電力系統停電事故の複合原因構造。
- **トップ事象**: **電力系統における大規模停電事故（Large-scale blackout accidents in power grids）**。
- **FTAの使い方**:
  - **ゲート**: **ORゲート 8個**、**ANDゲート 6個**、**基本事象 22個**（自然災害、設備故障、保護系異常、予備電源・バックアップ不全、安全管理・緊急指令不備等）で系統崩壊の論理構造を構築。
  - **最小カットセット**: あり。ブール代数により **28個の最小カットセット**（例：$\{X_1, X_7\}, \{X_1, X_8\}$ 等、停電を引き起こす28通りの最小故障組合せ）および **12個の最小パスセット**（停電を防ぐために健全維持すべき防壁の最小組合せ）を算出。
  - **定量評価の有無**: あり（基本事象の故障率データに依存しない **構造重要度［structural importance］** 解析を実施）。
- **得られた原因／対策**:
  - 構造重要度解析の結果、**予備系・バックアップシステム（standby/backup systems）の故障が最も高い構造重要度**を示した（局所障害が大停電へ波及する分岐点は「冗長・予備防壁の同時喪失」であることを定量的に裏付け）。
  - 28の最小カットセットを遮断するため、①極端気象（着氷・雷・暴風）に対するインフラ耐災害設計と早期警報の強化、②予備電源・緊急系統・冗長保護回線の厳格な定期試験と保守強化、③安全管理手順・要員訓練・緊急給電指令ルールの最適化、の3本柱の対策を導出した。
- **効果**: 多発する起因事象（自然災害や単一設備故障）をすべてゼロにするのではなく、最小パスセットおよび構造重要度の観点から「予備系・保護系の健全性確保」が最も波及遮断効果が高いことを明示した。本論文提言の特定電力網への実装後効果は不明。
- **限界**: 複数の過去大停電を統合した静的FTAモデルであるため、系統周波数低下や送電線過負荷の動的カスケード（時間差での連鎖トリップ）そのものは再現できない。また構造重要度は論理構造のみの評価であり、個別の実系統における実際の故障率差を反映するには現場データによる確率重要度解析が別途必要となる。

---

### 2.4 鉄道分野（1件）

#### 【事例 C07】2011年 中国・甬温線（温州）高速鉄道追突事故のTimed FTA解析
- **出典**: Lu, Y., Peng, Z., Miller, A., Zhao, T., & Johnson, C. W. (2014). *Timed Fault Tree Models of the China Yongwen Railway Accident*. In *Proceedings of the 2014 8th Asia International Conference on Mathematical Modelling and Computer Simulation (AMS 2014)*, IEEE. DOI: `https://doi.org/10.1109/AMS.2014.34`
- **対象不具合**: 2011年7月23日に中国・温州近郊の甬温線で発生した高速鉄道列車（D3115とD301）の追突事故（落雷による信号・軌道回路設備の故障、列車制御データ異常、指令・運転側の対応遅延等が連鎖）。
- **トップ事象**: **高架橋上における高速鉄道列車（CRH EMU）の追突事故**。
- **FTAの使い方**:
  - **ゲート**: 従来の静的AND/ORゲートでは「いつ故障が起き、どれだけの遅延で波及し、介入可能時間が何分あるか」を扱えないため、各事象・ゲートに最小／最大継続時間・遅延幅 $[min, max]$ を付与した **Timed Fault Tree Analysis (TFTA)** を適用。Timed ORゲートは最も早く到達する故障時刻を、Timed ANDゲートは複数故障が重なり合う時間窓を評価する。
  - **最小カットセット**: あり。構造的FTAから追突を引き起こす最小カットセットを抽出（具体的MCS件数は公開確認範囲では不明）。
  - **定量評価の有無**: あり（故障確率ではなく、**時間境界の定量算出**：初期の信号・軌道追跡データ喪失から追突に至る最短・最長到達時間［time-to-accident］および保守要員・自動安全系が介入可能な **安全時間窓［safe time window］** を算出）。
- **得られた原因／対策**: 落雷に伴う軌道回路・信号設備障害、列車制御システム（TCS）や伝送路の安全依存関係、さらに異常発生から後続列車停止までの厳しい時間制約下で運用対応が間に合わない構造を可視化した。これにより、最優先で排除すべき基本故障の特定と、緊急対応スケジュール・安全要件（フェイルセーフ時間制約）の厳格化指針を導出した。
- **効果**: 「何が重なると起きるか（静的MCS）」に加え、「初期故障から何分以内に遮断しないと手遅れになるか（安全介入窓）」を示したことで、信号系保守・緊急停止手順の設計基準に時間軸を組み込めることを実証した。実運行路線への直接適用後の定量効果は不明。
- **限界**: 各基本事象の正確な遅延幅 $[min, max]$ の設定には事故記録・設備仕様・人間応答時間の実測データが不可欠であり、推定幅が広いと算出される安全時間窓の不確実性も拡大する。また組織的・管理的な潜在要因の深掘りにはSTAMP/CASTやAcciMap等のシステム安全モデルとの併用が望ましい。

---

### 2.5 化学プラント分野（2件）

#### 【事例 C08】2005年 BP Texas City 製油所爆発事故（米国CSB公式調査における計装・安全装置FTA）
- **出典**: U.S. Chemical Safety and Hazard Investigation Board (CSB) (2007). *Investigation Report: Refinery Explosion and Fire (BP Texas City, Texas, March 23, 2005)*, Report No. 2005-04-I-TX. 公式PDF: `https://www.csb.gov/assets/document/CSBFinalReportBP.pdf`（調査ページ: `https://www.csb.gov/bp-america-refinery-explosion/`）
- **対象不具合**: BP Texas City製油所の異性化（ISOM）装置スタートアップ中に発生した、ラフィネート分離塔の過充填・ブローダウンドラムからの可燃性炭化水素蒸気雲放出および大規模爆発火災。
- **トップ事象**: **ISOM装置ラフィネート分離塔の壊滅的過充填とブローダウンドラム／スタックへの溢流に伴う大規模可燃性蒸気雲放出・爆発**。
- **FTAの使い方**:
  - **ゲート**: CSBは専門委託支援も活用し、計装・安全装置（特に液面伝送器・制御弁・高液位警報等）の故障が過充填・放出へ至る因果構造を詳細FTAで分解した（AND/ORゲート構造。正確なゲート数・MCS件数は公開要約確認範囲では不明）。
  - **最小カットセット**: 不明（公開確認範囲では液面計・警報・サイトグラス等の故障ブランチ特定が確認できるが、全MCS一覧数は未確認）。
  - **定量評価の有無**: なし（公的事故調査としての定性的な根本原因・障壁喪失の特定が主目的）。
- **得られた原因／対策**:
  - **計装・ハードウェア枝の主要原因**：トルクチューブ式ディスプレーサ液面計（**LT-5100**）が、実際の軽いラフィネート液ではなく比重の重い流体（水等）基準で誤校正されていた上、スタートアップ中に完全満液（flooded）状態に陥り、実際の液面が設計上限を大きく超えているにもかかわらず「安全／低下中」という虚偽指示を出し続けた。さらに二次的な高液位警報の故障や視認不能なサイトグラスが重なり、運転員が誤情報に依存する状況が生じた。
  - **対策・勧告**：CSBはBP経営陣、Texas City製油所、業界標準団体（APIの仮設トレーラー配置基準等）、OSHAに対して **計26件の公式安全勧告** を発行し、プロセス安全文化、スタートアップ手順、重要安全計装システム（SIS）、独立した企業ガバナンスの抜本見直しを求めた。
- **効果**: 運転員の判断ミスだけに帰属させず、計装誤校正（LT-5100）・警報不全・物理視認不能・スタートアップ手順・組織安全文化の多重障壁喪失を公式報告として立証し、米国の石油化学業界全体の安全計装（SIS）およびトレーラー配置基準改訂へ波及させた。
- **限界**: 事故後の公的調査では、計装故障ブランチのFTAは技術的直接原因の特定に極めて有効だが、予算削減・安全文化劣化・組織的意思決定といった深層要因まではFTA単体で表現しにくく、組織分析・ヒューマンファクター分析との併用が不可欠であった。

#### 【事例 C09】2007年 T2 Laboratories 反応器熱暴走・爆発事故のROA-CCD／FTA解析
- **出典**: Contini, S., Contini, P. M., Torretta, V., Sala Cattaneo, C., Raboni, M., & Copelli, S. (2016). *Comparison of Classical and “Cause Consequence Diagrams” Recursive Operability Analysis: the T2 Laboratories Accident*. *Chemical Engineering Transactions*, Vol. 53, pp. 109–114. DOI: `https://doi.org/10.3303/CET1653019`（Open Access）
- **対象不具合**: 2007年12月19日に米国フロリダ州ジャクソンビルのT2 Laboratoriesで発生した、ガソリン添加剤製造用バッチ反応器の冷却喪失に伴う発熱暴走反応・過圧破裂爆発事故。
- **トップ事象**: **反応器爆発（Reactor explosion）および冷却・閉じ込め喪失に伴う危険プラント状態**。
- **FTAの使い方**:
  - **ゲート**: 従来の再帰的操作性解析（Classical ROA）と、原因-結果図を組み合わせた拡張版（ROA-CCD）を比較し、プラント設備・プロセス変数から半自動／体系的にFault Tree（AND/OR論理）を生成。
  - **最小カットセット**: あり。冷却ループ故障、計装・制御異常、手順逸脱、安全装置（破裂板の仕様不備等）の組合せとして最小カットセットを導出し、省力化したROA-CCDが従来ROAと**完全に同一の最小カットセット結果**を再現することを検証した（正確なMCS総数は公開確認範囲では不明）。
  - **定量評価の有無**: あり（トップ事象のシステム故障頻度評価への適用に言及。詳細数値は公開確認範囲では不明）。
- **得られた原因／対策**: 反応器冷却系喪失、計装異常、手順・安全装置（破裂板等）の不備が組み合わさる具体的故障経路（MCS）を特定。さらにプラント設備全体を手作業で網羅分割する代わりに「重要機器（反応器）に直結するプロセス変数」へ焦点を絞るROA-CCDにより、設備変更後のリスク再評価・FTA更新の工数を削減できることを示した。
- **効果**: 従来ROAと同一の論理結果（MCS）を維持しつつ、FTA構築・保守のエンジニアリング労力を削減できる手法的有効性を実事故モデルで実証した。実工場への再導入効果は不明（当該工場は爆発で壊滅）。
- **限界**: ①重要機器ノード中心のモデリングは隣接貯槽や敷地外へのドミノ波及を過小評価し得る、②定量確率は汎用部品故障率・人間エラー率データ精度に強く依存する、③発熱暴走のような反応速度論・除熱能力の時間変化を伴う動的現象は、静的FTAの論理ゲートでは近似に留まり完全シミュレーションはできない。

---

## 3. 不具合調査アプリへの実装示唆（現行設計・合意案31との完全整合）

`31_取り込み方針_合意案_2026-12-28.md` では、**「新規ページは作らず共通データ構造＋分析ビュー切替」「Stage 0〜2で基盤・中核ガード・H×V多対多・証拠確実性を固め、Stage 3で手法別分析ビュー（FTA等）を導入する」「ベイズ確率等の数値入力は強要しない」** ことが3者合意されている。
上記9実例の知見と現行ソース（`001_init.sql`, `apps/server/src/index.ts`, `apps/web/src/App.tsx`, `HypothesisLinks.tsx`, `Timeline.tsx`）を踏まえ、FTAビューの具体設計を提案する。

### 3.1 9実例から導くFTA実装の4つの設計原則

| 原則 | 根拠となる実例 | アプリ実装での具体方針 |
|---|---|---|
| **原則1：定性FTA＋最小カットセット（MCS）自動抽出を主軸にし、定量確率入力は必須にしない** | C03（NASA ETCS-i：ソフト確率算出不能）、C06（大停電：構造重要度とMCS28個で優先対策特定）、C09（T2 Labs：データ依存限界） | 確率数値入力は**入れない（または将来の任意属性）**。代わりに **AND/ORゲートからのMCS自動算出**（特に **1次カットセット＝単一点故障** の赤バッジ強調）と **構造重要度（複数MCSに出現する共通基本事象＝CCFの強調）** をフロント／サーバーの軽量ブール計算で自動提示する。 |
| **原則2：静的FTAの「時間順序欠落」を既存 `Timeline.tsx`（イベント図）との双方向リンクで補完する** | C07（温州事故：時間窓と遅延の必要性）、C06（連鎖停電）、C09（反応暴走ダイナミクス） | 複雑なTimed FTAの数式入力をユーザーに強要せず、FTAノードに `linked_event_id`（既存 `events` テーブル）を持たせる。FTAノード選択時に右ドロワーで発生時刻・前後イベントを表示し、1クリックで `events` タブの該当時点へフォーカス遷移させる。 |
| **原則3：FTAの「枝」を仮説（H）・検証（V）・証拠（E）と直結し、反証による自動刈り込み（Pruning）を実現する** | C01（SFTA逆トレース）、C03（NASA：多重防壁と検証試験で仮説枝を棄却）、C08（CSB：計装誤校正の物証裏付け） | FTAは「お絵描き図」にせず、**末端の基本事象＝仮説 `H1..Hn`（または確定原因 `rca_nodes`）** と1対1または多対多で連動させる。ある基本事象が検証 `Vk` で **`REFUTES`（反証・棄却）** されると、その直上の **ANDゲート経路全体を「棄却経路（グレーアウト・折りたたみ保持）」として自動視覚化**する。 |
| **原則4：新規ページを作らず、既存 `causes` タブ内のビュー切替として統合する** | C02（標準化による再現性）、合意案31（新規ページ禁止・Stage 3手法別ビュー） | 既存 `App.tsx` の案件内タブ構造（`hypotheses` / `verifications` / `causes` / `events`）を維持し、`causes` タブ上部を **`[原因ツリー/一覧 | FTAビュー（AND/OR・MCS）]`** の切替タブにする。 |

---

### 3.2 仮説（H）・検証（V）・証拠（E）・対策（A）との関係設計

FTAの各要素を、本アプリの閉ループデータモデルへ以下の通り厳密にマッピングする。

```mermaid
flowchart TD
    TE["トップ事象 (Top Event)<br/>cases.problem_fact (D2確定現象)"] --> G1{"ゲート: OR / AND<br/>rca_nodes (中間事象)"}
    G1 --> IE1["中間事象: 発生系統 (OCCURRENCE)<br/>rca_nodes"]
    G1 --> IE2["中間事象: 流出系統 (ESCAPE)<br/>rca_nodes"]
    IE1 --> G2{"ゲート: AND<br/>(多重条件・障壁喪失)"}
    G2 --> BE1["基本事象1 ⇔ 仮説 H1<br/>検証V1: SUPPORTS / 証拠E1(A)"]
    G2 --> BE2["基本事象2 ⇔ 仮説 H2<br/>検証V2: REFUTES (棄却)"]
    IE2 --> BE3["基本事象3 ⇔ 仮説 H3<br/>検証V3: SUPPORTS / 証拠E2(A)"]
    BE3 -.->|"1次MCS(単一点故障)警告"| ACT["対策 actions<br/>action_strength = STRONG 推奨"]
    BE1 -.->|"時間順序補完"| EVT["イベント events (P-07B)<br/>Timeline.tsx 該当時点"]
```

1. **FTAと仮説（H）・検証（V）の同期ルール**：
   - **仮説起点の展開**：`hypotheses` に登録された競合仮説 `H1, H2...` は、FTAビュー側で「未配置の基本事象候補」パレットに表示され、ドラッグまたはプルダウンで任意のAND/ORゲート配下へ配置できる（二重入力ゼロ）。逆にFTAビュー上で新しい基本事象を足すと、`hypotheses` に `UNVERIFIED` 下書きとして自動生成（または既存仮説へ紐付け）できる。
   - **反証（`REFUTES`）による論理伝播（自動刈り込み）**：
     - 基本事象が `REJECTED`（検証 `REFUTES` 裏付け済み）になった場合：
       - 親が **ANDゲート** → 子が1つでも偽なら成立しないため、**そのANDゲート全体が「反証により除外（PRUNED）」** とグレー表示される（ただし棄却記録は削除せず折りたたみ保持）。
       - 親が **ORゲート** → 当該枝のみグレー表示され、他の残存枝がアクティブのまま残る。
     - これにより、事例C03（NASA ETCS-i）のように「電子故障＋監視CPU同時喪失」等のAND経路を検証結果で順番に潰していく調査プロセスがそのまま画面上で再現できる。
   - **「未モデル化（その他／未知）」枠の表現**：
     - 合意案31の「未モデル化枠（`UNMODELED_OTHER`）」を、FTAの標準記号である **未展開事象（Undeveloped Event：ひし形 ◇）** としてトップまたは主要ORゲート直下に表現する。これにより、既存の基本事象がすべて反証されたのにトップ事象が発生している場合、「未展開事象（未知の原因）が残っている」ことが一目で分かる。
2. **最小カットセット（MCS）と対策強度（#4）の連動**：
   - サーバーまたはフロントでアクティブな枝（棄却済み枝を除く）から **最小カットセット一覧** を自動計算して右パネルに表示する。
   - **1次カットセット（基本事象1個だけでトップ事象に直結する単一点故障）** を赤枠ハイライトし、そこに紐づく対策（`actions`）が `WEAK`（教育・注意喚起）のみの場合は「単一点故障に弱い対策のみ」の強い警告を出す（C04・C06の教訓を合意案31の#4ガードへ直結）。
   - **複数ブランチに同一基本事象が出現する場合（DAG共有ノード）** は **`CCF（共通原因故障）`** バッジを付与する（C03・C04の教訓）。

---

### 3.3 データ構造案（既存DuckDB 33テーブル規約への最小拡張）

既存 `apps/server/src/db/001_init.sql` L288 の `rca_nodes` には、すでに以下の構造が存在する：
- `rca_node_id`, `case_id`, `parent_node_id`, `cause_stream ('OCCURRENCE'|'ESCAPE'|'CONTRIBUTING')`, `four_m_category`, `depth`, `statement`, `is_root_cause`, `supported_by_hypothesis_id`, `stop_word_override_reason`

**推奨設計（共通データ構造維持方式）**：FTA専用の別系統テーブル群を作ると `causes`・`hypotheses`・`actions` と二重管理になるため、**既存 `rca_nodes` の列拡張＋共有事象（CCF）用エッジテーブル1本** に最小限定する（DuckDB規約どおり `VARCHAR` 主キー・ISO-8601 UTC日時・FK DDL不使用）。

#### ① 既存 `rca_nodes` への追加列（Stage 3 マイグレーション案）
- `node_kind VARCHAR NOT NULL DEFAULT 'INTERMEDIATE' CHECK (node_kind IN ('TOP','INTERMEDIATE','BASIC','UNDEVELOPED'))`
  - `TOP`＝トップ事象（`cases.problem_fact` 連動）、`INTERMEDIATE`＝中間事象、`BASIC`＝基本事象（末端原因・仮説対応）、`UNDEVELOPED`＝未展開事象（◇：未モデル化／調査対象外）
- `gate_type VARCHAR NOT NULL DEFAULT 'NONE' CHECK (gate_type IN ('NONE','OR','AND','INHIBIT'))`
  - デフォルトは `'NONE'`（既存の5 Whys的単線ツリーと100%後方互換）。FTAビューで親ノードに `OR` / `AND`（条件付き有効化の `INHIBIT` は任意）を設定可能。
- `linked_event_id VARCHAR` — 既存 `events(event_id)` への任意リンク（事例C07の教訓：時間順序の補完）。

#### ② 新規テーブル 1本（共通原因故障 CCF・DAG表現用）
```sql
-- FTA共有事象リンク（単一parent_node_idでは表現できない「同一基本事象の複数ゲート参照＝CCF」用）
-- 通常ツリーは rca_nodes.parent_node_id を正本とし、2箇所目以降の共有参照のみここに格納する
CREATE TABLE IF NOT EXISTS rca_shared_refs (
  ref_id          VARCHAR PRIMARY KEY,
  case_id         VARCHAR NOT NULL,       -- FK: cases(case_id)
  parent_node_id  VARCHAR NOT NULL,       -- 参照先ゲートノード: rca_nodes(rca_node_id)
  child_node_id   VARCHAR NOT NULL,       -- 共有される基本/中間事象: rca_nodes(rca_node_id)
  created_by      VARCHAR NOT NULL,
  created_at      VARCHAR NOT NULL,
  UNIQUE (parent_node_id, child_node_id)
);
```
- **後方互換の利点**：既存の `rca_nodes` データ（`case-0084` や `DEMO-101〜104`）は `parent_node_id` のまま破壊せず、そのまま `OR` 既定のFTAツリーとして自動描画できる。また既存 `rca_action_links`（原因⇔対策）や Stage 2 の `verification_hypothesis_links`（仮説⇔検証）も一切変更せずそのままFTAノードへバッジ投影できる。

---

### 3.4 既存画面・コンポーネントへの組み込み方とガード・段階位置づけ

1. **配置先（新規ページなし）**：
   - `apps/web/src/App.tsx` の案件内 `causes` タブ（現在 `<Records kind="causes" ... />` と `Form kind="causes"` を描画）の上部に **`[原因一覧 | FTAビュー]`** トグルを追加する。
   - **新規コンポーネント 1本**：`apps/web/src/FtaTreeView.tsx`
     - 左〜中央（70%）：SVGまたは既存導入済み ECharts（`tree` / `custom` 系）による **FTAツリー描画**（トップ事象→AND/ORゲート記号→基本事象／◇未展開事象）。各基本事象カードに `H1` 番号、検証状態バッジ（`◎支持`/`✕棄却`/`△保留`）、証拠確実性バッジ（`A/B/C/U`）、対策強度バッジ（`強/中/弱`）、`CCF` バッジを表示。
     - 右パネル（30%、390pxモバイルでは下部折りたたみ）：
       1. **自動抽出された最小カットセット（MCS）一覧**（1次＝単一点故障を上段赤枠、2次以上を降順表示。クリックするとツリー上の該当経路をハイライト）
       2. **ノード詳細・編集ドロワー**（ゲート種別 `OR/AND` 切替、仮説H紐付け、`events` タイムラインへの時間リンクジャンプ、対策リンク確認）
   - `8Dレポート`（`report` タブ）には、FTA利用案件の場合のみ **「最小カットセット要約表（1次/2次カットセットと対応対策）」** を印刷用HTMLテーブルとして出力する（複雑なSVGの印刷崩れを回避）。

2. **FTA固有のガード条件（入力負荷を抑えつつ誤用を防ぐ）**：
   - **ハードブロック（バックエンド）**：
     - **循環参照（サイクル）の禁止**：`rca_nodes.parent_node_id` および `rca_shared_refs` 追加時に、DFSで閉路（A→B→A）ができる更新を `400 VALIDATION_ERROR` で拒否（MCS計算の無限ループ防止）。
     - **FTAノード単独での原因確定禁止**：FTAで基本事象を配置しただけでは `is_root_cause=true` にできず、既存の「支持検証（`SUPPORTS`）＋証拠裏付け」ガード（`index.ts` L83およびStage 1〜2ガード）をそのまま通過させる。
   - **ソフト警告（ブロックしない）**：
     - **1次カットセット（単一点故障）への弱対策のみ警告**：承認レビュー（`approvals`）の根拠サマリに「単一点故障パスに弱い対策のみ」を掲出。
     - **ANDゲート配下の全基本事象が未検証、または1件が棄却済みなのに親経路が確定扱い**：矛盾警告を表示。
   - **軽量トラック（`LIGHTWEIGHT`）での扱い**：FTAビューの入力は一切強制しない（利用任意）。`FULL_8D` でも5 Whys相当の単純原因であれば `causes` 一覧のみで完結でき、**複合条件・多重障壁喪失が疑われる案件でのみFTAビューへ切り替えて使う**運用とする（入力負荷・形骸化防止）。

3. **導入段階の位置づけ（合意案31準拠）**：
   - **Stage 0〜2**：FTAビュー本体は実装しない。ただし Stage 2の `verification_hypothesis_links` と `evidence_quality_meta` の設計時に、`rca_nodes.supported_by_hypothesis_id` 経由でFTAノードへ検証・証拠状態を一意に引ける構造を保つ。
   - **Stage 3（手法別分析ビュー枠）**：`rca_nodes` への3列追加＋`rca_shared_refs` 追加＋`FtaTreeView.tsx`＋MCS自動計算ユーティリティ（純粋関数として単体テスト化）を導入する。

---

## 4. 参考文献・公式資料リスト（事例番号 `C01`〜`C09` に対応）

- **[C01]** Leveson, N. G., & Harvey, P. R. (1983). Analyzing Software Safety. *IEEE Transactions on Software Engineering*, SE-9(5), 569–579. https://doi.org/10.1109/TSE.1983.235116
- **[C02]** Takahashi, M. (2020). A Proposal of Fault Tree Analysis for Embedded Control Software. *Information*, 11(9), 402. https://doi.org/10.3390/info11090402
- **[C03]** NASA Engineering and Safety Center (NESC) / NHTSA. (2011). *Technical Support to the National Highway Traffic Safety Administration (NHTSA) on the Reported Toyota Motor Corporation (TMC) Unintended Acceleration (UA) Investigation* (NESC Assessment #: TI-10-00618). https://www.nhtsa.gov/staticfiles/nvs/pdf/NASA-UA_report.pdf （ポータル: https://www.nhtsa.gov/UA ）
- **[C04]** Ditto, A., Dauchy, J., Vincent, R., Gevet, D., Payan, C., Bonnaud, C., & Weick, C. (2026). Fault Tree Analysis of Lithium-Ion Battery Pack Fire Risk for Electric Vehicle Applications. *Batteries*, 12(7), 252. https://doi.org/10.3390/batteries12070252
- **[C05]** Azmi, N., Julsam, & Abadi, A. (2026). Analysis of Cause of Power Distribution Network Failures Using the Fault Tree Analysis Method at PT PLN Persero ULP Kuranji. *Andalasian International Journal of Applied Science, Engineering and Technology (AIJASET)*, 6(1). https://doi.org/10.25077/aijaset.v6i1.237
- **[C06]** Fu, D., Gao, S., Yan, Z., Wu, H., Xu, X., & Xu, K. (2019). Fault tree analysis of large-scale blackout accidents. *E3S Web of Conferences*, 118, 01049. https://doi.org/10.1051/e3sconf/201911801049
- **[C07]** Lu, Y., Peng, Z., Miller, A., Zhao, T., & Johnson, C. W. (2014). Timed Fault Tree Models of the China Yongwen Railway Accident. In *Proceedings of the 2014 8th Asia International Conference on Mathematical Modelling and Computer Simulation (AMS 2014)*, IEEE. https://doi.org/10.1109/AMS.2014.34
- **[C08]** U.S. Chemical Safety and Hazard Investigation Board (CSB). (2007). *Investigation Report: Refinery Explosion and Fire (BP Texas City, Texas, March 23, 2005)* (Report No. 2005-04-I-TX). https://www.csb.gov/assets/document/CSBFinalReportBP.pdf （調査ページ: https://www.csb.gov/bp-america-refinery-explosion/ ）
- **[C09]** Contini, S., Contini, P. M., Torretta, V., Sala Cattaneo, C., Raboni, M., & Copelli, S. (2016). Comparison of Classical and “Cause Consequence Diagrams” Recursive Operability Analysis: the T2 Laboratories Accident. *Chemical Engineering Transactions*, 53, 109–114. https://doi.org/10.3303/CET1653019

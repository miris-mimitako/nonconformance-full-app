# 不適合発生時にFMEAが果たす役割：学術論文レビュー・FTA比較・不具合調査アプリ設計示唆（Antigravity担当）

- **作成日**: 2026-12-29
- **担当**: Antigravity（実装なし・ソースコード無変更・commit/pushなし）
- **収録件数**: **学術論文 15本**（テーマA：FMEAの限界・批判 7本、テーマB：発生後フィードバック・逆引き・動的更新 6本、テーマC：FTA・他手法との統合／比較 2本。すべて合法公開情報源にてDOI・書誌を個別確認済み。既存のFTA実例調査資料36〜43およびアプリ合意案31・実ソースDDLと突き合わせ実施）
- **検証深度の方針**: 本調査の15本はすべて合法公開の要旨・公開抜粋・書誌データベース経由で確認したものであり、本文PDF全頁の精読は行っていないため、各論文の検証深度を **「要約・公開抜粋確認（全文未精読）」** として明記し、未確認の数値・詳細は「不明」として推測を排している。
- **既存調査との重複回避**: FMEAの一般的な作成手順（7ステップ入門等）および8D/CAPAの基礎手順解説は既存調査済みのため前提とし、本稿は **「不適合が実際に発生した後の役割」「学術的限界と有害条件」「FTAとの役割分担・資料36〜43との整合検証」「アプリ組み込み設計」** に焦点を絞る。

---

## 0. 結論サマリー

1. **不適合発生後のFMEAは「原因を当てる道具」ではなく「事前想定と現実のギャップ（想定漏れ・防壁の過信）を暴き、組織知識を閉ループ更新する基準台帳」である**。
   - 発生後に既存FMEAを**逆引き**することで、①初動の仮説候補と確認ポイントを高速に洗い出せる（[F08]）、②「FMEAに載っていたのに起きた（予防管理策の破綻／発生度 $O$ の過小評価）」「検出策があったのに顧客へ流出した（検出策の破綻／検出度 $D$ の過小評価）」「そもそもFMEAに載っていなかった（**想定漏れ**）」の3類型へ切り分けられる（[F02], [F11]）、③類似図番・類似工程への**横展開**対象を構造的に抽出できる、④対策完了後に予防・検出策と評価（AP）を**版管理付きで更新**して次の設計・工程へ還流できる（[F10], [F11], [F12]）。
2. **一方で、FMEAには実証された構造的限界があり、誤用すると発生後調査をかえって歪める**。
   - 独立チーム間での故障モード一致率が極めて低い（17%：[F01]）、実インシデントの重要故障モードを見逃す（[F02]）、従来RPN（$S \times O \times D$）は順序尺度の積として数学的に無効で高重大度リスクを隠蔽する（[F02], [F03], [F06]）、AIAG & VDA の Action Priority（AP）へ移行しても主観性や3段階（H/M/L）内のクラスタリング課題が残る（[F04], [F07]）、さらに単一故障前提のため複合条件・ソフトウェア相互作用・共通原因故障（CCF）を取りこぼす（[F15]、既存FTA資料39 `C01`）。
3. **FTAとの使い分けは「帰納的リスク台帳（FMEA）× 演繹的因果・反証構造（FTA）」の相補関係**。
   - 既存FTA実例調査（資料36〜43）とは大筋で強く整合するが、**2点の緊張関係（注意点）**がある：①資料37 `MF03` のような「最高RPN行のみの機械的抽出」はRPNの欠陥（[F02][F03][F06]）と矛盾するためAP（S優先）＋実発生事実起点に改めるべきこと、②[F14]の「上位FMEAで低重要度と判定した枝を下位FTAから省く」効率化は予防設計向きであり、**発生後調査では「FMEA未記載／低APだから原因ではない」と除外する確証バイアスを厳禁**とすべきこと。
4. **アプリ設計（Stage配置）**：
   - 現行 `apps/server/src/db/001_init.sql` L385の `std_updates` テーブルには既に `doc_type='FMEA'`, `fmea_before_ap`, `fmea_after_ap` が予約されている（現行 `apps/server/src/index.ts` では未接続）。
   - **Stage 1〜2**では巨大なFMEA作成ツールを内製せず、案件内の軽量な「**FMEA照合・想定漏れ区分記録＋D7更新タスク（`std_updates` 接続）**」から導入し、**Stage 3（または外部PLM/QMS連携）**でFMEA行レベルの逆引き台帳・改訂承認・FTAビューとの双方向リンクへ段階拡張する構成を推奨する。

---

## 1. 不適合「発生後」のプロセスでFMEAが果たす5つの役割

事前予防（DFMEA/PFMEA）だけでなく、実際に不適合が発生した後の閉ループ（観察事実→仮説→検証→原因→対策→効果確認→横展開→再利用）において、FMEAは以下の5つの実務的役割を担う。

| # | 発生後フェーズ | FMEAが果たす役割 | 具体的な価値と注意点 |
|---|---|---|---|
| **1** | **初動調査・仮説立案** | **現象からの逆引き（故障モード・既知原因の棚卸し）** | 観察された故障影響・故障モードから既存FMEA行を逆引きし、既知の故障原因・影響箇所・過去評価を即座に仮説候補リストへ呼び出す（[F08]）。ただし「既存行に当てはめるだけ」になると新規原因を見落とすため、必ず「FMEA外（未モデル化）」仮説を並置する。 |
| **2** | **原因分析（発生＋流出）** | **想定漏れ検出と「予防策／検出策」破綻の切り分け** | 確定した発生原因・流出原因を既存FMEAと照合し、①**想定漏れ（行なし）**、②**発生評価の乖離（予防管理策の不備・$O$ 過小評価）**、③**流出評価の乖離（検出管理策の不備・$D$ 過小評価）**のどれかを判定する（[F02], [F11]）。既存FMEAの「現行検出管理策」欄は流出原因（ESCAPE）調査の直接の起点となる。 |
| **3** | **対策設計・優先度確認** | **対策強度とリスク低減（$O$/$D$ 改善）の検証基準** | 対策が「検出追加（$D$ のみ改善＝中〜弱）」に偏っていないか、「予防・設計変更（$O$ 低減／故障モード排除＝強）」へ踏み込んでいるかを検証する（[F06], [F12]）。 |
| **4** | **横展開（Yokoten）** | **同一故障モード・同一工程/機能を持つ他品目の逆引き** | 共通部品・共通工程・同一機能構造を持つ別製品FMEAから「同じ故障モード・同じ検出策弱点」を抱える展開先を体系的に抽出し、横展開漏れを防ぐ（既存FTA資料37 `MF05` のP-FTA知識展開とも整合）。 |
| **5** | **標準化・再発防止（D7）** | **Living FMEA（動的・閉ループ更新）への還流** | 発生した新故障モードの追記、実測実績に基づく $O$/$D$ およびAPの再評価、効果確認済み対策の標準管理策への昇格を**版管理・独立承認付き**で行い、死んだ書類FMEAを防ぐ（[F10], [F11], [F12], [F13]）。 |

---

## 2. 学術論文レビュー（15本・全件DOI個別確認済み）

### 2.1 採用論文一覧表（計15本）

| ID | テーマ | 著者・年・タイトル | 出典・DOI | 検証深度 | 要点（一言） |
|---|---|---|---|---|---|
| **F01** | A. 限界・批判 | Shebl, N. A., Franklin, B. D., & Barber, N. (2009). *Is failure mode and effect analysis reliable?* | *Journal of Patient Safety*. DOI: `10.1097/PTS.0b013e3181a6f040` | 要約・公開抜粋確認（全文未精読） | 独立2チームが各50件の故障モードを抽出したが一致は17件（17%）のみ。RPN順位も大きく乖離。 |
| **F02** | A. 限界・批判 | Shebl, N. A., Franklin, B. D., & Barber, N. (2012). *Failure mode and effects analysis outputs: are they valid?* | *BMC Health Services Research*, 12, 150 (OA). DOI: `10.1186/1472-6963-12-150` | 要約・公開抜粋確認（全文未精読） | 4軸妥当性評価。インシデント報告に現れる重大故障の見逃し（想定漏れ）とRPN乗算の数学的無効性を指摘。 |
| **F03** | A. 限界・批判 | Liu, H.-C., Liu, L., & Liu, N. (2013). *Risk evaluation approaches in failure mode and effects analysis: A literature review*. | *Expert Systems with Applications*. DOI: `10.1016/j.eswa.2012.08.010` | 要約・公開抜粋確認（全文未精読） | 75論文レビュー。RPNの等重み・重複値・尺度感度など数学的欠陥と代替評価法を体系整理。 |
| **F04** | A. 限界・批判 | Banghart, M., Babski-Reeves, K., Bian, L., & Strawderman, L. (2018). *Subjectivity in Failure Mode Effects Analysis (FMEA) Severity Classification within a Reliability Centered Maintenance (RCM) Context*. | *Int. J. of Aviation, Aeronautics, and Aerospace*, 5(1), 2 (OA). DOI: `10.15394/ijaaa.2018.1191` | 要約・公開抜粋確認（全文未精読） | 無関係・競合データの混入と経験差が重大度（S）評価を大きく歪めることを実験で実証。 |
| **F05** | A. 限界・批判 | Subriadi, A. P., & Najwa, N. F. (2020). *The consistency analysis of failure mode and effect analysis (FMEA) in information technology risk assessment*. | *Heliyon*, 6(1), e03161 (OA). DOI: `10.1016/j.heliyon.2020.e03161` | 要約・公開抜粋確認（全文未精読） | 従来FMEAはチーム間一貫性に欠け（相関0.848、超高リスク4件差）、構造改善で向上（0.937）。 |
| **F06** | A. 限界・批判 | Petrescu, L., Petrescu, M.-C., Cazacu, E., & Ioniță, V. (2021). *Risk Priority Number vs Action Priority in Electrical Systems*. | *12th Int. Symp. on Advanced Topics in Electrical Engineering (ATEE)*, IEEE. DOI: `10.1109/ATEE52255.2021.9425178` | 要約・公開抜粋確認（全文未精読） | 電気/車載系でRPNとAIAG-VDA APを比較。APのS→O→D優先表が検出度操作による高重大度リスク隠蔽を防ぐ。 |
| **F07** | A. 限界・批判 | Barsalou, M. (2022). *Investigation into a Potential Reduction of FMEA Efforts Using Action Priority*. | *Management and Production Engineering Review*, 13(4). DOI: `10.24425/mper.2022.142395` | 要約・公開抜粋確認（全文未精読） | 10,000組合せシミュレーションでRPN閾値とAPを比較。リスク隠蔽を防ぐ一方、3段階内の粒度不足・工数変動を指摘。 |
| **F08** | B. 逆引き・更新 | Case, K., Nor, P. C., & Teoh, P. C. (2010). *A diagnostic service tool using FMEA*. | *Int. J. of Computer Integrated Manufacturing*. DOI: `10.1080/0951192X.2010.486007` | 要約・公開抜粋確認（全文未精読） | オブジェクト指向FMEAを発生後の診断（逆引き）ツールへ再利用。自動変速機4事例で修理時間有意改善と設計還流を実証。 |
| **F09** | B. 逆引き・更新 | Huang, J., You, J.-X., Liu, H.-C., & Song, M.-S. (2020). *Failure Mode and Effect Analysis Improvement: A Systematic Literature Review and Future Research Agenda*. | *Reliability Engineering & System Safety*, 199, 106885. DOI: `10.1016/j.ress.2020.106885` | 要約・公開抜粋確認（全文未精読） | 1998–2018年系統的レビュー。静的FMEAの限界を超えた動的ライフサイクル更新・不確実性対応・FTA/QFD統合を整理。 |
| **F10** | B. 逆引き・更新 | Filz, M.-A., Langner, J. E. B., Herrmann, C., & Thiede, S. (2021). *Data-driven failure mode and effect analysis (FMEA) to enhance maintenance planning*. | *Computers in Industry*, 129, 103451. DOI: `10.1016/j.compind.2021.103451` | 要約・公開抜粋確認（全文未精読） | 航空分野の実稼働データでFMEAを動的更新するデータ駆動枠組み（予測精度約95%）。データ欠損・導入負荷の限界も明記。 |
| **F11** | B. 逆引き・更新 | Ionescu, N., Ionescu, L. M., Rachieru, N., & Mazăre, A. G. (2022). *A Model for Monitoring of the 8D and FMEA Tools Interdependence in the Era of Industry 4.0*. | *Int. J. of Modern Manufacturing Technologies*, 14(3), 86–91. DOI: `10.54684/ijmmt.2022.14.3.86` | 要約・公開抜粋確認（全文未精読） | 自動車製造事例。顧客クレーム（8D）とFMEA DBの相互依存をデジタル閉ループ化し新規故障モードを即時還流。 |
| **F12** | B. 逆引き・更新 | Anes, V., Morgado, T., Abreu, A., Calado, J., & Reis, L. (2022). *Updating the FMEA Approach with Mitigation Assessment Capabilities—A Case Study of Aircraft Maintenance Repairs*. | *Applied Sciences*, 12(22), 11407 (OA). DOI: `10.3390/app122211407` | 要約・公開抜粋確認（全文未精読） | 航空機整備事例。従来のS-O-Dに欠けていた「リスク緩和・対策能力」を第4評価軸として組み込むFMEA更新モデルを提案。 |
| **F13** | B. 逆引き・更新 | Jiang, S., et al. (2023). *A dynamic failure mode and effect analysis (FMEA) method for CNC machine tool in service*. | *Journal of Physics: Conference Series*, 2483(1), 012047 (OA). DOI: `10.1088/1742-6596/2483/1/012047` | 要約・公開抜粋確認（全文未精読） | 稼働中CNC工作機械のO&M実績データをFMEAへ統合し、劣化進行を反映した動的リスク更新をマシニングセンタで検証。 |
| **F14** | C. FTA・他手法統合 | Peeters, J. F. W., Basten, R. J. I., & Tinga, T. (2018). *Improving failure analysis efficiency by combining FTA and FMEA in a recursive manner*. | *Reliability Engineering & System Safety*, 172, 36–44. DOI: `10.1016/j.ress.2017.11.024` | 要約・公開抜粋確認（全文未精読） | 金属3Dプリンタ（MetalFAB1）事例。システム→機能→部品階層でFTAとFMEA（重要度フィルタ）を再帰併用し効率化。 |
| **F15** | C. FTA・他手法統合 | Sulaman, S. M., Beer, A., Felderer, M., & Höst, M. (2019). *Comparison of the FMEA and STPA safety analysis methods–a case study*. | *Software Quality Journal*, 27(1), 349–387. DOI: `10.1007/s11219-017-9396-0` | 要約・公開抜粋確認（全文未精読） | 前方衝突回避システムでの比較実証。FMEAは単一ハード故障に強いが、ソフト挙動・システム相互作用・人間系はSTPAが優位。 |

### 2.2 テーマ別の主要知見と限界

#### テーマA：FMEAの限界・批判（RPN/AP・想定漏れ・主観性・再現性）
- **再現性の欠如と想定漏れの必然性（[F01], [F02], [F05]）**：Shebl et al. (2009) [F01] は同一NHSトラスト内の2病院の多職種チームに同一手順（抗菌薬投与）を独立にFMEA評価させた結果、大工程分割（5ステップ）は一致したにもかかわらず、各チームが抽出した50件の故障モードのうち**両チームが共通に挙げたのは17件（17%）**に過ぎず、RPNと優先順位も大きく異なった。続報の Shebl et al. (2012) [F02] は、FMEAチームが実際のインシデント報告システムに現れる重大故障（投薬漏れ等）を見逃す「想定漏れ」を実証した。ITリスク評価を対象とした Subriadi & Najwa (2020) [F05] でも従来FMEAのチーム間不一致（相関係数0.848、超高リスク判定で4件差）が確認され、評価基準の構造化改善で相関0.937へ改善した。**すなわち、事前FMEAが網羅的であるという前提自体が成り立たず、「想定漏れが必ず起きる」前提で発生後フィードバックを設計する必要がある**。
- **RPNの数学的欠陥とAIAG-VDA APの功罪（[F02], [F03], [F06], [F07]）**：Liu et al. (2013) [F03]（75論文レビュー）および [F02] は、順序尺度（1〜10）の積 $S \times O \times D$ が数学的に無効であり、①$S, O, D$ の等重み仮定、②異なるリスク構造が同一RPNになる重複性、③わずかな評点差で順位が激変する感度問題を生むと批判した。Petrescu et al. (2021) [F06] は電気/車載系で従来RPNとAIAG-VDA Action Priority（AP）を比較し、RPNでは検出度（$D$）の操作・過信によって高重大度（$S$）リスクが低RPNに隠蔽され得るが、APは $S \to O \to D$ の優先表により予防重視の階層を強制できるとした。一方 Barsalou (2022) [F07] は10,000通りのS-O-D組合せシミュレーションにより、APはリスク隠蔽を防ぐものの旧RPN閾値次第で対策工数が変動すること、また High/Medium/Low の3区分では同一区分内に多数項目が滞留する粒度不足（クラスタリング）が残ることを示した。
- **データ品質と主観バイアス（[F04]）**：Banghart et al. (2018) [F04] は、履歴データが希薄または無関係・競合データが混入した環境では、重大度（$S$）評価ですら経験差・認知解釈によって大きく偏ることを示した。

#### テーマB：発生後フィードバック・逆引き診断・動的FMEA更新
- **発生後診断（逆引き）ツールとしてのFMEA再利用（[F08]）**：Case, Nor, & Teoh (2010) [F08] はオブジェクト指向FMEAライブラリを製品故障の診断支援ツール（DST）へ変換し、自動変速機の4トラブル事例で従来マニュアルと比較して修理時間に統計的有意差を確認した。さらに現場診断結果が設計者へ還流する継続的知識共有ループの有効性を示した。
- **8D・顧客クレーム・稼働実績からの閉ループ更新（[F09], [F10], [F11], [F12], [F13]）**：Huang et al. (2020) [F09] は静的FMEAの陳腐化を主要課題に挙げ、Ionescu et al. (2022) [F11] は自動車製造事例で「顧客クレーム（8D）→FMEAデータベースへの新規故障モード自動反映・同期」という閉ループモデルを示した。Filz et al. (2021) [F10]（航空事例、予測精度約95%）や Jiang et al. (2023) [F13]（稼働中CNC工作機械）は、運用・保守（O&M）実績データから発生度や劣化進行を動的に反映し、主観的見積りの偏りを抑える枠組みを提案した。また Anes et al. (2022) [F12] は航空機整備事例で、従来のS-O-Dに欠落していた「対策・リスク緩和能力」を第4軸として組み込む更新モデルを提示した。
- **限界**：[F10][F13]のような高度なデータ駆動・深層学習型動的FMEAは、連続センサ・十分な履歴データとデータ基盤が前提であり、少量多品種や初発不具合の現場へそのまま適用できない。[F11]のような8D→FMEA自動同期も、原因未検証のクレームをそのまま自動書込するとFMEA汚染を招くため、人間の検証・承認ゲートが不可欠である。

#### テーマC：FMEAとFTA・他手法の統合／比較
- **FTAとFMEAの再帰的統合（[F14]）**：Peeters, Basten, & Tinga (2018) [F14] は、システム全体の網羅的FTAや網羅的FMEAは工数が膨大で現場からスキップされがちであるという課題に対し、金属3Dプリンタ（MetalFAB1）において **「システムFTA → システムFMEA（重要度フィルタ）→ 機能FTA → 機能FMEA → 部品FTA → 部品FMEA」** と階層を再帰往復する枠組みを実証した。ただし **「上位FMEAで重要度を誤判定して除外すると下位FTAで完全に見落とす」** という重大な限界も明記している。
- **ソフトウェア・相互作用系でのFMEAの限界（[F15]）**：Sulaman et al. (2019) [F15] は前方衝突回避システムでFMEAとSTPAを比較し、FMEAは物理部品の単一故障・局所故障モードの深掘りに強い一方、物理破損を伴わないソフトウェア論理挙動・制御ループ相互作用・人間-機械系制約はSTPAが補完することを実証した。

---

## 3. FTAとの役割分担と既存FTA実例調査（資料36〜43）との整合チェック

### 3.1 発生後調査におけるFMEAとFTAの役割分担

| 比較軸 | FMEA（故障モード影響解析） | FTA（故障の木解析） |
|---|---|---|
| **推論方向** | **帰納的（ボトムアップ）**：部品・工程の故障モードから上位システム影響へ追跡 | **演繹的（トップダウン）**：実際に起きた不具合（トップ事象）から原因組合せへ逆算分解 |
| **分析単位** | 個別の **故障モード**（1行＝故障モード×影響×原因×予防策×検出策） | 望ましくない **トップ事象** とその論理成立構造（AND/ORゲート・基本事象・MCS） |
| **得意な問い（発生後）** | ①この現象は既知の故障モードか（**逆引き**）？<br>②予防策・検出策のどちらが破綻したか？<br>③**想定漏れ**は何か？<br>④同じ故障モードを持つ**横展開先**はどこか？ | ①**複数の条件・安全障壁喪失（AND）**がどう重なって起きたか？<br>②**単一点故障（1次MCS）**と**共通原因故障（CCF）**はどれか？<br>③どの検証試験でどの競合経路を**反証・刈り込み**できるか？ |
| **苦手な領域** | 複合同時故障（AND条件）、共通原因故障、物理破損を伴わないソフト制御相互作用（[F14], [F15]） | 部品・工程単位の網羅的リスク台帳管理、横展開対象の部品/工程マスタ逆引き、時間順序（資料43） |
| **発生後調査での併用パターン** | **①初動逆引き（FMEA→仮説）**：現象から既知FMEA行を参照し初期仮説の抜け漏れを確認（ただし未記載を除外しない）。<br>**②原因深掘り（FTA／検証→FMEA照合）**：複合条件や流出経路をFTA・検証で特定し、FMEAと突合して「想定漏れ／O乖離／D乖離」を判定。<br>**③閉ループ還流（FTA/対策→FMEA更新・横展開）**：特定した真因・検証済み対策・新故障モードをFMEAへ版更新し、同一機能・工程の他品目へ横展開。 | **①直列型（FMEA→FTA）**：FMEAで特定した高AP/実発生故障モードをトップ事象としてFTA展開し複合原因・流出構造を分解（資料37 `MF03`, `MF05`）。<br>**②再帰型（FTA↔FMEA）**：システム・機能・部品階層でFTA展開とFMEA重要度評価を往復（[F14]）。 |

### 3.2 既存FTA実例調査（資料36〜43）との整合・矛盾チェック

既存のFTA実例22件調査（資料36統合レポート、37製造系、38自動車/航空宇宙/医療、39ソフト/電子/電力/鉄道/化学、43レビュー論文）と本FMEA調査の結論を突き合わせた結果を以下に示す。

1. **強く整合する点（4点）**
   - **他手法との直列・併用が常態**：資料36/43の結論4「FMEA→FTA、P-FTA＋QFDなど直列運用が常態」は、[F09][F14]の結論と完全一致する。
   - **ソフトウェア・複合条件におけるFMEAの限界とFTAの補完**：資料39/43の `C01`（Leveson & Harvey 1983：従来のハードウェアFMEAで見逃されたソフト論理欠陥・AND複合条件をSFTAで検出）は、[F15]（Sulaman et al. 2019）および [F02]（Shebl et al. 2012）の知見と完全に一致する。
   - **発生系と流出系（検出障壁）の分離**：資料37 `MF01`（検査治具の検出不能が主因）や資料38 `M02`（長期未検出）の教訓は、FMEAの「現行予防管理策（$O$）」と「現行検出管理策（$D$）」の2軸とそのまま接続し、発生後照合の軸として矛盾なく統合できる。
   - **分析作成と再発防止の分離**：資料36/43の「FTA作成だけで再発防止は証明されない」は、[F02][F12]の「FMEA作成・RPN算出だけでは有効な緩和・再発防止を保証しない」と完全に表裏一体である。

2. **★矛盾・緊張関係の指摘（重要：アプリ設計で調整必須の2点）**
   - **緊張点①：資料37 `MF03` の「FMEA最高RPN（165.75）を選んでFTA展開」 vs FMEA論文群のRPN批判（[F02][F03][F06][F07]）**
     - 資料37の `MF03`（ギアボックス部品）ではFMEAの最高RPN行をFTAの起点に選んでいるが、[F02][F03][F06][F07]が実証する通り、RPNは順序尺度の無効な乗算であり高重大度（$S=9\text{--}10$）リスクが低RPNに埋もれる危険がある。
     - **設計上の解決**：アプリ上でFMEAとFTAを接続する際、**RPN数値順位での自動抽出や閾値カットオフは採用せず**、AIAG-VDA **AP（$S$ 優先）** または **実際に発生した不適合案件の観察事実** を起点にする（既存 `001_init.sql` L395の `fmea_before_ap` / `fmea_after_ap` 設計とも整合）。
   - **緊張点②：[F14]（Peeters et al. 2018）の「上位FMEAで重要度フィルタして下位FTAを間引く」手法 vs 資料36/38/43の「想定漏れ・未モデル化枠・流用設計過信への警戒」**
     - 予防設計では [F14] のフィルタリングが工数削減に有効だが、**不適合発生後の原因調査で「事前FMEAのAPが低い／記載がないから探索対象外にする」と、まさに事故原因そのもの（資料38 `S01` Genesisの流用設計過信や [F02] の想定漏れ）を切り捨ててしまう**。
     - **設計上の解決**：発生後調査におけるFMEA逆引きは **「初期仮説の抜け漏れ補助・照合基準」に限定** し、FMEA未記載の仮説や `UNMODELED_OTHER`（未モデル化枠）をFMEAスコアで自動除外しないガードを徹底する。

---

## 4. FMEAが役に立たない／有害になり得る条件

学術論文（[F01]〜[F07], [F14], [F15]）および既存調査（資料20・36〜43）を踏まえ、FMEAが現場で形骸化・有害化する6つの条件を明記する。

| # | 有害・無益化の条件 | 具体的な失敗メカニズム | 根拠 |
|---|---|---|---|
| **1** | **形式化（書類FMEA・監査通過目的）** | 顧客提出やISO/IATF監査直前に1名で過去Excelをコピペ作成し、現場の設計・製造・品証が一度も見返さない。 | [F01], [F05] |
| **2** | **更新されない死んだFMEA（Static FMEA）** | 不適合・8D・市場クレームが発生してもFMEAへ還流されず、数年前の楽観的な $O$/$D$ 評価と古い管理策が残存し、次回設計や横展開で同じ不具合を再発させる。 | [F09], [F10], [F11] |
| **3** | **RPN順位・閾値カットオフの誤用** | 「RPN100未満は対策不要」と機械的に切り捨てることで、$S=10$（安全・重大）×低$O$×低$D$（例：RPN 40）の致命的リスクを見逃す。また検出度 $D$ を主観的に下げてRPNを帳尻合わせする「数字遊び」が横行する。 | [F02], [F03], [F06], [F07] |
| **4** | **既存FMEAへの無理な当てはめ（確証バイアス・想定漏れ隠蔽）** | 発生後調査で「既存FMEAのどれかの行に分類する」ことを強制すると、FMEAに存在しない新規メカニズムや複合原因を既存の似た行へ押し込め、真の想定漏れを隠蔽する。 | [F02], [F14], 資料20 |
| **5** | **単一故障前提の過信（複合条件・ソフト・CCFの見落とし）** | FMEAの行が1対1の単一故障モード前提で書かれているため、複数故障のAND成立、ソフトウェア制御ループ相互作用、共有電源・作業指示不徹底等の共通原因故障（CCF）を捉えられない。 | [F15], 資料36・39 `C01`/`C03` |
| **6** | **主観的スコアの合意なき水増し・評価者依存** | 評価基準（$S/O/D$ 定義）や実測根拠なしに個人主観で採点すると、別チームでは一致率17%・優先順位逆転が起き、不正確な過去データの混入で $S$ すら歪む。 | [F01], [F04], [F05] |

---

## 5. 不具合調査アプリへのシステム設計示唆（未実装・Stage配置提案）

既存実装・合意案（`31_取り込み方針_合意案_2026-12-28.md`、`43_antigravity_FTA実例_レビュー論文_2026-12-28.md`、および実ソース `apps/server/src/db/001_init.sql`・`apps/server/src/index.ts`・`apps/web/src/App.tsx`）を踏まえた具体的な組み込み設計を提案する。

> **実ソース確認メモ（既存資産の活用）**：`apps/server/src/db/001_init.sql` L385-404 の `std_updates` テーブルには、既に `doc_type IN ('DRAWING','FMEA','CONTROL_PLAN','WORK_STD','INSPECTION_STD','TRAINING')`、`doc_number`、`doc_title`、`before_rev`、`after_rev`、`fmea_before_ap`、`fmea_after_ap` が定義済みである（ただし現行 `apps/server/src/index.ts` L45 の `tables` マップには未接続でAPI未実装）。この既存テーブルをまず活かすことが手戻りを最小化する。

### 5.1 既存画面との関係と新規ページ要否

- **案件内ワークスペース：新規ページは作らない（合意案31を維持）**。FMEA関連の操作は既存タブへ以下のように自然に分散配置する。
  - **仮説・検証・原因タブ（`hypotheses` / `verifications` / `causes`）**：右ドロワーまたは上部パネルに **「FMEA逆引き・照合」** を配置（後述5.3）。仮説・確定原因ごとに「既存FMEA行との一致／評価乖離／想定漏れ」を記録。
  - **対策・効果確認タブ（`actions` / `effectiveness`）**：既存 `std_updates`（D7標準・FMEA更新）パネルを接続し、対象FMEA番号・改訂前後Rev・改訂前後AP（`fmea_before_ap` → `fmea_after_ap`）および「予防策／検出策のどちらを更新したか」を管理。
  - **横展開タブ（`yokoten`）**：同一FMEA故障モード・同一工程コードを持つ他製品・他ラインを「横展開候補」として提示・取込。
  - **承認レビュータブ（`approvals`）**：クローズ承認（G4）画面の根拠サマリに **「FMEA照合結果（想定漏れ件数、O/D過小評価の修正有無、FMEA更新版・承認状態）」** を集約表示。
- **FMEA台帳そのもの（横断マスタ）の新規ページ要否についての明確な立場**：
  - **Stage 1〜2：新規ページ不要**（既存 `std_updates` 接続＋案件内FMEA照合記録＋既存Excel/外部FMEA文書番号と行IDの参照リンクのみで運用。重いFMEAオーサリング機能は作らない）。
  - **Stage 3以降（本格的な行レベル逆引き・Living FMEAをアプリ内で完結させる場合）**：FMEAは1案件に閉じず複数案件から参照される「製品・工程単位の横断台帳」であるため、**`P-15 再利用カード` の隣接タブ（`知識・分析` グループ内の「FMEA台帳」ビュー）として1画面のみ新設するか、外部PLM/QMS/ExcelからのCSVインポート参照台帳とする**のが合理的である（合意案31の「新規ページ禁止」との調整ポイントとして、Stage 3着手前に「アプリ内軽量台帳を持つか／外部FMEA参照＋更新タスク管理に徹するか」を意思決定すべきである）。

### 5.2 データ構造案（DuckDB規約準拠：FK DDL不使用、`VARCHAR`主キー）

既存テーブル（`cases`, `hypotheses`, `verifications`, `rca_nodes`, `actions`, `yokoten_items`, `std_updates`, `evidence_files`/`demo_evidence`）を正本に保ち、以下の最小構造で接続する。

```sql
-- 1. FMEA行マスタ（Stage 3：アプリ内軽量台帳またはCSV/外部取込キャッシュ。版固定対応）
CREATE TABLE IF NOT EXISTS fmea_items (
  fmea_item_id          VARCHAR PRIMARY KEY,
  tenant_id             VARCHAR NOT NULL,
  fmea_doc_number       VARCHAR NOT NULL,       -- 例: PFMEA-GR400-01
  fmea_type             VARCHAR NOT NULL CHECK (fmea_type IN ('DFMEA','PFMEA')),
  revision_code         VARCHAR NOT NULL,       -- 例: Rev.03
  product_code          VARCHAR,
  drawing_number        VARCHAR,
  process_code          VARCHAR,
  function_desc         VARCHAR NOT NULL DEFAULT '',
  failure_mode          VARCHAR NOT NULL,       -- 故障モード
  failure_effect        VARCHAR NOT NULL DEFAULT '',
  failure_cause         VARCHAR NOT NULL,       -- 想定原因
  prevention_control    VARCHAR NOT NULL DEFAULT '', -- 現行予防管理策（発生系）
  detection_control     VARCHAR NOT NULL DEFAULT '', -- 現行検出管理策（流出系）
  severity_s            INTEGER CHECK (severity_s BETWEEN 1 AND 10),
  occurrence_o          INTEGER CHECK (occurrence_o BETWEEN 1 AND 10),
  detection_d           INTEGER CHECK (detection_d BETWEEN 1 AND 10),
  action_priority       VARCHAR NOT NULL DEFAULT 'UNASSESSED'
                          CHECK (action_priority IN ('HIGH','MEDIUM','LOW','UNASSESSED')),
  status                VARCHAR NOT NULL DEFAULT 'ACTIVE'
                          CHECK (status IN ('DRAFT','ACTIVE','SUPERSEDED')),
  supersedes_item_id    VARCHAR,                -- 改訂前レコードID（版チェーン）
  approved_by           VARCHAR,
  approved_at           VARCHAR,
  created_at            VARCHAR NOT NULL,
  updated_at            VARCHAR NOT NULL
);

-- 2. 案件・原因・仮説 ⇔ FMEA照合および「想定漏れ」記録（Stage 2〜3で先行導入可能）
CREATE TABLE IF NOT EXISTS case_fmea_links (
  link_id               VARCHAR PRIMARY KEY,
  case_id               VARCHAR NOT NULL,       -- FK: cases(case_id)
  rca_node_id           VARCHAR,                -- 確定原因（OCCURRENCE / ESCAPE）との紐付け
  hypothesis_id         VARCHAR,                -- 逆引きで仮説化したH-ID
  evidence_id           VARCHAR,                -- O/D乖離や想定漏れを裏付ける証拠ID
  fmea_item_id          VARCHAR,                -- 既存FMEA行（想定漏れ＝未記載時は NULL）
  fmea_doc_ref          VARCHAR NOT NULL DEFAULT '', -- 外部Excel等のFMEA文書番号・行番号（Stage 2互換）
  fmea_rev_at_occurrence VARCHAR NOT NULL DEFAULT '', -- 発生時点のFMEA版固定
  match_classification  VARCHAR NOT NULL CHECK (match_classification IN (
                          'MISSED_MODE',         -- 故障モード自体が未記載（想定漏れ）
                          'MISSED_CAUSE',        -- モードはあるが当該原因が未記載（想定漏れ）
                          'OCCURRENCE_UNDERESTIMATED', -- 記載あり・予防策破綻/O過小評価
                          'DETECTION_UNDERESTIMATED',  -- 記載あり・検出策破綻/D過小評価
                          'WITHIN_ASSUMPTION'    -- 想定内（特記事項あり）
                        )),
  gap_note              VARCHAR NOT NULL DEFAULT '', -- なぜ想定漏れ／評価乖離が起きたか
  update_required       BOOLEAN NOT NULL DEFAULT TRUE,
  linked_std_update_id  VARCHAR,                -- D7 std_updates(update_id) との接続
  created_by            VARCHAR NOT NULL,
  created_at            VARCHAR NOT NULL,
  updated_at            VARCHAR NOT NULL
);
```

- **多対多の整合**：1案件の複数原因（発生原因＋流出原因）が異なるFMEA行（例：DFMEA行とPFMEA行）へ紐付くケース、逆に1つのFMEA行が複数の過去不適合案件から参照されるケース（実績発生頻度による $O$ 再評価の根拠）の双方を `case_fmea_links` で自然に表現できる。
- **FTAとの接続**：FTAビュー（Stage 3）の基本事象または確定原因ノード（`rca_nodes`）から `case_fmea_links` 経由でFMEA行の「予防策・検出策」および「想定漏れバッジ」をそのまま参照できる。

### 5.3 発生案件からFMEA行への逆引きUI

1. **起動導線（CFF・確証バイアス配慮）**：
   - `hypotheses` / `causes` タブに **「FMEAから逆引き・照合」** ボタン（右スライドドロワー）を配置する。
   - **重要ガード**：初期仮説の自力入力前でも「参照・点検」は可能だが、**「FMEAに載っていない新規原因（想定漏れ）をそのまま登録する」導線を最上段に同等の大きさで常設**し、既存行への無理な当てはめを防ぐ（[F02] 対策）。
2. **逆引き検索フィルタ**：
   - 案件の `drawing_number`（図番）・`product_code`（製品コード）・`process_code`（工程）を自動プリセットし、さらに観察事実（`problem_fact`）のキーワードで `failure_mode` / `failure_effect` / `failure_cause` を絞り込む。
3. **表示レイアウト（RPN主表示の廃止）**：
   - 検索結果カードには **RPN数値ではなく `S / O / D` の個別値と `AP（高/中/低）`、および「現行予防策（発生）」「現行検出策（流出）」「過去紐付け不適合件数」** を並列表示する（[F06], [F07]）。
   - 各行のアクションは **「仮説下書き（`UNVERIFIED`）として取り込む」** または **「確定原因と照合（乖離・破綻を記録）」** の2種に限定し、FMEA行から直接「原因確定」する操作は設けない。

### 5.4 FMEA更新の版管理・承認・想定漏れの記録方法

1. **想定漏れの構造化記録**：
   - `FULL_8D` 案件のクローズ（G4）前に、確定した発生原因・流出原因ごとに `case_fmea_links.match_classification`（`MISSED_MODE` / `MISSED_CAUSE` / `OCCURRENCE_UNDERESTIMATED` / `DETECTION_UNDERESTIMATED` / `WITHIN_ASSUMPTION`）を選択させる。
   - これにより、`analytics`（品質分析）で「**不適合案件のうちFMEA想定漏れが何%あったか**」「**検出度 $D$ の過小評価が頻発している工程はどこか**」を個人責任ではなくシステム・設計レビュー品質の指標として集計できる。
2. **FMEA更新の版管理と独立承認（改ざん・自動汚染防止）**：
   - 現行 `std_updates`（`doc_type = 'FMEA'`）で管理する場合：`before_rev` → `after_rev`、`fmea_before_ap` → `fmea_after_ap`、更新後の改訂FMEA証跡リンクを必須とし、**効果確認（`effectiveness_checks`）の合格前後で「事前予測AP」と「効果確認後AP」を分離**する（対策を打っただけで効果未確認のまま $O$ や $D$ を勝手に下げない：[F12]）。
   - Stage 3で `fmea_items` をアプリ内保持する場合：既存行の直接上書きを禁止し、**`supersedes_item_id` による新レコード追記（版チェーン）＋変更理由（対象案件ID・証拠IDリンク）＋作成者以外の承認者（`APPR`）による独立承認**で初めて `status = 'ACTIVE'` に昇格する（[F11]の自動反映モデルに人間承認ゲートを被せる設計）。
3. **バックエンドガードと軽量トラック両立**：
   - **ハードブロック（`FULL_8D` のみ）**：①効果未達または未検証の対策を根拠にした `fmea_after_ap` 引き下げ更新の禁止、②`case_fmea_links.update_required = TRUE` なのに `std_updates(doc_type='FMEA')` が1件も完了（または延期承認 `DEFERRED_APPROVED`）していない状態でのG4クローズ拒否。
   - **ソフト警告**：FMEA照合が全件未実施のままG4申請する場合の警告（`LIGHTWEIGHT` ではFMEA照合・更新ともに任意とし、入力負荷を上げない）。

### 5.5 Stage配置の提案（合意案31・FTAレビュー43との整合）

| Stage | FMEA取り込み範囲 | 既存合意案31・FTAとの関係 | 入力負荷・リスク制御 |
|---|---|---|---|
| **Stage 0〜1** | **FMEA専用機能は実装しない**（既存合意案31のP0 4件［対策強度・事前登録ロック・反証/競合・個人帰属］に集中）。 | 既存計画を一切遅延させない。 | 負荷増ゼロ。 |
| **Stage 2** | **最小閉ループ接続（軽量実装）**：①既存 `001_init.sql` の `std_updates`（`doc_type='FMEA'`, `fmea_before_ap`, `fmea_after_ap`）をAPI/UI接続、②`case_fmea_links`（外部FMEA文書番号参照＋**想定漏れ／O乖離／D乖離**の分類記録のみ）を追加。 | 新規ページなし。既存 `actions`（対策・標準更新）タブと `approvals` タブに収まる。 | `FULL_8D` のみクローズ前チェック、`LIGHTWEIGHT` は完全任意。 |
| **Stage 3** | **行レベルFMEA逆引き・Living FMEA連携**：①`fmea_items`（CSV取込または軽量台帳）と **逆引きドロワーUI**（AP・予防策・検出策・過去件数表示）、②版チェーン＋独立承認によるFMEA更新、③**FTAビュー（Stage 3）および横展開（`yokoten`）との双方向リンク**、④品質分析での「想定漏れ率／D過小評価傾向」可視化。 | FTAビュー・実認証/ACL・ハイブリッド類似検索と同じStage 3に揃え、「FTA（演繹・複合原因）× FMEA（帰納・台帳/横展開/更新）」を同一データ基盤で統合する。 | RPN順位自動カットオフ禁止、FMEA未記載理由の仮説除外禁止、効果確認前のO/D引き下げ禁止をガード化。 |

---

## 6. 参考文献リスト（全15本・DOI個別確認済み）

すべての文献について、検証深度は **「要約・公開抜粋確認（全文未精読）」** である。

### 6.1 テーマA：FMEAの限界・批判（RPN/AP・想定漏れ・主観性）
- **[F01]** Shebl, N. A., Franklin, B. D., & Barber, N. (2009). Is failure mode and effect analysis reliable? *Journal of Patient Safety*. DOI: https://doi.org/10.1097/PTS.0b013e3181a6f040
- **[F02]** Shebl, N. A., Franklin, B. D., & Barber, N. (2012). Failure mode and effects analysis outputs: are they valid? *BMC Health Services Research*, 12, 150. DOI: https://doi.org/10.1186/1472-6963-12-150
- **[F03]** Liu, H.-C., Liu, L., & Liu, N. (2013). Risk evaluation approaches in failure mode and effects analysis: A literature review. *Expert Systems with Applications*. DOI: https://doi.org/10.1016/j.eswa.2012.08.010
- **[F04]** Banghart, M., Babski-Reeves, K., Bian, L., & Strawderman, L. (2018). Subjectivity in Failure Mode Effects Analysis (FMEA) Severity Classification within a Reliability Centered Maintenance (RCM) Context. *International Journal of Aviation, Aeronautics, and Aerospace*, 5(1), 2. DOI: https://doi.org/10.15394/ijaaa.2018.1191
- **[F05]** Subriadi, A. P., & Najwa, N. F. (2020). The consistency analysis of failure mode and effect analysis (FMEA) in information technology risk assessment. *Heliyon*, 6(1), e03161. DOI: https://doi.org/10.1016/j.heliyon.2020.e03161
- **[F06]** Petrescu, L., Petrescu, M.-C., Cazacu, E., & Ioniță, V. (2021). Risk Priority Number vs Action Priority in Electrical Systems. In *Proceedings of the 12th International Symposium on Advanced Topics in Electrical Engineering (ATEE)*, IEEE. DOI: https://doi.org/10.1109/ATEE52255.2021.9425178
- **[F07]** Barsalou, M. (2022). Investigation into a Potential Reduction of FMEA Efforts Using Action Priority. *Management and Production Engineering Review*, 13(4). DOI: https://doi.org/10.24425/mper.2022.142395

### 6.2 テーマB：発生後フィードバック・逆引き診断・動的FMEA更新
- **[F08]** Case, K., Nor, P. C., & Teoh, P. C. (2010). A diagnostic service tool using FMEA. *International Journal of Computer Integrated Manufacturing*. DOI: https://doi.org/10.1080/0951192X.2010.486007
- **[F09]** Huang, J., You, J.-X., Liu, H.-C., & Song, M.-S. (2020). Failure Mode and Effect Analysis Improvement: A Systematic Literature Review and Future Research Agenda. *Reliability Engineering & System Safety*, 199, 106885. DOI: https://doi.org/10.1016/j.ress.2020.106885
- **[F10]** Filz, M.-A., Langner, J. E. B., Herrmann, C., & Thiede, S. (2021). Data-driven failure mode and effect analysis (FMEA) to enhance maintenance planning. *Computers in Industry*, 129, 103451. DOI: https://doi.org/10.1016/j.compind.2021.103451
- **[F11]** Ionescu, N., Ionescu, L. M., Rachieru, N., & Mazăre, A. G. (2022). A Model for Monitoring of the 8D and FMEA Tools Interdependence in the Era of Industry 4.0. *International Journal of Modern Manufacturing Technologies*, 14(3), 86–91. DOI: https://doi.org/10.54684/ijmmt.2022.14.3.86
- **[F12]** Anes, V., Morgado, T., Abreu, A., Calado, J., & Reis, L. (2022). Updating the FMEA Approach with Mitigation Assessment Capabilities—A Case Study of Aircraft Maintenance Repairs. *Applied Sciences*, 12(22), 11407. DOI: https://doi.org/10.3390/app122211407
- **[F13]** Jiang, S., et al. (2023). A dynamic failure mode and effect analysis (FMEA) method for CNC machine tool in service. *Journal of Physics: Conference Series*, 2483(1), 012047. DOI: https://doi.org/10.1088/1742-6596/2483/1/012047

### 6.3 テーマC：FMEAとFTA・他手法の統合／比較
- **[F14]** Peeters, J. F. W., Basten, R. J. I., & Tinga, T. (2018). Improving failure analysis efficiency by combining FTA and FMEA in a recursive manner. *Reliability Engineering & System Safety*, 172, 36–44. DOI: https://doi.org/10.1016/j.ress.2017.11.024
- **[F15]** Sulaman, S. M., Beer, A., Felderer, M., & Höst, M. (2019). Comparison of the FMEA and STPA safety analysis methods–a case study. *Software Quality Journal*, 27(1), 349–387. DOI: https://doi.org/10.1007/s11219-017-9396-0

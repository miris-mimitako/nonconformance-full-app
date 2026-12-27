# Codex依頼：UI改善実装

`docs/16_UI改善指示書_Codex向け_2026-12-27.md` を読み、その指示どおり最後まで実装してください。詳細仕様は `docs/14_antigravity_UI検証改善案_2026-12-27.md`（B〜Fと実装チェックリストPhase1〜6、AC-01〜AC-09）、導線は `docs/15_chatgpt_ユーザー導線検証_2026-12-27.md` を参照。

- バックエンド変更なし、新規ライブラリ追加なし、既存閉ループ動作を壊さない。
- 確認は求めず進め、逸脱は `UI_QA_RESULT.md` に明記。
- 完了時：`npm run typecheck && npm run build` 成功、ブラウザ（http://localhost:5173）でAC-01〜AC-09確認、ルートに `UI_QA_RESULT.md`、開発サーバー起動したまま。
- commit / push はしないでください（司令塔が実施します）。

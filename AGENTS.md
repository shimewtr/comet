# Comet 開発ガイド

AIエージェントと開発者がこのリポジトリを変更するときの決まりです。セットアップと各packageの起動方法は[ローカル開発](docs/development.md)、全体の構成は[アーキテクチャ](docs/architecture.md)を参照してください。

## 検証

変更を終えたら `pnpm verify` を実行し、すべて通ることを確かめます。CIも同じ検査を実行します。

macOSアプリ（`packages/macos-app`）を変更したときは、次の2つも実行します。

```bash
swift test --package-path packages/macos-app -Xswiftc -warnings-as-errors
xcrun swift-format lint --strict --recursive packages/macos-app
```

## コードの決まり

次の決まりはESLintが検査し、違反するとCIが失敗します。

- package間で共有するコードは `@comet/shared` に置き、公開エントリーポイントからimportします。
- ブラウザで動くpackage（`web`、`chrome-extension`、`shared`）は、AWS SDKとNode.jsの組み込みmoduleをimportしません。
- WebSocketは `@comet/shared` の `CometSocket` を通して使います。
- 外部から受け取る値（HTTPの応答、WebSocketやChrome拡張のメッセージ、設定ファイル）は `unknown` として受け取り、検証してから使います。

`packages/cdk` は `@comet/shared` をimportしませんが、CDKがLambdaをbundleする前に `shared` をbuildさせるため、依存に残しています。

## 繰り返す指摘の扱い

レビューで同じ指摘が繰り返されたときは、この文書に決まりを書き足す前に、型・ESLintの規則・テストで防げないかを検討します。この文書には機械的に検査できない決まりだけを書きます。

# 签名材料

`release.p12` 和 `credentials.txt` 只存在于本机与 GitHub Actions Secrets，**不要提交到仓库**。

同一 Android `applicationId` 的所有版本必须使用同一个签名证书，否则系统安装器会拒绝覆盖安装。


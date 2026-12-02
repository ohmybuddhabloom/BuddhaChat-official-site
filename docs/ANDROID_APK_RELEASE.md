# Android APK Release

The public download button always uses:

`https://www.buddhachat.online/downloads/android/latest.apk`

Vercel 把稳定入口和历史入口 `/download/android/latest.apk` 都交给 `api/android-apk`。接口从环境变量
`ANDROID_APK_URL` 读取版本化对象键。正式和测试环境分别配置。国家为 `CN` 或缺少国家值时走东京锐驰
`https://dl.buddhachat.online/r2/`，其他国家直连 `https://media.buddhachat.cc/`。

Changing `ANDROID_APK_URL`, either stable download route, the R2 objects or bucket policy, or a
stable APK pointer is a Production release. It must follow
[`PRODUCTION_RELEASE_POLICY.md`](https://github.com/ohmybuddhabloom/BuddhaChat-official-site/blob/staging/docs/PRODUCTION_RELEASE_POLICY.md). Agents may validate the Staging
target, but must not update the Production variable, create a Production deployment with CLI, move a
Production alias, or invoke backend approval/promotion actions. The owner must approve the exact
release batch and candidate in the authenticated backend UI.

The old Tencent Cloud Nginx `music.buddhachat.online` APK URLs must stay reachable for at least
14 days after a CDN migration, so already-started downloads, cached links, and rollback checks keep
working. Every release is also retained under `apk/releases/`.

## Publish A New APK

使用 BuddhaChat Android 上传密钥签名的 APK。本机安装 AWS CLI v2，并使用已有的 `buddha-media` 上传凭据。

```sh
npm run publish:android-apk -- /absolute/path/BuddhaChat-x.y.z-code.apk
```

Do not run this command against Production merely because an APK is ready. First create and verify
the Staging release batch, record artifact size/hash/signing identity, and wait for the owner's
backend approval. Publishing the immutable Production object or updating the stable `latest` object
without that recorded approval is prohibited.

脚本先核对正式包名和签名证书，再用 `R2_S3_ENDPOINT`、`R2_ACCESS_KEY_ID` 和
`R2_SECRET_ACCESS_KEY` 写入 `buddha-media/apk/releases/` 下的不可变版本对象，以及
`buddha-media/apk/BuddhaChat-latest.apk`。随后默认通过 SSH 让东京锐驰从 R2 下载稳定对象，
校验 SHA-256 后原子更新 `/var/www/dl-apk/releases/` 下的版本包和本地 `BuddhaChat-latest.apk`。
本地保留当前版本及构建号最高的另外两个版本，其他历史版本继续从 R2 提供。
同步失败时命令返回非零，使用同一已校验 APK 重试。

SSH 默认连接 `ubuntu@43.165.134.126`，使用 `~/buddhachat-ops/secrets/buddharuchi.pem`。
可通过 `RUICHI_APK_SYNC_HOST` 和 `RUICHI_APK_SYNC_KEY` 覆盖，执行机须已验证并信任节点的 SSH 主机密钥。
仅在无密钥的 CI 验证中可以显式设置 `RUICHI_APK_SYNC_SKIP=1`。

每次发布新版官网包时，经批准将正式环境的
`ANDROID_APK_URL` 更新为 `https://media.buddhachat.cc/apk/releases/BuddhaChat-<版本>-<构建号>.apk`。
用已合并的正式 main 提交重新部署，先在候选部署核对，再切换正式域名。
从国内和海外分别请求 `curl -sI https://www.buddhachat.online/downloads/android/latest.apk`。
核对 302 的 `Location` 在国内指向 `dl.buddhachat.online/r2/apk/releases/`，海外指向
`media.buddhachat.cc/apk/releases/`，并且文件名包含正确版本和构建号。跟随跳转完整下载并与
`latest.json` 的 SHA-256 比对，用 Range 请求验证 206 和 Content-Range，并确认东京节点为当前
版本包及 `/r2/apk/BuddhaChat-latest.apk` 返回 `X-BuddhaChat-Cache: LOCAL`。
`latest.json` 的 `apkUrl` 始终使用官网稳定入口。

Direct APK installs use the upload-key signature. Google Play installs use Google's app-signing
certificate, so users must uninstall before switching between those two distribution channels.

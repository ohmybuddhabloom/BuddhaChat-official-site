# Android APK Release

The public download button always uses:

`https://www.buddhachat.online/downloads/android/latest.apk`

Vercel routes that stable URL through `api/android-apk`, which redirects to the environment-specific
`ANDROID_APK_URL`. Production and staging must set that URL separately so APK delivery changes pass
through staging before production. The legacy `/download/android/latest.apk` entry remains as a
compatibility alias and uses the same API route.

Changing `ANDROID_APK_URL`, either stable download route, the COS object/ACL/bucket policy, or a
stable APK pointer is a Production release. It must follow
[`PRODUCTION_RELEASE_POLICY.md`](./PRODUCTION_RELEASE_POLICY.md). Agents may validate the Staging
target, but must not update the Production variable, create a Production deployment with CLI, move a
Production alias, or invoke backend approval/promotion actions. The owner must approve the exact
release batch and candidate in the authenticated backend UI.

The old Tencent Cloud Nginx `music.buddhachat.online` APK URLs must stay reachable for at least
14 days after a CDN migration, so already-started downloads, cached links, and rollback checks keep
working. Every release is also retained under `apk/releases/`.

## Publish A New APK

Use an APK signed with the BuddhaChat Android upload key, then run:

```sh
npm run publish:android-apk -- /absolute/path/BuddhaChat-x.y.z-code.apk
```

Do not run this command against Production merely because an APK is ready. First create and verify
the Staging release batch, record artifact size/hash/signing identity, and wait for the owner's
backend approval. Publishing the immutable Production object or updating the stable `latest` object
without that recorded approval is prohibited.

The script verifies the production package name and signing certificate before uploading. It
then writes both the immutable versioned object and the stable `latest` object. 每次发布新版官网包时，经批准将正式环境的 `ANDROID_APK_URL` 更新为
`https://dl.buddhachat.online/cos/tokyo/apk/releases/BuddhaChat-<版本>-<构建号>.apk`。
用已合并的正式 main 提交重新部署，先在候选部署核对，再切换正式域名。
用 `curl -sI https://www.buddhachat.online/downloads/android/latest.apk` 回读 302 的
`Location`，核对完整目标地址、版本和构建号。跟随跳转完整下载并与
`latest.json` 的 SHA-256 比对，用 Range 请求验证 206 和 Content-Range。
`latest.json` 的 `apkUrl` 始终使用官网稳定入口。

Direct APK installs use the upload-key signature. Google Play installs use Google's app-signing
certificate, so users must uninstall before switching between those two distribution channels.

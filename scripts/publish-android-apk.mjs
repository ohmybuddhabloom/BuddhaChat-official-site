import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const EXPECTED_PACKAGE = 'com.chriskevin.buddhachat'
const EXPECTED_CERT_SHA1 = 'ccb2d8b5ac9961499ade9b4f3013cb718cd7dd0e'
const BUCKET = 'buddha-media'

function fail(message) {
  console.error(message)
  process.exit(1)
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    env: options.env,
    stdio: options.capture ? 'pipe' : 'inherit',
  })

  if (result.error) throw result.error
  if (result.status !== 0) {
    if (options.allowExistingRelease &&
      /An error occurred \((?:PreconditionFailed|412)\) when calling the PutObject operation/.test(result.stderr ?? '')) return null
    throw new Error(result.stderr?.trim() || `${command} failed (exit ${result.status ?? 1})`)
  }

  return result.stdout || ''
}

async function hashFile(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

function findBuildTool(name) {
  const sdkRoot =
    process.env.ANDROID_HOME ||
    process.env.ANDROID_SDK_ROOT ||
    join(homedir(), 'Library', 'Android', 'sdk')
  const buildToolsRoot = join(sdkRoot, 'build-tools')

  if (!existsSync(buildToolsRoot)) fail(`Android build-tools not found: ${buildToolsRoot}`)

  const versions = readdirSync(buildToolsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => right.localeCompare(left, undefined, { numeric: true }))

  for (const version of versions) {
    const executable = join(buildToolsRoot, version, name)
    if (existsSync(executable)) return executable
  }

  fail(`${name} not found under ${buildToolsRoot}`)
}

const apkArgument = process.argv[2]
if (!apkArgument) {
  fail('Usage: npm run publish:android-apk -- /absolute/path/BuddhaChat.apk')
}

const apkPath = resolve(apkArgument)
if (!existsSync(apkPath)) fail(`APK not found: ${apkPath}`)

const aapt = findBuildTool('aapt')
const apksigner = findBuildTool('apksigner')

const badging = run(aapt, ['dump', 'badging', apkPath], { capture: true })
const packageLine = badging.split('\n').find((line) => line.startsWith('package:'))
const packageName = packageLine?.match(/name='([^']+)'/)?.[1]
const versionCode = packageLine?.match(/versionCode='([^']+)'/)?.[1]
const versionName = packageLine?.match(/versionName='([^']+)'/)?.[1]

if (packageName !== EXPECTED_PACKAGE) {
  fail(`Refusing upload: expected package ${EXPECTED_PACKAGE}, found ${packageName || 'unknown'}`)
}
if (!versionCode || !versionName) fail('Refusing upload: APK version metadata is missing')

const certificates = run(apksigner, ['verify', '--print-certs', apkPath], { capture: true })
const certificateSha1 = certificates
  .match(/certificate SHA-1 digest: ([a-fA-F0-9]+)/)?.[1]
  ?.toLowerCase()

if (certificateSha1 !== EXPECTED_CERT_SHA1) {
  fail('Refusing upload: APK is not signed with the BuddhaChat Android upload key')
}

const safeVersionName = versionName.replace(/[^a-zA-Z0-9._-]/g, '-')
const releaseName = `BuddhaChat-${safeVersionName}-${versionCode}.apk`
const { R2_S3_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env
if (!/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(R2_S3_ENDPOINT ?? '')
  || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) fail('Missing buddha-media R2 endpoint or credentials')
const uploadEnv = {
  ...process.env,
  AWS_ACCESS_KEY_ID: R2_ACCESS_KEY_ID,
  AWS_SECRET_ACCESS_KEY: R2_SECRET_ACCESS_KEY,
  AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required',
  AWS_RESPONSE_CHECKSUM_VALIDATION: 'when_required',
  AWS_EC2_METADATA_DISABLED: 'true',
}
delete uploadEnv.AWS_SESSION_TOKEN
const s3Args = ['--endpoint-url', R2_S3_ENDPOINT, '--region', 'auto', '--no-cli-pager', '--bucket', BUCKET]
const putArgs = [
  's3api', 'put-object', ...s3Args, '--body', apkPath,
  '--content-type', 'application/vnd.android.package-archive',
  '--content-disposition', `attachment; filename="${releaseName}"`,
]
const releaseKey = `apk/releases/${releaseName}`
const sha256 = await hashFile(apkPath)
const putRelease = run('aws', [
  ...putArgs, '--key', releaseKey, '--if-none-match', '*',
  '--cache-control', 'public,max-age=31536000,immutable',
], { env: uploadEnv, capture: true, allowExistingRelease: true })
if (putRelease === null) {
  const directory = mkdtempSync(join(tmpdir(), 'buddhachat-apk-readback-'))
  const readback = join(directory, releaseName)
  try {
    run('aws', ['s3api', 'get-object', ...s3Args, '--key', releaseKey, readback], { env: uploadEnv, capture: true })
    if (await hashFile(readback) !== sha256) throw new Error(`Existing R2 release object differs: ${releaseKey}`)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
run('aws', [
  ...putArgs, '--key', 'apk/BuddhaChat-latest.apk', '--cache-control', 'no-store,no-cache,must-revalidate',
], { env: uploadEnv })

console.log(`Published ${basename(apkPath)} as ${releaseName}`)
console.log(`Package: ${packageName}`)
console.log(`Version: ${versionName} (${versionCode})`)
console.log(`SHA-256: ${sha256}`)
console.log('Stable URL: https://www.buddhachat.online/downloads/android/latest.apk')

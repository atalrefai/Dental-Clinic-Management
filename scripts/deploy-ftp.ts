/**
 * DCMS — أداة النشر التلقائي عبر FTP
 * تشغيل: npm run deploy
 */
import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "basic-ftp";
import SftpClient from "ssh2-sftp-client";

const DEPLOY_VERSION = "1.3.0";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = 9876;
const VITE_CONFIG = path.join(ROOT, "vite.config.ts");
const CLOUDFLARE_PRESET = 'nitro({ defaultPreset: "cloudflare-module" })';
const NODE_PRESET = 'nitro({ defaultPreset: "node-server" })';

type DeployConfig = {
  protocol: "ftp" | "sftp";
  ftpHost: string;
  ftpPort: number;
  ftpUser: string;
  ftpPassword: string;
  ftpSecure: boolean;
  remotePath: string;
};

type LogEntry = { time: string; level: "info" | "success" | "error" | "warn"; message: string };

const logs: LogEntry[] = [];
const sseClients = new Set<http.ServerResponse>();

function now() {
  return new Date().toLocaleTimeString("ar-AE");
}

function pushLog(level: LogEntry["level"], message: string) {
  const entry = { time: now(), level, message };
  logs.push(entry);
  const payload = `data: ${JSON.stringify(entry)}\n\n`;
  for (const client of sseClients) {
    client.write(payload);
  }
  const prefix = level === "error" ? "✗" : level === "success" ? "✓" : level === "warn" ? "!" : "→";
  console.log(`[${entry.time}] ${prefix} ${message}`);
}

function runCommand(command: string, args: string[], cwd = ROOT): Promise<void> {
  return new Promise((resolve, reject) => {
    pushLog("info", `تشغيل: ${command} ${args.join(" ")}`);
    const child = spawn(command, args, {
      cwd,
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, FORCE_COLOR: "0" },
    });

    child.stdout?.on("data", (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line.trim()) pushLog("info", line.trim());
      }
    });

    child.stderr?.on("data", (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line.trim()) pushLog("warn", line.trim());
      }
    });

    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`فشل الأمر ${command} (رمز ${code})`));
    });

    child.on("error", reject);
  });
}

async function patchViteConfigForNodeServer(): Promise<boolean> {
  const content = await readFile(VITE_CONFIG, "utf8");
  if (content.includes(NODE_PRESET)) {
    pushLog("info", "vite.config.ts مُعدّ مسبقًا لـ node-server");
    return false;
  }
  if (!content.includes(CLOUDFLARE_PRESET)) {
    throw new Error("لم يُعثر على إعداد cloudflare-module في vite.config.ts");
  }
  const backup = content.replace(CLOUDFLARE_PRESET, NODE_PRESET);
  await writeFile(VITE_CONFIG, backup, "utf8");
  pushLog("success", "تم تعديل vite.config.ts → node-server");
  return true;
}

async function restoreViteConfigIfNeeded(changed: boolean) {
  if (!changed) return;
  const content = await readFile(VITE_CONFIG, "utf8");
  if (content.includes(NODE_PRESET)) {
    await writeFile(VITE_CONFIG, content.replace(NODE_PRESET, CLOUDFLARE_PRESET), "utf8");
    pushLog("info", "تمت إعادة vite.config.ts إلى cloudflare-module (للتطوير المحلي)");
  }
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    const parts = [error.message, (error as NodeJS.ErrnoException).code].filter(Boolean);
    return parts.join(" — ") || error.name;
  }
  return String(error);
}

function normalizeRemotePath(remotePath: string): string {
  let normalized = remotePath.trim().replace(/\\/g, "/");
  if (!normalized.startsWith("/")) normalized = `/${normalized}`;
  return normalized.replace(/\/+$/, "") || "/";
}

function buildServerInstructions(config: DeployConfig): string {
  return `# تعليمات تشغيل DCMS على الاستضافة

## 1. إعداد Node.js (cPanel)
- Application root: ${config.remotePath}
- Application startup file: .output/server/index.mjs
- Node.js version: 20
- Application mode: Production

## 2. ملف .env
أنشئ ملف .env على السيرفر يدويًا من cPanel أو File Manager.

## 3. قاعدة البيانات
1. أنشئ قاعدة MySQL من cPanel
2. افتح /setup على موقعك
3. اضغط "Run migration"
4. سجّل الدخول: admin / admin123
`;
}

function explainConnectionError(error: unknown): string {
  const message = formatError(error);
  if (message.includes("ETIMEDOUT") || message.includes("ECONNREFUSED")) {
    return `${message}\n\n💡 الحلول:\n• جرّب SFTP (منفذ 22) بدل FTP\n• تأكد من Host الصحيح من cPanel → FTP Accounts\n• بعض الشبكات تحجب منفذ 21 — SFTP غالبًا يعمل\n• جرّب إيقاف FTPS إذا كان مفعّلًا`;
  }
  if (message.includes("ENOTFOUND")) {
    return `${message}\n\n💡 تأكد من كتابة Host بشكل صحيح (مثل ftp.yourdomain.com)`;
  }
  return message;
}

async function connectSftp(config: DeployConfig): Promise<SftpClient> {
  const sftp = new SftpClient();
  const port = config.ftpPort || 22;
  pushLog("info", `الاتصال SFTP بـ ${config.ftpHost.trim()}:${port}...`);
  await sftp.connect({
    host: config.ftpHost.trim(),
    port,
    username: config.ftpUser.trim(),
    password: config.ftpPassword,
    readyTimeout: 30_000,
  });
  const cwd = await sftp.cwd();
  pushLog("success", `تم الاتصال SFTP — المجلد الحالي: ${cwd}`);
  return sftp;
}

async function connectFtp(config: DeployConfig): Promise<Client> {
  const makeClient = () => {
    const client = new Client(120_000);
    client.ftp.verbose = false;
    client.ftp.ipFamily = 4;
    return client;
  };

  const host = config.ftpHost.trim();
  const user = config.ftpUser.trim();
  const password = config.ftpPassword;
  const secureOptions = { rejectUnauthorized: false };

  const attempts: Array<{ port: number; secure: boolean | "implicit"; label: string }> = config.ftpSecure
    ? [
        { port: config.ftpPort || 21, secure: true, label: "FTPS" },
        { port: 990, secure: "implicit", label: "FTPS implicit" },
      ]
    : [
        { port: config.ftpPort || 21, secure: false, label: "FTP" },
        { port: config.ftpPort || 21, secure: true, label: "FTPS" },
        { port: 990, secure: "implicit", label: "FTPS implicit" },
      ];

  let lastError: unknown;
  for (const attempt of attempts) {
    const client = makeClient();
    try {
      pushLog("info", `محاولة ${attempt.label} → ${host}:${attempt.port}...`);
      await client.access({
        host,
        port: attempt.port,
        user,
        password,
        secure: attempt.secure,
        secureOptions,
      });
      pushLog("success", `تم الاتصال (${attempt.label})`);
      return client;
    } catch (error) {
      lastError = error;
      pushLog("warn", `فشل ${attempt.label}: ${formatError(error)}`);
      client.close();
    }
  }
  throw lastError;
}

async function uploadDirectory(
  client: Client,
  localDir: string,
  remoteDir: string,
  onProgress: (file: string) => void,
): Promise<number> {
  let count = 0;

  async function walk(local: string, remote: string, prefix = "") {
    await client.ensureDir(remote);
    for (const entry of await readdir(local, { withFileTypes: true })) {
      const localPath = path.join(local, entry.name);
      const remotePath = `${remote}/${entry.name}`.replace(/\/+/g, "/");
      const display = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        await walk(localPath, remotePath, display);
      } else {
        onProgress(display);
        await client.uploadFrom(localPath, remotePath);
        count++;
      }
    }
  }

  await walk(localDir, remoteDir);
  return count;
}

async function uploadDirectorySftp(
  sftp: SftpClient,
  localDir: string,
  remoteDir: string,
  onProgress: (file: string) => void,
): Promise<number> {
  let count = 0;

  async function walk(local: string, remote: string, prefix = "") {
    await sftp.mkdir(remote, true);
    for (const entry of await readdir(local, { withFileTypes: true })) {
      const localPath = path.join(local, entry.name);
      const remotePath = `${remote}/${entry.name}`.replace(/\/+/g, "/");
      const display = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        await walk(localPath, remotePath, display);
      } else {
        onProgress(display);
        await sftp.fastPut(localPath, remotePath);
        count++;
      }
    }
  }

  await walk(localDir, remoteDir);
  return count;
}

async function uploadStaging(config: DeployConfig, stagingDir: string): Promise<number> {
  const remoteBase = normalizeRemotePath(config.remotePath);
  pushLog("info", `المسار البعيد: ${remoteBase}`);
  let uploaded = 0;

  if (config.protocol === "sftp") {
    const sftp = await connectSftp(config);
    try {
      await sftp.mkdir(remoteBase, true);
      for (const entry of await readdir(stagingDir)) {
        const localPath = path.join(stagingDir, entry);
        const remotePath = `${remoteBase}/${entry}`.replace(/\/+/g, "/");
        const stat = statSync(localPath);

        if (stat.isDirectory()) {
          pushLog("info", `رفع مجلد: ${entry}/`);
          let fileCount = 0;
          const count = await uploadDirectorySftp(sftp, localPath, remotePath, (file) => {
            fileCount++;
            if (fileCount % 50 === 0) pushLog("info", `  ↑ ${fileCount} ملف...`);
          });
          uploaded += count;
          pushLog("success", `  ✓ ${entry}/ — ${count} ملف`);
        } else {
          pushLog("info", `رفع: ${entry}`);
          await sftp.fastPut(localPath, remotePath);
          uploaded++;
        }
      }
    } finally {
      await sftp.end();
    }
  } else {
    const client = await connectFtp(config);
    try {
      await client.ensureDir(remoteBase);
      await client.cd(remoteBase);

      for (const entry of await readdir(stagingDir)) {
        const localPath = path.join(stagingDir, entry);
        const remotePath = `${remoteBase}/${entry}`.replace(/\/+/g, "/");
        const stat = statSync(localPath);

        if (stat.isDirectory()) {
          pushLog("info", `رفع مجلد: ${entry}/`);
          let fileCount = 0;
          const count = await uploadDirectory(client, localPath, remotePath, (file) => {
            fileCount++;
            if (fileCount % 50 === 0) pushLog("info", `  ↑ ${fileCount} ملف...`);
          });
          uploaded += count;
          pushLog("success", `  ✓ ${entry}/ — ${count} ملف`);
        } else {
          pushLog("info", `رفع: ${entry}`);
          await client.uploadFrom(localPath, remotePath);
          uploaded++;
        }
      }
    } finally {
      client.close();
    }
  }

  pushLog("success", `تم رفع ${uploaded} ملف إلى ${remoteBase}`);
  return uploaded;
}

async function testConnection(config: DeployConfig): Promise<void> {
  logs.length = 0;
  pushLog("info", "=== اختبار الاتصال ===");

  if (config.protocol === "sftp") {
    const sftp = await connectSftp(config);
    try {
      const cwd = await sftp.cwd();
      const list = await sftp.list(cwd);
      pushLog("success", `✓ SFTP يعمل — ${list.length} عنصر في ${cwd}`);
    } finally {
      await sftp.end();
    }
    return;
  }

  const client = await connectFtp(config);
  try {
    const list = await client.list();
    pushLog("success", `✓ FTP يعمل — ${list.length} عنصر في المجلد الحالي`);
  } finally {
    client.close();
  }
}

async function deploy(config: DeployConfig) {
  logs.length = 0;
  let viteChanged = false;
  let stagingDir = "";

  try {
    pushLog("info", "=== بدء النشر التلقائي ===");

    // 1. Patch vite config
    pushLog("info", "الخطوة 1/4: تعديل إعدادات البناء...");
    viteChanged = await patchViteConfigForNodeServer();

    // 2. Build (uses existing node_modules — no reinstall to avoid file locks)
    pushLog("info", "الخطوة 2/4: بناء المشروع (npm run build)...");
    await runCommand("npm", ["run", "build"]);

    if (!existsSync(path.join(ROOT, ".output", "server", "index.mjs"))) {
      throw new Error("فشل البناء — لم يُنشأ .output/server/index.mjs");
    }
    pushLog("success", "اكتمل البناء بنجاح");

    // 3. Prepare staging (prod node_modules installed in isolated folder)
    pushLog("info", "الخطوة 3/4: تجهيز الملفات للرفع...");
    const staging = await prepareStaging(config);
    stagingDir = staging.stagingDir;

    // 4. Upload
    const protocolLabel = config.protocol === "sftp" ? "SFTP" : "FTP";
    pushLog("info", `الخطوة 4/4: الاتصال بـ ${protocolLabel} ورفع الملفات...`);
    await uploadStaging(config, stagingDir);

    pushLog("success", "=== اكتمل النشر بنجاح! ===");
  } catch (error) {
    const message = explainConnectionError(error);
    pushLog("error", message);
    throw new Error(message);
  } finally {
    if (stagingDir) await rm(stagingDir, { recursive: true, force: true }).catch(() => {});
    await restoreViteConfigIfNeeded(viteChanged);
  }
}

async function prepareStaging(config: DeployConfig) {
  const stagingDir = path.join(ROOT, ".deploy-staging");
  await rm(stagingDir, { recursive: true, force: true });
  await mkdir(stagingDir, { recursive: true });

  async function copyRecursive(src: string, dest: string) {
    const stat = statSync(src);
    if (stat.isDirectory()) {
      await mkdir(dest, { recursive: true });
      for (const entry of await readdir(src)) {
        await copyRecursive(path.join(src, entry), path.join(dest, entry));
      }
    } else {
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, await readFile(src));
    }
  }

  for (const item of [".output", "package.json", "package-lock.json"]) {
    await copyRecursive(path.join(ROOT, item), path.join(stagingDir, item));
  }

  pushLog("info", "تثبيت حزم الإنتاج في مجلد مؤقت...");
  await runCommand("npm", ["ci", "--omit=dev"], stagingDir);

  await writeFile(path.join(stagingDir, "DEPLOY_INSTRUCTIONS.txt"), buildServerInstructions(config), "utf8");

  return { stagingDir };
}

function htmlPage(): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>DCMS — نشر تلقائي</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Tahoma, sans-serif;
      background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%);
      min-height: 100vh;
      color: #e2e8f0;
      padding: 2rem 1rem;
    }
    .container { max-width: 720px; margin: 0 auto; }
    h1 { font-size: 1.6rem; margin-bottom: .25rem; color: #38bdf8; }
    .subtitle { color: #94a3b8; margin-bottom: 1.5rem; font-size: .95rem; }
    .card {
      background: rgba(255,255,255,.05);
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 12px;
      padding: 1.5rem;
      margin-bottom: 1rem;
      backdrop-filter: blur(8px);
    }
    h2 { font-size: 1rem; color: #7dd3fc; margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,.08); padding-bottom: .5rem; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
    label { display: block; font-size: .82rem; color: #94a3b8; margin-bottom: .25rem; }
    input[type=text], input[type=password], input[type=number] {
      width: 100%;
      padding: .55rem .75rem;
      border: 1px solid rgba(255,255,255,.15);
      border-radius: 8px;
      background: rgba(0,0,0,.25);
      color: #f1f5f9;
      font-size: .9rem;
      margin-bottom: .5rem;
    }
    input:focus { outline: none; border-color: #38bdf8; }
    .full { grid-column: 1 / -1; }
    .checkbox-row { display: flex; align-items: center; gap: .5rem; margin: .5rem 0; }
    .checkbox-row input { width: auto; margin: 0; }
    button {
      width: 100%;
      padding: .85rem;
      background: linear-gradient(135deg, #0284c7, #0369a1);
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      margin-top: .5rem;
      transition: opacity .2s;
    }
    button:hover { opacity: .9; }
    button:disabled { opacity: .5; cursor: not-allowed; }
    .btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
    .btn-secondary {
      background: linear-gradient(135deg, #475569, #334155);
    }
    select {
      width: 100%;
      padding: .55rem .75rem;
      border: 1px solid rgba(255,255,255,.15);
      border-radius: 8px;
      background: rgba(0,0,0,.25);
      color: #f1f5f9;
      font-size: .9rem;
      margin-bottom: .5rem;
    }
    .hint { font-size: .78rem; color: #64748b; margin-top: -.25rem; margin-bottom: .5rem; }
    #log {
      background: #0a0f1a;
      border-radius: 8px;
      padding: 1rem;
      height: 260px;
      overflow-y: auto;
      font-family: 'Cascadia Code', 'Consolas', monospace;
      font-size: .78rem;
      line-height: 1.6;
      direction: ltr;
      text-align: left;
    }
    .log-info { color: #94a3b8; }
    .log-success { color: #4ade80; }
    .log-error { color: #f87171; }
    .log-warn { color: #fbbf24; }
    .steps {
      display: flex; gap: .5rem; flex-wrap: wrap; margin-bottom: 1rem;
    }
    .step {
      flex: 1; min-width: 100px;
      background: rgba(56,189,248,.1);
      border: 1px solid rgba(56,189,248,.2);
      border-radius: 8px;
      padding: .5rem .75rem;
      font-size: .75rem;
      text-align: center;
      color: #7dd3fc;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🚀 نشر DCMS تلقائي</h1>
    <p class="subtitle">أدخل بيانات الاتصال — الأداة ستبني المشروع وترفع الملفات (v${DEPLOY_VERSION})</p>

    <div class="steps">
      <div class="step">① تعديل الإعدادات</div>
      <div class="step">② بناء المشروع</div>
      <div class="step">③ رفع الملفات</div>
      <div class="step">④ جاهز!</div>
    </div>

    <form id="deployForm">
      <div class="card">
        <h2>📡 بيانات الاتصال</h2>
        <div class="grid">
          <div class="full">
            <label>البروتوكول</label>
            <select name="protocol" id="protocol">
              <option value="sftp" selected>SFTP (منفذ 22 — موصى به)</option>
              <option value="ftp">FTP (منفذ 21)</option>
            </select>
            <p class="hint">إذا ظهر ETIMEDOUT على FTP، استخدم SFTP — معظم استضافات cPanel تدعمه</p>
          </div>
          <div><label>Host (السيرفر)</label><input name="ftpHost" required placeholder="ftp.example.com" /></div>
          <div><label>Port</label><input name="ftpPort" type="number" value="22" id="ftpPort" /></div>
          <div><label>Username</label><input name="ftpUser" required placeholder="ftp_user" /></div>
          <div><label>Password</label><input name="ftpPassword" type="password" required /></div>
          <div class="full">
            <label>المسار على السيرفر</label>
            <input name="remotePath" required placeholder="/public_html/dcms" value="/public_html" />
          </div>
          <div class="full checkbox-row" id="ftpSecureRow" style="display:none">
            <input type="checkbox" name="ftpSecure" id="ftpSecure" />
            <label for="ftpSecure" style="margin:0">FTPS (اتصال مشفر — جرّبه إذا فشل FTP العادي)</label>
          </div>
        </div>
      </div>

      <div class="btn-row">
        <button type="button" id="testBtn" class="btn-secondary">🔌 اختبار الاتصال</button>
        <button type="submit" id="submitBtn">🚀 ابدأ النشر</button>
      </div>
    </form>

    <div class="card" style="margin-top:1rem">
      <h2>📋 سجل العمليات</h2>
      <div id="log"></div>
    </div>
  </div>

  <script>
    const form = document.getElementById('deployForm');
    const logEl = document.getElementById('log');
    const submitBtn = document.getElementById('submitBtn');
    const testBtn = document.getElementById('testBtn');
    const protocolEl = document.getElementById('protocol');
    const portEl = document.getElementById('ftpPort');
    const secureRow = document.getElementById('ftpSecureRow');
    let evtSource = null;

    function getPayload() {
      const fd = new FormData(form);
      const body = Object.fromEntries(fd.entries());
      body.ftpPort = Number(body.ftpPort);
      body.ftpSecure = fd.get('ftpSecure') === 'on';
      return body;
    }

    function setBusy(busy, label) {
      submitBtn.disabled = busy;
      testBtn.disabled = busy;
      submitBtn.textContent = busy && label === 'deploy' ? '⏳ جاري النشر...' : '🚀 ابدأ النشر';
      testBtn.textContent = busy && label === 'test' ? '⏳ جاري الاختبار...' : '🔌 اختبار الاتصال';
    }

    protocolEl.addEventListener('change', () => {
      const isSftp = protocolEl.value === 'sftp';
      portEl.value = isSftp ? '22' : '21';
      secureRow.style.display = isSftp ? 'none' : 'flex';
    });

    function appendLog(entry) {
      const div = document.createElement('div');
      div.className = 'log-' + entry.level;
      div.textContent = '[' + entry.time + '] ' + entry.message;
      logEl.appendChild(div);
      logEl.scrollTop = logEl.scrollHeight;
    }

    function connectSSE() {
      if (evtSource) evtSource.close();
      evtSource = new EventSource('/events');
      evtSource.onmessage = (e) => appendLog(JSON.parse(e.data));
    }

    connectSSE();

    testBtn.addEventListener('click', async () => {
      setBusy(true, 'test');
      logEl.innerHTML = '';
      try {
        const res = await fetch('/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(getPayload()),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'فشل الاتصال');
      } catch (err) {
        appendLog({ time: new Date().toLocaleTimeString('ar-AE'), level: 'error', message: err.message });
      } finally {
        setBusy(false);
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      setBusy(true, 'deploy');
      logEl.innerHTML = '';

      try {
        const res = await fetch('/deploy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(getPayload()),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'فشل النشر');
      } catch (err) {
        appendLog({ time: new Date().toLocaleTimeString('ar-AE'), level: 'error', message: err.message });
      } finally {
        setBusy(false);
      }
    });
  </script>
</body>
</html>`;
}

function openBrowser(url: string) {
  const cmd =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  spawn(cmd, [], { shell: true, stdio: "ignore" });
}

async function findAvailablePort(startPort: number, attempts = 20): Promise<number> {
  for (let port = startPort; port < startPort + attempts; port++) {
    const available = await new Promise<boolean>((resolve) => {
      const tester = net
        .createServer()
        .once("error", () => resolve(false))
        .once("listening", () => {
          tester.close(() => resolve(true));
        })
        .listen(port, "127.0.0.1");
    });
    if (available) return port;
  }
  throw new Error(`جميع المنافذ من ${startPort} إلى ${startPort + attempts - 1} مشغولة`);
}

function normalizeConfig(raw: Partial<DeployConfig>): DeployConfig {
  const protocol = raw.protocol === "ftp" ? "ftp" : "sftp";
  const defaultPort = protocol === "sftp" ? 22 : 21;
  return {
    protocol,
    ftpHost: String(raw.ftpHost ?? "").trim(),
    ftpPort: Number(raw.ftpPort) || defaultPort,
    ftpUser: String(raw.ftpUser ?? "").trim(),
    ftpPassword: String(raw.ftpPassword ?? ""),
    ftpSecure: Boolean(raw.ftpSecure),
    remotePath: String(raw.remotePath ?? "/public_html").trim(),
  };
}

function parseBody(req: http.IncomingMessage): Promise<DeployConfig> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(normalizeConfig(JSON.parse(Buffer.concat(chunks).toString()) as Partial<DeployConfig>));
      } catch {
        reject(new Error("طلب غير صالح"));
      }
    });
    req.on("error", reject);
  });
}

let deploying = false;

const server = http.createServer(async (req, res) => {
  const url = req.url ?? "/";

  if (url === "/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write("\n");
    for (const entry of logs) {
      res.write(`data: ${JSON.stringify(entry)}\n\n`);
    }
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return;
  }

  if (url === "/deploy" && req.method === "POST") {
    if (deploying) {
      res.writeHead(409, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "عملية نشر جارية بالفعل" }));
      return;
    }

    deploying = true;
    try {
      const config = await parseBody(req);
      await deploy(config);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: message }));
    } finally {
      deploying = false;
    }
    return;
  }

  if (url === "/test" && req.method === "POST") {
    if (deploying) {
      res.writeHead(409, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "عملية جارية بالفعل" }));
      return;
    }

    deploying = true;
    try {
      const config = await parseBody(req);
      await testConnection(config);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (error) {
      const message = explainConnectionError(error);
      pushLog("error", message);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: message }));
    } finally {
      deploying = false;
    }
    return;
  }

  if (url === "/" || url === "/index.html") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    });
    res.end(htmlPage());
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

const port = await findAvailablePort(PORT);
server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${port}`;
  console.log("");
  console.log("  ╔══════════════════════════════════════════╗");
  console.log("  ║   DCMS — أداة النشر التلقائي (FTP/SFTP) ║");
  console.log("  ╚══════════════════════════════════════════╝");
  console.log("");
  console.log(`  📦 الإصدار: ${DEPLOY_VERSION}`);
  if (port !== PORT) {
    console.log(`  ⚠️  المنفذ ${PORT} مشغول — تم استخدام ${port}`);
  }
  console.log(`  🌐 افتح المتصفح: ${url}`);
  console.log("  ⏹  أوقف الأداة: Ctrl+C");
  console.log("");
  openBrowser(url);
});

const { app, BrowserWindow, session, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const net = require("net");
const http = require("http");
const { spawn } = require("child_process");

let mainWindow = null;
let serverProcess = null;

function getFreePort(preferred = 5050) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(preferred, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", () => {
      const srv2 = net.createServer();
      srv2.listen(0, "127.0.0.1", () => {
        const { port } = srv2.address();
        srv2.close(() => resolve(port));
      });
    });
  });
}

function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error("Timeout menunggu server lokal siap."));
        } else {
          setTimeout(check, 300);
        }
      });
      req.end();
    };
    check();
  });
}

function ensureUserDataDirs() {
  const userData = app.getPath("userData");
  const pgliteDir = path.join(userData, "data", "pglite");
  const uploadDir = path.join(userData, "uploads");

  fs.mkdirSync(uploadDir, { recursive: true });

  const pgVersionFile = path.join(pgliteDir, "PG_VERSION");
  if (!fs.existsSync(pgVersionFile)) {
    const seedDir = app.isPackaged
      ? path.join(process.resourcesPath, "seed-pglite")
      : path.join(__dirname, "..", "data", "pglite");
    if (fs.existsSync(seedDir)) {
      copyDirSync(seedDir, pgliteDir);
    } else {
      fs.mkdirSync(pgliteDir, { recursive: true });
    }
  }

  return { pgliteDir, uploadDir };
}

async function startNextServer(port, pgliteDir, uploadDir) {
  const standaloneDir = app.isPackaged
    ? path.join(process.resourcesPath, "standalone")
    : path.join(__dirname, "..", "desktop-build", "standalone");

  const serverScript = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverScript)) {
    throw new Error(`File server.js tidak ditemukan di: ${serverScript}`);
  }

  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    PORT: String(port),
    HOSTNAME: "127.0.0.1",
    DATABASE_URL: "",
    PGLITE_DATA_DIR: pgliteDir,
    UPLOAD_DIR: uploadDir,
    AUTH_SECRET:
      process.env.AUTH_SECRET ||
      "sdn-sedaeng-tosari-offline-desktop-secret-key-2026-32chars",
  };

  // Use Electron's bundled Node runtime via ELECTRON_RUN_AS_NODE=1
  serverProcess = spawn(process.execPath, [serverScript], {
    cwd: standaloneDir,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  serverProcess.stdout?.on("data", (chunk) => {
    console.log("[next]", chunk.toString().trim());
  });
  serverProcess.stderr?.on("data", (chunk) => {
    console.error("[next-err]", chunk.toString().trim());
  });

  const targetUrl = `http://127.0.0.1:${port}/login`;
  await waitForServer(targetUrl, 30000);
  return `http://127.0.0.1:${port}`;
}

function createWindow(baseUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    title: "GDS : Absensi QR Code SDN Sedaeng I Tosari",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.loadURL(baseUrl);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    // Izinkan akses kamera untuk QR Scanner pada origin lokal
    session.defaultSession.setPermissionRequestHandler(
      (_webContents, permission, callback) => {
        if (permission === "media" || permission === "camera") {
          callback(true);
        } else {
          callback(true);
        }
      }
    );

    try {
      const { pgliteDir, uploadDir } = ensureUserDataDirs();
      const port = await getFreePort(5050);
      const baseUrl = await startNextServer(port, pgliteDir, uploadDir);
      createWindow(baseUrl);
    } catch (err) {
      dialog.showErrorBox(
        "Gagal Memulai Aplikasi",
        `Terjadi kesalahan saat memulai server lokal:\n${err.message}`
      );
      app.quit();
    }
  });

  app.on("before-quit", () => {
    if (serverProcess && !serverProcess.killed) {
      serverProcess.kill();
    }
  });

  app.on("window-all-closed", () => {
    if (serverProcess && !serverProcess.killed) {
      serverProcess.kill();
    }
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

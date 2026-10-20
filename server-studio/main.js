const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const http = require('http');

let mainWindow;
let phpProcess;
let internalLogServer;
let loggerPort = 0;

let projectRoot = '';
let serverPort = 9002;

// Parse named flags first
process.argv.forEach(arg => {
    if (arg.startsWith('--port=')) {
        const p = parseInt(arg.split('=')[1]);
        if (p > 0 && p < 65536) serverPort = p;
    } else if (arg.startsWith('--project=')) {
        projectRoot = arg.split('=')[1];
    }
});

// Robust fallback for positional arguments (skipping electron flags, binary, and studio path)
if (!projectRoot || serverPort === 9002) {
    const cleanArgs = process.argv.filter(arg => {
        if (!arg) return false;
        if (arg.startsWith('--')) return false;
        if (arg === '.' || arg === '..') return false;
        if (arg.includes('electron')) return false;
        try {
            if (path.resolve(arg) === path.resolve(__dirname)) return false;
        } catch (e) {}
        return true;
    });

    cleanArgs.forEach(arg => {
        if (/^\d+$/.test(arg)) {
            const p = parseInt(arg);
            if (p > 0 && p < 65536) serverPort = p;
        } else if (!projectRoot) {
            projectRoot = arg;
        }
    });
}

if (!projectRoot) {
    projectRoot = process.cwd();
}

function getLocalIp() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

function startLogServer() {
    return new Promise((resolve) => {
        internalLogServer = http.createServer((req, res) => {
            if (req.method === 'POST') {
                let body = '';
                req.on('data', chunk => { body += chunk.toString(); });
                req.on('end', () => {
                    try {
                        const logData = JSON.parse(body);
                        if (mainWindow) {
                            mainWindow.webContents.send('new-log', logData);
                        }
                    } catch (e) {}
                    res.writeHead(200);
                    res.end('OK');
                });
            } else {
                res.writeHead(404);
                res.end();
            }
        });

        internalLogServer.listen(0, '127.0.0.1', () => {
            loggerPort = internalLogServer.address().port;
            resolve();
        });
    });
}

function startPhpServer() {
    if (phpProcess) {
        phpProcess.kill();
        phpProcess = null;
    }
    
    const routerPath = path.join(__dirname, 'router.php');
    const publicDir = path.join(projectRoot, 'public');
    
    phpProcess = spawn('php', ['-S', `0.0.0.0:${serverPort}`, '-t', publicDir, routerPath], {
        cwd: projectRoot,
        env: {
            ...process.env,
            ARTIFRAME_STUDIO_LOGGER_PORT: loggerPort,
            ARTIFRAME_PROJECT_ROOT: projectRoot
        }
    });

    phpProcess.stdout.on('data', (data) => console.log(`PHP: ${data}`));
    phpProcess.stderr.on('data', (data) => {
        const str = data.toString();
        console.log(`PHP ERR: ${str}`);
        if (str.includes('Failed to listen') || str.includes('Address already in use')) {
            if (mainWindow) {
                mainWindow.webContents.send('server-status', { 
                    running: false, 
                    port: serverPort, 
                    ip: getLocalIp(),
                    error: `Port ${serverPort} kullanımda veya açılamadı.`
                });
            }
        }
    });

    phpProcess.on('error', (err) => {
        console.error('PHP Process Error:', err);
        if (mainWindow) {
            mainWindow.webContents.send('server-status', { 
                running: false, 
                port: serverPort, 
                ip: getLocalIp(),
                error: err.message
            });
        }
    });

    phpProcess.on('close', (code) => {
        console.log(`PHP process exited with code ${code}`);
        if (code !== 0 && mainWindow) {
            mainWindow.webContents.send('server-status', { 
                running: false, 
                port: serverPort, 
                ip: getLocalIp(),
                error: `PHP sunucusu kapandı (kod: ${code})`
            });
        }
    });
    
    if (mainWindow) {
        mainWindow.webContents.send('server-status', { 
            running: true, 
            port: serverPort, 
            ip: getLocalIp() 
        });
    }
}

async function createWindow() {
    await startLogServer();
    
    mainWindow = new BrowserWindow({
        width: 1050,
        height: 650,
        minWidth: 900,
        minHeight: 500,
        backgroundColor: '#111418',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        autoHideMenuBar: true,
        title: 'ArtiFrame Server Studio'
    });

    mainWindow.loadFile(path.join(__dirname, 'index.html'));
    
    mainWindow.webContents.on('did-finish-load', () => {
        startPhpServer();
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (phpProcess) phpProcess.kill();
    app.quit();
});

ipcMain.handle('open-external', (e, url) => {
    shell.openExternal(url);
});

ipcMain.handle('change-port', (e, newPort) => {
    serverPort = parseInt(newPort);
    startPhpServer();
});

ipcMain.handle('stop-server', () => {
    if (phpProcess) {
        phpProcess.kill();
        phpProcess = null;
    }
    if (mainWindow) {
        mainWindow.webContents.send('server-status', { running: false, port: serverPort, ip: getLocalIp() });
    }
});

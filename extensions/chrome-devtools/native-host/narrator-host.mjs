import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/**
 * Codifica uma mensagem no protocolo Chrome/Edge Native Messaging (prefixo uint32 LE + JSON UTF-8).
 */
export function encodeNativeMessage(payload) {
  const jsonBytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(jsonBytes.length, 0);
  return Buffer.concat([header, jsonBytes]);
}

/**
 * Decodifica mensagens completas a partir de um buffer acumulado do protocolo Native Messaging.
 */
export function decodeNativeMessages(buffer) {
  const messages = [];
  let offset = 0;
  while (offset + 4 <= buffer.length) {
    const length = buffer.readUInt32LE(offset);
    if (offset + 4 + length > buffer.length) {
      break;
    }
    const rawJson = buffer.subarray(offset + 4, offset + 4 + length).toString('utf8');
    messages.push(JSON.parse(rawJson));
    offset += 4 + length;
  }
  return { messages, remaining: buffer.subarray(offset) };
}

function defaultExec(file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, timeout: 6000 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(stderr?.trim() || err.message));
        return;
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

async function isNarratorRunning(execFn, platform) {
  if (platform !== 'win32') {
    return false;
  }
  try {
    const { stdout } = await execFn('tasklist', ['/FI', 'IMAGENAME eq Narrator.exe', '/NH']);
    return /narrator\.exe/i.test(stdout);
  } catch {
    return false;
  }
}

/**
 * Executa um comando recebido pela extensão (`status`, `start`, `stop` ou `toggle`)
 * para controlar o Narrador nativo do Windows (`Narrator.exe`).
 */
export async function handleNarratorCommand(
  message,
  execFn = defaultExec,
  platform = process.platform,
) {
  const action = message && typeof message.action === 'string' ? message.action : 'status';
  if (platform !== 'win32') {
    return {
      ok: false,
      running: false,
      error: 'O controle nativo do Narrador.exe está disponível apenas no Windows.',
    };
  }

  try {
    if (action === 'status') {
      const running = await isNarratorRunning(execFn, platform);
      return { ok: true, action, running };
    }

    if (action === 'start') {
      const running = await isNarratorRunning(execFn, platform);
      if (!running) {
        await execFn('cmd.exe', ['/c', 'start', '', 'Narrator.exe']);
      }
      return { ok: true, action: 'start', running: true };
    }

    if (action === 'stop') {
      const running = await isNarratorRunning(execFn, platform);
      if (running) {
        await execFn('taskkill', ['/IM', 'Narrator.exe', '/F']);
      }
      return { ok: true, action: 'stop', running: false };
    }

    if (action === 'toggle') {
      const running = await isNarratorRunning(execFn, platform);
      if (running) {
        await execFn('taskkill', ['/IM', 'Narrator.exe', '/F']);
        return { ok: true, action: 'stop', running: false };
      }
      await execFn('cmd.exe', ['/c', 'start', '', 'Narrator.exe']);
      return { ok: true, action: 'start', running: true };
    }

    return {
      ok: false,
      running: false,
      error: `Ação inválida "${action}". Use status, start, stop ou toggle.`,
    };
  } catch (err) {
    return {
      ok: false,
      running: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function startStdioServer() {
  let buffer = Buffer.alloc(0);
  process.stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    const { messages, remaining } = decodeNativeMessages(buffer);
    buffer = remaining;
    for (const msg of messages) {
      void handleNarratorCommand(msg).then((response) => {
        process.stdout.write(encodeNativeMessage(response));
      });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startStdioServer();
}

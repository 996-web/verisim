// Uncompressed byte sizes of the Icarus binaries shipped with this release.
const simulationFiles = [
  ['ivlpp.wasm', 121092],
  ['ivl.wasm', 1670232],
  ['vvp.wasm', 909906]
];

export function progressText(received, total) {
  const mb = bytes => (bytes / 1e6).toFixed(2);
  return Math.floor(received * 100 / total) + '%（' + mb(received) + ' / ' + mb(total) + ' MB）';
}

let pending;

export function loadSimulation(onProgress) {
  if (!pending) {
    pending = downloadSimulation(onProgress).catch(error => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

async function downloadSimulation(onProgress) {
  const total = simulationFiles.reduce((sum, [, size]) => sum + size, 0);
  const controller = new AbortController();
  let received = 0, lastUpdate = -Infinity;

  async function download([name, size]) {
    // Keep a stalled asset bounded, but allow slow downloads that keep moving.
    const timeout = () => controller.abort(new Error(name + ' 连续 3 分钟没有下载进度'));
    let timer = setTimeout(timeout, 180000);
    try {
      const response = await fetch(new URL(name, import.meta.url), {signal: controller.signal});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const bytes = new Uint8Array(size);
      let offset = 0;
      function append(chunk) {
        if (offset + chunk.length > size) throw new Error('文件大小与当前版本不符');
        bytes.set(chunk, offset);
        offset += chunk.length;
        received += chunk.length;
        clearTimeout(timer);
        timer = setTimeout(timeout, 180000);
        const now = performance.now();
        if (now - lastUpdate >= 120 || received === total) {
          lastUpdate = now;
          onProgress(received, total);
        }
      }
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          append(value);
        }
      } else {
        append(new Uint8Array(await response.arrayBuffer()));
      }
      if (offset !== size) throw new Error('文件下载不完整');
      return bytes;
    } catch (error) {
      throw controller.signal.reason || new Error(name + ' · ' + error.message);
    } finally {
      clearTimeout(timer);
    }
  }
  onProgress(0, total);
  try {
    return await Promise.all(simulationFiles.map(download));
  } catch (error) {
    controller.abort(error);
    throw error;
  }
}

const { contextBridge, ipcRenderer } = require('electron');
require('@smartspectra/node-sdk/preload');
const sdkModule = require('@smartspectra/node-sdk');

let sdk = null;

// Latest usable sample of a rate metric. The SDK reports confidence 0 until the
// analysis window has filled (~12 s for pulse, ~30 s for breathing), so those
// samples are not real readings yet.
function latestReading(samples) {
  const last = samples?.[samples.length - 1];
  if (!last || !(last.value > 0) || !(last.confidence > 0)) return null;
  return { value: last.value, confidence: last.confidence, stable: !!last.stable };
}

async function closeSession() {
  const current = sdk;
  sdk = null;
  if (!current) return;
  try {
    await current.stopAsync();
  } finally {
    await current.destroy();
  }
}

contextBridge.exposeInMainWorld('focusAPI', {
  startSession: async (callbacks) => {
    const apiKey = await ipcRenderer.invoke('get-api-key');
    if (!apiKey) throw new Error('PRESAGE_API_KEY is missing. Add it to the .env file.');

    const { SmartSpectraSDK, CameraSelection, MetricType, breathingMetrics, decodeMetrics } = sdkModule;

    await closeSession();
    sdk = new SmartSpectraSDK({
      apiKey,
      // `defaultSupportedMetrics` is only an alias of `breathingMetrics`:
      // pulse is never computed unless it is requested explicitly.
      requestedMetrics: [...breathingMetrics, MetricType.PULSE_RATE],
      enableTelemetry: false
    });

    sdk.on('validationStatus', (code, _timestampUs, hint) => {
      callbacks.onValidation({ ok: code === 0, hint });
    });

    sdk.on('metrics', (buf) => {
      const data = decodeMetrics(buf);
      const pulse = latestReading(data.cardio?.pulseRate);
      const breath = latestReading(data.breathing?.rate);
      if (pulse || breath) callbacks.onMetrics({ pulse, breath });
    });

    sdk.on('error', (code, message) => callbacks.onError(`${code}: ${message}`));

    try {
      sdk.useCamera(CameraSelection.default);
      sdk.start();
    } catch (err) {
      await closeSession();
      throw err;
    }
  },

  stopSession: closeSession
});

const consentCheck = document.getElementById('consent-check');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const consentBox = document.getElementById('consent-box');
const appBox = document.getElementById('app-box');
const orb = document.getElementById('orb');
const statusEl = document.getElementById('status');
const rhythmEl = document.getElementById('rhythm');

const ELEVATED_RPM = 18;
const STALE_MS = 10000;      // a reading older than this is no longer "live"
const WEAK_SIGNAL_MS = 45000; // well past both SDK warm-up windows

const vitals = {
  pulse: { valueEl: document.getElementById('pulse'), noteEl: document.getElementById('pulse-note'), unit: 'BPM', warmup: 'Calibrating, about 15 s', weak: 'Weak signal, add light on your face' },
  breath: { valueEl: document.getElementById('breath'), noteEl: document.getElementById('breath-note'), unit: 'RPM', warmup: 'Calibrating, about 30 s', weak: 'Weak signal, keep your chest in view' }
};

let session = null;

function setText(el, text) {
  // Avoid rewriting identical text so screen readers do not repeat it.
  if (el.textContent !== text) el.textContent = text;
}

function renderVital(name, now) {
  const { valueEl, noteEl, unit, warmup, weak } = vitals[name];
  const reading = session.readings[name];
  const live = reading && now - reading.at < STALE_MS;

  valueEl.classList.toggle('pending', !live);
  if (!live) {
    setText(valueEl, 'Sensing');
    if (reading) setText(noteEl, 'Finding your signal again');
    else setText(noteEl, now - session.startedAt > WEAK_SIGNAL_MS ? weak : warmup);
    return null;
  }

  // "~" marks readings below the SDK's accuracy threshold.
  setText(valueEl, `${reading.stable ? '' : '~'}${Math.round(reading.value)} ${unit}`);
  setText(noteEl, reading.stable ? 'Live' : `Estimate, signal ${Math.round(reading.confidence)}%`);
  return reading;
}

function render() {
  if (!session) return;
  const now = Date.now();
  renderVital('pulse', now);
  const breath = renderVital('breath', now);
  const elevated = !!breath && Math.round(breath.value) > ELEVATED_RPM;

  orb.classList.toggle('stressed', elevated);
  orb.style.transform = !breath ? 'scale(1)' : elevated ? 'scale(1.22)' : 'scale(0.92)';
  setText(rhythmEl, !breath ? 'Finding your rhythm' : elevated ? 'Faster rhythm' : 'Calm rhythm');

  if (session.error) setText(statusEl, `SDK error: ${session.error}`);
  else if (session.hint) setText(statusEl, session.hint);
  else if (!breath) setText(statusEl, 'Hold still, with your face and chest in view.');
  else if (elevated) setText(statusEl, 'Your breathing is a little fast. Inhale slowly for 4 seconds.');
  else setText(statusEl, 'Steady rhythm. Keep breathing naturally.');
}

setInterval(render, 1000);

consentCheck.addEventListener('change', () => {
  startBtn.disabled = !consentCheck.checked;
});

startBtn.addEventListener('click', async () => {
  if (!consentCheck.checked) return;
  startBtn.disabled = true;
  consentBox.style.display = 'none';
  appBox.style.display = 'block';

  const current = { startedAt: Date.now(), readings: {}, hint: '', error: '' };
  session = current;
  render();

  // Late events from a session that was already stopped are ignored.
  const update = (change) => {
    if (session !== current) return;
    change();
    render();
  };

  try {
    await window.focusAPI.startSession({
      onValidation: ({ ok, hint }) => update(() => { current.hint = ok ? '' : hint; }),
      onMetrics: (readings) => update(() => {
        for (const name of ['pulse', 'breath']) {
          if (readings[name]) current.readings[name] = { ...readings[name], at: Date.now() };
        }
      }),
      onError: (message) => update(() => { current.error = message; })
    });
  } catch (err) {
    update(() => { current.error = err.message; });
  }
});

stopBtn.addEventListener('click', async () => {
  stopBtn.disabled = true;
  session = null;
  setText(statusEl, 'Stopping camera...');
  try {
    await window.focusAPI.stopSession();
    appBox.style.display = 'none';
    consentBox.style.display = 'block';
    startBtn.disabled = !consentCheck.checked;
  } catch (err) {
    setText(statusEl, `Could not stop the camera: ${err.message}. Close the app to release it.`);
  } finally {
    stopBtn.disabled = false;
  }
});

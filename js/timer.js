// Pomodoro Timer
let timerInterval = null;
let timerSettings = {
    focusLength: 25,
    shortBreak: 5,
    longBreak: 15,
    pomosUntilLongBreak: 4,
    completedPomos: 0,
    sound: true,
    autoStartBreaks: false
};
let timerSeconds = timerSettings.focusLength * 60;
let timerMode = 'focus'; // 'focus', 'shortBreak', 'longBreak'
let isRunning = false;
// The countdown runs against a fixed end time, because browsers slow down
// timers in background tabs; counting seconds one by one would end late there
let timerEndsAt = null;
let timerEndTimeout = null;

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function startTimer() {
    if (isRunning) return;
    isRunning = true;
    document.getElementById('startBtn').style.display = 'none';
    document.getElementById('pauseBtn').style.display = 'inline-block';

    // Browsers only allow sound after a click, so get audio ready now for the chime later
    if (typeof unlockAudio === 'function') unlockAudio();

    timerEndsAt = Date.now() + timerSeconds * 1000;
    timerInterval = setInterval(tickTimer, 1000);
    timerEndTimeout = setTimeout(finishSession, timerSeconds * 1000);
}

function tickTimer() {
    timerSeconds = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000));
    document.getElementById('timerDisplay').textContent = formatTime(timerSeconds);
    if (timerSeconds <= 0) finishSession();
}

function stopCountdown() {
    clearInterval(timerInterval);
    clearTimeout(timerEndTimeout);
    isRunning = false;
}

function finishSession() {
    if (!isRunning) return;
    stopCountdown();

    // Determine next mode
    if (timerMode === 'focus') {
        timerSettings.completedPomos++;

        // Check if it's time for a long break
        if (timerSettings.completedPomos % timerSettings.pomosUntilLongBreak === 0) {
            timerMode = 'longBreak';
            timerSeconds = timerSettings.longBreak * 60;
            document.getElementById('timerMode').textContent = 'Long Break';
        } else {
            timerMode = 'shortBreak';
            timerSeconds = timerSettings.shortBreak * 60;
            document.getElementById('timerMode').textContent = 'Short Break';
        }
    } else {
        timerMode = 'focus';
        timerSeconds = timerSettings.focusLength * 60;
        document.getElementById('timerMode').textContent = 'Focus Mode';
    }

    document.getElementById('timerDisplay').textContent = formatTime(timerSeconds);
    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('pauseBtn').style.display = 'none';

    playTimerChime(timerMode);

    // Optionally roll straight into the break; otherwise wait for Start
    const breakStarted = timerMode !== 'focus' && timerSettings.autoStartBreaks;
    if (breakStarted) startTimer();

    // Notification (sendSystemNotification also works on Android and installed iPhone apps).
    // timerMode is already the next session here.
    const breakMinutes = Math.round(timerSeconds / 60);
    const message = timerMode === 'focus'
        ? 'Break is over. Time to focus!'
        : breakStarted
            ? `Focus session done. Your ${breakMinutes}-minute break has started.`
            : 'Focus session done. Time for a break!';
    sendSystemNotification(message, {
        tag: 'focus-timer',
        icon: 'assets/icons/icon-192.png'
    });
}

// End-of-session chime, in every theme: falling when focus ends, rising when
// a break is over. Uses the piano synth in planner.js; off in Timer Settings.
function playTimerChime(nextMode, force = false) {
    if ((!force && timerSettings.sound === false) || typeof playPianoNote !== 'function') return;
    const notes = nextMode === 'focus'
        ? [523.25, 659.25, 783.99, 1046.5]   // C E G C: back to work
        : [1046.5, 783.99, 659.25];          // C G E: time for a break
    notes.forEach((frequency, i) => playPianoNote(frequency, { delay: i * 0.2, volume: 0.24, length: 2.4 }));
}

function pauseTimer() {
    if (isRunning) timerSeconds = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000));
    stopCountdown();
    document.getElementById('timerDisplay').textContent = formatTime(timerSeconds);
    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('pauseBtn').style.display = 'none';
}

function resetTimer() {
    stopCountdown();
    timerMode = 'focus';
    timerSeconds = timerSettings.focusLength * 60;
    document.getElementById('timerDisplay').textContent = formatTime(timerSeconds);
    document.getElementById('timerMode').textContent = 'Focus Mode';
    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('pauseBtn').style.display = 'none';
}

// Request notification permission on load
if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
}

// Timer Settings
function openTimerSettings() {
    document.getElementById('focusLengthInput').value = timerSettings.focusLength;
    document.getElementById('shortBreakInput').value = timerSettings.shortBreak;
    document.getElementById('longBreakInput').value = timerSettings.longBreak;
    document.getElementById('pomosInput').value = timerSettings.pomosUntilLongBreak;
    document.getElementById('timerSoundInput').checked = timerSettings.sound !== false;
    document.getElementById('autoStartBreaksInput').checked = timerSettings.autoStartBreaks === true;
    document.getElementById('timerSettingsModal').classList.add('active');
}

function closeTimerSettings() {
    document.getElementById('timerSettingsModal').classList.remove('active');
}

function saveTimerSettings() {
    const focus = parseInt(document.getElementById('focusLengthInput').value);
    const shortBreak = parseInt(document.getElementById('shortBreakInput').value);
    const longBreak = parseInt(document.getElementById('longBreakInput').value);
    const pomos = parseInt(document.getElementById('pomosInput').value);
    
    if (focus < 1 || shortBreak < 1 || longBreak < 1 || pomos < 1) {
        if (typeof showToast === 'function') {
            showToast('All values must be at least 1 minute', 'warning');
        } else {
            alert('All values must be at least 1 minute');
        }
        return;
    }
    
    timerSettings.focusLength = focus;
    timerSettings.shortBreak = shortBreak;
    timerSettings.longBreak = longBreak;
    timerSettings.pomosUntilLongBreak = pomos;
    timerSettings.sound = document.getElementById('timerSoundInput').checked;
    timerSettings.autoStartBreaks = document.getElementById('autoStartBreaksInput').checked;
    
    // Save to localStorage
    try {
        localStorage.setItem('pomodoroSettings', JSON.stringify(timerSettings));
    } catch (error) {
        console.error('Could not save timer settings:', error);
    }
    
    // Reset timer with new settings if not running
    if (!isRunning && timerMode === 'focus') {
        timerSeconds = timerSettings.focusLength * 60;
        document.getElementById('timerDisplay').textContent = formatTime(timerSeconds);
    }
    
    closeTimerSettings();
    
    // Show success notification
    if (typeof showToast === 'function') {
        showToast('Timer settings saved', 'success');
    }
}

function loadTimerSettings() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem('pomodoroSettings'));
    } catch (error) {
        console.error('Could not load timer settings:', error);
    }
    if (!saved || typeof saved !== 'object') return;

    // Only accept positive whole numbers; keep defaults for anything else
    const positiveInt = value => Number.isInteger(value) && value >= 1;
    ['focusLength', 'shortBreak', 'longBreak', 'pomosUntilLongBreak'].forEach(key => {
        if (positiveInt(saved[key])) timerSettings[key] = saved[key];
    });
    if (typeof saved.sound === 'boolean') timerSettings.sound = saved.sound;
    if (typeof saved.autoStartBreaks === 'boolean') timerSettings.autoStartBreaks = saved.autoStartBreaks;
    if (Number.isInteger(saved.completedPomos) && saved.completedPomos >= 0) {
        timerSettings.completedPomos = saved.completedPomos;
    }
    timerSeconds = timerSettings.focusLength * 60;
    document.getElementById('timerDisplay').textContent = formatTime(timerSeconds);
}

// Load saved settings on page load
window.addEventListener('load', () => {
    loadTimerSettings();
});

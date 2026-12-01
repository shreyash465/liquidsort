/**
 * LIQUID SORT - Audio Engine
 * By AENROX STUDIOS
 * 
 * Pure ES6 Class. Handles Web Audio API procedural SFX, HTML5 Audio background music,
 * and Android Bridge haptics. Safe for Node.js headless testing.
 */

class AudioEngine {
  constructor() {
    // State
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.isInitialized = false;
    this.isMuted = false;
    this.volume = 1.0;
    this.currentMode = null; // 'menu' or 'gameplay'
    this.currentMusic = null; // HTMLAudioElement
    this.noiseBuffer = null;  // Cached white noise buffer

    // Settings
    this.settings = {
      musicVolume: 0.5,
      sfxVolume: 0.8,
      muted: false
    };

    // Bind methods to ensure 'this' context if passed around
    this.handleUserInteraction = this.handleUserInteraction.bind(this);
  }

  handleUserInteraction() {
    if (!this.isInitialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentMusic && this.currentMusic.paused && !this.settings.muted) {
      this.currentMusic.play().catch(() => {});
    }
  }

  /**
   * Initialize Audio Context and Bridge
   * Must be called after user gesture (click/tap) in browsers.
   */
  init() {
    if (this.isInitialized) return;
    if (typeof window === 'undefined') {
      this.isInitialized = true;
      return;
    }

    // 1. Setup Web Audio API
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      
      // Sub-gains for mixing
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      
      this.updateSfxGain();
      this.updateMusicGain();

      // Generate noise buffer for procedural SFX
      this.generateNoiseBuffer();
    }

    // 2. Setup Bridge/Haptics
    this.bridge = window.AenroxBridge || window.AndroidBridge || null;

    // 3. Event Listeners for unlocking AudioContext
    const unlockAudio = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          this.isInitialized = true;
        });
      }
      // Remove listeners after first interaction
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };

    window.addEventListener('click', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    this.isInitialized = true;
  }

  /**
   * Generate a buffer of white noise for procedural SFX
   */
  generateNoiseBuffer() {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2; // 2 seconds of noise
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  /**
   * Apply settings (volume, mute) reactively
   */
  applySettings(newSettings) {
    if (!newSettings) return;
    
    // Update internal state
    if (newSettings.muted !== undefined) this.settings.muted = newSettings.muted;
    if (newSettings.musicVolume !== undefined) this.settings.musicVolume = newSettings.musicVolume;
    if (newSettings.sfxVolume !== undefined) this.settings.sfxVolume = newSettings.sfxVolume;

    // Apply to AudioContext
    if (this.ctx) {
      this.updateSfxGain();
      this.updateMusicGain();
    }

    // Handle global mute for HTML Audio element
    if (this.currentMusic) {
      this.currentMusic.muted = this.settings.muted;
    }
  }

  updateSfxGain() {
    if (!this.sfxGain) return;
    const targetVol = this.settings.muted ? 0 : this.settings.sfxVolume;
    // Smooth transition
    this.sfxGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.05);
  }

  updateMusicGain() {
    if (!this.musicGain) return;
    const targetVol = this.settings.muted ? 0 : this.settings.musicVolume;
    this.musicGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.1);
  }

  /**
   * Play background music
   * @param {'menu'|'gameplay'} mode
   */
  playMusic(mode) {
    if (this.currentMode === mode) return;
    this.currentMode = mode;

    // Stop current music
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic = null;
    }

    // If no Web Audio API (e.g., strict Node env), do nothing
    if (!this.ctx) return;

    // Create HTML Audio Element for streaming
    const audioPath = mode === 'menu' 
      ? 'assets/audio/menu_lab.mp3' 
      : 'assets/audio/gameplay_lab.mp3';

    const audio = new Audio(audioPath);
    audio.loop = true;
    audio.preload = 'auto';
    
    // Connect HTML Audio to Web Audio API for gain control
    // Note: In modern browsers, MediaElementSource can only be connected once per element
    // We create a new source each time to avoid "already connected" errors
    try {
      const source = this.ctx.createMediaElementSource(audio);
      source.connect(this.musicGain);
    } catch (e) {
      console.warn('AudioEngine: MediaElementSource connection failed', e);
      audio.volume = this.settings.muted ? 0 : this.settings.musicVolume;
      audio.play().catch(() => {});
      this.currentMusic = audio;
      return;
    }

    audio.volume = 1.0; // Control via Web Audio gain
    audio.play().catch(() => {});

    this.currentMusic = audio;
  }

  /**
   * Vibrate via Bridge or Navigator API
   * @param {number|number[]} pattern
   */
  vibrate(pattern) {
    // 1. Try AENROX Bridge
    if (this.bridge && typeof this.bridge.vibrate === 'function') {
      this.bridge.vibrate(pattern);
      return;
    }
    // 2. Try Android Bridge
    if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
      window.AndroidBridge.vibrate(pattern);
      return;
    }
    // 3. Fallback to Navigator Vibration API
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  /**
   * Helper: Create an oscillator node
   */
  createOscillator(type, frequency, startTime, duration, gainNode) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);
    osc.connect(gainNode);
    osc.start(startTime);
    osc.stop(startTime + duration);
    return osc;
  }

  /**
   * Helper: Create a noise source
   */
  createNoiseSource(startTime, duration, gainNode, filterNode = null) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    
    if (filterNode) {
      source.connect(filterNode);
      filterNode.connect(gainNode);
    } else {
      source.connect(gainNode);
    }
    
    source.start(startTime);
    source.stop(startTime + duration);
    return source;
  }

  /**
   * Procedural SFX: Soft crystal glass tap
   */
  playClick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.createOscillator('sine', 1200, t, 0.1, this.sfxGain);
    const gain = this.ctx.createGain();
    osc.disconnect();
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  }

  /**
   * Procedural SFX: Delicate upward glass clink chime + vibrate 8
   */
  playSelect() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // Chime: Two sine waves for richness
    [880, 1760].forEach(freq => {
      const osc = this.createOscillator('sine', freq, t, 0.3, this.sfxGain);
      const gain = this.ctx.createGain();
      osc.disconnect();
      osc.connect(gain);
      gain.connect(this.sfxGain);
      
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    });

    this.vibrate(8);
  }

  /**
   * Procedural SFX: Soft downward clink
   */
  playDeselect() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.createOscillator('sine', 600, t, 0.15, this.sfxGain);
    const gain = this.ctx.createGain();
    osc.disconnect();
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  }

  /**
   * Procedural SFX: Realistic filtered bubbling water/potion pour
   * @param {number} durationMs
   */
  playPour(durationMs = 420) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = durationMs / 1000;

    // 1. Bandpass filtered noise for "whoosh"
    const noiseSource = this.createNoiseSource(t, dur, this.sfxGain);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, t);
    filter.frequency.exponentialRampToValueAtTime(1200, t + dur);
    filter.Q.value = 1.5;
    
    // Re-route noise through filter
    noiseSource.disconnect();
    noiseSource.connect(filter);
    filter.connect(this.sfxGain);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0, t);
    noiseGain.gain.linearRampToValueAtTime(0.4, t + dur * 0.2);
    noiseGain.gain.linearRampToValueAtTime(0, t + dur);
    
    // Connect noiseGain to the filter input? No, filter is in series.
    // We need to control the volume of the filtered noise.
    // Let's restructure: NoiseSource -> Filter -> VolumeGain -> SfxGain
    
    // Actually, let's use a separate gain node for the noise path
    const pourGain = this.ctx.createGain();
    pourGain.gain.setValueAtTime(0, t);
    pourGain.gain.linearRampToValueAtTime(0.3, t + dur * 0.1);
    pourGain.gain.linearRampToValueAtTime(0, t + dur);
    
    noiseSource.disconnect();
    noiseSource.connect(filter);
    filter.connect(pourGain);
    pourGain.connect(this.sfxGain);

    // 2. Ascending pitch droplets (sine waves)
    const numDrops = Math.floor(dur * 10);
    for (let i = 0; i < numDrops; i++) {
      const dropTime = t + (i / numDrops) * dur;
      const freq = 1000 + (i / numDrops) * 2000; // Ascending
      const osc = this.createOscillator('sine', freq, dropTime, 0.05, this.sfxGain);
      const dropGain = this.ctx.createGain();
      osc.disconnect();
      osc.connect(dropGain);
      dropGain.connect(this.sfxGain);
      
      dropGain.gain.setValueAtTime(0.05, dropTime);
      dropGain.gain.exponentialRampToValueAtTime(0.001, dropTime + 0.05);
    }
  }

  /**
   * Procedural SFX: Sparkling 3-note crystal harmonic chime + vibrate 18
   */
  playBottleComplete() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    
    notes.forEach((freq, i) => {
      const osc = this.createOscillator('sine', freq, t + i * 0.1, 0.5, this.sfxGain);
      const gain = this.ctx.createGain();
      osc.disconnect();
      osc.connect(gain);
      gain.connect(this.sfxGain);
      
      gain.gain.setValueAtTime(0, t + i * 0.1);
      gain.gain.linearRampToValueAtTime(0.2, t + i * 0.1 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.5);
    });

    this.vibrate(18);
  }

  /**
   * Procedural SFX: Quick reverse shimmer
   */
  playUndo() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // Reverse frequency sweep
    const osc = this.createOscillator('sine', 800, t, 0.2, this.sfxGain);
    const gain = this.ctx.createGain();
    osc.disconnect();
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.2);
    
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  }

  /**
   * Procedural SFX: Magical high twinkle
   */
  playHint() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // High sine with slight vibrato
    const osc = this.createOscillator('sine', 1200, t, 0.4, this.sfxGain);
    const gain = this.ctx.createGain();
    osc.disconnect();
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    // Add vibrato
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 6;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 10;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + 0.4);

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.15, t + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  }

  /**
   * Procedural SFX: Subtle muted wood/glass dull thud + vibrate [15, 25, 15]
   */
  playInvalid() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // Low sine with fast decay
    const osc = this.createOscillator('sine', 150, t, 0.15, this.sfxGain);
    const gain = this.ctx.createGain();
    osc.disconnect();
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    
    // Add a bit of noise for "thud" texture
    const noise = this.createNoiseSource(t, 0.1, this.sfxGain);
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 200;
    noise.disconnect();
    noise.connect(noiseFilter);
    noiseFilter.connect(this.sfxGain);
    
    this.vibrate([15, 25, 15]);
  }

  /**
   * Procedural SFX: Uplifting triumphant magical arpeggio + vibrate [20, 30, 45]
   */
  playWin() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51]; // C5, E5, G5, C6, E6
    
    notes.forEach((freq, i) => {
      const osc = this.createOscillator('sine', freq, t + i * 0.12, 0.6, this.sfxGain);
      const gain = this.ctx.createGain();
      osc.disconnect();
      osc.connect(gain);
      gain.connect(this.sfxGain);
      
      gain.gain.setValueAtTime(0, t + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.15, t + i * 0.12 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.6);
    });

    this.vibrate([20, 30, 45]);
  }

  /**
   * Procedural SFX: Golden coin/gem shimmer
   */
  playReward() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // High frequency metallic sound
    const osc = this.createOscillator('triangle', 2000, t, 0.3, this.sfxGain);
    const gain = this.ctx.createGain();
    osc.disconnect();
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    // Frequency sweep for "shimmer"
    osc.frequency.setValueAtTime(2000, t);
    osc.frequency.exponentialRampToValueAtTime(3000, t + 0.1);
    osc.frequency.exponentialRampToValueAtTime(1500, t + 0.3);
    
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  }

  /**
   * Mute/Unmute all audio
   */
  toggleMute() {
    this.settings.muted = !this.settings.muted;
    this.applySettings({ muted: this.settings.muted });
  }

  /**
   * Set volume
   * @param {number} val 0.0 - 1.0
   */
  setVolume(val) {
    this.settings.sfxVolume = Math.max(0, Math.min(1, val));
    this.applySettings({ sfxVolume: this.settings.sfxVolume });
  }

  /**
   * Set music volume
   * @param {number} val 0.0 - 1.0
   */
  setMusicVolume(val) {
    this.settings.musicVolume = Math.max(0, Math.min(1, val));
    this.applySettings({ musicVolume: this.settings.musicVolume });
  }

  /**
   * Cleanup resources
   */
  destroy() {
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic = null;
    }
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
    this.isInitialized = false;
  }
}

export default AudioEngine;

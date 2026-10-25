import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock HTMLMediaElement methods for audio playback tests
window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
window.HTMLMediaElement.prototype.pause = vi.fn();
window.HTMLMediaElement.prototype.load = vi.fn();

// Mock AudioContext / Web Audio API for game sound effects
class MockAudioContext {
  constructor() {
    this.state = 'running';
    this.currentTime = 0;
    this.destination = {};
  }
  resume = vi.fn(() => Promise.resolve());
  close = vi.fn(() => Promise.resolve());
  createOscillator = vi.fn(() => ({
    type: 'sine',
    frequency: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }));
  createGain = vi.fn(() => ({
    gain: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  }));
}
window.AudioContext = MockAudioContext;
window.webkitAudioContext = MockAudioContext;

// Mock EventSource for SSE tests
class MockEventSource {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.listeners = {};
    this.close = vi.fn();
    MockEventSource.instances.push(this);
  }
  addEventListener = vi.fn((event, cb) => {
    this.listeners[event] = this.listeners[event] || [];
    this.listeners[event].push(cb);
  });
  removeEventListener = vi.fn();
  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((cb) => cb({ data: typeof data === 'string' ? data : JSON.stringify(data) }));
    }
  }
}
window.EventSource = MockEventSource;

// Mock URL.createObjectURL / revokeObjectURL
if (!window.URL.createObjectURL) {
  window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
}
if (!window.URL.revokeObjectURL) {
  window.URL.revokeObjectURL = vi.fn();
}

// Mock scrollTo
window.scrollTo = vi.fn();

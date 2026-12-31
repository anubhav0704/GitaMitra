"use client";

import React, { useState, useRef, useEffect } from "react";
import { Pause, Square, RotateCcw, Volume2, Loader2, Sparkles } from "lucide-react";
import { API_BASE, getAuthHeaders } from "../../lib/api";
import { useLanguage } from "../../context/LanguageContext";

// Global audio coordinator to ensure only one assistant response plays at a time
let currentGlobalAudio: HTMLAudioElement | null = null;
let currentGlobalStopCallback: (() => void) | null = null;

export function stopAllGlobalAudio() {
  if (currentGlobalAudio) {
    currentGlobalAudio.pause();
    currentGlobalAudio.currentTime = 0;
    currentGlobalAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (currentGlobalStopCallback) {
    currentGlobalStopCallback();
    currentGlobalStopCallback = null;
  }
}

/** Strip markdown/UI markup so browser TTS reads naturally in Hindi or English. */
function cleanTextForSpeech(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[✦✨🙏]/g, "")
    .replace(/!!+/g, "")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Detect whether text is predominantly Hindi (Devanagari) or English. */
function detectSpeechLanguage(text: string, fallbackLang: string): "hi" | "en" {
  const devanagariMatches = text.match(/[\u0900-\u097F]/g) || [];
  const latinMatches = text.match(/[A-Za-z]/g) || [];
  if (devanagariMatches.length > 0 && devanagariMatches.length >= latinMatches.length * 0.25) {
    return "hi";
  }
  if (latinMatches.length > 0 && devanagariMatches.length === 0) {
    return "en";
  }
  return fallbackLang === "hi" ? "hi" : "en";
}

function pickBestVoice(lang: "hi" | "en"): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (lang === "hi") {
    return (
      voices.find((v) => v.lang.toLowerCase() === "hi-in") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("hi")) ||
      voices.find((v) => v.name.toLowerCase().includes("hindi")) ||
      null
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === "en-in") ||
    voices.find((v) => v.lang.toLowerCase() === "en-us") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
    null
  );
}

interface VoiceAudioPlayerProps {
  text: string;
  messageId?: string;
  autoPlay?: boolean;
}

export default function VoiceAudioPlayer({ text, messageId, autoPlay = false }: VoiceAudioPlayerProps) {
  const { language, isHindi } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [useBrowserTTS, setUseBrowserTTS] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasAutoPlayedRef = useRef(false);

  const getSavedSettings = () => {
    let voice = "onyx";
    let speed = 1.0;
    try {
      const savedSettings = localStorage.getItem("gitamitra_voice_settings");
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (parsed.voice) voice = parsed.voice;
        if (parsed.speed) speed = parsed.speed;
      }
    } catch {
      // ignore
    }
    return { voice, speed };
  };

  const detectedLang = detectSpeechLanguage(text, language);

  // Speak using browser's native SpeechSynthesis (supports Hindi hi-IN and English en-IN/en-US)
  const speakWithBrowserTTS = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError(
        isHindi
          ? "इस ब्राउज़र में वॉइस प्लेबैक उपलब्ध नहीं है।"
          : "Voice playback is not supported in this browser."
      );
      return;
    }

    const clean = cleanTextForSpeech(text);
    if (!clean) return;

    const { speed } = getSavedSettings();
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = detectedLang === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = Math.max(0.7, Math.min(1.5, speed || 0.95));
    utterance.pitch = 1.0;

    const chosenVoice = pickBestVoice(detectedLang);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    }

    utterance.onstart = () => {
      setIsPlaying(true);
      setIsPaused(false);
      setError(null);
    };

    utterance.onend = () => {
      setIsPlaying(false);
      setIsPaused(false);
      currentGlobalStopCallback = null;
    };

    utterance.onerror = (ev) => {
      // Ignore intentional cancels
      if (ev.error !== "canceled" && ev.error !== "interrupted") {
        setError(
          isHindi
            ? "वॉइस प्लेबैक में समस्या आई।"
            : "Voice playback encountered an issue."
        );
      }
      setIsPlaying(false);
      setIsPaused(false);
      currentGlobalStopCallback = null;
    };

    currentGlobalStopCallback = () => {
      setIsPlaying(false);
      setIsPaused(false);
    };

    setUseBrowserTTS(true);
    setIsPlaying(true);
    setIsPaused(false);
    window.speechSynthesis.speak(utterance);
  };

  // Fetch real TTS audio from backend if a real provider (OpenAI / ElevenLabs) is configured;
  // otherwise return null so we speak the actual text with browser SpeechSynthesis instead of a mock bell tone.
  const fetchBackendAudio = async (): Promise<string | null> => {
    if (audioBlobUrl) return audioBlobUrl;

    setIsLoading(true);
    setError(null);
    try {
      const { voice, speed } = getSavedSettings();
      const res = await fetch(`${API_BASE}/voice/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({
          text: text,
          language: detectedLang,
          voice: voice,
          speed: speed,
          message_id: messageId
        })
      });

      if (!res.ok) {
        return null;
      }

      const provider = (res.headers.get("X-Audio-Provider") || "").toLowerCase();
      // Mock provider only returns a 432Hz sine beep — use real browser TTS instead!
      if (provider === "mock") {
        return null;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioBlobUrl(url);
      return url;
    } catch {
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlay = async () => {
    // Handle pause/resume for active speech
    if (isPlaying) {
      if (useBrowserTTS && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.pause();
        setIsPlaying(false);
        setIsPaused(true);
      } else if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
        setIsPaused(true);
      }
      return;
    }

    if (isPaused) {
      if (useBrowserTTS && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.resume();
        setIsPlaying(true);
        setIsPaused(false);
        return;
      } else if (audioRef.current) {
        await audioRef.current.play().catch(() => {});
        setIsPlaying(true);
        setIsPaused(false);
        return;
      }
    }

    // Stop any previously playing audio across the entire page
    stopAllGlobalAudio();

    if (useBrowserTTS) {
      speakWithBrowserTTS();
      return;
    }

    let url = audioBlobUrl;
    if (!url) {
      url = await fetchBackendAudio();
      if (!url) {
        speakWithBrowserTTS();
        return;
      }
    }

    if (!audioRef.current) {
      const audio = new Audio(url);
      audioRef.current = audio;

      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime);
      };

      audio.onloadedmetadata = () => {
        setDuration(audio.duration || 0);
      };

      audio.onended = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setCurrentTime(0);
        if (currentGlobalAudio === audio) {
          currentGlobalAudio = null;
          currentGlobalStopCallback = null;
        }
      };

      audio.onerror = () => {
        // Fall back to browser TTS on audio decode errors
        audioRef.current = null;
        speakWithBrowserTTS();
      };
    }

    try {
      currentGlobalAudio = audioRef.current;
      currentGlobalStopCallback = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setCurrentTime(0);
      };

      await audioRef.current.play();
      setIsPlaying(true);
      setIsPaused(false);
    } catch {
      speakWithBrowserTTS();
    }
  };

  const handleStopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (useBrowserTTS && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentTime(0);
    if (currentGlobalAudio === audioRef.current) {
      currentGlobalAudio = null;
    }
    currentGlobalStopCallback = null;
  };

  const handleReplay = async () => {
    if (useBrowserTTS) {
      speakWithBrowserTTS();
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
      setIsPlaying(true);
      setIsPaused(false);
    } else {
      handlePlay();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  // Preload browser voices list (Chrome loads them asynchronously)
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Handle optional Auto-play on mount
  useEffect(() => {
    if (autoPlay && !hasAutoPlayedRef.current) {
      hasAutoPlayedRef.current = true;
      handlePlay();
    }
  }, [autoPlay]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (useBrowserTTS && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (audioBlobUrl) {
        URL.revokeObjectURL(audioBlobUrl);
      }
    };
  }, [audioBlobUrl, useBrowserTTS]);

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const langBadge = detectedLang === "hi" ? "हिन्दी" : "EN";

  return (
    <div className="mt-3 pt-2.5 border-t border-amber-500/20 flex flex-col space-y-2 select-none">
      <div className="flex items-center justify-between">
        {/* Main Audio Controls */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handlePlay}
            disabled={isLoading}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-serif font-medium transition-all duration-200 cursor-pointer shadow-xs ${
              isPlaying
                ? "bg-amber-600 text-white shadow-amber-500/30"
                : "bg-amber-500/15 text-amber-900 dark:text-amber-200 hover:bg-amber-500/25 border border-amber-500/30"
            }`}
            title={isPlaying ? (isHindi ? "रोकें" : "Pause Reflection") : (isHindi ? "चिंतन सुनें" : "Listen to Reflection")}
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 dark:text-amber-400" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>
              {isLoading
                ? (isHindi ? "वाणी तैयार हो रही है..." : "Preparing Voice...")
                : isPlaying
                ? (isHindi ? "रोकें" : "Pause")
                : isPaused
                ? (isHindi ? "जारी रखें" : "Resume")
                : (isHindi ? "चिंतन सुनें" : "Listen to Reflection")}
            </span>
          </button>

          {/* Stop Speaking Button (Interruption) */}
          {(isPlaying || isPaused) && (
            <button
              type="button"
              onClick={handleStopSpeaking}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-full text-xs font-serif text-stone-600 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer border border-amber-500/20"
              title={isHindi ? "बोलना बंद करें" : "Stop Speaking"}
            >
              <Square className="w-3 h-3 fill-current" />
              <span>{isHindi ? "बंद करें" : "Stop Speaking"}</span>
            </button>
          )}

          {/* Replay Button */}
          {duration > 0 && !isPlaying && !useBrowserTTS && (
            <button
              type="button"
              onClick={handleReplay}
              className="p-1.5 rounded-full text-stone-500 hover:text-amber-600 dark:text-stone-400 dark:hover:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
              title={isHindi ? "शुरू से सुनें" : "Replay from start"}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Subtle Animated Speaking Pulse or Spiritual Badge */}
        <div className="flex items-center space-x-1 text-[11px] font-serif text-amber-800 dark:text-amber-400">
          {isPlaying ? (
            <div className="flex items-center space-x-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
              <span className="text-[10px] tracking-wide uppercase font-semibold">
                {isHindi ? "बोल रहा है" : "Speaking"} ({langBadge})
              </span>
            </div>
          ) : (
            <div className="hidden sm:flex items-center space-x-1 text-stone-400 dark:text-stone-500 text-[10px]">
              <Sparkles className="w-3 h-3 text-amber-500/70" />
              <span>{isHindi ? "दिव्य वाणी" : "Spiritual Voice"} ({langBadge})</span>
            </div>
          )}
        </div>
      </div>

      {/* Progress Bar & Timestamps (when backend audio is loaded/playing) */}
      {!useBrowserTTS && (duration > 0 || isPlaying) && (
        <div className="flex items-center space-x-2 pt-0.5">
          <span className="text-[10px] font-mono text-stone-500 dark:text-stone-400 w-7 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={handleSeek}
            className="flex-1 h-1 bg-amber-500/20 rounded-lg appearance-none cursor-pointer accent-amber-600 dark:accent-amber-400"
          />
          <span className="text-[10px] font-mono text-stone-500 dark:text-stone-400 w-7">
            {formatTime(duration)}
          </span>
        </div>
      )}

      {error && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400 font-serif italic">
          {error}
        </p>
      )}
    </div>
  );
}

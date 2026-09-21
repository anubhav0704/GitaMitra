"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import {
  Shield,
  ArrowLeft,
  Sun,
  Moon,
  Volume2,
  Mic,
  Sliders,
  Sparkles,
  User as UserIcon,
  LogOut,
  Globe,
  SlidersHorizontal,
  ExternalLink,
  Check
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { MobileNav } from "../../components/layout/MobileNav";
import ProfileModal from "../../components/ProfileModal";
import { api } from "../../lib/api";

export default function SettingsPage() {
  const { user, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t, language, setLanguage, isHindi } = useLanguage();
  const router = useRouter();

  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [memoryCount, setMemoryCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Local preferences
  const [responseDepth, setResponseDepth] = useState("balanced");
  const [preferredLang, setPreferredLang] = useState("auto");

  // Voice Settings state
  const [voiceSettings, setVoiceSettings] = useState({
    voice_mode: "push_to_talk",
    auto_play: false,
    preferred_language: "auto",
    voice_persona: "calm_guide",
    speed: 1.0,
    stt_provider: "whisper",
    tts_provider: "openai"
  });

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  // Load preferences from localStorage & APIs
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedDepth = localStorage.getItem("gitamitra_response_depth");
      if (savedDepth) setResponseDepth(savedDepth);
      const savedLang = localStorage.getItem("gitamitra_preferred_lang");
      if (savedLang) setPreferredLang(savedLang);
    }

    const loadSettings = async () => {
      try {
        const memSettings = await api.memory.getSettings();
        setMemoryEnabled(memSettings.memory_enabled);

        const memList = await api.memory.list(true);
        setMemoryCount(memList.length);

        const vSettings = await api.voice.getSettings();
        setVoiceSettings(vSettings);
      } catch (err) {
        console.error("Failed to load settings:", err);
      }
    };

    if (user) {
      loadSettings();
    }
  }, [user]);

  const handleUpdateVoice = async (updates: Partial<typeof voiceSettings>) => {
    const next = { ...voiceSettings, ...updates };
    setVoiceSettings(next);
    if ("auto_play" in updates && typeof window !== "undefined") {
      localStorage.setItem("gitamitra_voice_auto_play", String(updates.auto_play));
    }
    try {
      await api.voice.updateSettings(next);
      setStatusMessage("Voice Settings Updated");
      setTimeout(() => setStatusMessage(null), 2500);
    } catch (err) {
      console.error("Failed to update voice settings:", err);
    }
  };

  const handleToggleMemory = async () => {
    const next = !memoryEnabled;
    try {
      await api.memory.updateSettings(next);
      setMemoryEnabled(next);
      setStatusMessage(next ? "Spiritual Memory Enabled" : "Spiritual Memory Paused");
      setTimeout(() => setStatusMessage(null), 2500);
    } catch (err) {
      console.error("Failed to update memory setting:", err);
    }
  };

  const handleSetResponseDepth = (depth: string) => {
    setResponseDepth(depth);
    if (typeof window !== "undefined") {
      localStorage.setItem("gitamitra_response_depth", depth);
    }
    setStatusMessage("Response Depth Updated");
    setTimeout(() => setStatusMessage(null), 2000);
  };

  const handleSetPreferredLang = (lang: string) => {
    setPreferredLang(lang);
    if (lang === "hi" || lang === "en") {
      setLanguage(lang);
    }
    if (typeof window !== "undefined") {
      localStorage.setItem("gitamitra_preferred_lang", lang);
    }
    handleUpdateVoice({ preferred_language: lang });
  };

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } catch (err) {
      console.error("Logout error", err);
    } finally {
      logout();
      router.push("/login");
    }
  };

  return (
    <div className="min-h-screen bg-chariot-theme bg-fixed flex flex-col font-sans pb-20 md:pb-8">
      <div className="max-w-3xl mx-auto w-full px-4 py-6 sm:py-8 space-y-6 flex-1">
        {/* Navigation Bar */}
        <div className="relative flex items-center justify-between h-10">
          {/* Left corner: Return arrow with hover tooltip */}
          <div className="flex items-center">
            <Link
              href="/chat"
              className="group relative flex items-center justify-center w-9 h-9 rounded-full border border-amber-500/30 bg-white/70 dark:bg-[#15102a]/70 backdrop-blur-md text-stone-700 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500 hover:bg-amber-500/10 shadow-xs hover:scale-105 active:scale-95 transition-all cursor-pointer"
              title={isHindi ? "संवाद पर वापस जाएँ" : "Return to Dialogue"}
              aria-label={isHindi ? "संवाद पर वापस जाएँ" : "Return to Dialogue"}
            >
              <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
              {/* Tooltip on hover */}
              <span className="absolute left-full ml-2 px-2.5 py-1 rounded-xl bg-stone-900/90 dark:bg-stone-800/95 text-white dark:text-stone-100 text-xs font-serif whitespace-nowrap shadow-md opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-200 z-30 border border-amber-500/20 backdrop-blur-md">
                {isHindi ? "संवाद पर वापस जाएँ" : "Return to Dialogue"}
              </span>
            </Link>
          </div>

          {/* Centered title */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center space-x-2 font-serif text-xs sm:text-sm font-bold tracking-wide text-amber-900 dark:text-amber-300 bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 px-3.5 py-1 rounded-full shadow-xs backdrop-blur-md pointer-events-none select-none">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span>{isHindi ? "गीतामित्र आश्रम सेटिंग्स" : "GitaMitra Sanctuary Settings"}</span>
          </div>

          {/* Spacer right */}
          <div className="w-9 h-9" aria-hidden="true" />
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div className="p-3 rounded-2xl border border-amber-500/35 bg-amber-500/20 text-amber-950 dark:text-amber-100 font-serif text-xs text-center animate-in fade-in shadow-md">
            ✦ {statusMessage} ✦
          </div>
        )}

        {/* Hero Header */}
        <div className="temple-card p-6 sm:p-7 space-y-2 shadow-xl">
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-white">
            {t.settings.pageTitle}
          </h1>
          <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed font-sans font-medium">
            {t.settings.pageSubtitle}
          </p>
        </div>

        {/* 1. Appearance / Aura */}
        <div className="temple-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 text-xs font-serif font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            {theme === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            <span>{isHindi ? "१. विज़ुअल आभा एवं वातावरण" : "1. Visual Aura & Atmosphere"}</span>
          </div>

          <div className="grid grid-cols-2 gap-3.5 font-serif text-xs">
            <button
              onClick={() => theme === "dark" && toggleTheme()}
              className={`relative p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                theme === "light"
                  ? "border-amber-500 bg-gradient-to-br from-amber-500/20 to-amber-500/10 shadow-md ring-1 ring-amber-500/40"
                  : "border-amber-500/20 bg-stone-500/5 dark:bg-white/5 hover:border-amber-500/40 hover:bg-amber-500/5"
              }`}
            >
              {theme === "light" && (
                <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
              )}
              <div className="flex items-center space-x-2 text-stone-900 dark:text-white font-bold">
                <Sun className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>{isHindi ? "पवित्र प्रभात" : "Sacred Dawn (Light)"}</span>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-400 font-sans mt-1.5 leading-relaxed">
                {isHindi ? "दिन के आध्यात्मिक चिंतन हेतु सौम्य केसरिया एवं श्वेत आभा।" : "Warm cream and saffron hues for daytime reflection."}
              </p>
            </button>

            <button
              onClick={() => theme === "light" && toggleTheme()}
              className={`relative p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                theme === "dark"
                  ? "border-amber-500 bg-gradient-to-br from-amber-500/20 to-amber-500/10 shadow-md ring-1 ring-amber-500/40"
                  : "border-amber-500/20 bg-stone-500/5 dark:bg-white/5 hover:border-amber-500/40 hover:bg-amber-500/5"
              }`}
            >
              {theme === "dark" && (
                <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
              )}
              <div className="flex items-center space-x-2 text-stone-900 dark:text-white font-bold">
                <Moon className="w-4 h-4 text-amber-400" />
                <span>{isHindi ? "दिव्य रात्रि" : "Cosmic Night (Dark)"}</span>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-400 font-sans mt-1.5 leading-relaxed">
                {isHindi ? "गहन ध्यान और शांति हेतु स्वर्णिम एवं गहन आभा।" : "Deep obsidian and luminous gold for tranquil meditation."}
              </p>
            </button>
          </div>
        </div>

        {/* 2. Language & Scriptural Preference */}
        <div className="temple-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 text-xs font-serif font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            <Globe className="w-4 h-4" />
            <span>{isHindi ? "२. संवाद एवं प्लेटफ़ॉर्म भाषा" : "2. Spoken & Counsel Language"}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-serif text-xs">
            {[
              { id: "auto", label: isHindi ? "स्वतः पहचान" : "Auto-detect", sub: isHindi ? "स्वतः चयन" : "Auto switch" },
              { id: "hi", label: isHindi ? "हिन्दी" : "Hindi", sub: isHindi ? "देवनागरी लिपि" : "Devanagari script" },
              { id: "en", label: isHindi ? "अंग्रेजी" : "English", sub: isHindi ? "स्पष्ट भाषा" : "Modern clarity" },
              { id: "hinglish", label: isHindi ? "हिंग्लिश" : "Hinglish", sub: isHindi ? "द्विभाषी" : "Bilingual" }
            ].map((l) => {
              const isSelected = preferredLang ? preferredLang === l.id : language === l.id;
              return (
                <button
                  key={l.id}
                  onClick={() => handleSetPreferredLang(l.id)}
                  className={`relative p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                    isSelected
                      ? "border-amber-500 bg-gradient-to-br from-amber-500/20 to-amber-500/10 font-bold shadow-sm ring-1 ring-amber-500/40"
                      : "border-amber-500/20 bg-stone-500/5 dark:bg-white/5 hover:border-amber-500/40 hover:bg-amber-500/5 text-stone-700 dark:text-stone-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-stone-900 dark:text-white font-bold">{l.label}</div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 stroke-[2.5]" />}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400 font-sans mt-1">{l.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Response Depth */}
        <div className="temple-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 text-xs font-serif font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            <SlidersHorizontal className="w-4 h-4" />
            <span>{isHindi ? "३. उत्तर की गहराई" : "3. Response Exegesis Depth"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-serif text-xs">
            {[
              {
                id: "simple",
                title: isHindi ? "सरल" : "Simple",
                desc: isHindi ? "प्रत्यक्ष व्यावहारिक उपयोग के साथ संक्षिप्त उत्तर।" : "Concise answers with direct practical application."
              },
              {
                id: "balanced",
                title: isHindi ? "संतुलित" : "Balanced",
                desc: isHindi ? "संतुलित गीता दृष्टिकोण, श्लोक और जीवन मार्गदर्शन।" : "Grounded Gita perspective, shloka, and life guidance."
              },
              {
                id: "deep",
                title: isHindi ? "गहन चिंतन" : "Deep Exegesis",
                desc: isHindi ? "विस्तृत दार्शनिक विश्लेषण और शास्त्रीय संदर्भ।" : "Extensive Sanskrit analysis and philosophical context."
              }
            ].map((d) => {
              const isSelected = responseDepth === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => handleSetResponseDepth(d.id)}
                  className={`relative p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                    isSelected
                      ? "border-amber-500 bg-gradient-to-br from-amber-500/20 to-amber-500/10 font-bold shadow-sm ring-1 ring-amber-500/40"
                      : "border-amber-500/20 bg-stone-500/5 dark:bg-white/5 hover:border-amber-500/40 hover:bg-amber-500/5 text-stone-700 dark:text-stone-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-stone-900 dark:text-white font-bold">{d.title}</div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 stroke-[2.5]" />}
                  </div>
                  <div className="text-[11px] text-stone-600 dark:text-stone-400 font-sans mt-1 leading-snug">{d.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Voice Sanctuary Settings */}
        <div className="temple-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-4">
            <div className="flex items-center space-x-2 text-xs font-serif font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
              <Volume2 className="w-4 h-4" />
              <span>{isHindi ? "४. आध्यात्मिक वाणी आश्रम" : "4. Spiritual Voice Sanctuary"}</span>
            </div>

            <div className="flex items-center space-x-3 text-xs font-serif">
              <span className="text-stone-700 dark:text-stone-300 font-medium">{isHindi ? "स्वतः पाठ:" : "Auto-Recite:"}</span>
              <button
                onClick={() => handleUpdateVoice({ auto_play: !voiceSettings.auto_play })}
                aria-label="Toggle auto-recite"
                className={`w-12 h-7 rounded-full p-1 border transition-all duration-300 cursor-pointer shadow-inner ${
                  voiceSettings.auto_play
                    ? "bg-gradient-to-r from-amber-600 to-amber-500 border-amber-400/40 shadow-amber-500/20"
                    : "bg-stone-300 dark:bg-stone-800 border-stone-400/30 dark:border-stone-700"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    voiceSettings.auto_play ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-serif text-xs">
            {/* Persona */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-800 dark:text-stone-200">{isHindi ? "वाणी का स्वरूप" : "Voice Persona"}</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "calm_guide", label: isHindi ? "शांत" : "Calm" },
                  { id: "sage", label: isHindi ? "ऋषि" : "Sage" },
                  { id: "gentle", label: isHindi ? "सौम्य" : "Gentle" }
                ].map((p) => {
                  const isSelected = voiceSettings.voice_persona === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleUpdateVoice({ voice_persona: p.id })}
                      className={`py-2 px-2.5 rounded-xl border text-center transition-all duration-200 cursor-pointer font-serif text-xs ${
                        isSelected
                          ? "bg-gradient-to-r from-amber-600 to-amber-500 text-white border-amber-500 font-bold shadow-xs shadow-amber-500/30"
                          : "border-amber-500/20 bg-stone-500/5 dark:bg-white/5 text-stone-700 dark:text-stone-300 hover:border-amber-500/40 hover:bg-amber-500/5 font-medium"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Speed */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-800 dark:text-stone-200">{isHindi ? "पाठ की गति" : "Recitation Speed"}</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { speed: 0.85, label: "0.85x" },
                  { speed: 1.0, label: "1.0x" },
                  { speed: 1.15, label: "1.15x" }
                ].map((s) => {
                  const isSelected = voiceSettings.speed === s.speed;
                  return (
                    <button
                      key={s.speed}
                      onClick={() => handleUpdateVoice({ speed: s.speed })}
                      className={`py-2 px-2.5 rounded-xl border text-center transition-all duration-200 cursor-pointer font-serif text-xs ${
                        isSelected
                          ? "bg-gradient-to-r from-amber-600 to-amber-500 text-white border-amber-500 font-bold shadow-xs shadow-amber-500/30"
                          : "border-amber-500/20 bg-stone-500/5 dark:bg-white/5 text-stone-700 dark:text-stone-300 hover:border-amber-500/40 hover:bg-amber-500/5 font-medium"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 5. Memory Sanctuary Summary */}
        <div className="temple-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-4">
            <div className="flex items-center space-x-2 text-xs font-serif font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
              <Shield className="w-4 h-4" />
              <span>{isHindi ? "५. सतत स्मृति आश्रम" : "5. Continuous Memory Sanctuary"}</span>
            </div>

            <button
              onClick={handleToggleMemory}
              aria-label="Toggle continuous memory"
              className={`w-12 h-7 rounded-full p-1 border transition-all duration-300 cursor-pointer shadow-inner ${
                memoryEnabled
                  ? "bg-gradient-to-r from-amber-600 to-amber-500 border-amber-400/40 shadow-amber-500/20"
                  : "bg-stone-300 dark:bg-stone-800 border-stone-400/30 dark:border-stone-700"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  memoryEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs font-serif">
            <span className="text-stone-700 dark:text-stone-300">
              {isHindi ? "संचित संदर्भ:" : "Preserved Contexts:"} <strong className="text-amber-800 dark:text-amber-300">{memoryCount}</strong>
            </span>
            <Link
              href="/memory"
              className="inline-flex items-center space-x-1.5 text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 hover:underline font-bold transition-colors"
            >
              <span>{isHindi ? "स्मृतियाँ प्रबंधित करें" : "Manage Memories"}</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* 6. Account & Identity */}
        <div className="temple-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 text-xs font-serif font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            <UserIcon className="w-4 h-4" />
            <span>{isHindi ? "६. जिज्ञासु खाता एवं अधिकार" : "6. Seeker Account & Sovereignty"}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-600 to-amber-500 text-white font-serif font-bold text-sm flex items-center justify-center border border-amber-500/40 shadow-md shrink-0">
                {(user?.name ? user.name[0] : user?.email ? user.email[0] : "S").toUpperCase()}
              </div>
              <div>
                <p className="font-serif font-bold text-sm text-stone-900 dark:text-white">
                  {user?.name || (isHindi ? "जिज्ञासु" : "Seeker")}
                </p>
                <p className="font-sans text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  {user?.email}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setProfileModalOpen(true)}
              >
                {isHindi ? "प्रोफ़ाइल एवं पासवर्ड" : "Profile & Password"}
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleLogout}
                leftIcon={<LogOut className="w-3.5 h-3.5" />}
              >
                {isHindi ? "लॉग आउट" : "Logout"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {profileModalOpen && (
        <ProfileModal
          isOpen={profileModalOpen}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      <MobileNav />
    </div>
  );
}

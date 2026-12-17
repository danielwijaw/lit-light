'use client'

import { useState, useSyncExternalStore } from 'react'
import { pickIndonesianVoice } from '@/lib/devotionals/speech'

const subscribe = (notify: () => void) => {
  if (typeof speechSynthesis === 'undefined') return () => {}
  speechSynthesis.addEventListener('voiceschanged', notify)
  return () => speechSynthesis.removeEventListener('voiceschanged', notify)
}
const hasVoice = () =>
  typeof speechSynthesis !== 'undefined' &&
  pickIndonesianVoice(speechSynthesis.getVoices()) !== null

/** Tombol "Dengarkan": suara bawaan perangkat; hanya tampil bila ada suara Bahasa Indonesia (spec §4.15). */
export function Dengarkan({ text }: { text: string }) {
  const available = useSyncExternalStore(subscribe, hasVoice, () => false)
  const [speaking, setSpeaking] = useState(false)
  if (!available) return null

  const toggle = () => {
    if (speaking) {
      speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'id-ID'
    u.voice = pickIndonesianVoice(speechSynthesis.getVoices())
    u.onend = u.onerror = () => setSpeaking(false)
    setSpeaking(true)
    speechSynthesis.speak(u)
  }
  return (
    <button
      type="button"
      onClick={toggle}
      className="min-h-12 rounded-xl border border-primary px-6"
      aria-pressed={speaking}
    >
      {speaking ? 'Berhenti' : 'Dengarkan'}
    </button>
  )
}

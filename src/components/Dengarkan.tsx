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
export function Dengarkan({
  text,
  className = 'min-h-12 rounded-xl border border-primary px-6',
  label = 'Dengarkan',
  icon = false,
}: {
  text: string
  className?: string
  label?: string
  icon?: boolean
}) {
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
    <button type="button" onClick={toggle} className={className} aria-pressed={speaking}>
      {icon && (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
        </svg>
      )}
      {speaking ? 'Berhenti' : label}
    </button>
  )
}

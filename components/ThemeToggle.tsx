'use client'
import { useEffect, useState } from 'react'

export default function ThemeToggle() {
  const [isLight, setIsLight] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('theme')
    if (saved === 'light') {
      setIsLight(true)
      document.documentElement.classList.add('light')
    }
  }, [])

  const toggle = () => {
    const next = !isLight
    setIsLight(next)
    if (next) {
      document.documentElement.classList.add('light')
      localStorage.setItem('theme', 'light')
    } else {
      document.documentElement.classList.remove('light')
      localStorage.setItem('theme', 'dark')
    }
  }

  return (
    <button 
      onClick={toggle}
      className="btn btn-secondary"
      style={{ 
        width: '100%', 
        justifyContent: 'space-between', 
        padding: 'var(--sp-sm) var(--sp-md)',
        fontSize: '12px',
        fontWeight: 700,
        borderRadius: 'var(--radius)'
      }}
    >
      <span style={{ opacity: isLight ? 0.5 : 1 }}>🌙 Dark</span>
      <div style={{ 
        width: '32px', height: '18px', background: 'var(--bg-primary)', 
        borderRadius: '10px', position: 'relative', border: '1px solid var(--border-strong)'
      }}>
        <div style={{ 
          position: 'absolute', top: '2px', left: isLight ? '16px' : '2px',
          width: '12px', height: '12px', background: 'var(--accent)', 
          borderRadius: '50%', transition: 'all var(--transition)'
        }} />
      </div>
      <span style={{ opacity: isLight ? 1 : 0.5 }}>☀️ Light</span>
    </button>
  )
}

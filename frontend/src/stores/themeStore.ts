import { create } from 'zustand'

interface ThemeState {
  dark: boolean
  toggle: () => void
}

export const useThemeStore = create<ThemeState>((set) => ({
  dark: localStorage.getItem('theme') === 'dark' ||
    (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches),
  toggle: () => set((s) => {
    const next = !s.dark
    localStorage.setItem('theme', next ? 'dark' : 'light')
    return { dark: next }
  }),
}))

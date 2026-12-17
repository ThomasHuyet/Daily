import { describe, expect, it } from 'vitest'
import { readTheme, resolveTheme } from '../src/settings/theme'

const storage = (value: string | null) => ({ getItem: () => value })

describe('thème', () => {
  it('lit le choix enregistré, « Système » par défaut ou si la valeur est inconnue', () => {
    expect(readTheme(storage('light'))).toBe('light')
    expect(readTheme(storage('dark'))).toBe('dark')
    expect(readTheme(storage(null))).toBe('system')
    expect(readTheme(storage('violet'))).toBe('system')
    expect(readTheme(undefined)).toBe('system')
  })

  it('« Système » suit l’appareil, un choix explicite l’emporte', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

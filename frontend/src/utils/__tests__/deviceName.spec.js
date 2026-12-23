import { describe, expect, it } from 'vitest'
import { deviceName } from '../deviceName'

describe('deviceName', () => {
  it('meringkas user-agent menjadi browser dan sistem', () => {
    const chrome =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    expect(deviceName(chrome)).toBe('Chrome di macOS')
    expect(deviceName(`${chrome} Edg/143.0`)).toBe('Edge di macOS')
    expect(deviceName(iphone)).toBe('Safari di iPhone')
  })

  it('menjaga nama pendek dan menyembunyikan teks yang tidak dikenali', () => {
    expect(deviceName('portal')).toBe('portal')
    expect(deviceName(null)).toBe('Perangkat lain')
    expect(deviceName('x'.repeat(80))).toBe('Perangkat lain')
  })
})

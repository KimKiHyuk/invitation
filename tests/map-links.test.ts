import { describe, expect, it } from 'vitest'

import { invitationData } from '../src/data/invitation'
import { getPreferredMapLaunchHref, isAndroidDevice, resolveMapLinkTemplate } from '../src/lib/map-links'

describe('map link helpers', () => {
  it('uses the registered wedding hall coordinates for the pin and all routes', () => {
    const { latitude, longitude, links } = invitationData.venue
    expect([latitude, longitude]).toEqual([37.8605717, 127.7328071])
    for (const link of links) {
      if (link.tone === 'kakao') {
        expect(link.href.endsWith(`,${latitude},${longitude}`)).toBe(true)
        continue
      }
      const naver = link.tone === 'naver'
      for (const href of [link.appHref, link.androidIntentHref]) {
        const params = new URL(href).searchParams
        expect(params.get(naver ? 'dlat' : 'goaly')).toBe(String(latitude))
        expect(params.get(naver ? 'dlng' : 'goalx')).toBe(String(longitude))
      }
      if (!naver) {
        const params = new URL(link.href).searchParams
        expect(params.get('lat')).toBe(String(latitude))
        expect(params.get('lon')).toBe(String(longitude))
      }
    }
  })

  it('injects the current app URL into templated map links', () => {
    const naverLink = invitationData.venue.links.find((link) => link.label === '네이버맵')

    expect(naverLink).toBeDefined()
    expect('appHref' in naverLink! && naverLink.appHref.includes('{APP_URL}')).toBe(true)

    const resolved = resolveMapLinkTemplate(naverLink!.appHref, 'https://kimkihyuk.github.io/invitation/')

    expect(resolved).toContain(
      'appname=https%3A%2F%2Fkimkihyuk.github.io%2Finvitation%2F',
    )
  })

  it('prefers Android intent links on Android devices', () => {
    const href = getPreferredMapLaunchHref({
      appHref: 'nmap://navigation?foo=bar',
      androidIntentHref: 'intent://navigation?foo=bar#Intent;scheme=nmap;end',
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8)',
    })

    expect(href.startsWith('intent://')).toBe(true)
  })

  it('falls back to the app scheme on non-Android devices', () => {
    const href = getPreferredMapLaunchHref({
      appHref: 'nmap://navigation?foo=bar',
      androidIntentHref: 'intent://navigation?foo=bar#Intent;scheme=nmap;end',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
    })

    expect(href).toBe('nmap://navigation?foo=bar')
    expect(isAndroidDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(false)
  })

  it('passes the venue name and coordinates to TMAP navigation', () => {
    const tmapLink = invitationData.venue.links.find((link) => link.label === '티맵')

    expect(tmapLink).toBeDefined()
    expect('appHref' in tmapLink! && tmapLink.appHref).toContain('goalname=')
    expect('appHref' in tmapLink! && tmapLink.appHref).toContain('goalx=127.7328071')
    expect('appHref' in tmapLink! && tmapLink.appHref).toContain('goaly=37.8605717')
    expect('androidIntentHref' in tmapLink! && tmapLink.androidIntentHref).toContain('package=com.skt.tmap.ku')
  })
})

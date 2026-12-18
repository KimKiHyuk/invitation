import './style.css'
import './appearance.css'
import { invitationData } from './data/invitation'
import { calculateDday, getDdayPresentation, getMillisecondsUntilNextSeoulMidnight } from './lib/dday'
import { getPreferredMapLaunchHref, resolveMapLinkTemplate } from './lib/map-links'
import {
  buildInvitationViewUrl,
  getInvitationModePresentation,
  parseInvitationViewMode,
} from './lib/view-mode'

declare global {
  interface Window {
    Kakao?: {
      init: (key: string) => void
      isInitialized: () => boolean
      Share?: {
        sendDefault: (settings: Record<string, unknown>) => void
      }
    }
    kakao?: {
      maps: {
        load: (callback: () => void) => void
        LatLng: new (latitude: number, longitude: number) => {
          getLat: () => number
          getLng: () => number
        }
        Size: new (width: number, height: number) => unknown
        Point: new (x: number, y: number) => unknown
        Map: new (container: HTMLElement, options: Record<string, unknown>) => unknown
        MarkerImage: new (src: string, size: unknown, options?: Record<string, unknown>) => unknown
        Marker: new (options: Record<string, unknown>) => {
          setMap: (map: unknown) => void
        }
        InfoWindow: new (options: Record<string, unknown>) => {
          open: (map: unknown, marker: unknown) => void
        }
      }
    }
  }
}

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('#app element not found')
}

const viewMode = parseInvitationViewMode(window.location.search)
const modePresentation = getInvitationModePresentation()
const largeTextEnabled = viewMode.audience === 'senior'
document.documentElement.dataset.audience = viewMode.audience
if (largeTextEnabled) document.documentElement.dataset.largeText = 'true'

const systemColorScheme = window.matchMedia('(prefers-color-scheme: dark)')
const updateColorMode = () => {
  const mode = systemColorScheme.matches ? 'dark' : 'light'
  document.documentElement.dataset.colorMode = mode
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (themeColor) themeColor.content = mode === 'dark' ? '#192720' : modePresentation.themeColor
}
updateColorMode()
systemColorScheme.addEventListener('change', updateColorMode)

const baseUrl = import.meta.env.BASE_URL
const weddingDate = new Date(invitationData.weddingInfo.eventDateTime)
const canonicalPageUrl = invitationData.seo.url
const modePageUrl = buildInvitationViewUrl(canonicalPageUrl, viewMode)
const largeTextToggleUrl = buildInvitationViewUrl(window.location.href, {
  ...viewMode,
  audience: largeTextEnabled ? 'standard' : 'senior',
})
const kakaoShareJsKey = import.meta.env.VITE_KAKAO_SDK_JS_KEY?.trim()
const kakaoMapAppKey = import.meta.env.VITE_KAKAO_MAP_APP_KEY?.trim() || kakaoShareJsKey

const withBase = (path: string) => {
  if (/^(https?:|data:|mailto:|tel:|#)/.test(path)) {
    return path
  }

  return `${baseUrl}${path.replace(/^\/+/, '')}`
}

const sectionLabels = {
  invitation: invitationData.invitation.kicker,
  couple: 'The Couple',
  day: 'The Day',
  gallery: 'Gallery',
  location: 'Location',
  gift: 'Gift',
}

const updateMeta = () => {
  document.title = modePresentation.title

  const setMeta = (selector: string, value: string) => {
    const element = document.querySelector<HTMLMetaElement>(selector)
    if (element) {
      element.content = value
    }
  }

  setMeta('meta[name="description"]', modePresentation.description)
  setMeta('meta[property="og:title"]', modePresentation.title)
  setMeta('meta[property="og:url"]', modePageUrl)
  setMeta('meta[property="og:description"]', modePresentation.description)
  setMeta('meta[property="og:image"]', new URL(modePresentation.shareImagePath, canonicalPageUrl).toString())
  setMeta('meta[name="twitter:title"]', modePresentation.title)
  setMeta('meta[name="twitter:description"]', modePresentation.description)
  setMeta('meta[name="twitter:image"]', new URL(modePresentation.shareImagePath, canonicalPageUrl).toString())
}

const loadScript = async (selector: string, createScript: () => HTMLScriptElement) => {
  const existingScript = document.querySelector<HTMLScriptElement>(selector)
  if (!existingScript) {
    const script = createScript()

    const loaded = new Promise<boolean>((resolve) => {
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
    })

    document.head.append(script)
    return loaded
  }

  return new Promise<boolean>((resolve) => {
    if (selector.includes('kakao-sdk') && window.Kakao?.Share) {
      resolve(true)
      return
    }

    if (selector.includes('kakao-map-sdk') && window.kakao?.maps) {
      resolve(true)
      return
    }

    existingScript.addEventListener('load', () => resolve(true), { once: true })
    existingScript.addEventListener('error', () => resolve(false), { once: true })
  })
}

const loadKakaoSdk = async () => {
  if (!kakaoShareJsKey) return false

  if (window.Kakao?.Share) {
    if (!window.Kakao.isInitialized()) {
      window.Kakao.init(kakaoShareJsKey)
    }

    return true
  }

  const loaded = await loadScript('script[data-kakao-sdk="true"]', () => {
    const script = document.createElement('script')
    script.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.0/kakao.min.js'
    script.crossOrigin = 'anonymous'
    script.dataset.kakaoSdk = 'true'
    return script
  })
  if (!loaded) return false

  if (!window.Kakao) return false
  if (!window.Kakao.isInitialized()) {
    window.Kakao.init(kakaoShareJsKey)
  }

  return Boolean(window.Kakao.Share)
}

const loadKakaoMapSdk = async () => {
  if (!kakaoMapAppKey) return false
  if (window.kakao?.maps) return true

  const loadMapScript = (key: string, variant: 'primary' | 'fallback') =>
    loadScript(`script[data-kakao-map-sdk="${variant}"]`, () => {
      const script = document.createElement('script')
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`
      script.dataset.kakaoMapSdk = variant
      return script
    })

  const loaded = await loadMapScript(kakaoMapAppKey, 'primary')
  if ((!loaded || !window.kakao?.maps) && kakaoShareJsKey && kakaoShareJsKey !== kakaoMapAppKey) {
    document.querySelector('script[data-kakao-map-sdk="primary"]')?.remove()
    await loadMapScript(kakaoShareJsKey, 'fallback')
  }

  if (!window.kakao?.maps) return false

  return new Promise<boolean>((resolve) => {
    window.kakao?.maps.load(() => resolve(true))
  })
}

const setupKakaoMap = async () => {
  const mapRoot = document.querySelector<HTMLElement>('[data-kakao-map]')
  if (!mapRoot) return

  const ready = await loadKakaoMapSdk()
  if (!ready || !window.kakao?.maps) {
    mapRoot.innerHTML = `
      <div class="map-fallback-card">
        <img src="${withBase(invitationData.venue.mapPreviewSrc)}" alt="${invitationData.venue.name} 지도 미리보기" />
        <div class="map-fallback-copy">
          <strong>카카오 지도를 불러오지 못했습니다</strong>
          <span>아래 길찾기 버튼으로 바로 이동해 주세요.</span>
        </div>
      </div>
    `
    return
  }

  const position = new window.kakao.maps.LatLng(invitationData.venue.latitude, invitationData.venue.longitude)
  const map = new window.kakao.maps.Map(mapRoot, {
    center: position,
    level: 3,
    draggable: true,
    scrollwheel: true,
  })

  const marker = new window.kakao.maps.Marker({
    position,
  })
  marker.setMap(map)

  const infoWindow = new window.kakao.maps.InfoWindow({
    content: `<div class="kakao-map-label">${invitationData.venue.name}</div>`,
  })
  infoWindow.open(map, marker)
}

const renderCalendar = (date: Date) => {
  const year = date.getFullYear()
  const month = date.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const leadingBlankDays = firstDay.getDay()
  const daysInMonth = lastDay.getDate()
  const cells: Array<{ day?: number; active?: boolean }> = []

  for (let index = 0; index < leadingBlankDays; index += 1) {
    cells.push({})
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, active: day === date.getDate() })
  }

  while (cells.length % 7 !== 0) {
    cells.push({})
  }

  const rows = []
  for (let index = 0; index < cells.length; index += 7) {
    rows.push(cells.slice(index, index + 7))
  }

  return rows
    .map(
      (row) => `
        <tr>
          ${row
            .map((cell) => {
              if (!cell.day) return '<td class="calendar-empty" aria-hidden="true"></td>'

              return `<td class="${cell.active ? 'calendar-active' : ''}">${cell.day}</td>`
            })
            .join('')}
        </tr>
      `,
    )
    .join('')
}

const renderMapLogo = (tone: string) => {
  if (tone === 'kakao') {
    return `
      <span class="map-link-logo map-link-logo-kakao" aria-hidden="true">
        <svg viewBox="0 0 24 24" role="img"><path d="M12 3.2c-5.1 0-9.2 3.3-9.2 7.4 0 2.6 1.7 4.9 4.3 6.2l-1 3.7 4.3-2.8c.5.1 1 .1 1.6.1 5.1 0 9.2-3.3 9.2-7.3S17.1 3.2 12 3.2Z"/></svg>
      </span>
    `
  }

  if (tone === 'naver') {
    return `
      <span class="map-link-logo map-link-logo-naver" aria-hidden="true">
        <svg viewBox="0 0 24 24" role="img"><path d="M5 4h5.1l4 6V4H19v16h-5.1l-4-6v6H5V4Z"/></svg>
      </span>
    `
  }

  return `
    <span class="map-link-logo map-link-logo-tmap" aria-hidden="true">
      <svg viewBox="0 0 24 24" role="img">
        <path class="tmap-mark-blue" d="M4 5h10.5c3 0 5.5 2.4 5.5 5.4s-2.5 5.4-5.5 5.4H12v-3.7h2.4c1 0 1.8-.8 1.8-1.7s-.8-1.7-1.8-1.7H4V5Z"/>
        <path class="tmap-mark-red" d="M7.1 8.7h4V20h-4V8.7Z"/>
      </svg>
    </span>
  `
}

const renderMapLinks = () =>
  invitationData.venue.links
    .map((link) => {
      const appHref = 'appHref' in link ? resolveMapLinkTemplate(link.appHref, canonicalPageUrl) : ''
      const androidIntentHref =
        'androidIntentHref' in link ? resolveMapLinkTemplate(link.androidIntentHref, canonicalPageUrl) : ''

      const extra =
        appHref.length > 0
          ? `data-app-link="${appHref}" data-fallback-link="${link.href}" ${
              androidIntentHref ? `data-android-intent-link="${androidIntentHref}"` : ''
            }`
          : ''

      return `
        <a class="map-link map-link-${link.tone}" href="${link.href}" target="_blank" rel="noreferrer noopener" ${extra}>
          ${renderMapLogo(link.tone)}
          <span class="map-link-copy">
            <strong>${link.label}</strong>
            <span>${link.description}</span>
          </span>
        </a>
      `
    })
    .join('')

const renderGiftAccounts = () => {
  const groupedAccounts = [
    {
      side: 'groom',
      label: '신랑측 계좌번호',
      accounts: invitationData.gift.accounts.filter((account) => account.side === 'groom'),
    },
    {
      side: 'bride',
      label: '신부측 계좌번호',
      accounts: invitationData.gift.accounts.filter((account) => account.side === 'bride'),
    },
  ]

  return groupedAccounts
    .map(
      (group) => `
        <section class="account-group" aria-labelledby="account-${group.side}-title">
          <h3 class="account-group-title" id="account-${group.side}-title">${group.label}</h3>
          <div class="account-group-body">
            ${group.accounts
              .map(
                (account) => `
                  <article class="account-row">
                    <div class="account-copy">
                      <p class="account-label">${account.label}</p>
                      <strong>${account.name}</strong>
                      <span>${account.bank} <b class="account-number">${account.accountNumber}</b></span>
                    </div>
                    <button
                      class="pill-button pill-button-outline account-copy-button"
                      type="button"
                      data-copy="${account.copyValue}"
                      data-label="${account.label} 계좌 복사"
                    >
                      복사
                    </button>
                  </article>
                `,
              )
              .join('')}
          </div>
        </section>
      `,
    )
    .join('')
}

const renderGallerySlides = () =>
  invitationData.gallery.items
    .map(
      (item, index) => `
        <button class="gallery-slide ${index === 0 ? 'is-active' : ''}" type="button" data-gallery-index="${index}" aria-label="사진 ${index + 1} 크게 보기">
          <img src="${withBase(item.src)}" alt="${item.alt}" loading="${index === 0 ? 'eager' : 'lazy'}" />
        </button>
      `,
    )
    .join('')

const renderGalleryDots = () =>
  invitationData.gallery.items
    .map(
      (_, index) => `
        <button
          class="gallery-dot ${index === 0 ? 'is-active' : ''}"
          type="button"
          data-gallery-dot="${index}"
          aria-label="사진 ${index + 1} 보기"
        ></button>
      `,
    )
    .join('')

updateMeta()

app.innerHTML = `
  <div class="sr-only" aria-live="polite" id="global-status"></div>
  <div class="status-toast" id="status-toast" hidden></div>
  <canvas class="bg-snow" aria-hidden="true"></canvas>
  <aside class="reading-band" aria-label="예식일과 글씨 크기">
    <div class="band-event">
      <div class="band-date">
        <time datetime="${invitationData.weddingInfo.eventDateTime}">${invitationData.hero.dateStamp.split(' ')[0]}</time>
        <span>${invitationData.weddingInfo.dateValue.replace(/^\d{4}년 \d{1,2}월 \d{1,2}일 /, '').replace(' 오후 ', ' · 오후 ')}</span>
      </div>
      <strong class="dday-banner" id="dday-banner"></strong>
    </div>
    <a
      class="large-text-toggle"
      href="${largeTextToggleUrl}"
      aria-label="${largeTextEnabled ? '큰글씨 사용 중. 기본 글씨 크기로 보기' : '글씨 크게 보기'}"
      data-active="${largeTextEnabled}"
    >${largeTextEnabled ? '글씨 원래대로' : '글씨 크게'}</a>
  </aside>
  <main class="invitation-page">
    <section class="page-card">
      <section class="hero-section section-block" id="top">
        <div class="hero-cover">
          <img class="hero-cover-art" src="${withBase(modePresentation.heroImagePath)}" alt="" aria-hidden="true" />
          <div class="hero-cover-overlay" aria-hidden="true"></div>
          <div class="hero-cover-copy">
            <p class="script-label">${invitationData.hero.eyebrow}</p>
            <p class="hero-date-stamp">${invitationData.hero.dateStamp}</p>
          </div>
        </div>
        <h1 class="hero-names">
          <span>${invitationData.hero.names[0]}</span>
          <em>&amp;</em>
          <span>${invitationData.hero.names[1]}</span>
        </h1>
        <p class="hero-summary">${invitationData.hero.summary.join('<br />')}</p>
        <div class="hero-actions">
          ${invitationData.hero.actions
            .map(
              (action) => `
                <a class="pill-button ${action.kind === 'primary' ? 'pill-button-solid' : 'pill-button-outline'}" href="${action.href}">
                  ${action.label}
                </a>
              `,
            )
            .join('')}
        </div>
      </section>

      <section class="section-block prose-section reveal-on-scroll">
        <p class="section-kicker">${sectionLabels.invitation}</p>
        <h2>${invitationData.invitation.title}</h2>
        <div class="section-divider" aria-hidden="true"></div>
        <div class="invitation-copy">
          ${invitationData.invitation.lines
            .map((line) => (line.length > 0 ? `<p>${line}</p>` : '<p class="copy-spacer" aria-hidden="true"></p>'))
            .join('')}
        </div>
      </section>

      <section class="section-block couple-section reveal-on-scroll">
        <p class="section-kicker">${sectionLabels.couple}</p>
        <h2>${invitationData.couple.title}</h2>
        <div class="couple-grid">
          <article class="person-card">
            <span class="person-role">${invitationData.couple.groom.role}</span>
            <strong>${invitationData.couple.groom.name}</strong>
            <p class="person-parents">${invitationData.couple.groom.parents}</p>
          </article>
          <article class="person-card">
            <span class="person-role">${invitationData.couple.bride.role}</span>
            <strong>${invitationData.couple.bride.name}</strong>
            <p class="person-parents">${invitationData.couple.bride.parents}</p>
          </article>
        </div>
      </section>

      <section class="section-block calendar-section reveal-on-scroll">
        <p class="section-kicker">${sectionLabels.day}</p>
        <h2>${invitationData.weddingInfo.title}</h2>
        <div class="calendar-date-meta">
          <p class="calendar-date-copy">${invitationData.weddingInfo.dateValue}</p>
          <strong class="dday-inline" id="dday-value" aria-live="polite"></strong>
        </div>
        <table class="calendar-table" aria-label="${invitationData.weddingInfo.calendarMonthLabel}">
          <caption>${invitationData.weddingInfo.calendarMonthLabel}</caption>
          <thead>
            <tr>
              <th>SUN</th>
              <th>MON</th>
              <th>TUE</th>
              <th>WED</th>
              <th>THU</th>
              <th>FRI</th>
              <th>SAT</th>
            </tr>
          </thead>
          <tbody>${renderCalendar(weddingDate)}</tbody>
        </table>
      </section>

      ${
        invitationData.gallery.items.length > 0
          ? `
            <section class="section-block gallery-section reveal-on-scroll">
              <p class="section-kicker">${sectionLabels.gallery}</p>
              <h2>${invitationData.gallery.title}</h2>
              <p class="gallery-copy">${invitationData.gallery.message.join('<br />')}</p>
              <div class="gallery-stage">
                <div class="gallery-viewport">
                  <button class="gallery-nav gallery-nav-prev" type="button" data-gallery-prev aria-label="이전 사진">‹</button>
                  <div class="gallery-track">${renderGallerySlides()}</div>
                  <button class="gallery-nav gallery-nav-next" type="button" data-gallery-next aria-label="다음 사진">›</button>
                </div>
              </div>
              <div class="gallery-dots">${renderGalleryDots()}</div>
            </section>
          `
          : ''
      }

      <section class="section-block location-section reveal-on-scroll" id="location">
        <p class="section-kicker">${sectionLabels.location}</p>
        <h2>${invitationData.venue.title}</h2>
        <p class="location-name">${invitationData.venue.name}</p>
        <p class="location-address">${invitationData.venue.address}</p>
        <div class="map-preview-card">
          <div class="map-embed-shell">
            <div
              class="map-embed-frame"
              data-kakao-map
              title="${invitationData.venue.name} 지도"
              role="region"
              aria-label="${invitationData.venue.name} 지도"
            ></div>
          </div>
        </div>
        <div class="map-link-grid">
          ${renderMapLinks()}
        </div>
        <div class="direction-list">
          ${invitationData.venue.directions
            .map(
              (item) => `
                <article class="direction-card">
                  <h3>${item.title}</h3>
                  ${item.details.map((detail) => `<p>${detail}</p>`).join('')}
                </article>
              `,
            )
            .join('')}
        </div>
        <button class="pill-button pill-button-outline location-copy" type="button" data-copy="${invitationData.venue.address}" data-label="예식장 주소 복사">
          주소 복사
        </button>
      </section>

      ${
        invitationData.gift.enabled
          ? `
            <section class="section-block gift-section reveal-on-scroll" id="gift">
              <p class="section-kicker">${sectionLabels.gift}</p>
              <h2>${invitationData.gift.title}</h2>
              <p class="section-description">${invitationData.gift.description}</p>
              <div class="account-list">
                ${renderGiftAccounts()}
              </div>
            </section>
          `
          : ''
      }

      ${
        invitationData.rsvp.formHref
          ? `
            <section class="section-block rsvp-section reveal-on-scroll">
              <p class="section-kicker">RSVP</p>
              <h2>${invitationData.rsvp.title}</h2>
              <p class="section-description">${invitationData.rsvp.description}</p>
              <a class="pill-button pill-button-solid" href="${invitationData.rsvp.formHref}" target="_blank" rel="noreferrer noopener">${invitationData.rsvp.ctaLabel}</a>
              <p class="section-note">${invitationData.rsvp.note}</p>
            </section>
          `
          : ''
      }

      <div class="footer-share-action reveal-on-scroll">
        <button class="pill-button pill-button-solid" type="button" id="kakao-share-button">
          ${invitationData.share.kakaoLabel}
        </button>
      </div>

      <footer class="page-footer">
        <strong>${invitationData.footer.signature}</strong>
      </footer>
    </section>
  </main>

  ${
    invitationData.gallery.items.length > 0
      ? `
        <div class="lightbox" id="gallery-lightbox" role="dialog" aria-modal="true" aria-label="웨딩 사진 크게 보기" tabindex="-1" hidden>
          <button class="lightbox-close" type="button" aria-label="사진 닫기">×</button>
          <button class="lightbox-nav" type="button" data-lightbox-prev aria-label="이전 사진">‹</button>
          <figure class="lightbox-figure">
            <img id="lightbox-image" alt="" />
            <figcaption id="lightbox-caption"></figcaption>
          </figure>
          <button class="lightbox-nav" type="button" data-lightbox-next aria-label="다음 사진">›</button>
        </div>
      `
      : ''
  }
`

const readingBand = document.querySelector<HTMLElement>('.reading-band')
document.addEventListener('focusin', (event) => {
  const target = event.target
  if (!(target instanceof HTMLElement) || target.closest('.reading-band, .lightbox')) return

  window.requestAnimationFrame(() => {
    // Fragment navigation can move focus away before this frame runs.
    if (document.activeElement !== target) return
    const bandBottom = readingBand?.getBoundingClientRect().bottom ?? 0
    const targetTop = target.getBoundingClientRect().top
    if (targetTop < bandBottom + 12) {
      window.scrollBy({ top: targetTop - bandBottom - 12, behavior: 'auto' })
    }
  })
})

const textModeScrollKey = 'invitation:text-mode-scroll'
const readingSections = () => Array.from(document.querySelectorAll<HTMLElement>('.section-block, .page-footer'))
const largeTextToggle = document.querySelector<HTMLAnchorElement>('.large-text-toggle')

largeTextToggle?.addEventListener('click', (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

  const sections = readingSections()
  const viewportTarget = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)
  const viewportAnchor = viewportTarget?.closest<HTMLElement>('.section-block, .page-footer')
  const anchor =
    viewportAnchor ??
    sections.reduce<HTMLElement | null>((nearest, section) => {
      if (!nearest) return section

      const centerY = window.innerHeight / 2
      const sectionDistance = Math.abs(section.getBoundingClientRect().top - centerY)
      const nearestDistance = Math.abs(nearest.getBoundingClientRect().top - centerY)
      return sectionDistance < nearestDistance ? section : nearest
    }, null)
  const index = anchor ? sections.indexOf(anchor) : -1

  if (!anchor || index < 0) return

  try {
    window.sessionStorage.setItem(
      textModeScrollKey,
      JSON.stringify({ index, offset: anchor.getBoundingClientRect().top }),
    )
  } catch {
    // Navigation still works when storage is unavailable.
  }
})

const restoreTextModeScroll = () => {
  let savedPosition: { index: number; offset: number } | null = null

  try {
    const rawPosition = window.sessionStorage.getItem(textModeScrollKey)
    window.sessionStorage.removeItem(textModeScrollKey)
    if (rawPosition) savedPosition = JSON.parse(rawPosition) as { index: number; offset: number }
  } catch {
    return
  }

  if (!savedPosition) return

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const anchor = readingSections()[savedPosition.index]
      if (!anchor) return

      const top = window.scrollY + anchor.getBoundingClientRect().top - savedPosition.offset
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' })
    })
  })
}

restoreTextModeScroll()

const setStatus = (message: string) => {
  const liveRegion = document.querySelector<HTMLElement>('#global-status')
  const toast = document.querySelector<HTMLElement>('#status-toast')
  if (liveRegion) {
    liveRegion.textContent = message
  }

  if (toast) {
    toast.textContent = message
    toast.hidden = false
    toast.classList.add('is-visible')

    window.clearTimeout(Number(toast.dataset.timeoutId || 0))
    const timeoutId = window.setTimeout(() => {
      toast.classList.remove('is-visible')
      window.setTimeout(() => {
        toast.hidden = true
      }, 180)
    }, 1800)

    toast.dataset.timeoutId = String(timeoutId)
  }
}

const updateDday = (announce = false) => {
  const inlineTarget = document.querySelector<HTMLElement>('#dday-value')
  const banner = document.querySelector<HTMLElement>('#dday-banner')
  if (!inlineTarget || !banner) return

  const dday = calculateDday(invitationData.weddingInfo.eventDateTime)
  const presentation = getDdayPresentation(dday)
  inlineTarget.textContent = presentation.label
  inlineTarget.setAttribute('aria-label', presentation.accessibleLabel)

  banner.textContent = presentation.label
  banner.setAttribute('aria-label', presentation.accessibleLabel)

  if (announce) {
    const liveRegion = document.querySelector<HTMLElement>('#global-status')
    if (liveRegion) liveRegion.textContent = presentation.accessibleLabel
  }
}

updateDday()
const scheduleDdayRefresh = () => {
  window.setTimeout(() => {
    updateDday(true)
    scheduleDdayRefresh()
  }, getMillisecondsUntilNextSeoulMidnight())
}
scheduleDdayRefresh()

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    const rawValue = button.dataset.copy
    const label = button.dataset.label ?? '복사'
    if (!rawValue) return

    const value = rawValue === 'share-link' ? window.location.href : rawValue
    const originalText = button.textContent

    try {
      await navigator.clipboard.writeText(value)
      button.textContent = '복사 완료'
      setStatus(`${label} 완료`)
      window.setTimeout(() => {
        button.textContent = originalText
      }, 1600)
    } catch {
      window.alert(value)
    }
  })
})

document.querySelectorAll<HTMLAnchorElement>('[data-app-link]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const appHref = link.dataset.appLink
    const fallbackHref = link.dataset.fallbackLink
    const androidIntentHref = link.dataset.androidIntentLink

    if (!appHref || !fallbackHref) return

    event.preventDefault()

    const launchHref = getPreferredMapLaunchHref({
      appHref,
      androidIntentHref,
      userAgent: window.navigator.userAgent,
    })

    let didHide = false

    const markHidden = () => {
      didHide = true
    }

    const handleVisibility = () => {
      if (document.hidden) {
        markHidden()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility, { once: true })
    window.addEventListener('pagehide', markHidden, { once: true })
    window.location.href = launchHref

    window.setTimeout(() => {
      if (!didHide && !document.hidden) {
        window.location.href = fallbackHref
      }
    }, 1800)
  })
})

const gallerySlides = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-gallery-index]'))
const galleryDots = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-gallery-dot]'))
const lightbox = document.querySelector<HTMLDivElement>('#gallery-lightbox')
const lightboxImage = document.querySelector<HTMLImageElement>('#lightbox-image')
const lightboxCaption = document.querySelector<HTMLElement>('#lightbox-caption')
let activeGalleryIndex = 0
let lastGalleryTrigger: HTMLButtonElement | null = null

const syncGallery = (index: number) => {
  const total = invitationData.gallery.items.length
  if (total === 0) return

  activeGalleryIndex = (index + total) % total

  gallerySlides.forEach((slide, slideIndex) => {
    slide.classList.toggle('is-active', slideIndex === activeGalleryIndex)
  })

  galleryDots.forEach((dot, dotIndex) => {
    dot.classList.toggle('is-active', dotIndex === activeGalleryIndex)
  })

  if (lightbox && !lightbox.hidden && lightboxImage && lightboxCaption) {
    const item = invitationData.gallery.items[activeGalleryIndex]
    lightboxImage.src = withBase(item.src)
    lightboxImage.alt = item.alt
    lightboxCaption.textContent = `${activeGalleryIndex + 1} / ${invitationData.gallery.items.length}`
  }
}

syncGallery(0)

document.querySelector('[data-gallery-prev]')?.addEventListener('click', () => {
  syncGallery(activeGalleryIndex - 1)
})

document.querySelector('[data-gallery-next]')?.addEventListener('click', () => {
  syncGallery(activeGalleryIndex + 1)
})

galleryDots.forEach((dot, index) => {
  dot.addEventListener('click', () => syncGallery(index))
})

gallerySlides.forEach((slide, index) => {
  slide.addEventListener('click', () => {
    if (!lightbox || !lightboxImage || !lightboxCaption) return

    lastGalleryTrigger = slide
    lightbox.hidden = false
    document.body.classList.add('lightbox-open')
    syncGallery(index)
    lightbox.focus()
  })
})

const closeLightbox = () => {
  if (!lightbox) return
  lightbox.hidden = true
  document.body.classList.remove('lightbox-open')
  lastGalleryTrigger?.focus()
}

document.querySelector('.lightbox-close')?.addEventListener('click', closeLightbox)

document.querySelector('[data-lightbox-prev]')?.addEventListener('click', () => {
  syncGallery(activeGalleryIndex - 1)
})

document.querySelector('[data-lightbox-next]')?.addEventListener('click', () => {
  syncGallery(activeGalleryIndex + 1)
})

lightbox?.addEventListener('click', (event) => {
  if (event.target === lightbox) {
    closeLightbox()
  }
})

document.addEventListener('keydown', (event) => {
  if (!lightbox || lightbox.hidden) return

  if (event.key === 'Escape') {
    closeLightbox()
  }

  if (event.key === 'ArrowLeft') {
    syncGallery(activeGalleryIndex - 1)
  }

  if (event.key === 'ArrowRight') {
    syncGallery(activeGalleryIndex + 1)
  }
})

document.querySelectorAll<HTMLElement>('.reveal-on-scroll').forEach((target) => {
  target.dataset.revealed = 'true'
})

const setupSnow = () => {
  const canvas = document.querySelector<HTMLCanvasElement>('.bg-snow')
  if (!canvas) return

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const prefersCoarsePointer = window.matchMedia('(pointer: coarse)')
  if (prefersReducedMotion.matches) {
    canvas.style.display = 'none'
    return
  }

  const context = canvas.getContext('2d')
  if (!context) return
  const ctx = context

  const isMobileLikeDevice = prefersCoarsePointer.matches
  const deviceMemory = 'deviceMemory' in navigator ? navigator.deviceMemory : undefined
  const hardwareConcurrency = navigator.hardwareConcurrency || 4
  const lowPowerDevice =
    isMobileLikeDevice || hardwareConcurrency <= 4 || (typeof deviceMemory === 'number' && deviceMemory <= 4)
  const dpr = Math.min(window.devicePixelRatio || 1, lowPowerDevice ? 1 : 1.5)
  const targetFrameMs = lowPowerDevice ? 1000 / 18 : 1000 / 24
  let width = 0
  let height = 0
  let animationFrame = 0
  let flakes: Snowflake[] = []
  let running = true
  let lastNow = 0
  let lastRenderNow = 0
  let spriteCanvas: HTMLCanvasElement | null = null
  let resizeTimeout = 0
  let scrollResumeTimeout = 0
  let scrollPaused = false

  const drawSnowflakeShape = (
    target: CanvasRenderingContext2D,
    arm: number,
    stroke: string,
    centerFill: string,
    glow: string,
  ) => {
    const branch = arm * 0.34

    target.save()
    target.lineCap = 'round'
    target.strokeStyle = stroke
    target.shadowColor = glow
    target.shadowBlur = arm * 0.9
    target.lineWidth = Math.max(1, arm * 0.12)

    for (let index = 0; index < 6; index += 1) {
      const angle = (Math.PI / 3) * index
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const endX = cos * arm
      const endY = sin * arm
      const branchBackX = cos * arm * 0.45
      const branchBackY = sin * arm * 0.45

      target.beginPath()
      target.moveTo(0, 0)
      target.lineTo(endX, endY)
      target.stroke()

      target.beginPath()
      target.moveTo(branchBackX, branchBackY)
      target.lineTo(
        branchBackX + Math.cos(angle - Math.PI / 4) * branch,
        branchBackY + Math.sin(angle - Math.PI / 4) * branch,
      )
      target.moveTo(branchBackX, branchBackY)
      target.lineTo(
        branchBackX + Math.cos(angle + Math.PI / 4) * branch,
        branchBackY + Math.sin(angle + Math.PI / 4) * branch,
      )
      target.stroke()
    }

    target.beginPath()
    target.fillStyle = centerFill
    target.arc(0, 0, Math.max(1, arm * 0.12), 0, Math.PI * 2)
    target.fill()
    target.restore()
  }

  const createSnowflakeSprite = () => {
    const spriteSize = 56
    const sprite = document.createElement('canvas')
    const spriteContext = sprite.getContext('2d')
    if (!spriteContext) return null

    sprite.width = spriteSize * dpr
    sprite.height = spriteSize * dpr
    sprite.style.width = `${spriteSize}px`
    sprite.style.height = `${spriteSize}px`
    spriteContext.setTransform(dpr, 0, 0, dpr, 0, 0)
    spriteContext.translate(spriteSize / 2, spriteSize / 2)
    drawSnowflakeShape(
      spriteContext,
      16,
      'rgba(216, 239, 255, 0.95)',
      'rgba(240, 250, 255, 0.96)',
      'rgba(255, 249, 230, 0.22)',
    )

    return sprite
  }

  class Snowflake {
    x = 0
    y = 0
    size = 0
    speed = 0
    drift = 0
    opacity = 0

    constructor(initial: boolean) {
      this.reset(initial)
    }

    reset(initial: boolean) {
      this.x = Math.random() * width
      this.y = initial ? Math.random() * height : -32
      this.size = lowPowerDevice ? 6 + Math.random() * 6 : 7 + Math.random() * 7
      this.speed = lowPowerDevice ? 18 + Math.random() * 28 : 22 + Math.random() * 34
      this.drift = (Math.random() - 0.5) * (lowPowerDevice ? 6 : 10)
      this.opacity = 0.26 + Math.random() * 0.28
    }

    step(deltaSeconds: number) {
      this.y += this.speed * deltaSeconds
      this.x += this.drift * deltaSeconds

      if (this.x < -24) this.x = width + 12
      if (this.x > width + 24) this.x = -12

      if (this.y > height + 36) {
        this.reset(false)
      }
    }

    draw() {
      if (!spriteCanvas) return

      const spriteSize = this.size * 2
      ctx.globalAlpha = this.opacity
      ctx.drawImage(spriteCanvas, this.x - spriteSize / 2, this.y - spriteSize / 2, spriteSize, spriteSize)
    }
  }

  const rebuildScene = () => {
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    spriteCanvas = createSnowflakeSprite()
    const densityDivisor = lowPowerDevice ? 72 : 58
    const mobileCap = lowPowerDevice ? 12 : 18
    const desktopCap = lowPowerDevice ? 16 : 24
    const cap = isMobileLikeDevice ? mobileCap : desktopCap
    const count = Math.max(7, Math.min(cap, Math.floor(width / densityDivisor)))
    flakes = Array.from({ length: count }, () => new Snowflake(true))
  }

  const resize = () => {
    window.clearTimeout(resizeTimeout)
    resizeTimeout = window.setTimeout(rebuildScene, 120)
  }

  const loop = (now: number) => {
    if (!running || scrollPaused) return
    if (lastRenderNow !== 0 && now - lastRenderNow < targetFrameMs) {
      animationFrame = window.requestAnimationFrame(loop)
      return
    }

    const deltaSeconds = lastNow === 0 ? 1 / 60 : Math.min((now - lastNow) / 1000, 0.033)
    lastNow = now
    lastRenderNow = now
    ctx.clearRect(0, 0, width, height)
    flakes.forEach((flake) => {
      flake.step(deltaSeconds)
      flake.draw()
    })
    ctx.globalAlpha = 1
    animationFrame = window.requestAnimationFrame(loop)
  }

  rebuildScene()
  animationFrame = window.requestAnimationFrame(loop)

  const onVisibility = () => {
    running = document.visibilityState !== 'hidden'
    if (running) {
      lastNow = 0
      lastRenderNow = 0
      animationFrame = window.requestAnimationFrame(loop)
    } else {
      window.cancelAnimationFrame(animationFrame)
    }
  }

  const onScroll = () => {
    if (scrollPaused) {
      window.clearTimeout(scrollResumeTimeout)
    } else {
      scrollPaused = true
      window.cancelAnimationFrame(animationFrame)
    }

    scrollResumeTimeout = window.setTimeout(() => {
      scrollPaused = false
      if (running) {
        lastNow = 0
        lastRenderNow = 0
        animationFrame = window.requestAnimationFrame(loop)
      }
    }, 140)
  }

  window.addEventListener('resize', resize)
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
}

setupSnow()

const mapTarget = document.querySelector<HTMLElement>('[data-kakao-map]')
if (mapTarget && 'IntersectionObserver' in window) {
  const mapObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      mapObserver.disconnect()
      void setupKakaoMap()
    },
    { rootMargin: '600px 0px' },
  )
  mapObserver.observe(mapTarget)
} else {
  void setupKakaoMap()
}

const kakaoShareButton = document.querySelector<HTMLButtonElement>('#kakao-share-button')

if (kakaoShareButton) {
  void loadKakaoSdk().then((ready) => {
    if (!ready) {
      kakaoShareButton.disabled = true
      kakaoShareButton.classList.remove('pill-button-solid')
      kakaoShareButton.classList.add('pill-button-muted')
      kakaoShareButton.textContent = '카카오톡 공유 준비 중'
      return
    }

    kakaoShareButton.addEventListener('click', () => {
      const imageUrl = new URL(modePresentation.shareImagePath, canonicalPageUrl).toString()

      window.Kakao?.Share?.sendDefault({
        objectType: 'feed',
        content: {
          title: invitationData.share.title,
          description: modePresentation.description,
          imageUrl,
          imageWidth: modePresentation.shareImageWidth,
          imageHeight: modePresentation.shareImageHeight,
          link: {
            mobileWebUrl: modePageUrl,
            webUrl: modePageUrl,
          },
        },
        buttons: [
          {
            title: '청첩장 보기',
            link: {
              mobileWebUrl: modePageUrl,
              webUrl: modePageUrl,
            },
          },
        ],
      })
    })
  })
}
